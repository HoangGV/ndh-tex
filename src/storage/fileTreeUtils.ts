import type {FileTreeNode, ProjectFileRecord} from './types';

export function normalizePath(raw: string): string {
  const cleaned = raw
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .replace(/\/{2,}/g, '/');
  return cleaned;
}

export function getBaseName(path: string): string {
  const norm = normalizePath(path);
  const idx = norm.lastIndexOf('/');
  return idx === -1 ? norm : norm.slice(idx + 1);
}

export function getParentDir(path: string): string {
  const norm = normalizePath(path);
  const idx = norm.lastIndexOf('/');
  return idx === -1 ? '' : norm.slice(0, idx);
}

export function joinPath(dir: string, name: string): string {
  const d = normalizePath(dir);
  const n = normalizePath(name);
  if (!d) return n;
  if (!n) return d;
  return `${d}/${n}`;
}

export function validateEntryName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Tên không được để trống.';
  if (trimmed === '.' || trimmed === '..') return 'Tên không hợp lệ.';
  if (/[<>:"|?*\\/]/.test(trimmed)) {
    return 'Tên không được chứa các kí tự / \\ : * ? " < > |.';
  }
  return null;
}

export function isBinaryExtension(path: string): boolean {
  const lower = path.toLowerCase();
  return /\.(png|jpe?g|gif|webp|bmp|ico|pdf|eps|ttf|otf|woff2?|zip|gz)$/.test(lower);
}

export function isTextEditableFile(file: ProjectFileRecord): boolean {
  if (file.kind === 'folder') return false;
  if (file.isBinary) return false;
  return !isBinaryExtension(file.path);
}

export function isDescendantOrSame(candidatePath: string, folderPath: string): boolean {
  const c = normalizePath(candidatePath);
  const f = normalizePath(folderPath);
  if (!f) return true;
  return c === f || c.startsWith(`${f}/`);
}

/**
 * Sinh tên không trùng khi nhân bản tệp hoặc thư mục trong cùng thư mục cha.
 */
export function buildDuplicatePath(
  sourcePath: string,
  kind: 'file' | 'folder',
  existingPaths: Set<string>
): string {
  const dir = getParentDir(sourcePath);
  const base = getBaseName(sourcePath);

  let stem = base;
  let ext = '';
  if (kind === 'file') {
    const dot = base.lastIndexOf('.');
    if (dot > 0) {
      stem = base.slice(0, dot);
      ext = base.slice(dot);
    }
  }

  let index = 1;
  while (true) {
    const suffix = index === 1 ? '-ban-sao' : `-ban-sao-${index}`;
    const candidate = joinPath(dir, `${stem}${suffix}${ext}`);
    if (!existingPaths.has(candidate)) {
      return candidate;
    }
    index++;
  }
}

/**
 * Dựng cây thư mục phân cấp từ danh sách phẳng ProjectFileRecord.
 * Sắp xếp: thư mục trước (theo bảng chữ cái tiếng Việt), sau đó mainFile rồi các tệp khác.
 */
export function buildFileTree(files: ProjectFileRecord[], mainFile: string): FileTreeNode[] {
  const rootChildren: FileTreeNode[] = [];
  const folderMap = new Map<string, FileTreeNode>();

  const ensureFolder = (folderPath: string): FileTreeNode => {
    const norm = normalizePath(folderPath);
    const existing = folderMap.get(norm);
    if (existing) return existing;

    const parentPath = getParentDir(norm);
    const node: FileTreeNode = {
      name: getBaseName(norm),
      path: norm,
      kind: 'folder',
      children: [],
    };
    folderMap.set(norm, node);

    if (!parentPath) {
      rootChildren.push(node);
    } else {
      const parent = ensureFolder(parentPath);
      parent.children.push(node);
    }
    return node;
  };

  // Tạo tất cả thư mục trước
  for (const item of files) {
    const norm = normalizePath(item.path);
    if (!norm) continue;
    if (item.kind === 'folder') {
      ensureFolder(norm);
    }
  }

  // Gắn các tệp vào thư mục cha tương ứng
  for (const item of files) {
    const norm = normalizePath(item.path);
    if (!norm || item.kind === 'folder') continue;
    const parentPath = getParentDir(norm);
    const node: FileTreeNode = {
      name: getBaseName(norm),
      path: norm,
      kind: 'file',
      isBinary: item.isBinary,
      children: [],
    };
    if (!parentPath) {
      rootChildren.push(node);
    } else {
      const parent = ensureFolder(parentPath);
      parent.children.push(node);
    }
  }

  const sortNodes = (nodes: FileTreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
      if (a.path === mainFile) return -1;
      if (b.path === mainFile) return 1;
      return a.name.localeCompare(b.name, 'vi');
    });
    for (const n of nodes) {
      if (n.kind === 'folder') sortNodes(n.children);
    }
  };

  sortNodes(rootChildren);
  return rootChildren;
}

export function listAllFolderPaths(files: ProjectFileRecord[]): string[] {
  const folders = new Set<string>(['']);
  for (const f of files) {
    if (f.kind === 'folder') {
      folders.add(normalizePath(f.path));
    } else {
      let parent = getParentDir(f.path);
      while (parent) {
        folders.add(parent);
        parent = getParentDir(parent);
      }
    }
  }
  return Array.from(folders).sort((a, b) => a.localeCompare(b, 'vi'));
}
