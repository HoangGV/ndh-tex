import {
  createFolderOnDisk,
  isDirectoryPickerSupported,
  readProjectFromDirectoryHandle,
  verifyReadWritePermission,
  writeBinaryFileToDisk,
  writeTextFileToDisk,
  type FsDirectoryHandle,
  type FsFileHandle,
} from './fsAccess';
import {
  getProject,
  listProjectFiles,
  listProjects,
  loadPersistedHandle,
  replaceAllProjectFiles,
  savePersistedHandle,
  saveProject,
} from './projectDb';
import type {ProjectFileRecord, ProjectRecord} from './types';

const BACKUP_HANDLE_KEY = 'local-backup-dir';
const BACKUP_PREFS_KEY = 'ndh-tex-local-backup-prefs-v1';
const META_FILENAME = '.ndhtex-project.json';

export interface LocalBackupPrefs {
  autoBackupEnabled: boolean;
  folderName: string | null;
  lastBackupAt: number | null;
  lastProjectName: string | null;
}

export type BackupPermissionState = 'unsupported' | 'unconfigured' | 'granted' | 'prompt' | 'denied';

export interface BackedUpProjectEntry {
  folderName: string;
  projectId: string | null;
  name: string;
  mainFile: string;
  backedUpAt: number | null;
  fileCount: number;
}

interface ProjectBackupMeta {
  schemaVersion: 1;
  projectId: string;
  name: string;
  mainFile: string;
  docType?: ProjectRecord['docType'];
  subject?: ProjectRecord['subject'];
  backedUpAt: number;
}

interface WindowWithPicker extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: string;
  }) => Promise<FsDirectoryHandle>;
}

const DEFAULT_PREFS: LocalBackupPrefs = {
  autoBackupEnabled: true,
  folderName: null,
  lastBackupAt: null,
  lastProjectName: null,
};

export function loadLocalBackupPrefs(): LocalBackupPrefs {
  try {
    const raw = localStorage.getItem(BACKUP_PREFS_KEY);
    if (!raw) return {...DEFAULT_PREFS};
    const parsed = JSON.parse(raw) as Partial<LocalBackupPrefs>;
    return {
      autoBackupEnabled:
        typeof parsed.autoBackupEnabled === 'boolean' ? parsed.autoBackupEnabled : true,
      folderName: typeof parsed.folderName === 'string' ? parsed.folderName : null,
      lastBackupAt: typeof parsed.lastBackupAt === 'number' ? parsed.lastBackupAt : null,
      lastProjectName:
        typeof parsed.lastProjectName === 'string' ? parsed.lastProjectName : null,
    };
  } catch {
    return {...DEFAULT_PREFS};
  }
}

export function saveLocalBackupPrefs(patch: Partial<LocalBackupPrefs>): LocalBackupPrefs {
  const next = {...loadLocalBackupPrefs(), ...patch};
  try {
    localStorage.setItem(BACKUP_PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function isLocalFolderBackupSupported(): boolean {
  return isDirectoryPickerSupported();
}

export async function loadBackupDirHandle(): Promise<FsDirectoryHandle | null> {
  if (!isDirectoryPickerSupported()) return null;
  return await loadPersistedHandle<FsDirectoryHandle>(BACKUP_HANDLE_KEY);
}

/**
 * Kiểm tra quyền ghi hiện tại hoàn toàn im lặng (KHÔNG bật hộp thoại trình duyệt).
 */
export async function checkBackupPermissionSilently(
  handle: FsDirectoryHandle | null
): Promise<BackupPermissionState> {
  if (!isDirectoryPickerSupported()) return 'unsupported';
  if (!handle) return 'unconfigured';
  try {
    if (handle.queryPermission) {
      const state = await handle.queryPermission({mode: 'readwrite'});
      return state;
    }
    return 'granted';
  } catch {
    return 'prompt';
  }
}

export async function requestBackupPermission(
  handle: FsDirectoryHandle
): Promise<boolean> {
  return await verifyReadWritePermission(handle);
}

export async function pickBackupDirectory(): Promise<FsDirectoryHandle | null> {
  const win = window as WindowWithPicker;
  if (!win.showDirectoryPicker) {
    throw new Error(
      'Trình duyệt hiện tại không hỗ trợ ghi trực tiếp thư mục (hãy dùng Chrome hoặc Edge, hoặc dùng tính năng Xuất tệp sao lưu .json).'
    );
  }
  try {
    const handle = await win.showDirectoryPicker({
      id: 'ndh-tex-backup',
      mode: 'readwrite',
    });
    await savePersistedHandle(BACKUP_HANDLE_KEY, handle);
    saveLocalBackupPrefs({folderName: handle.name});
    return handle;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    throw err;
  }
}

export async function disconnectBackupDirectory(): Promise<void> {
  await savePersistedHandle(BACKUP_HANDLE_KEY, null);
  saveLocalBackupPrefs({
    folderName: null,
    autoBackupEnabled: false,
  });
}

function sanitizeFolderSegment(name: string, id: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const shortId = id.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'proj';
  return `${normalized || 'du-an'}-${shortId}`;
}

/**
 * Sao lưu 1 dự án thành thư mục thật (không nén ZIP) trong thư mục sao lưu trên máy tính.
 */
export async function backupProjectToDirectory(
  rootHandle: FsDirectoryHandle,
  project: ProjectRecord,
  files: ProjectFileRecord[]
): Promise<{folderName: string; fileCount: number; backedUpAt: number}> {
  const folderName = sanitizeFolderSegment(project.name, project.id);
  const projectDir = await rootHandle.getDirectoryHandle(folderName, {create: true});
  const handleCache = new Map<string, FsFileHandle>();
  let writtenFiles = 0;

  // Tạo các thư mục con trước
  for (const entry of files) {
    if (entry.kind === 'folder') {
      await createFolderOnDisk(projectDir, entry.path);
    }
  }

  // Ghi toàn bộ tệp văn bản & nhị phân
  for (const entry of files) {
    if (entry.kind !== 'file') continue;
    if (entry.isBinary && entry.binary) {
      await writeBinaryFileToDisk(projectDir, handleCache, entry.path, entry.binary);
      writtenFiles += 1;
    } else {
      await writeTextFileToDisk({
        dirHandle: projectDir,
        singleFileHandle: null,
        fileHandles: handleCache,
        path: entry.path,
        content: entry.content ?? '',
        forceOverwrite: true,
      });
      writtenFiles += 1;
    }
  }

  const backedUpAt = Date.now();
  const meta: ProjectBackupMeta = {
    schemaVersion: 1,
    projectId: project.id,
    name: project.name,
    mainFile: project.mainFile,
    docType: project.docType,
    subject: project.subject,
    backedUpAt,
  };

  await writeTextFileToDisk({
    dirHandle: projectDir,
    singleFileHandle: null,
    fileHandles: handleCache,
    path: META_FILENAME,
    content: JSON.stringify(meta, null, 2),
    forceOverwrite: true,
  });

  saveLocalBackupPrefs({
    folderName: rootHandle.name,
    lastBackupAt: backedUpAt,
    lastProjectName: project.name,
  });

  return {folderName, fileCount: writtenFiles, backedUpAt};
}

/**
 * Sao lưu toàn bộ các dự án trong IndexedDB thành các thư mục con riêng biệt.
 */
export async function backupAllProjectsToDirectory(
  rootHandle: FsDirectoryHandle
): Promise<{projectCount: number; totalFiles: number; backedUpAt: number}> {
  const projects = await listProjects();
  let totalFiles = 0;
  let lastTime = Date.now();

  for (const project of projects) {
    const files = await listProjectFiles(project.id);
    if (files.length === 0) continue;
    const res = await backupProjectToDirectory(rootHandle, project, files);
    totalFiles += res.fileCount;
    lastTime = res.backedUpAt;
  }

  saveLocalBackupPrefs({
    folderName: rootHandle.name,
    lastBackupAt: lastTime,
    lastProjectName: `${projects.length} dự án`,
  });

  return {projectCount: projects.length, totalFiles, backedUpAt: lastTime};
}

/**
 * Liệt kê tất cả thư mục dự án đã sao lưu trong thư mục máy tính đã chọn.
 */
export async function listBackedUpProjects(
  rootHandle: FsDirectoryHandle
): Promise<BackedUpProjectEntry[]> {
  const entries: BackedUpProjectEntry[] = [];

  for await (const entry of rootHandle.values()) {
    if (entry.kind !== 'directory') continue;
    if (entry.name.startsWith('.')) continue;

    let meta: ProjectBackupMeta | null = null;
    try {
      const metaHandle = await entry.getFileHandle(META_FILENAME, {create: false});
      const file = await metaHandle.getFile();
      meta = JSON.parse(await file.text()) as ProjectBackupMeta;
    } catch {
      meta = null;
    }

    let fileCount = 0;
    let hasTex = false;
    try {
      for await (const child of entry.values()) {
        if (child.name === META_FILENAME) continue;
        fileCount += 1;
        if (child.kind === 'file' && child.name.toLowerCase().endsWith('.tex')) {
          hasTex = true;
        }
      }
    } catch {
      // ignore unreadable subfolder
    }

    if (!meta && !hasTex) continue;

    entries.push({
      folderName: entry.name,
      projectId: meta?.projectId ?? null,
      name: meta?.name ?? entry.name,
      mainFile: meta?.mainFile ?? 'main.tex',
      backedUpAt: meta?.backedUpAt ?? null,
      fileCount,
    });
  }

  return entries.sort((a, b) => (b.backedUpAt ?? 0) - (a.backedUpAt ?? 0));
}

/**
 * Khôi phục trực tiếp 1 thư mục dự án từ máy tính vào NDH τex (không cần giải nén).
 */
export async function restoreProjectFromBackupFolder(
  rootHandle: FsDirectoryHandle,
  folderName: string,
  mode: 'overwrite-or-create' | 'as-copy' = 'overwrite-or-create'
): Promise<ProjectRecord> {
  const subDir = await rootHandle.getDirectoryHandle(folderName, {create: false});
  const readRes = await readProjectFromDirectoryHandle(subDir);

  let meta: ProjectBackupMeta | null = null;
  const metaFile = readRes.files.find((f) => f.path === META_FILENAME && f.kind === 'file');
  if (metaFile && !metaFile.isBinary && metaFile.content) {
    try {
      meta = JSON.parse(metaFile.content) as ProjectBackupMeta;
    } catch {
      meta = null;
    }
  }

  const cleanFiles = readRes.files.filter((f) => f.path !== META_FILENAME);
  const now = Date.now();

  let targetId =
    mode === 'overwrite-or-create' && meta?.projectId
      ? meta.projectId
      : `project-restore-${now}-${Math.random().toString(36).slice(2, 6)}`;

  const existing =
    mode === 'overwrite-or-create' && meta?.projectId
      ? await getProject(meta.projectId)
      : null;

  if (mode === 'as-copy') {
    targetId = `project-restore-${now}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const record: ProjectRecord = {
    id: targetId,
    name:
      mode === 'as-copy'
        ? `${meta?.name ?? readRes.name} (khôi phục)`
        : meta?.name ?? existing?.name ?? readRes.name,
    mainFile: meta?.mainFile ?? readRes.detectedMainFile,
    sourceType: 'indexeddb',
    docType: meta?.docType ?? existing?.docType,
    subject: meta?.subject ?? existing?.subject,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await saveProject(record);
  await replaceAllProjectFiles(record.id, cleanFiles);
  return record;
}

// ============================================================================
// Universal JSON Snapshot Fallback (Firefox / Safari / di chuyển máy khác)
// ============================================================================

interface JsonBackupFile {
  path: string;
  kind: 'file' | 'folder';
  isBinary?: boolean;
  content?: string;
  binaryBase64?: string;
  updatedAt: number;
}

interface JsonBackupBundle {
  app: 'ndh-tex';
  schemaVersion: 1;
  exportedAt: number;
  projects: Array<{
    project: ProjectRecord;
    files: JsonBackupFile[];
  }>;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function exportProjectsBackupJson(onlyProjectId?: string): Promise<number> {
  const allProjects = await listProjects();
  const selected = onlyProjectId
    ? allProjects.filter((p) => p.id === onlyProjectId)
    : allProjects;

  const bundle: JsonBackupBundle = {
    app: 'ndh-tex',
    schemaVersion: 1,
    exportedAt: Date.now(),
    projects: [],
  };

  for (const project of selected) {
    const files = await listProjectFiles(project.id);
    bundle.projects.push({
      project,
      files: files.map((f) => ({
        path: f.path,
        kind: f.kind,
        isBinary: f.isBinary,
        content: f.isBinary ? undefined : f.content,
        binaryBase64: f.isBinary && f.binary ? uint8ToBase64(f.binary) : undefined,
        updatedAt: f.updatedAt,
      })),
    });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = onlyProjectId
    ? `ndh-tex-${sanitizeFolderSegment(selected[0]?.name || 'du-an', onlyProjectId)}-${stamp}.ndhtex-backup.json`
    : `ndh-tex-all-projects-${stamp}.ndhtex-backup.json`;
  a.click();
  URL.revokeObjectURL(url);

  return bundle.projects.length;
}

export async function importProjectsBackupJson(file: File): Promise<ProjectRecord[]> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<JsonBackupBundle>;
  if (parsed.app !== 'ndh-tex' || !Array.isArray(parsed.projects)) {
    throw new Error('Tệp không phải định dạng sao lưu hợp lệ của NDH τex (.ndhtex-backup.json).');
  }

  const restored: ProjectRecord[] = [];
  for (const item of parsed.projects) {
    if (!item?.project || !Array.isArray(item.files)) continue;
    const now = Date.now();
    const record: ProjectRecord = {
      ...item.project,
      sourceType: 'indexeddb',
      updatedAt: now,
    };
    const files: ProjectFileRecord[] = item.files.map((f) => ({
      path: f.path,
      kind: f.kind,
      isBinary: f.isBinary,
      content: f.isBinary ? undefined : f.content ?? '',
      binary: f.isBinary && f.binaryBase64 ? base64ToUint8(f.binaryBase64) : undefined,
      updatedAt: f.updatedAt || now,
    }));
    await saveProject(record);
    await replaceAllProjectFiles(record.id, files);
    restored.push(record);
  }
  return restored;
}
