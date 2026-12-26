import {useCallback, useEffect, useRef, useState} from 'react';
import {
  buildDuplicatePath,
  getBaseName,
  getParentDir,
  isBinaryExtension,
  isDescendantOrSame,
  joinPath,
  normalizePath,
} from '../storage/fileTreeUtils';
import {
  createFolderOnDisk,
  deleteEntryOnDisk,
  isFilePickerSupported,
  openDirectoryProject,
  openSingleTexFileHandle,
  readProjectFromDirectoryHandle,
  verifyReadWritePermission,
  writeBinaryFileToDisk,
  writeTextFileToDisk,
  type FsDirectoryHandle,
  type FsFileHandle,
} from '../storage/fsAccess';
import {
  createDefaultSession,
  deleteProject,
  deleteProjectEntry,
  duplicateProjectInDb,
  ensureInitialWorkspace,
  getProject,
  listProjectFiles,
  listProjects,
  loadPersistedHandle,
  putProjectFile,
  renameProjectInDb,
  replaceAllProjectFiles,
  savePersistedHandle,
  saveProject,
  saveWorkspaceSession,
} from '../storage/projectDb';
import {rewriteProjectReferences} from '../storage/referenceUpdater';
import type {
  EditorCursorState,
  ExternalConflictState,
  ProjectFileRecord,
  ProjectRecord,
  WorkspaceSessionState,
} from '../storage/types';
import {buildDocumentMainTex} from '../templates/documentFrames';
import {
  createDefaultAppearanceConfig,
  type DocumentAppearanceConfig,
  type DocumentTypeId,
  type SubjectId,
} from '../templates/ndhtexCatalog';
import {loadNdhtexStyContent} from '../templates/ndhtexLoader';

export type SaveStatus = 'loading' | 'saving' | 'saved' | 'disk-synced' | 'error';

export interface RelocateEntryResult {
  error: string | null;
  totalReplacements: number;
  updatedFilesCount: number;
  updatedFilePaths: string[];
}

export function useWorkspace() {
  const [ready, setReady] = useState(false);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [files, setFiles] = useState<ProjectFileRecord[]>([]);
  const [session, setSession] = useState<WorkspaceSessionState | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('loading');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<ExternalConflictState | null>(null);
  const [diskPermissionNeeded, setDiskPermissionNeeded] = useState(false);

  const refreshProjectsList = useCallback(async () => {
    const all = await listProjects();
    setProjects(all);
  }, []);

  const dirHandleRef = useRef<FsDirectoryHandle | null>(null);
  const singleFileHandleRef = useRef<FsFileHandle | null>(null);
  const fileHandlesRef = useRef<Map<string, FsFileHandle>>(new Map());
  const pendingDiskHandleRef = useRef<FsDirectoryHandle | FsFileHandle | null>(null);

  const projectRef = useRef<ProjectRecord | null>(null);
  projectRef.current = project;
  const filesRef = useRef<ProjectFileRecord[]>([]);
  filesRef.current = files;
  const sessionRef = useRef<WorkspaceSessionState | null>(null);
  sessionRef.current = session;

  const contentSaveTimersRef = useRef<Map<string, number>>(new Map());
  const sessionSaveTimerRef = useRef<number | null>(null);

  // Khởi tạo & khôi phục phiên làm việc từ IndexedDB
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      try {
        const init = await ensureInitialWorkspace();
        if (cancelled) return;

        setProject(init.project);
        setFiles(init.files);
        setSession(init.session);
        setSaveStatus('saved');
        setReady(true);
        listProjects()
          .then((list) => {
            if (!cancelled) setProjects(list);
          })
          .catch(() => {});

        // Nếu dự án trước đó gắn với thư mục / tệp thật trên đĩa, thử khôi phục handle
        if (init.project.sourceType === 'fs-directory') {
          const savedHandle = await loadPersistedHandle<FsDirectoryHandle>(init.project.id);
          if (savedHandle && !cancelled) {
            const perm = savedHandle.queryPermission
              ? await savedHandle.queryPermission({mode: 'readwrite'})
              : 'prompt';
            if (perm === 'granted') {
              dirHandleRef.current = savedHandle;
              const refreshed = await readProjectFromDirectoryHandle(savedHandle);
              if (!cancelled) {
                fileHandlesRef.current = refreshed.fileHandles;
                setFiles(refreshed.files);
                await replaceAllProjectFiles(init.project.id, refreshed.files);
                setSaveStatus('disk-synced');
              }
            } else {
              pendingDiskHandleRef.current = savedHandle;
              setDiskPermissionNeeded(true);
            }
          }
        } else if (init.project.sourceType === 'fs-single-file') {
          const savedHandle = await loadPersistedHandle<FsFileHandle>(init.project.id);
          if (savedHandle && !cancelled) {
            const perm = savedHandle.queryPermission
              ? await savedHandle.queryPermission({mode: 'readwrite'})
              : 'prompt';
            if (perm === 'granted') {
              singleFileHandleRef.current = savedHandle;
              setSaveStatus('disk-synced');
            } else {
              pendingDiskHandleRef.current = savedHandle;
              setDiskPermissionNeeded(true);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSaveError(err instanceof Error ? err.message : String(err));
          setSaveStatus('error');
          setReady(true);
        }
      }
    };

    boot();

    return () => {
      cancelled = true;
      for (const timer of contentSaveTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      contentSaveTimersRef.current.clear();
      if (sessionSaveTimerRef.current !== null) {
        window.clearTimeout(sessionSaveTimerRef.current);
      }
    };
  }, []);

  // Lưu trạng thái phiên làm việc (debounce 250ms)
  const updateSession = useCallback(
    (updater: (prev: WorkspaceSessionState) => WorkspaceSessionState) => {
      setSession((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (sessionSaveTimerRef.current !== null) {
          window.clearTimeout(sessionSaveTimerRef.current);
        }
        sessionSaveTimerRef.current = window.setTimeout(() => {
          saveWorkspaceSession(next).catch(() => {});
        }, 250);
        return next;
      });
    },
    []
  );

  // Đảm bảo lưu session ngay trước khi đóng tab/trình duyệt
  useEffect(() => {
    const onBeforeUnload = () => {
      if (sessionRef.current) {
        saveWorkspaceSession(sessionRef.current).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const persistTextFile = useCallback(
    async (filePath: string, content: string, forceOverwrite = false) => {
      const currentProject = projectRef.current;
      if (!currentProject) return;

      const normPath = normalizePath(filePath);
      const existing = filesRef.current.find((f) => f.path === normPath);
      const now = Date.now();

      try {
        // 1. Luôn lưu an toàn vào IndexedDB trước
        const nextRecord: ProjectFileRecord = {
          path: normPath,
          kind: 'file',
          isBinary: false,
          content,
          updatedAt: now,
          diskLastModified: existing?.diskLastModified,
        };
        await putProjectFile(currentProject.id, nextRecord);

        const updatedProject = {...currentProject, updatedAt: now};
        await saveProject(updatedProject);
        setProject(updatedProject);

        // 2. Nếu đang mở thư mục hoặc tệp thật trên đĩa thì đồng bộ xuống đĩa (có kiểm tra xung đột)
        if (dirHandleRef.current || singleFileHandleRef.current) {
          const diskRes = await writeTextFileToDisk({
            dirHandle: dirHandleRef.current,
            singleFileHandle: singleFileHandleRef.current,
            fileHandles: fileHandlesRef.current,
            path: normPath,
            content,
            expectedLastModified: existing?.diskLastModified,
            forceOverwrite,
          });

          if (diskRes?.status === 'conflict') {
            setConflict({
              path: normPath,
              diskLastModified: diskRes.diskLastModified,
              expectedLastModified: existing?.diskLastModified || now,
              diskContent: diskRes.diskContent,
              localContent: content,
            });
            setSaveStatus('saved');
            return;
          }

          if (diskRes?.status === 'written') {
            const syncedRecord: ProjectFileRecord = {
              ...nextRecord,
              diskLastModified: diskRes.newLastModified,
            };
            await putProjectFile(currentProject.id, syncedRecord);
            setFiles((prev) =>
              prev.map((f) =>
                f.path === normPath ? {...f, diskLastModified: diskRes.newLastModified} : f
              )
            );
            setSaveStatus('disk-synced');
            setSaveError(null);
            return;
          }
        }

        setSaveStatus('saved');
        setSaveError(null);
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : 'Lỗi khi tự lưu tệp.');
        setSaveStatus('error');
      }
    },
    []
  );

  // Gõ tới đâu tự lưu tới đó (debounce 400ms)
  const updateFileContent = useCallback(
    (filePath: string, nextContent: string) => {
      const normPath = normalizePath(filePath);
      const now = Date.now();
      setFiles((prev) =>
        prev.map((f) =>
          f.path === normPath ? {...f, content: nextContent, updatedAt: now} : f
        )
      );
      setSaveStatus('saving');

      const prevTimer = contentSaveTimersRef.current.get(normPath);
      if (prevTimer !== undefined) {
        window.clearTimeout(prevTimer);
      }
      const timer = window.setTimeout(() => {
        contentSaveTimersRef.current.delete(normPath);
        persistTextFile(normPath, nextContent, false);
      }, 400);
      contentSaveTimersRef.current.set(normPath, timer);
    },
    [persistTextFile]
  );

  // Lưu ngay lập tức (Ctrl+S)
  const saveActiveFileNow = useCallback(async () => {
    const activeTab = sessionRef.current?.activeTab;
    if (!activeTab) return;
    const prevTimer = contentSaveTimersRef.current.get(activeTab);
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer);
      contentSaveTimersRef.current.delete(activeTab);
    }
    const record = filesRef.current.find((f) => f.path === activeTab);
    if (!record || record.kind !== 'file' || record.isBinary) return;
    setSaveStatus('saving');
    await persistTextFile(activeTab, record.content ?? '', false);
  }, [persistTextFile]);

  // Xử lí hộp thoại xung đột tệp sửa bên ngoài
  const resolveConflictReloadDisk = useCallback(async () => {
    if (!conflict || !projectRef.current) return;
    const {path, diskContent, diskLastModified} = conflict;
    setConflict(null);

    const record: ProjectFileRecord = {
      path,
      kind: 'file',
      isBinary: false,
      content: diskContent,
      updatedAt: diskLastModified,
      diskLastModified,
    };
    setFiles((prev) => prev.map((f) => (f.path === path ? record : f)));
    await putProjectFile(projectRef.current.id, record);
    setSaveStatus('disk-synced');
  }, [conflict]);

  const resolveConflictOverwriteDisk = useCallback(async () => {
    if (!conflict) return;
    const {path, localContent} = conflict;
    setConflict(null);
    setSaveStatus('saving');
    await persistTextFile(path, localContent, true);
  }, [conflict, persistTextFile]);

  const resolveConflictKeepBrowser = useCallback(() => {
    setConflict(null);
    setSaveStatus('saved');
  }, []);

  // Mở tab / đóng tab / chuyển tab
  const openFileTab = useCallback(
    (path: string) => {
      const norm = normalizePath(path);
      updateSession((prev) => {
        const openTabs = prev.openTabs.includes(norm)
          ? prev.openTabs
          : [...prev.openTabs, norm];
        return {...prev, openTabs, activeTab: norm};
      });
    },
    [updateSession]
  );

  const closeFileTab = useCallback(
    (path: string) => {
      const norm = normalizePath(path);
      updateSession((prev) => {
        const nextTabs = prev.openTabs.filter((t) => t !== norm);
        let nextActive = prev.activeTab;
        if (prev.activeTab === norm) {
          const closedIdx = prev.openTabs.indexOf(norm);
          nextActive = nextTabs[Math.min(closedIdx, nextTabs.length - 1)] ?? null;
        }
        return {...prev, openTabs: nextTabs, activeTab: nextActive};
      });
    },
    [updateSession]
  );

  const toggleFolderExpanded = useCallback(
    (folderPath: string) => {
      const norm = normalizePath(folderPath);
      updateSession((prev) => {
        const exists = prev.expandedFolders.includes(norm);
        return {
          ...prev,
          expandedFolders: exists
            ? prev.expandedFolders.filter((p) => p !== norm)
            : [...prev.expandedFolders, norm],
        };
      });
    },
    [updateSession]
  );

  const updateCursorForFile = useCallback(
    (filePath: string, cursor: EditorCursorState) => {
      updateSession((prev) => ({
        ...prev,
        cursors: {...prev.cursors, [filePath]: cursor},
      }));
    },
    [updateSession]
  );

  const createFile = useCallback(
    async (parentDir: string, name: string): Promise<string | null> => {
      const currentProject = projectRef.current;
      if (!currentProject) return 'Chưa có dự án đang mở.';
      const targetPath = joinPath(parentDir, name);
      if (filesRef.current.some((f) => f.path === targetPath)) {
        return `Đã tồn tại mục «${targetPath}».`;
      }

      const defaultContent = targetPath.toLowerCase().endsWith('.tex')
        ? `% ${getBaseName(targetPath)}\n`
        : '';
      const now = Date.now();
      const record: ProjectFileRecord = {
        path: targetPath,
        kind: 'file',
        isBinary: false,
        content: defaultContent,
        updatedAt: now,
      };

      if (dirHandleRef.current) {
        try {
          const diskRes = await writeTextFileToDisk({
            dirHandle: dirHandleRef.current,
            singleFileHandle: null,
            fileHandles: fileHandlesRef.current,
            path: targetPath,
            content: defaultContent,
            forceOverwrite: true,
          });
          if (diskRes?.status === 'written') {
            record.diskLastModified = diskRes.newLastModified;
          }
        } catch (err) {
          return `Không ghi được tệp lên đĩa: ${err instanceof Error ? err.message : String(err)}`;
        }
      }

      await putProjectFile(currentProject.id, record);
      setFiles((prev) => [...prev, record]);
      if (parentDir) {
        updateSession((prev) => ({
          ...prev,
          expandedFolders: prev.expandedFolders.includes(parentDir)
            ? prev.expandedFolders
            : [...prev.expandedFolders, parentDir],
        }));
      }
      openFileTab(targetPath);
      setSaveStatus(dirHandleRef.current ? 'disk-synced' : 'saved');
      return null;
    },
    [openFileTab, updateSession]
  );

  const createFolder = useCallback(
    async (parentDir: string, name: string): Promise<string | null> => {
      const currentProject = projectRef.current;
      if (!currentProject) return 'Chưa có dự án đang mở.';
      const targetPath = joinPath(parentDir, name);
      if (filesRef.current.some((f) => f.path === targetPath)) {
        return `Đã tồn tại mục «${targetPath}».`;
      }

      if (dirHandleRef.current) {
        try {
          await createFolderOnDisk(dirHandleRef.current, targetPath);
        } catch (err) {
          return `Không tạo được thư mục trên đĩa: ${err instanceof Error ? err.message : String(err)}`;
        }
      }

      const record: ProjectFileRecord = {
        path: targetPath,
        kind: 'folder',
        updatedAt: Date.now(),
      };
      await putProjectFile(currentProject.id, record);
      setFiles((prev) => [...prev, record]);
      updateSession((prev) => ({
        ...prev,
        expandedFolders: Array.from(
          new Set([...prev.expandedFolders, ...(parentDir ? [parentDir] : []), targetPath])
        ),
      }));
      setSaveStatus(dirHandleRef.current ? 'disk-synced' : 'saved');
      return null;
    },
    [updateSession]
  );

  const relocateSubtree = useCallback(
    async (
      oldPath: string,
      newPath: string,
      updateReferences = true
    ): Promise<RelocateEntryResult> => {
      const emptyFail = (error: string): RelocateEntryResult => ({
        error,
        totalReplacements: 0,
        updatedFilesCount: 0,
        updatedFilePaths: [],
      });

      const currentProject = projectRef.current;
      if (!currentProject) return emptyFail('Chưa có dự án đang mở.');
      const normOld = normalizePath(oldPath);
      const normNew = normalizePath(newPath);
      if (normOld === normNew) {
        return {error: null, totalReplacements: 0, updatedFilesCount: 0, updatedFilePaths: []};
      }

      const targetEntry = filesRef.current.find((f) => f.path === normOld);
      if (!targetEntry) return emptyFail('Không tìm thấy mục cần thay đổi.');

      if (targetEntry.kind === 'folder' && isDescendantOrSame(normNew, normOld)) {
        return emptyFail('Không thể di chuyển thư mục vào chính nó hoặc thư mục con của nó.');
      }

      if (filesRef.current.some((f) => f.path === normNew)) {
        return emptyFail(`Đã tồn tại mục «${normNew}».`);
      }

      const remapPath = (p: string): string => {
        if (p === normOld) return normNew;
        if (targetEntry.kind === 'folder' && p.startsWith(`${normOld}/`)) {
          return `${normNew}${p.slice(normOld.length)}`;
        }
        return p;
      };

      const affected = filesRef.current.filter((f) =>
        targetEntry.kind === 'folder' ? isDescendantOrSame(f.path, normOld) : f.path === normOld
      );

      // Quét & cập nhật đồng bộ tham chiếu LaTeX (\input, \include, \includegraphics, \bibliography, \usepackage...)
      const rewriteSummary = updateReferences
        ? rewriteProjectReferences(filesRef.current, normOld, normNew, targetEntry.kind)
        : {totalReplacements: 0, updatedFiles: []};
      const rewrittenContentByOldPath = new Map<string, string>(
        rewriteSummary.updatedFiles.map((item) => [item.filePath, item.nextContent])
      );

      const now = Date.now();
      const nextFiles = filesRef.current.map((f) => {
        const mapped = remapPath(f.path);
        const rewritten = rewrittenContentByOldPath.get(f.path);
        if (mapped === f.path && rewritten === undefined) return f;
        return {
          ...f,
          path: mapped,
          content: rewritten !== undefined ? rewritten : f.content,
          updatedAt: now,
        };
      });

      // Đồng bộ trên đĩa nếu đang mở thư mục thật (ghi bản mới + các tệp cập nhật tham chiếu rồi xoá bản cũ)
      if (dirHandleRef.current) {
        try {
          const writtenPaths = new Set<string>();
          for (const item of affected) {
            const dest = remapPath(item.path);
            writtenPaths.add(dest);
            if (item.kind === 'folder') {
              await createFolderOnDisk(dirHandleRef.current, dest);
            } else if (item.isBinary && item.binary) {
              await writeBinaryFileToDisk(
                dirHandleRef.current,
                fileHandlesRef.current,
                dest,
                item.binary
              );
            } else {
              const contentToWrite = rewrittenContentByOldPath.get(item.path) ?? item.content ?? '';
              await writeTextFileToDisk({
                dirHandle: dirHandleRef.current,
                singleFileHandle: null,
                fileHandles: fileHandlesRef.current,
                path: dest,
                content: contentToWrite,
                forceOverwrite: true,
              });
            }
          }

          for (const upd of rewriteSummary.updatedFiles) {
            const dest = remapPath(upd.filePath);
            if (writtenPaths.has(dest)) continue;
            await writeTextFileToDisk({
              dirHandle: dirHandleRef.current,
              singleFileHandle: null,
              fileHandles: fileHandlesRef.current,
              path: dest,
              content: upd.nextContent,
              forceOverwrite: true,
            });
          }

          await deleteEntryOnDisk(dirHandleRef.current, normOld, targetEntry.kind === 'folder');
          for (const item of affected) {
            fileHandlesRef.current.delete(item.path);
          }
        } catch (err) {
          return emptyFail(
            `Không cập nhật được trên đĩa: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }

      await replaceAllProjectFiles(currentProject.id, nextFiles);
      setFiles(nextFiles);

      // Cập nhật tệp chính nếu bị ảnh hưởng
      const nextMain = remapPath(currentProject.mainFile);
      if (nextMain !== currentProject.mainFile) {
        const updatedProject = {...currentProject, mainFile: nextMain, updatedAt: now};
        await saveProject(updatedProject);
        setProject(updatedProject);
      }

      // Cập nhật tab, con trỏ, thư mục đang mở
      updateSession((prev) => {
        const nextCursors: Record<string, EditorCursorState> = {};
        for (const [k, v] of Object.entries(prev.cursors)) {
          nextCursors[remapPath(k)] = v;
        }
        return {
          ...prev,
          openTabs: prev.openTabs.map(remapPath),
          activeTab: prev.activeTab ? remapPath(prev.activeTab) : null,
          expandedFolders: prev.expandedFolders.map(remapPath),
          cursors: nextCursors,
        };
      });

      setSaveStatus(dirHandleRef.current ? 'disk-synced' : 'saved');
      return {
        error: null,
        totalReplacements: rewriteSummary.totalReplacements,
        updatedFilesCount: rewriteSummary.updatedFiles.length,
        updatedFilePaths: rewriteSummary.updatedFiles.map((item) => remapPath(item.filePath)),
      };
    },
    [updateSession]
  );

  const renameEntry = useCallback(
    async (
      oldPath: string,
      newName: string,
      updateReferences = true
    ): Promise<RelocateEntryResult> => {
      const parent = getParentDir(oldPath);
      const newPath = joinPath(parent, newName);
      return await relocateSubtree(oldPath, newPath, updateReferences);
    },
    [relocateSubtree]
  );

  const moveEntry = useCallback(
    async (
      sourcePath: string,
      targetDir: string,
      updateReferences = true
    ): Promise<RelocateEntryResult> => {
      const newPath = joinPath(targetDir, getBaseName(sourcePath));
      return await relocateSubtree(sourcePath, newPath, updateReferences);
    },
    [relocateSubtree]
  );

  const duplicateEntry = useCallback(
    async (sourcePath: string): Promise<void> => {
      const currentProject = projectRef.current;
      if (!currentProject) return;
      const normSrc = normalizePath(sourcePath);
      const source = filesRef.current.find((f) => f.path === normSrc);
      if (!source) return;

      const existingSet = new Set(filesRef.current.map((f) => f.path));
      const destRoot = buildDuplicatePath(normSrc, source.kind, existingSet);
      const now = Date.now();

      const clones: ProjectFileRecord[] = [];
      const affected = filesRef.current.filter((f) =>
        source.kind === 'folder' ? isDescendantOrSame(f.path, normSrc) : f.path === normSrc
      );

      for (const item of affected) {
        const destPath =
          item.path === normSrc ? destRoot : `${destRoot}${item.path.slice(normSrc.length)}`;
        const cloned: ProjectFileRecord = {
          ...item,
          path: destPath,
          binary: item.binary ? new Uint8Array(item.binary) : undefined,
          updatedAt: now,
          diskLastModified: undefined,
        };

        if (dirHandleRef.current) {
          if (cloned.kind === 'folder') {
            await createFolderOnDisk(dirHandleRef.current, destPath);
          } else if (cloned.isBinary && cloned.binary) {
            cloned.diskLastModified = await writeBinaryFileToDisk(
              dirHandleRef.current,
              fileHandlesRef.current,
              destPath,
              cloned.binary
            );
          } else {
            const diskRes = await writeTextFileToDisk({
              dirHandle: dirHandleRef.current,
              singleFileHandle: null,
              fileHandles: fileHandlesRef.current,
              path: destPath,
              content: cloned.content ?? '',
              forceOverwrite: true,
            });
            if (diskRes?.status === 'written') {
              cloned.diskLastModified = diskRes.newLastModified;
            }
          }
        }

        await putProjectFile(currentProject.id, cloned);
        clones.push(cloned);
      }

      setFiles((prev) => [...prev, ...clones]);
      if (source.kind === 'file') {
        openFileTab(destRoot);
      }
      setSaveStatus(dirHandleRef.current ? 'disk-synced' : 'saved');
    },
    [openFileTab]
  );

  const deleteEntry = useCallback(
    async (entryPath: string, kind: 'file' | 'folder'): Promise<void> => {
      const currentProject = projectRef.current;
      if (!currentProject) return;
      const norm = normalizePath(entryPath);

      if (dirHandleRef.current) {
        try {
          await deleteEntryOnDisk(dirHandleRef.current, norm, kind === 'folder');
          for (const key of Array.from(fileHandlesRef.current.keys())) {
            if (kind === 'folder' ? isDescendantOrSame(key, norm) : key === norm) {
              fileHandlesRef.current.delete(key);
            }
          }
        } catch {
          // Tiếp tục xoá trong trình duyệt nếu đĩa không còn mục đó
        }
      }

      await deleteProjectEntry(currentProject.id, norm, kind);
      const remaining = filesRef.current.filter((f) =>
        kind === 'folder' ? !isDescendantOrSame(f.path, norm) : f.path !== norm
      );
      setFiles(remaining);

      // Nếu xoá tệp chính, chọn tệp .tex khác làm tệp chính
      const removedMain =
        kind === 'folder'
          ? isDescendantOrSame(currentProject.mainFile, norm)
          : currentProject.mainFile === norm;
      if (removedMain) {
        const nextTex = remaining.find(
          (f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex')
        );
        const updatedProject = {
          ...currentProject,
          mainFile: nextTex?.path || 'main.tex',
          updatedAt: Date.now(),
        };
        await saveProject(updatedProject);
        setProject(updatedProject);
      }

      updateSession((prev) => {
        const nextTabs = prev.openTabs.filter((t) =>
          kind === 'folder' ? !isDescendantOrSame(t, norm) : t !== norm
        );
        const nextActive =
          prev.activeTab &&
          (kind === 'folder' ? isDescendantOrSame(prev.activeTab, norm) : prev.activeTab === norm)
            ? nextTabs[0] ?? null
            : prev.activeTab;
        return {
          ...prev,
          openTabs: nextTabs,
          activeTab: nextActive,
          expandedFolders: prev.expandedFolders.filter((p) =>
            kind === 'folder' ? !isDescendantOrSame(p, norm) : p !== norm
          ),
        };
      });

      setSaveStatus(dirHandleRef.current ? 'disk-synced' : 'saved');
    },
    [updateSession]
  );

  const setMainFile = useCallback(async (path: string) => {
    const currentProject = projectRef.current;
    if (!currentProject) return;
    const norm = normalizePath(path);
    const updated = {...currentProject, mainFile: norm, updatedAt: Date.now()};
    await saveProject(updated);
    setProject(updated);
  }, []);

  const importFiles = useCallback(
    async (fileList: FileList, targetDir: string) => {
      const currentProject = projectRef.current;
      if (!currentProject) return;

      const existingSet = new Set(filesRef.current.map((f) => f.path));
      const added: ProjectFileRecord[] = [];
      let lastTextPath: string | null = null;

      for (const file of Array.from(fileList)) {
        let destPath = joinPath(targetDir, file.name);
        if (existingSet.has(destPath)) {
          destPath = buildDuplicatePath(destPath, 'file', existingSet);
        }
        existingSet.add(destPath);

        const binary = isBinaryExtension(destPath);
        const now = Date.now();
        let record: ProjectFileRecord;

        if (binary) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          record = {
            path: destPath,
            kind: 'file',
            isBinary: true,
            binary: bytes,
            updatedAt: now,
          };
          if (dirHandleRef.current) {
            record.diskLastModified = await writeBinaryFileToDisk(
              dirHandleRef.current,
              fileHandlesRef.current,
              destPath,
              bytes
            );
          }
        } else {
          const text = await file.text();
          record = {
            path: destPath,
            kind: 'file',
            isBinary: false,
            content: text,
            updatedAt: now,
          };
          lastTextPath = destPath;
          if (dirHandleRef.current) {
            const diskRes = await writeTextFileToDisk({
              dirHandle: dirHandleRef.current,
              singleFileHandle: null,
              fileHandles: fileHandlesRef.current,
              path: destPath,
              content: text,
              forceOverwrite: true,
            });
            if (diskRes?.status === 'written') {
              record.diskLastModified = diskRes.newLastModified;
            }
          }
        }

        await putProjectFile(currentProject.id, record);
        added.push(record);
      }

      if (added.length > 0) {
        setFiles((prev) => [...prev, ...added]);
        if (lastTextPath) openFileTab(lastTextPath);
        setSaveStatus(dirHandleRef.current ? 'disk-synced' : 'saved');
      }
    },
    [openFileTab]
  );

  // Lưu một tệp nhị phân (ví dụ ảnh tải lên hoặc dán từ clipboard) vào thư mục đích và trả về đường dẫn tương đối
  const addBinaryFile = useCallback(
    async (targetDir: string, filename: string, bytes: Uint8Array): Promise<string | null> => {
      const currentProject = projectRef.current;
      if (!currentProject) return null;

      const existingSet = new Set(filesRef.current.map((f) => f.path));
      const cleanDir = normalizePath(targetDir);
      const addedRecords: ProjectFileRecord[] = [];
      const now = Date.now();

      if (cleanDir && !existingSet.has(cleanDir)) {
        const folderRec: ProjectFileRecord = {
          path: cleanDir,
          kind: 'folder',
          updatedAt: now,
        };
        if (dirHandleRef.current) {
          try {
            await createFolderOnDisk(dirHandleRef.current, cleanDir);
          } catch {
            // Bỏ qua nếu thư mục đã tồn tại trên đĩa
          }
        }
        await putProjectFile(currentProject.id, folderRec);
        addedRecords.push(folderRec);
        existingSet.add(cleanDir);
      }

      let destPath = joinPath(cleanDir, filename);
      if (existingSet.has(destPath)) {
        destPath = buildDuplicatePath(destPath, 'file', existingSet);
      }

      const record: ProjectFileRecord = {
        path: destPath,
        kind: 'file',
        isBinary: true,
        binary: new Uint8Array(bytes),
        updatedAt: now,
      };

      if (dirHandleRef.current) {
        record.diskLastModified = await writeBinaryFileToDisk(
          dirHandleRef.current,
          fileHandlesRef.current,
          destPath,
          record.binary!
        );
      }

      await putProjectFile(currentProject.id, record);
      addedRecords.push(record);
      setFiles((prev) => [...prev, ...addedRecords]);
      if (cleanDir) {
        updateSession((prev) => ({
          ...prev,
          expandedFolders: Array.from(new Set([...prev.expandedFolders, cleanDir])),
        }));
      }
      setSaveStatus(dirHandleRef.current ? 'disk-synced' : 'saved');
      return destPath;
    },
    [updateSession]
  );

  const openDiskDirectory = useCallback(async () => {
    const result = await openDirectoryProject();
    if (!result) return;

    const now = Date.now();
    const newProject: ProjectRecord = {
      id: `dir-${now}`,
      name: result.name,
      mainFile: result.detectedMainFile,
      sourceType: 'fs-directory',
      createdAt: now,
      updatedAt: now,
    };

    dirHandleRef.current = result.dirHandle;
    singleFileHandleRef.current = null;
    fileHandlesRef.current = result.fileHandles;
    pendingDiskHandleRef.current = null;
    setDiskPermissionNeeded(false);

    await saveProject(newProject);
    await replaceAllProjectFiles(newProject.id, result.files);
    await savePersistedHandle(newProject.id, result.dirHandle);

    const prevSession = sessionRef.current;
    const nextSession: WorkspaceSessionState = {
      ...(prevSession ?? createDefaultSession(newProject.id, newProject.mainFile)),
      activeProjectId: newProject.id,
      openTabs: [newProject.mainFile],
      activeTab: newProject.mainFile,
      cursors: {},
      expandedFolders: [],
    };
    await saveWorkspaceSession(nextSession);

    setProject(newProject);
    setFiles(result.files);
    setSession(nextSession);
    setSaveStatus('disk-synced');
  }, []);

  const openSingleDiskFile = useCallback(async () => {
    if (isFilePickerSupported()) {
      const picked = await openSingleTexFileHandle();
      if (!picked) return;

      const now = Date.now();
      const newProject: ProjectRecord = {
        id: `file-${now}`,
        name: picked.record.path,
        mainFile: picked.record.path,
        sourceType: 'fs-single-file',
        createdAt: now,
        updatedAt: now,
      };

      dirHandleRef.current = null;
      singleFileHandleRef.current = picked.fileHandle;
      fileHandlesRef.current = new Map([[picked.record.path, picked.fileHandle]]);
      pendingDiskHandleRef.current = null;
      setDiskPermissionNeeded(false);

      await saveProject(newProject);
      await replaceAllProjectFiles(newProject.id, [picked.record]);
      await savePersistedHandle(newProject.id, picked.fileHandle);

      const prevSession = sessionRef.current;
      const nextSession: WorkspaceSessionState = {
        ...(prevSession ?? createDefaultSession(newProject.id, newProject.mainFile)),
        activeProjectId: newProject.id,
        openTabs: [newProject.mainFile],
        activeTab: newProject.mainFile,
        cursors: {},
        expandedFolders: [],
      };
      await saveWorkspaceSession(nextSession);

      setProject(newProject);
      setFiles([picked.record]);
      setSession(nextSession);
      setSaveStatus('disk-synced');
      return;
    }

    // Dự phòng trên trình duyệt không hỗ trợ showOpenFilePicker (Firefox / Safari)
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.tex,.bib,.sty,.cls';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      const now = Date.now();
      const record: ProjectFileRecord = {
        path: normalizePath(file.name),
        kind: 'file',
        isBinary: false,
        content: text,
        updatedAt: now,
      };
      const newProject: ProjectRecord = {
        id: `local-file-${now}`,
        name: record.path,
        mainFile: record.path,
        sourceType: 'indexeddb',
        createdAt: now,
        updatedAt: now,
      };

      dirHandleRef.current = null;
      singleFileHandleRef.current = null;
      fileHandlesRef.current = new Map();
      setDiskPermissionNeeded(false);

      await saveProject(newProject);
      await replaceAllProjectFiles(newProject.id, [record]);

      const prevSession = sessionRef.current;
      const nextSession: WorkspaceSessionState = {
        ...(prevSession ?? createDefaultSession(newProject.id, newProject.mainFile)),
        activeProjectId: newProject.id,
        openTabs: [record.path],
        activeTab: record.path,
        cursors: {},
        expandedFolders: [],
      };
      await saveWorkspaceSession(nextSession);

      setProject(newProject);
      setFiles([record]);
      setSession(nextSession);
      setSaveStatus('saved');
    };
    input.click();
  }, []);

  const reconnectDiskHandle = useCallback(async () => {
    const handle = pendingDiskHandleRef.current;
    const currentProject = projectRef.current;
    if (!handle || !currentProject) return;

    const granted = await verifyReadWritePermission(handle);
    if (!granted) return;

    if (handle.kind === 'directory') {
      dirHandleRef.current = handle;
      const refreshed = await readProjectFromDirectoryHandle(handle);
      fileHandlesRef.current = refreshed.fileHandles;
      setFiles(refreshed.files);
      await replaceAllProjectFiles(currentProject.id, refreshed.files);
    } else {
      singleFileHandleRef.current = handle;
      fileHandlesRef.current = new Map([[currentProject.mainFile, handle]]);
    }

    pendingDiskHandleRef.current = null;
    setDiskPermissionNeeded(false);
    setSaveStatus('disk-synced');
  }, []);

  // Đảm bảo dự án đang mở luôn có bản sao `ndhtex.sty` từ `public/templates/ndhtex.sty`
  const ensureNdhtexStyInProject = useCallback(async (): Promise<boolean> => {
    const currentProject = projectRef.current;
    if (!currentProject) return false;
    const hasSty = filesRef.current.some(
      (f) => f.kind === 'file' && f.path.toLowerCase() === 'ndhtex.sty'
    );
    if (hasSty) return true;

    try {
      const styContent = await loadNdhtexStyContent();
      const now = Date.now();
      const record: ProjectFileRecord = {
        path: 'ndhtex.sty',
        kind: 'file',
        isBinary: false,
        content: styContent,
        updatedAt: now,
      };
      if (dirHandleRef.current) {
        const diskRes = await writeTextFileToDisk({
          dirHandle: dirHandleRef.current,
          singleFileHandle: null,
          fileHandles: fileHandlesRef.current,
          path: 'ndhtex.sty',
          content: styContent,
          forceOverwrite: true,
        });
        if (diskRes?.status === 'written') {
          record.diskLastModified = diskRes.newLastModified;
        }
      }
      await putProjectFile(currentProject.id, record);
      setFiles((prev) => [...prev, record]);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Không thể chép ndhtex.sty vào dự án.');
      return false;
    }
  }, []);

  // Chuyển sang dự án khác đã lưu trong IndexedDB
  const switchProject = useCallback(
    async (projectId: string) => {
      await saveActiveFileNow();
      const target = await getProject(projectId);
      if (!target) return;
      const targetFiles = await listProjectFiles(projectId);

      dirHandleRef.current = null;
      singleFileHandleRef.current = null;
      fileHandlesRef.current = new Map();
      pendingDiskHandleRef.current = null;
      setDiskPermissionNeeded(false);

      if (target.sourceType === 'fs-directory') {
        const savedHandle = await loadPersistedHandle<FsDirectoryHandle>(target.id);
        if (savedHandle) {
          const perm = savedHandle.queryPermission
            ? await savedHandle.queryPermission({mode: 'readwrite'})
            : 'prompt';
          if (perm === 'granted') {
            dirHandleRef.current = savedHandle;
          } else {
            pendingDiskHandleRef.current = savedHandle;
            setDiskPermissionNeeded(true);
          }
        }
      } else if (target.sourceType === 'fs-single-file') {
        const savedHandle = await loadPersistedHandle<FsFileHandle>(target.id);
        if (savedHandle) {
          const perm = savedHandle.queryPermission
            ? await savedHandle.queryPermission({mode: 'readwrite'})
            : 'prompt';
          if (perm === 'granted') {
            singleFileHandleRef.current = savedHandle;
          } else {
            pendingDiskHandleRef.current = savedHandle;
            setDiskPermissionNeeded(true);
          }
        }
      }

      const prevSession = sessionRef.current;
      const mainPath = targetFiles.some((f) => f.kind === 'file' && f.path === target.mainFile)
        ? target.mainFile
        : targetFiles.find((f) => f.kind === 'file' && !f.isBinary)?.path ?? target.mainFile;

      const nextSession: WorkspaceSessionState = {
        ...(prevSession ?? createDefaultSession(target.id, mainPath)),
        activeProjectId: target.id,
        openTabs: mainPath ? [mainPath] : [],
        activeTab: mainPath || null,
        cursors: {},
        expandedFolders: ['images'],
      };
      await saveWorkspaceSession(nextSession);

      setProject(target);
      setFiles(targetFiles);
      setSession(nextSession);
      setSaveStatus(dirHandleRef.current || singleFileHandleRef.current ? 'disk-synced' : 'saved');
      await refreshProjectsList();
    },
    [saveActiveFileNow, refreshProjectsList]
  );

  // Tạo dự án mới từ bộ khung Loại tài liệu + Nội dung mẫu theo môn + chép ndhtex.sty
  const createNewProjectFromTemplate = useCallback(
    async (options: {
      name: string;
      docType: DocumentTypeId;
      subject: SubjectId;
      colorPreset?: string;
    }) => {
      await saveActiveFileNow();
      const now = Date.now();
      const config: DocumentAppearanceConfig = {
        ...createDefaultAppearanceConfig(options.docType),
        colorPreset: options.colorPreset || 'xanh',
      };

      const [mainContent, styContent] = await Promise.all([
        buildDocumentMainTex({
          docType: options.docType,
          subject: options.subject,
          config,
        }),
        loadNdhtexStyContent().catch(() => null),
      ]);

      const newProject: ProjectRecord = {
        id: `project-${now}-${Math.random().toString(36).slice(2, 6)}`,
        name: options.name.trim() || 'Tài liệu mới',
        mainFile: 'main.tex',
        sourceType: 'indexeddb',
        docType: options.docType,
        subject: options.subject,
        createdAt: now,
        updatedAt: now,
      };

      const newFiles: ProjectFileRecord[] = [
        {
          path: 'main.tex',
          kind: 'file',
          isBinary: false,
          content: mainContent,
          updatedAt: now,
        },
        ...(styContent
          ? [
              {
                path: 'ndhtex.sty',
                kind: 'file' as const,
                isBinary: false,
                content: styContent,
                updatedAt: now,
              },
            ]
          : []),
        {
          path: 'images',
          kind: 'folder',
          updatedAt: now,
        },
      ];

      dirHandleRef.current = null;
      singleFileHandleRef.current = null;
      fileHandlesRef.current = new Map();
      pendingDiskHandleRef.current = null;
      setDiskPermissionNeeded(false);

      await saveProject(newProject);
      await replaceAllProjectFiles(newProject.id, newFiles);

      const prevSession = sessionRef.current;
      const nextSession: WorkspaceSessionState = {
        ...(prevSession ?? createDefaultSession(newProject.id, 'main.tex')),
        activeProjectId: newProject.id,
        openTabs: ['main.tex'],
        activeTab: 'main.tex',
        cursors: {},
        expandedFolders: ['images'],
      };
      await saveWorkspaceSession(nextSession);

      setProject(newProject);
      setFiles(newFiles);
      setSession(nextSession);
      setSaveStatus('saved');
      await refreshProjectsList();
    },
    [saveActiveFileNow, refreshProjectsList]
  );

  // Đổi khung loại tài liệu ngay trong dự án hiện tại (giữ màu/cấu hình hiện tại hoặc đặt mặc định loại mới)
  const applyDocumentTypeFrame = useCallback(
    async (docType: DocumentTypeId, subject: SubjectId, config: DocumentAppearanceConfig) => {
      const currentProject = projectRef.current;
      if (!currentProject) return;
      await ensureNdhtexStyInProject();

      const nextMainTex = await buildDocumentMainTex({
        docType,
        subject,
        config: {...config, docType},
      });
      const mainPath = currentProject.mainFile || 'main.tex';
      await persistTextFile(mainPath, nextMainTex, false);
      setFiles((prev) =>
        prev.map((f) => (f.path === mainPath ? {...f, content: nextMainTex, updatedAt: Date.now()} : f))
      );

      const updatedProject: ProjectRecord = {
        ...currentProject,
        docType,
        subject,
        updatedAt: Date.now(),
      };
      await saveProject(updatedProject);
      setProject(updatedProject);
      await refreshProjectsList();
    },
    [ensureNdhtexStyInProject, persistTextFile, refreshProjectsList]
  );

  const renameProject = useCallback(
    async (projectId: string, newName: string) => {
      const updated = await renameProjectInDb(projectId, newName);
      if (!updated) return;
      if (projectRef.current?.id === projectId) {
        setProject(updated);
      }
      await refreshProjectsList();
    },
    [refreshProjectsList]
  );

  const duplicateProject = useCallback(
    async (projectId: string) => {
      const created = await duplicateProjectInDb(projectId);
      if (!created) return;
      await refreshProjectsList();
    },
    [refreshProjectsList]
  );

  const removeProject = useCallback(
    async (projectId: string) => {
      await deleteProject(projectId);
      const remaining = await listProjects();
      setProjects(remaining);
      if (projectRef.current?.id === projectId) {
        if (remaining.length > 0) {
          await switchProject(remaining[0].id);
        } else {
          const fresh = await ensureInitialWorkspace();
          setProject(fresh.project);
          setFiles(fresh.files);
          setSession(fresh.session);
          await refreshProjectsList();
        }
      }
    },
    [switchProject, refreshProjectsList]
  );

  return {
    ready,
    projects,
    project,
    files,
    session,
    saveStatus,
    saveError,
    conflict,
    diskPermissionNeeded,
    updateSession,
    updateFileContent,
    saveActiveFileNow,
    openFileTab,
    closeFileTab,
    toggleFolderExpanded,
    updateCursorForFile,
    createFile,
    createFolder,
    renameEntry,
    duplicateEntry,
    moveEntry,
    deleteEntry,
    setMainFile,
    importFiles,
    addBinaryFile,
    openDiskDirectory,
    openSingleDiskFile,
    reconnectDiskHandle,
    resolveConflictReloadDisk,
    resolveConflictOverwriteDisk,
    resolveConflictKeepBrowser,
    refreshProjectsList,
    ensureNdhtexStyInProject,
    switchProject,
    createNewProjectFromTemplate,
    applyDocumentTypeFrame,
    renameProject,
    duplicateProject,
    removeProject,
  };
}
