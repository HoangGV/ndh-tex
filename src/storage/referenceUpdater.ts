import {getBaseName, isDescendantOrSame, normalizePath} from './fileTreeUtils';
import type {ProjectFileRecord} from './types';

export interface ReferenceFileMatch {
  filePath: string;
  count: number;
  lines: number[];
}

export interface ReferencePreviewResult {
  totalMatches: number;
  files: ReferenceFileMatch[];
}

export interface ReferenceRewriteResult {
  totalReplacements: number;
  updatedFiles: Array<{
    filePath: string;
    nextContent: string;
    count: number;
    lines: number[];
  }>;
}

const REFERENCE_TEXT_EXTENSIONS = new Set(['.tex', '.sty', '.cls', '.bib', '.ltx']);
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.pdf', '.eps', '.svg'];

function isReferenceScannableFile(file: ProjectFileRecord): boolean {
  if (file.kind !== 'file' || file.isBinary || typeof file.content !== 'string') return false;
  const lower = file.path.toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot < 0) return false;
  return REFERENCE_TEXT_EXTENSIONS.has(lower.slice(dot));
}

function stripExtension(path: string): {stem: string; ext: string} {
  const slash = path.lastIndexOf('/');
  const dot = path.lastIndexOf('.');
  if (dot > slash) {
    return {stem: path.slice(0, dot), ext: path.slice(dot)};
  }
  return {stem: path, ext: ''};
}

/**
 * Tách các thư mục trong khai báo \graphicspath{{images/}{figs/}} để nhận diện
 * các lệnh \includegraphics{hinh1.png} không ghi tiền tố thư mục.
 */
function extractGraphicsPaths(content: string): string[] {
  const paths: string[] = [];
  const gpRegex = /\\graphicspath\s*\{((?:\s*\{[^}]*\}\s*)+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = gpRegex.exec(content)) !== null) {
    const inner = match[1];
    const dirRegex = /\{([^}]+)\}/g;
    let dirMatch: RegExpExecArray | null;
    while ((dirMatch = dirRegex.exec(inner)) !== null) {
      const cleaned = normalizePath(dirMatch[1]);
      if (cleaned) paths.push(cleaned);
    }
  }
  return paths;
}

interface PathMapping {
  oldPath: string;
  newPath: string;
}

function buildPathMappings(
  files: ProjectFileRecord[],
  oldPath: string,
  newPath: string,
  kind: 'file' | 'folder'
): PathMapping[] {
  const normOld = normalizePath(oldPath);
  const normNew = normalizePath(newPath);
  if (!normOld || normOld === normNew) return [];

  if (kind === 'file') {
    return [{oldPath: normOld, newPath: normNew}];
  }

  const mappings: PathMapping[] = [];
  for (const item of files) {
    if (item.kind !== 'file') continue;
    if (isDescendantOrSame(item.path, normOld) && item.path.startsWith(`${normOld}/`)) {
      mappings.push({
        oldPath: item.path,
        newPath: `${normNew}${item.path.slice(normOld.length)}`,
      });
    }
  }
  // Cũng hỗ trợ cập nhật trực tiếp tên thư mục trong \graphicspath{{old/}}
  mappings.push({oldPath: normOld, newPath: normNew});
  return mappings;
}

/**
 * Thử ánh xạ một đối số đường dẫn trong lệnh LaTeX sang đường dẫn mới tương ứng.
 * Giữ nguyên kiểu viết ban đầu của người dùng: có/không có "./", có/không có đuôi mở rộng,
 * và tôn trọng thư mục đã khai báo trong \graphicspath.
 */
function mapSingleReferenceArg(
  rawArg: string,
  commandKind: 'tex' | 'image' | 'bib' | 'pkg',
  mappings: PathMapping[],
  graphicsPaths: string[]
): string | null {
  const trimmed = rawArg.trim();
  if (!trimmed) return null;

  const hasDotSlash = trimmed.startsWith('./');
  const normArg = normalizePath(trimmed);
  if (!normArg) return null;

  for (const {oldPath, newPath} of mappings) {
    const oldParts = stripExtension(oldPath);
    const newParts = stripExtension(newPath);
    const oldExtLower = oldParts.ext.toLowerCase();

    // 1. Khớp chính xác đường dẫn đầy đủ (vd: images/hinh1.png hoặc chap1/bai1.tex)
    if (normArg === oldPath) {
      return hasDotSlash ? `./${newPath}` : newPath;
    }

    // 2. Khớp đường dẫn bỏ đuôi mở rộng tuỳ theo loại lệnh LaTeX
    const allowsImplicitExt =
      (commandKind === 'tex' && oldExtLower === '.tex') ||
      (commandKind === 'bib' && oldExtLower === '.bib') ||
      (commandKind === 'pkg' && oldExtLower === '.sty') ||
      (commandKind === 'image' && IMAGE_EXTENSIONS.includes(oldExtLower));

    if (allowsImplicitExt && normArg === oldParts.stem) {
      const replacement =
        oldParts.ext.toLowerCase() === newParts.ext.toLowerCase() ? newParts.stem : newPath;
      return hasDotSlash ? `./${replacement}` : replacement;
    }

    // 3. Đối với \includegraphics dùng \graphicspath{{images/}}, người dùng có thể chỉ ghi tên tệp
    if (commandKind === 'image' && graphicsPaths.length > 0 && !normArg.includes('/')) {
      for (const gp of graphicsPaths) {
        const candidateFull = normalizePath(`${gp}/${normArg}`);
        if (candidateFull === oldPath) {
          if (newPath.startsWith(`${gp}/`)) {
            const relNew = newPath.slice(gp.length + 1);
            return hasDotSlash ? `./${relNew}` : relNew;
          }
          return hasDotSlash ? `./${newPath}` : newPath;
        }
        if (allowsImplicitExt && candidateFull === oldParts.stem) {
          if (newPath.startsWith(`${gp}/`)) {
            const relStem = newParts.stem.slice(gp.length + 1);
            const relVal =
              oldParts.ext.toLowerCase() === newParts.ext.toLowerCase()
                ? relStem
                : newPath.slice(gp.length + 1);
            return hasDotSlash ? `./${relVal}` : relVal;
          }
          return hasDotSlash ? `./${newPath}` : newPath;
        }
      }
    }

    // 4. Với \usepackage{ten_goi} hoặc \RequirePackage{ten_goi} khi tệp .sty ở gốc
    if (commandKind === 'pkg' && oldExtLower === '.sty' && !oldPath.includes('/')) {
      if (normArg === getBaseName(oldParts.stem)) {
        return newParts.stem;
      }
    }
  }

  return null;
}

function classifyCommand(cmdName: string): 'tex' | 'image' | 'bib' | 'pkg' | null {
  switch (cmdName) {
    case 'input':
    case 'include':
    case 'subfile':
      return 'tex';
    case 'includegraphics':
      return 'image';
    case 'bibliography':
    case 'addbibresource':
      return 'bib';
    case 'usepackage':
    case 'RequirePackage':
      return 'pkg';
    default:
      return null;
  }
}

/**
 * Tách một dòng thành phần mã và phần chú thích (%) để không sửa nhầm nội dung trong comment.
 */
function splitComment(line: string): {code: string; comment: string} {
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '%') {
      // Đếm số dấu \ đứng liền trước để phân biệt \% đã escape với % chú thích
      let backslashes = 0;
      for (let j = i - 1; j >= 0 && line[j] === '\\'; j--) {
        backslashes++;
      }
      if (backslashes % 2 === 0) {
        return {code: line.slice(0, i), comment: line.slice(i)};
      }
    }
  }
  return {code: line, comment: ''};
}

const LATEX_REF_CMD_REGEX =
  /\\(input|include|subfile|includegraphics|bibliography|addbibresource|usepackage|RequirePackage)(\s*(?:\[[^\]]*\])?\s*)\{([^}]+)\}/g;

const GRAPHICSPATH_DIR_REGEX = /(\\graphicspath\s*\{)((?:\s*\{[^}]*\}\s*)+)(\})/g;

function rewriteSingleFileContent(
  content: string,
  mappings: PathMapping[],
  oldFolderPath: string | null,
  newFolderPath: string | null
): {nextContent: string; count: number; lines: number[]} {
  const graphicsPaths = extractGraphicsPaths(content);
  const rawLines = content.split('\n');
  let totalCount = 0;
  const matchedLines: number[] = [];

  const updatedLines = rawLines.map((line, index) => {
    const {code, comment} = splitComment(line);
    if (!code.includes('\\')) return line;

    let lineHits = 0;

    // 1. Thay thế trong các lệnh tham chiếu chuẩn (\input, \includegraphics, \bibliography, \usepackage...)
    let nextCode = code.replace(
      LATEX_REF_CMD_REGEX,
      (fullMatch, cmdName: string, optPart: string, argGroup: string) => {
        const kind = classifyCommand(cmdName);
        if (!kind) return fullMatch;

        // \bibliography và \usepackage có thể chứa nhiều mục ngăn cách bởi dấu phẩy
        if (kind === 'bib' || kind === 'pkg') {
          const parts = argGroup.split(',');
          let changed = false;
          const mappedParts = parts.map((part) => {
            const leading = part.match(/^\s*/)?.[0] ?? '';
            const trailing = part.match(/\s*$/)?.[0] ?? '';
            const core = part.trim();
            const replaced = mapSingleReferenceArg(core, kind, mappings, graphicsPaths);
            if (replaced && replaced !== core) {
              changed = true;
              lineHits++;
              return `${leading}${replaced}${trailing}`;
            }
            return part;
          });
          if (!changed) return fullMatch;
          return `\\${cmdName}${optPart}{${mappedParts.join(',')}}`;
        }

        const leading = argGroup.match(/^\s*/)?.[0] ?? '';
        const trailing = argGroup.match(/\s*$/)?.[0] ?? '';
        const core = argGroup.trim();
        const replaced = mapSingleReferenceArg(core, kind, mappings, graphicsPaths);
        if (!replaced || replaced === core) return fullMatch;
        lineHits++;
        return `\\${cmdName}${optPart}{${leading}${replaced}${trailing}}`;
      }
    );

    // 2. Nếu đổi tên / di chuyển thư mục, cập nhật cả khai báo \graphicspath{{old/}}
    if (oldFolderPath && newFolderPath && nextCode.includes('\\graphicspath')) {
      nextCode = nextCode.replace(
        GRAPHICSPATH_DIR_REGEX,
        (fullMatch, prefix: string, body: string, suffix: string) => {
          let changed = false;
          const nextBody = body.replace(/\{([^}]+)\}/g, (dirFull, dirRaw: string) => {
            const normDir = normalizePath(dirRaw);
            if (normDir === oldFolderPath) {
              changed = true;
              lineHits++;
              const trailingSlash = dirRaw.trim().endsWith('/') ? '/' : '';
              return `{${newFolderPath}${trailingSlash}}`;
            }
            if (normDir.startsWith(`${oldFolderPath}/`)) {
              changed = true;
              lineHits++;
              const trailingSlash = dirRaw.trim().endsWith('/') ? '/' : '';
              const mappedDir = `${newFolderPath}${normDir.slice(oldFolderPath.length)}`;
              return `{${mappedDir}${trailingSlash}}`;
            }
            return dirFull;
          });
          return changed ? `${prefix}${nextBody}${suffix}` : fullMatch;
        }
      );
    }

    if (lineHits > 0) {
      totalCount += lineHits;
      matchedLines.push(index + 1);
      return `${nextCode}${comment}`;
    }
    return line;
  });

  return {
    nextContent: totalCount > 0 ? updatedLines.join('\n') : content,
    count: totalCount,
    lines: matchedLines,
  };
}

/**
 * Quét trước toàn bộ dự án để hiển thị cho người dùng biết có bao nhiêu tham chiếu
 * sẽ được tự động cập nhật khi đổi tên hoặc di chuyển tệp / thư mục.
 */
export function previewProjectReferenceUpdates(
  files: ProjectFileRecord[],
  oldPath: string,
  newPath: string,
  kind: 'file' | 'folder'
): ReferencePreviewResult {
  const normOld = normalizePath(oldPath);
  const normNew = normalizePath(newPath);
  if (!normOld || !normNew || normOld === normNew) {
    return {totalMatches: 0, files: []};
  }

  const rewrite = rewriteProjectReferences(files, normOld, normNew, kind);
  return {
    totalMatches: rewrite.totalReplacements,
    files: rewrite.updatedFiles.map((item) => ({
      filePath: item.filePath,
      count: item.count,
      lines: item.lines,
    })),
  };
}

/**
 * Quét và viết lại đồng bộ mọi tham chiếu LaTeX trong dự án khi đổi tên / di chuyển tệp hoặc thư mục.
 */
export function rewriteProjectReferences(
  files: ProjectFileRecord[],
  oldPath: string,
  newPath: string,
  kind: 'file' | 'folder'
): ReferenceRewriteResult {
  const normOld = normalizePath(oldPath);
  const normNew = normalizePath(newPath);
  const mappings = buildPathMappings(files, normOld, normNew, kind);
  if (mappings.length === 0) {
    return {totalReplacements: 0, updatedFiles: []};
  }

  const oldFolderPath = kind === 'folder' ? normOld : null;
  const newFolderPath = kind === 'folder' ? normNew : null;

  const updatedFiles: ReferenceRewriteResult['updatedFiles'] = [];
  let totalReplacements = 0;

  for (const file of files) {
    if (!isReferenceScannableFile(file)) continue;
    const res = rewriteSingleFileContent(
      file.content ?? '',
      mappings,
      oldFolderPath,
      newFolderPath
    );
    if (res.count > 0) {
      totalReplacements += res.count;
      updatedFiles.push({
        filePath: file.path,
        nextContent: res.nextContent,
        count: res.count,
        lines: res.lines,
      });
    }
  }

  return {totalReplacements, updatedFiles};
}
