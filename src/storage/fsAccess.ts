import {getBaseName, getParentDir, isBinaryExtension, normalizePath} from './fileTreeUtils';
import type {ProjectFileRecord} from './types';

export interface FsWritable {
  write(data: string | Uint8Array | Blob): Promise<void>;
  close(): Promise<void>;
}

export interface FsFileHandle {
  readonly kind: 'file';
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
  queryPermission?(opts?: {mode?: 'read' | 'readwrite'}): Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?(opts?: {mode?: 'read' | 'readwrite'}): Promise<'granted' | 'denied' | 'prompt'>;
}

export interface FsDirectoryHandle {
  readonly kind: 'directory';
  readonly name: string;
  values(): AsyncIterable<FsFileHandle | FsDirectoryHandle>;
  getDirectoryHandle(name: string, options?: {create?: boolean}): Promise<FsDirectoryHandle>;
  getFileHandle(name: string, options?: {create?: boolean}): Promise<FsFileHandle>;
  removeEntry(name: string, options?: {recursive?: boolean}): Promise<void>;
  queryPermission?(opts?: {mode?: 'read' | 'readwrite'}): Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?(opts?: {mode?: 'read' | 'readwrite'}): Promise<'granted' | 'denied' | 'prompt'>;
}

interface WindowWithFsAccess extends Window {
  showDirectoryPicker?: (options?: {mode?: 'read' | 'readwrite'}) => Promise<FsDirectoryHandle>;
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: Array<{description?: string; accept: Record<string, string[]>}>;
  }) => Promise<FsFileHandle[]>;
}

const IGNORED_ENTRIES = new Set([
  '.git',
  'node_modules',
  '.DS_Store',
  'Thumbs.db',
  '__MACOSX',
]);

const MAX_READ_BYTES = 15 * 1024 * 1024;
const LAST_MODIFIED_TOLERANCE_MS = 1500;

export function isDirectoryPickerSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as WindowWithFsAccess).showDirectoryPicker === 'function';
}

export function isFilePickerSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as WindowWithFsAccess).showOpenFilePicker === 'function';
}

export async function verifyReadWritePermission(
  handle: FsDirectoryHandle | FsFileHandle
): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const current = await handle.queryPermission({mode: 'readwrite'});
      if (current === 'granted') return true;
    }
    if (handle.requestPermission) {
      const requested = await handle.requestPermission({mode: 'readwrite'});
      return requested === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}

export interface DirectoryReadResult {
  dirHandle: FsDirectoryHandle;
  name: string;
  files: ProjectFileRecord[];
  fileHandles: Map<string, FsFileHandle>;
  detectedMainFile: string;
}

async function readDirectoryRecursive(
  dirHandle: FsDirectoryHandle,
  prefix: string,
  outFiles: ProjectFileRecord[],
  outHandles: Map<string, FsFileHandle>
): Promise<void> {
  for await (const entry of dirHandle.values()) {
    if (IGNORED_ENTRIES.has(entry.name)) continue;
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;

    if (entry.kind === 'directory') {
      outFiles.push({
        path: relPath,
        kind: 'folder',
        updatedAt: Date.now(),
      });
      await readDirectoryRecursive(entry, relPath, outFiles, outHandles);
    } else if (entry.kind === 'file') {
      const file = await entry.getFile();
      if (file.size > MAX_READ_BYTES) continue;
      outHandles.set(relPath, entry);

      const binary = isBinaryExtension(relPath);
      if (binary) {
        const buf = new Uint8Array(await file.arrayBuffer());
        outFiles.push({
          path: relPath,
          kind: 'file',
          isBinary: true,
          binary: buf,
          updatedAt: file.lastModified || Date.now(),
          diskLastModified: file.lastModified,
        });
      } else {
        const text = await file.text();
        outFiles.push({
          path: relPath,
          kind: 'file',
          isBinary: false,
          content: text,
          updatedAt: file.lastModified || Date.now(),
          diskLastModified: file.lastModified,
        });
      }
    }
  }
}

export function detectMainTexFile(files: ProjectFileRecord[]): string {
  const texFiles = files.filter(
    (f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex')
  );
  const exactMain = texFiles.find((f) => f.path.toLowerCase() === 'main.tex');
  if (exactMain) return exactMain.path;

  const docClassFile = texFiles.find((f) => (f.content || '').includes('\\documentclass'));
  if (docClassFile) return docClassFile.path;

  if (texFiles.length > 0) return texFiles[0].path;
  return 'main.tex';
}

export async function openDirectoryProject(): Promise<DirectoryReadResult | null> {
  const win = window as WindowWithFsAccess;
  if (!win.showDirectoryPicker) {
    throw new Error('Trình duyệt hiện tại không hỗ trợ File System Access API để mở thư mục trực tiếp.');
  }

  let dirHandle: FsDirectoryHandle;
  try {
    dirHandle = await win.showDirectoryPicker({mode: 'readwrite'});
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    throw err;
  }

  return await readProjectFromDirectoryHandle(dirHandle);
}

export async function readProjectFromDirectoryHandle(
  dirHandle: FsDirectoryHandle
): Promise<DirectoryReadResult> {
  const files: ProjectFileRecord[] = [];
  const fileHandles = new Map<string, FsFileHandle>();
  await readDirectoryRecursive(dirHandle, '', files, fileHandles);

  const detectedMainFile = detectMainTexFile(files);
  return {
    dirHandle,
    name: dirHandle.name || 'Thư mục dự án',
    files,
    fileHandles,
    detectedMainFile,
  };
}

export async function openSingleTexFileHandle(): Promise<{
  fileHandle: FsFileHandle;
  record: ProjectFileRecord;
} | null> {
  const win = window as WindowWithFsAccess;
  if (!win.showOpenFilePicker) return null;

  let handles: FsFileHandle[];
  try {
    handles = await win.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: 'Tệp LaTeX (.tex)',
          accept: {'text/plain': ['.tex', '.sty', '.cls', '.bib']},
        },
      ],
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    throw err;
  }

  const fileHandle = handles[0];
  if (!fileHandle) return null;
  const file = await fileHandle.getFile();
  const content = await file.text();
  return {
    fileHandle,
    record: {
      path: normalizePath(file.name),
      kind: 'file',
      isBinary: false,
      content,
      updatedAt: file.lastModified || Date.now(),
      diskLastModified: file.lastModified,
    },
  };
}

async function resolveParentDirHandle(
  rootHandle: FsDirectoryHandle,
  relPath: string,
  create: boolean
): Promise<FsDirectoryHandle> {
  const parent = getParentDir(relPath);
  if (!parent) return rootHandle;
  let current = rootHandle;
  for (const part of parent.split('/')) {
    if (!part) continue;
    current = await current.getDirectoryHandle(part, {create});
  }
  return current;
}

export type DiskWriteResult =
  | {status: 'written'; newLastModified: number; fileHandle: FsFileHandle}
  | {status: 'conflict'; diskLastModified: number; diskContent: string};

/**
 * Ghi tệp văn bản xuống đĩa, có kiểm tra xung đột nếu tệp bị phần mềm khác sửa bên ngoài.
 */
export async function writeTextFileToDisk(options: {
  dirHandle: FsDirectoryHandle | null;
  singleFileHandle: FsFileHandle | null;
  fileHandles: Map<string, FsFileHandle>;
  path: string;
  content: string;
  expectedLastModified?: number;
  forceOverwrite?: boolean;
}): Promise<DiskWriteResult | null> {
  const normPath = normalizePath(options.path);
  let targetHandle: FsFileHandle | null =
    options.fileHandles.get(normPath) ?? options.singleFileHandle;

  if (!targetHandle && options.dirHandle) {
    const parentHandle = await resolveParentDirHandle(options.dirHandle, normPath, true);
    targetHandle = await parentHandle.getFileHandle(getBaseName(normPath), {create: true});
    options.fileHandles.set(normPath, targetHandle);
  }

  if (!targetHandle) return null;

  // Kiểm tra xem tệp trên đĩa có bị chỉnh sửa bên ngoài sau lần đọc/ghi gần nhất không
  if (!options.forceOverwrite && options.expectedLastModified) {
    try {
      const existingFile = await targetHandle.getFile();
      if (
        existingFile.lastModified >
        options.expectedLastModified + LAST_MODIFIED_TOLERANCE_MS
      ) {
        const diskContent = await existingFile.text();
        if (diskContent !== options.content) {
          return {
            status: 'conflict',
            diskLastModified: existingFile.lastModified,
            diskContent,
          };
        }
      }
    } catch {
      // Nếu tệp mới tạo chưa có trên đĩa, tiếp tục ghi bình thường
    }
  }

  const writable = await targetHandle.createWritable();
  await writable.write(options.content);
  await writable.close();

  const updated = await targetHandle.getFile();
  return {
    status: 'written',
    newLastModified: updated.lastModified || Date.now(),
    fileHandle: targetHandle,
  };
}

export async function writeBinaryFileToDisk(
  dirHandle: FsDirectoryHandle,
  fileHandles: Map<string, FsFileHandle>,
  relPath: string,
  bytes: Uint8Array
): Promise<number> {
  const norm = normalizePath(relPath);
  const parentHandle = await resolveParentDirHandle(dirHandle, norm, true);
  const handle = await parentHandle.getFileHandle(getBaseName(norm), {create: true});
  const writable = await handle.createWritable();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  await writable.write(copy);
  await writable.close();
  fileHandles.set(norm, handle);
  const f = await handle.getFile();
  return f.lastModified || Date.now();
}

export async function createFolderOnDisk(
  dirHandle: FsDirectoryHandle,
  folderPath: string
): Promise<void> {
  const norm = normalizePath(folderPath);
  if (!norm) return;
  let current = dirHandle;
  for (const part of norm.split('/')) {
    if (!part) continue;
    current = await current.getDirectoryHandle(part, {create: true});
  }
}

export async function deleteEntryOnDisk(
  dirHandle: FsDirectoryHandle,
  relPath: string,
  recursive: boolean
): Promise<void> {
  const norm = normalizePath(relPath);
  const parentHandle = await resolveParentDirHandle(dirHandle, norm, false);
  await parentHandle.removeEntry(getBaseName(norm), {recursive});
}
