import {STAGE1_SAMPLES} from '../data/stage1Samples';
import {buildDocumentMainTex} from '../templates/documentFrames';
import {createDefaultAppearanceConfig} from '../templates/ndhtexCatalog';
import {loadNdhtexStyContent} from '../templates/ndhtexLoader';
import {isDescendantOrSame, normalizePath} from './fileTreeUtils';
import type {
  ProjectFileRecord,
  ProjectRecord,
  WorkspaceSessionState,
} from './types';

const DB_NAME = 'ndh-tex-workspace-v1';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_FILES = 'files';
const STORE_SESSION = 'session';

interface StoredFileRow extends ProjectFileRecord {
  projectId: string;
}

function openWorkspaceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB để lưu dự án.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        const store = db.createObjectStore(STORE_FILES, {keyPath: ['projectId', 'path']});
        store.createIndex('byProject', 'projectId', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_SESSION)) {
        db.createObjectStore(STORE_SESSION, {keyPath: 'key'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở cơ sở dữ liệu IndexedDB.'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openWorkspaceDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const req = fn(tx.objectStore(storeName));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function listProjects(): Promise<ProjectRecord[]> {
  const all = await withStore<ProjectRecord[]>(STORE_PROJECTS, 'readonly', (s) => s.getAll());
  return (all || []).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(projectId: string): Promise<ProjectRecord | null> {
  const item = await withStore<ProjectRecord | undefined>(STORE_PROJECTS, 'readonly', (s) =>
    s.get(projectId)
  );
  return item ?? null;
}

export async function saveProject(project: ProjectRecord): Promise<void> {
  await withStore(STORE_PROJECTS, 'readwrite', (s) => s.put(project));
}

export async function deleteProject(projectId: string): Promise<void> {
  const db = await openWorkspaceDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_PROJECTS, STORE_FILES], 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(projectId);
      const fileStore = tx.objectStore(STORE_FILES);
      const index = fileStore.index('byProject');
      const cursorReq = index.openKeyCursor(IDBKeyRange.only(projectId));
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor) return;
        fileStore.delete(cursor.primaryKey);
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function listProjectFiles(projectId: string): Promise<ProjectFileRecord[]> {
  const db = await openWorkspaceDb();
  try {
    return await new Promise<ProjectFileRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const idx = tx.objectStore(STORE_FILES).index('byProject');
      const req = idx.getAll(IDBKeyRange.only(projectId));
      req.onsuccess = () => {
        const rows = (req.result as StoredFileRow[]) || [];
        resolve(
          rows.map(({projectId: _pid, ...rest}) => ({
            ...rest,
            path: normalizePath(rest.path),
          }))
        );
      };
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function putProjectFile(projectId: string, file: ProjectFileRecord): Promise<void> {
  const row: StoredFileRow = {
    ...file,
    path: normalizePath(file.path),
    projectId,
  };
  await withStore(STORE_FILES, 'readwrite', (s) => s.put(row));
}

export async function replaceAllProjectFiles(
  projectId: string,
  files: ProjectFileRecord[]
): Promise<void> {
  const db = await openWorkspaceDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      const store = tx.objectStore(STORE_FILES);
      const idx = store.index('byProject');
      const clearReq = idx.openKeyCursor(IDBKeyRange.only(projectId));
      clearReq.onsuccess = () => {
        const cursor = clearReq.result;
        if (cursor) {
          store.delete(cursor.primaryKey);
          cursor.continue();
        } else {
          for (const file of files) {
            const row: StoredFileRow = {
              ...file,
              path: normalizePath(file.path),
              projectId,
            };
            store.put(row);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteProjectEntry(
  projectId: string,
  entryPath: string,
  kind: 'file' | 'folder'
): Promise<void> {
  const norm = normalizePath(entryPath);
  if (kind === 'file') {
    await withStore(STORE_FILES, 'readwrite', (s) => s.delete([projectId, norm]));
    return;
  }

  const db = await openWorkspaceDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      const store = tx.objectStore(STORE_FILES);
      const idx = store.index('byProject');
      const req = idx.openCursor(IDBKeyRange.only(projectId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        const row = cursor.value as StoredFileRow;
        if (isDescendantOrSame(row.path, norm)) {
          cursor.delete();
        }
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function loadWorkspaceSession(): Promise<WorkspaceSessionState | null> {
  const row = await withStore<{key: string; value: WorkspaceSessionState} | undefined>(
    STORE_SESSION,
    'readonly',
    (s) => s.get('workspace')
  );
  return row?.value ?? null;
}

export async function saveWorkspaceSession(session: WorkspaceSessionState): Promise<void> {
  await withStore(STORE_SESSION, 'readwrite', (s) =>
    s.put({key: 'workspace', value: session})
  );
}

export async function savePersistedHandle(key: string, handle: unknown): Promise<void> {
  try {
    await withStore(STORE_SESSION, 'readwrite', (s) =>
      s.put({key: `handle:${key}`, value: handle})
    );
  } catch {
    // Một số trình duyệt không cho lưu FileSystemHandle vào IndexedDB
  }
}

export async function loadPersistedHandle<T>(key: string): Promise<T | null> {
  try {
    const row = await withStore<{key: string; value: T} | undefined>(
      STORE_SESSION,
      'readonly',
      (s) => s.get(`handle:${key}`)
    );
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function renameProjectInDb(
  projectId: string,
  newName: string
): Promise<ProjectRecord | null> {
  const existing = await getProject(projectId);
  if (!existing) return null;
  const trimmed = newName.trim();
  if (!trimmed) return existing;
  const updated: ProjectRecord = {
    ...existing,
    name: trimmed,
    updatedAt: Date.now(),
  };
  await saveProject(updated);
  return updated;
}

export async function duplicateProjectInDb(projectId: string): Promise<ProjectRecord | null> {
  const existing = await getProject(projectId);
  if (!existing) return null;
  const files = await listProjectFiles(projectId);
  const now = Date.now();
  const copyProject: ProjectRecord = {
    ...existing,
    id: `project-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${existing.name} (bản sao)`,
    sourceType: 'indexeddb',
    createdAt: now,
    updatedAt: now,
  };
  const copyFiles: ProjectFileRecord[] = files.map((f) => ({
    ...f,
    binary: f.binary ? new Uint8Array(f.binary) : undefined,
    diskLastModified: undefined,
    updatedAt: now,
  }));
  await saveProject(copyProject);
  await replaceAllProjectFiles(copyProject.id, copyFiles);
  return copyProject;
}

const DEFAULT_BIB = String.raw`@book{vatli12_kntt,
  author    = {Vũ Văn Hùng and cộng sự},
  title     = {Vật lí 12 — Bộ sách Kết nối tri thức với cuộc sống},
  publisher = {Nhà xuất bản Giáo dục Việt Nam},
  year      = {2024}
}
`;

export function createDefaultSession(projectId: string, mainFile: string): WorkspaceSessionState {
  return {
    activeProjectId: projectId,
    openTabs: [mainFile],
    activeTab: mainFile,
    cursors: {},
    expandedFolders: ['images'],
    sidebarOpen: true,
    sidebarTab: 'files',
    editorSplitRatio: 0.5,
    editorFontSize: 13,
    editorSurfaceTint: 'paper',
    engine: 'xelatex',
    autoCompile: true,
    autoCompileDelayMs: 1500,
    syncScrollEnabled: true,
  };
}

/**
 * Đảm bảo luôn có sẵn một dự án mặc định (Đề thi Vật lí kèm ndhtex.sty) trong IndexedDB ở lần đầu truy cập.
 */
export async function ensureInitialWorkspace(): Promise<{
  project: ProjectRecord;
  files: ProjectFileRecord[];
  session: WorkspaceSessionState;
}> {
  const existingSession = await loadWorkspaceSession();
  const projects = await listProjects();

  if (existingSession) {
    const active = projects.find((p) => p.id === existingSession.activeProjectId);
    if (active) {
      const files = await listProjectFiles(active.id);
      if (files.length > 0) {
        const mergedSession: WorkspaceSessionState = {
          ...createDefaultSession(active.id, active.mainFile),
          ...existingSession,
        };
        return {project: active, files, session: mergedSession};
      }
    }
  }

  if (projects.length > 0) {
    const first = projects[0];
    const files = await listProjectFiles(first.id);
    if (files.length > 0) {
      const session = createDefaultSession(first.id, first.mainFile);
      await saveWorkspaceSession(session);
      return {project: first, files, session};
    }
  }

  const now = Date.now();
  const defaultConfig = createDefaultAppearanceConfig('dethi');
  let mainContent: string;
  let ndhtexContent: string | null = null;
  try {
    [mainContent, ndhtexContent] = await Promise.all([
      buildDocumentMainTex({docType: 'dethi', subject: 'vatli', config: defaultConfig}),
      loadNdhtexStyContent().catch(() => null),
    ]);
  } catch {
    mainContent = STAGE1_SAMPLES[0].code;
  }

  const project: ProjectRecord = {
    id: 'project-default-physics',
    name: 'Đề thi Vật lí 12',
    mainFile: 'main.tex',
    sourceType: 'indexeddb',
    docType: 'dethi',
    subject: 'vatli',
    createdAt: now,
    updatedAt: now,
  };

  const files: ProjectFileRecord[] = [
    {
      path: 'main.tex',
      kind: 'file',
      isBinary: false,
      content: mainContent,
      updatedAt: now,
    },
    ...(ndhtexContent
      ? [
          {
            path: 'ndhtex.sty',
            kind: 'file' as const,
            isBinary: false,
            content: ndhtexContent,
            updatedAt: now,
          },
        ]
      : []),
    {
      path: 'images',
      kind: 'folder',
      updatedAt: now,
    },
    {
      path: 'tai-lieu.bib',
      kind: 'file',
      isBinary: false,
      content: DEFAULT_BIB,
      updatedAt: now,
    },
  ];

  await saveProject(project);
  await replaceAllProjectFiles(project.id, files);
  const session = createDefaultSession(project.id, project.mainFile);
  await saveWorkspaceSession(session);

  return {project, files, session};
}
