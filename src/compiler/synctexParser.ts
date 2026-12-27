import type {SyncTexRect, SyncTexSourceLocation} from './types';

interface RawSyncNode {
  tag: number;
  line: number;
  column: number;
  /** PDF big points (1/72 in) from left edge */
  x: number;
  /** PDF big points (1/72 in) from top edge */
  y: number;
  /** Width in PDF points */
  width: number;
  /** Height in PDF points */
  height: number;
  /** Depth below baseline in PDF points */
  depth: number;
  kind: 'hbox' | 'vbox' | 'node';
}

export interface SyncTexDocument {
  inputs: Map<number, string>;
  pages: Map<number, RawSyncNode[]>;
  pageCount: number;
}

const SP_PER_BP = 65781.76;

function normalizeFilePath(rawPath: string): string {
  let p = rawPath.replace(/\\/g, '/').trim();
  const projectMarker = '/project_dir/';
  const idx = p.indexOf(projectMarker);
  if (idx !== -1) {
    p = p.slice(idx + projectMarker.length);
  }
  while (p.startsWith('./')) {
    p = p.slice(2);
  }
  return p;
}

async function gunzipToString(gzBytes: Uint8Array): Promise<string> {
  // Kiểm tra magic bytes gzip (0x1f 0x8b); nếu chưa nén thì giải mã UTF-8 trực tiếp
  if (gzBytes.byteLength >= 2 && gzBytes[0] === 0x1f && gzBytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Trình duyệt không hỗ trợ DecompressionStream để giải nén SyncTeX.');
    }
    const ds = new DecompressionStream('gzip');
    const copy = new Uint8Array(gzBytes.byteLength);
    copy.set(gzBytes);
    const stream = new Blob([copy]).stream().pipeThrough(ds);
    return await new Response(stream).text();
  }
  return new TextDecoder('utf-8').decode(gzBytes);
}

function parseTagLine(part: string): {tag: number; line: number; column: number} | null {
  const segs = part.split(',');
  if (segs.length < 2) return null;
  const tag = Number.parseInt(segs[0], 10);
  const line = Number.parseInt(segs[1], 10);
  const column = segs.length >= 3 ? Number.parseInt(segs[2], 10) : 0;
  if (!Number.isFinite(tag) || !Number.isFinite(line) || line <= 0) return null;
  return {tag, line, column: Number.isFinite(column) ? column : 0};
}

function parseCoords(
  part: string,
  prevX: number | null,
  prevY: number | null
): [number, number] | null {
  const segs = part.split(',');
  if (segs.length < 2) return null;
  const a = segs[0] === '=' ? prevX : Number.parseFloat(segs[0]);
  const b = segs[1] === '=' ? prevY : Number.parseFloat(segs[1]);
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  return [a, b];
}

function parseDims(part: string): [number, number, number] {
  const segs = part.split(',');
  const w = segs[0] ? Number.parseFloat(segs[0]) : 0;
  const h = segs[1] ? Number.parseFloat(segs[1]) : 0;
  const d = segs[2] ? Number.parseFloat(segs[2]) : 0;
  return [
    Number.isFinite(w) ? Math.abs(w) : 0,
    Number.isFinite(h) ? Math.abs(h) : 0,
    Number.isFinite(d) ? Math.abs(d) : 0,
  ];
}

/**
 * Giải nén và phân tích tệp .synctex.gz do pdfLaTeX/XeLaTeX sinh ra.
 */
export async function parseSyncTex(synctexGz: Uint8Array): Promise<SyncTexDocument> {
  const text = await gunzipToString(synctexGz);
  const lines = text.split(/\r?\n/);

  const inputs = new Map<number, string>();
  const pages = new Map<number, RawSyncNode[]>();

  let unit = 1;
  let magnification = 1000;
  let xOffset = 0;
  let yOffset = 0;
  let currentPage = 0;
  let currentNodes: RawSyncNode[] = [];
  let prevRawX: number | null = null;
  let prevRawY: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw) continue;

    if (raw.startsWith('Input:')) {
      const firstColon = raw.indexOf(':');
      const secondColon = raw.indexOf(':', firstColon + 1);
      if (secondColon !== -1) {
        const tag = Number.parseInt(raw.slice(firstColon + 1, secondColon), 10);
        const filePath = normalizeFilePath(raw.slice(secondColon + 1));
        if (Number.isFinite(tag)) {
          inputs.set(tag, filePath);
        }
      }
      continue;
    }

    if (raw.startsWith('Unit:')) {
      const v = Number.parseFloat(raw.slice(5));
      if (Number.isFinite(v) && v > 0) unit = v;
      continue;
    }
    if (raw.startsWith('Magnification:')) {
      const v = Number.parseFloat(raw.slice(14));
      if (Number.isFinite(v) && v > 0) magnification = v;
      continue;
    }
    if (raw.startsWith('X Offset:')) {
      const v = Number.parseFloat(raw.slice(9));
      if (Number.isFinite(v)) xOffset = v;
      continue;
    }
    if (raw.startsWith('Y Offset:')) {
      const v = Number.parseFloat(raw.slice(9));
      if (Number.isFinite(v)) yOffset = v;
      continue;
    }

    const ch = raw[0];
    if (ch === '{') {
      const pageNum = Number.parseInt(raw.slice(1), 10);
      if (Number.isFinite(pageNum) && pageNum > 0) {
        currentPage = pageNum;
        currentNodes = [];
        prevRawX = null;
        prevRawY = null;
        pages.set(currentPage, currentNodes);
      }
      continue;
    }
    if (ch === '}') {
      currentPage = 0;
      currentNodes = [];
      prevRawX = null;
      prevRawY = null;
      continue;
    }
    if (currentPage === 0) continue;

    if (
      ch === '(' ||
      ch === '[' ||
      ch === 'h' ||
      ch === 'v' ||
      ch === 'x' ||
      ch === 'k' ||
      ch === 'g' ||
      ch === '$'
    ) {
      const body = raw.slice(1);
      const parts = body.split(':');
      if (parts.length < 2) continue;
      const tagLine = parseTagLine(parts[0]);
      const coords = parseCoords(parts[1], prevRawX, prevRawY);
      if (!tagLine || !coords) continue;

      prevRawX = coords[0];
      prevRawY = coords[1];

      const scale = (unit * (magnification / 1000)) / SP_PER_BP;
      const x = (coords[0] + xOffset) * scale;
      const y = (coords[1] + yOffset) * scale;

      let width = 12;
      let height = 10;
      let depth = 2;
      if (parts.length >= 3) {
        const [w, h, d] = parseDims(parts[2]);
        width = w * scale;
        height = h * scale;
        depth = d * scale;
      }

      const kind: RawSyncNode['kind'] =
        ch === '(' || ch === 'h' ? 'hbox' : ch === '[' || ch === 'v' ? 'vbox' : 'node';

      currentNodes.push({
        tag: tagLine.tag,
        line: tagLine.line,
        column: tagLine.column,
        x,
        y,
        width,
        height,
        depth,
        kind,
      });
    }
  }

  return {
    inputs,
    pages,
    pageCount: pages.size,
  };
}

function findMatchingTags(doc: SyncTexDocument, targetFile: string): Set<number> {
  const normTarget = normalizeFilePath(targetFile);
  const matching = new Set<number>();

  for (const [tag, path] of doc.inputs.entries()) {
    if (path === normTarget || path.endsWith('/' + normTarget) || normTarget.endsWith('/' + path)) {
      matching.add(tag);
    }
  }
  return matching;
}

/**
 * Tra cứu xuôi (Mã LaTeX -> PDF): tìm vị trí hộp tương ứng với tệp và số dòng.
 */
export function forwardSearch(
  doc: SyncTexDocument,
  filePath: string,
  line: number
): SyncTexRect | null {
  const tags = findMatchingTags(doc, filePath);
  if (tags.size === 0) return null;

  let bestPage = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestNodes: RawSyncNode[] = [];
  let matchedLine = line;

  for (const [page, nodes] of doc.pages.entries()) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!tags.has(node.tag)) continue;
      const dist = Math.abs(node.line - line);
      if (dist > 12) continue;

      if (dist < bestDistance) {
        bestDistance = dist;
        bestPage = page;
        matchedLine = node.line;
        bestNodes = [node];
      } else if (dist === bestDistance && page === bestPage && node.line === matchedLine) {
        bestNodes.push(node);
      }
    }
  }

  if (bestPage === 0 || bestNodes.length === 0) return null;

  const hboxes = bestNodes.filter((n) => n.kind === 'hbox' && n.width > 1);
  const pool = hboxes.length > 0 ? hboxes : bestNodes;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const n of pool) {
    const top = n.y - Math.max(n.height, 9);
    const bottom = n.y + Math.max(n.depth, 3);
    const right = n.x + Math.max(n.width, 18);
    if (n.x < minX) minX = n.x;
    if (top < minY) minY = top;
    if (right > maxX) maxX = right;
    if (bottom > maxY) maxY = bottom;
  }

  return {
    page: bestPage,
    x: Math.max(0, minX - 2),
    y: Math.max(0, minY - 2),
    width: Math.max(24, maxX - minX + 4),
    height: Math.max(14, maxY - minY + 4),
    matchedLine,
  };
}

function buildAllowedTagSet(
  doc: SyncTexDocument,
  preferredSourceFiles?: string[]
): Set<number> | null {
  if (!preferredSourceFiles || preferredSourceFiles.length === 0) return null;
  const matched = new Set<number>();
  for (const target of preferredSourceFiles) {
    const tags = findMatchingTags(doc, target);
    for (const t of tags) matched.add(t);
  }
  return matched.size > 0 ? matched : null;
}

function isEditableTexInput(file: string | undefined): boolean {
  if (!file) return false;
  if (file.startsWith('/texlive/') || file.startsWith('/texmf/') || file.startsWith('/usr/')) {
    return false;
  }
  const lower = file.toLowerCase();
  if (lower.endsWith('.sty') || lower.endsWith('.cls') || lower.endsWith('.def') || lower.endsWith('.aux')) {
    return false;
  }
  return true;
}

/**
 * Tra cứu ngược (PDF -> Mã LaTeX): tìm tệp và dòng gần nhất với toạ độ (xPt, yPt) trên trang PDF.
 * Toạ độ tính theo PDF points (1/72 inch), gốc (0, 0) ở góc trên bên trái trang.
 * Khi truyền `preferredSourceFiles`, ưu tiên khớp trực tiếp vào các tệp `.tex` thật của dự án thay vì `.sty` hay `ans-*.tex` tự sinh.
 */
export function inverseSearch(
  doc: SyncTexDocument,
  page: number,
  xPt: number,
  yPt: number,
  preferredSourceFiles?: string[]
): SyncTexSourceLocation | null {
  const nodes = doc.pages.get(page);
  if (!nodes || nodes.length === 0) return null;

  const preferredTags = buildAllowedTagSet(doc, preferredSourceFiles);

  const searchWithFilter = (allowTag: (tag: number) => boolean): RawSyncNode | null => {
    let bestContaining: {node: RawSyncNode; area: number} | null = null;
    let bestNearest: {node: RawSyncNode; distSq: number} | null = null;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!allowTag(n.tag)) continue;

      const top = n.y - Math.max(n.height, 10);
      const bottom = n.y + Math.max(n.depth, 4);
      const left = n.x - 2;
      const right = n.x + Math.max(n.width, 10) + 2;

      if (xPt >= left && xPt <= right && yPt >= top && yPt <= bottom) {
        const area = (right - left) * (bottom - top);
        // Ưu tiên node/hbox nhỏ nhất bao trọn điểm nhấp
        const weight = n.kind === 'vbox' ? area * 4 : area;
        if (!bestContaining || weight < bestContaining.area) {
          bestContaining = {node: n, area: weight};
        }
      }

      const cx = Math.min(Math.max(xPt, left), right);
      const cy = Math.min(Math.max(yPt, top), bottom);
      const dx = xPt - cx;
      const dy = yPt - cy;
      // Ưu tiên khoảng cách theo chiều dọc để bám đúng dòng
      const distSq = dx * dx + dy * dy * 4;
      if (!bestNearest || distSq < bestNearest.distSq) {
        bestNearest = {node: n, distSq};
      }
    }

    return bestContaining?.node ?? bestNearest?.node ?? null;
  };

  // Vòng 1: chỉ tìm trong các tệp .tex thật của dự án (nếu trang có node thuộc dự án)
  // Vòng 2: dự phòng bỏ qua .sty/.cls/gói hệ thống
  // Vòng 3: dự phòng bất kì tệp không thuộc /texlive/ và /texmf/
  const chosen =
    (preferredTags ? searchWithFilter((tag) => preferredTags.has(tag)) : null) ??
    searchWithFilter((tag) => isEditableTexInput(doc.inputs.get(tag))) ??
    searchWithFilter((tag) => {
      const f = doc.inputs.get(tag);
      return Boolean(f && !f.startsWith('/texlive/') && !f.startsWith('/texmf/'));
    });

  if (!chosen) return null;

  const file = doc.inputs.get(chosen.tag);
  if (!file) return null;

  return {
    file,
    line: chosen.line,
    column: chosen.column > 0 ? chosen.column : undefined,
  };
}

/**
 * Tra cứu xuôi mềm cho đồng bộ cuộn (Mã -> PDF): chấp nhận khoảng cách dòng rộng hơn
 * để khi đầu khung nhìn nằm ở dòng trống / chú thích vẫn tìm được vị trí PDF tương ứng gần nhất.
 */
export function forwardSearchNearest(
  doc: SyncTexDocument,
  filePath: string,
  line: number,
  maxLineDistance = 80
): SyncTexRect | null {
  const exact = forwardSearch(doc, filePath, line);
  if (exact) return exact;

  const tags = findMatchingTags(doc, filePath);
  if (tags.size === 0) return null;

  let bestPage = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestNode: RawSyncNode | null = null;

  for (const [page, nodes] of doc.pages.entries()) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!tags.has(node.tag)) continue;
      const dist = Math.abs(node.line - line);
      if (dist > maxLineDistance) continue;
      if (dist < bestDistance) {
        bestDistance = dist;
        bestPage = page;
        bestNode = node;
      }
    }
  }

  if (!bestNode || bestPage === 0) return null;

  return {
    page: bestPage,
    x: Math.max(0, bestNode.x),
    y: Math.max(0, bestNode.y - Math.max(bestNode.height, 9)),
    width: Math.max(24, bestNode.width),
    height: Math.max(14, bestNode.height + bestNode.depth),
    matchedLine: bestNode.line,
  };
}

/**
 * Tra cứu ngược theo tung độ y trên một trang PDF (phục vụ đồng bộ cuộn PDF -> Mã).
 */
export function inverseSearchByPageY(
  doc: SyncTexDocument,
  page: number,
  yPt: number,
  preferredSourceFiles?: string[]
): SyncTexSourceLocation | null {
  const nodes = doc.pages.get(page);
  if (!nodes || nodes.length === 0) return null;

  const preferredTags = buildAllowedTagSet(doc, preferredSourceFiles);

  const searchWithFilter = (allowTag: (tag: number) => boolean): RawSyncNode | null => {
    let bestNode: RawSyncNode | null = null;
    let bestDy = Number.POSITIVE_INFINITY;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!allowTag(n.tag)) continue;
      const centerY = n.y - n.height * 0.5;
      const dy = Math.abs(centerY - yPt);
      if (dy < bestDy) {
        bestDy = dy;
        bestNode = n;
      }
    }
    return bestNode;
  };

  const bestNode =
    (preferredTags ? searchWithFilter((tag) => preferredTags.has(tag)) : null) ??
    searchWithFilter((tag) => isEditableTexInput(doc.inputs.get(tag)));

  if (!bestNode) return null;
  const file = doc.inputs.get(bestNode.tag);
  if (!file) return null;

  return {
    file,
    line: bestNode.line,
    column: bestNode.column > 0 ? bestNode.column : undefined,
  };
}

