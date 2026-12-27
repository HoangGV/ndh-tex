import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  CheckCircle2,
  Download,
  FolderCheck,
  FolderOpen,
  HardDrive,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import {
  backupAllProjectsToDirectory,
  backupProjectToDirectory,
  disconnectBackupDirectory,
  exportProjectsBackupJson,
  importProjectsBackupJson,
  isLocalFolderBackupSupported,
  listBackedUpProjects,
  pickBackupDirectory,
  requestBackupPermission,
  restoreProjectFromBackupFolder,
  type BackedUpProjectEntry,
  type BackupPermissionState,
  type LocalBackupPrefs,
} from '../storage/localBackup';
import type {FsDirectoryHandle} from '../storage/fsAccess';
import type {ProjectFileRecord, ProjectRecord} from '../storage/types';

interface LocalBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeProject: ProjectRecord | null;
  activeFiles: ProjectFileRecord[];
  dirHandle: FsDirectoryHandle | null;
  permission: BackupPermissionState;
  prefs: LocalBackupPrefs;
  onUpdateBackupState: (next: {
    dirHandle?: FsDirectoryHandle | null;
    permission?: BackupPermissionState;
    prefsPatch?: Partial<LocalBackupPrefs>;
  }) => void;
  onProjectRestored: (project: ProjectRecord) => Promise<void> | void;
}

function formatTime(ts: number | null): string {
  if (!ts) return 'Chưa có';
  return new Date(ts).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const LocalBackupModal: React.FC<LocalBackupModalProps> = ({
  isOpen,
  onClose,
  activeProject,
  activeFiles,
  dirHandle,
  permission,
  prefs,
  onUpdateBackupState,
  onProjectRestored,
}) => {
  const [backedUpList, setBackedUpList] = useState<BackedUpProjectEntry[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const supported = isLocalFolderBackupSupported();

  const refreshBackedUpList = useCallback(
    async (handle: FsDirectoryHandle | null, perm: BackupPermissionState) => {
      if (!handle || perm !== 'granted') {
        setBackedUpList([]);
        return;
      }
      setLoadingList(true);
      try {
        const list = await listBackedUpProjects(handle);
        setBackedUpList(list);
      } catch {
        setBackedUpList([]);
      } finally {
        setLoadingList(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    void refreshBackedUpList(dirHandle, permission);
  }, [isOpen, dirHandle, permission, refreshBackedUpList]);

  if (!isOpen) return null;

  const showOk = (text: string) => setFeedback({type: 'ok', text});
  const showErr = (err: unknown) =>
    setFeedback({
      type: 'err',
      text: err instanceof Error ? err.message : 'Thao tác sao lưu gặp sự cố.',
    });

  const handleChooseFolder = async () => {
    setBusyAction('pick');
    setFeedback(null);
    try {
      const handle = await pickBackupDirectory();
      if (!handle) return;
      onUpdateBackupState({
        dirHandle: handle,
        permission: 'granted',
        prefsPatch: {folderName: handle.name, autoBackupEnabled: true},
      });
      // Tự sao lưu ngay dự án hiện tại sau khi người dùng vừa chọn thư mục
      if (activeProject && activeFiles.length > 0) {
        const res = await backupProjectToDirectory(handle, activeProject, activeFiles);
        onUpdateBackupState({
          prefsPatch: {
            lastBackupAt: res.backedUpAt,
            lastProjectName: activeProject.name,
          },
        });
        showOk(
          `Đã kết nối thư mục "${handle.name}" và sao lưu "${activeProject.name}" (${res.fileCount} tệp).`
        );
      } else {
        showOk(`Đã kết nối thư mục sao lưu "${handle.name}".`);
      }
      await refreshBackedUpList(handle, 'granted');
    } catch (err) {
      showErr(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleGrantAgain = async () => {
    if (!dirHandle) return;
    setBusyAction('grant');
    setFeedback(null);
    try {
      const ok = await requestBackupPermission(dirHandle);
      if (ok) {
        onUpdateBackupState({permission: 'granted'});
        showOk(`Đã cấp lại quyền ghi vào thư mục "${dirHandle.name}".`);
        await refreshBackedUpList(dirHandle, 'granted');
      } else {
        onUpdateBackupState({permission: 'denied'});
        showErr(new Error('Bạn chưa cấp quyền ghi thư mục nên chưa thể tự động sao lưu.'));
      }
    } catch (err) {
      showErr(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async () => {
    await disconnectBackupDirectory();
    onUpdateBackupState({
      dirHandle: null,
      permission: supported ? 'unconfigured' : 'unsupported',
      prefsPatch: {folderName: null, autoBackupEnabled: false},
    });
    setBackedUpList([]);
    showOk('Đã ngắt kết nối thư mục sao lưu trên máy tính.');
  };

  const handleBackupCurrent = async () => {
    if (!dirHandle || !activeProject) return;
    setBusyAction('current');
    setFeedback(null);
    try {
      const ok = permission === 'granted' || (await requestBackupPermission(dirHandle));
      if (!ok) {
        showErr(new Error('Chưa được cấp quyền ghi vào thư mục sao lưu.'));
        return;
      }
      if (permission !== 'granted') {
        onUpdateBackupState({permission: 'granted'});
      }
      const res = await backupProjectToDirectory(dirHandle, activeProject, activeFiles);
      onUpdateBackupState({
        prefsPatch: {
          lastBackupAt: res.backedUpAt,
          lastProjectName: activeProject.name,
        },
      });
      showOk(`Đã sao lưu "${activeProject.name}" vào thư mục con ${res.folderName}/ (${res.fileCount} tệp).`);
      await refreshBackedUpList(dirHandle, 'granted');
    } catch (err) {
      showErr(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleBackupAll = async () => {
    if (!dirHandle) return;
    setBusyAction('all');
    setFeedback(null);
    try {
      const ok = permission === 'granted' || (await requestBackupPermission(dirHandle));
      if (!ok) {
        showErr(new Error('Chưa được cấp quyền ghi vào thư mục sao lưu.'));
        return;
      }
      if (permission !== 'granted') {
        onUpdateBackupState({permission: 'granted'});
      }
      const res = await backupAllProjectsToDirectory(dirHandle);
      onUpdateBackupState({
        prefsPatch: {
          lastBackupAt: res.backedUpAt,
          lastProjectName: `${res.projectCount} dự án`,
        },
      });
      showOk(`Đã sao lưu toàn bộ ${res.projectCount} dự án (${res.totalFiles} tệp) vào "${dirHandle.name}".`);
      await refreshBackedUpList(dirHandle, 'granted');
    } catch (err) {
      showErr(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreFolder = async (folderName: string) => {
    if (!dirHandle) return;
    setBusyAction(`restore:${folderName}`);
    setFeedback(null);
    try {
      const restored = await restoreProjectFromBackupFolder(
        dirHandle,
        folderName,
        'overwrite-or-create'
      );
      await onProjectRestored(restored);
      showOk(`Đã khôi phục dự án "${restored.name}" trực tiếp từ thư mục ${folderName}/.`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportJson = async () => {
    setBusyAction('json-export');
    setFeedback(null);
    try {
      const count = await exportProjectsBackupJson();
      showOk(`Đã tải tệp sao lưu toàn bộ ${count} dự án (.ndhtex-backup.json).`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyAction('json-import');
    setFeedback(null);
    try {
      const restored = await importProjectsBackupJson(file);
      if (restored.length > 0) {
        await onProjectRestored(restored[0]);
      }
      showOk(`Đã khôi phục ${restored.length} dự án từ tệp ${file.name}.`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Sao lưu dự án về máy tính
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Lưu từng dự án thành thư mục thật (không cần giải nén) · Hỗ trợ tự động sao lưu khi ngừng gõ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {feedback && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                feedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Folder Backup Section (File System Access API) */}
          <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  <FolderCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>Thư mục sao lưu trực tiếp trên máy tính</span>
                </div>
                {supported ? (
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Mỗi dự án được ghi thành 1 thư mục con chứa nguyên vẹn <code className="font-mono">.tex</code>, <code className="font-mono">.sty</code>, ảnh trong <code className="font-mono">images/</code>. Nếu bạn chọn thư mục nằm trong Google Drive Desktop, OneDrive hoặc Proton Drive, máy tính sẽ tự đồng bộ lên mây.
                  </p>
                ) : (
                  <p className="mt-1 text-xs leading-relaxed text-amber-700 dark:text-amber-400">
                    Trình duyệt hiện tại chưa hỗ trợ ghi trực tiếp thư mục (chỉ có trên Chrome / Edge / Brave máy tính). Bạn hãy dùng mục <strong>Xuất / Nhập tệp sao lưu (.json)</strong> ở bên dưới.
                  </p>
                )}
              </div>

              {supported && (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleChooseFolder}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>{dirHandle ? 'Đổi thư mục' : 'Chọn thư mục sao lưu'}</span>
                  </button>
                  {dirHandle && (
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      disabled={busyAction !== null}
                      title="Ngắt kết nối thư mục sao lưu"
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      <span>Ngắt</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {supported && dirHandle && (
              <div className="mt-4 space-y-3 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-zinc-600 dark:text-zinc-400">
                    <span>
                      Thư mục: <strong className="font-semibold text-zinc-900 dark:text-zinc-100">{dirHandle.name}</strong>
                    </span>
                    <span>·</span>
                    <span>
                      Quyền ghi:{' '}
                      <strong
                        className={
                          permission === 'granted'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {permission === 'granted'
                          ? 'Đã cấp phép'
                          : permission === 'prompt'
                            ? 'Cần xác nhận lại sau khi tải trang'
                            : 'Chưa cấp phép'}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>Lần cuối: {formatTime(prefs.lastBackupAt)}</span>
                  </div>

                  {permission !== 'granted' && (
                    <button
                      type="button"
                      onClick={handleGrantAgain}
                      disabled={busyAction !== null}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Cấp lại quyền ghi</span>
                    </button>
                  )}
                </div>

                {/* Auto-backup toggle */}
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-zinc-200 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div>
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      Tự động sao lưu khi chỉnh sửa
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Tự ghi lặng lẽ dự án đang mở vào thư mục máy tính sau 5 giây ngừng gõ (khi đã cấp quyền ghi).
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.autoBackupEnabled}
                    onChange={(e) =>
                      onUpdateBackupState({
                        prefsPatch: {autoBackupEnabled: e.target.checked},
                      })
                    }
                    className="h-4 w-4 accent-blue-600"
                  />
                </label>

                {/* Manual Backup Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBackupCurrent}
                    disabled={busyAction !== null || !activeProject}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>
                      {busyAction === 'current'
                        ? 'Đang sao lưu...'
                        : `Sao lưu dự án hiện tại${activeProject ? ` (${activeProject.name})` : ''}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBackupAll}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <HardDrive className="h-3.5 w-3.5 text-zinc-500" />
                    <span>
                      {busyAction === 'all' ? 'Đang sao lưu tất cả...' : 'Sao lưu tất cả dự án'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* List of Backed-up Project Folders (1-click Restore) */}
          {supported && dirHandle && permission === 'granted' && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Các thư mục dự án trong "{dirHandle.name}" ({backedUpList.length})
                </div>
                <button
                  type="button"
                  onClick={() => void refreshBackedUpList(dirHandle, permission)}
                  disabled={loadingList}
                  className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingList ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
              </div>

              {backedUpList.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-200 px-4 py-5 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  Chưa có thư mục dự án nào trong thư mục sao lưu này. Hãy bấm <strong>Sao lưu dự án hiện tại</strong>.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                  {backedUpList.map((item) => (
                    <div
                      key={item.folderName}
                      className="flex items-center justify-between gap-3 bg-white px-3.5 py-2.5 dark:bg-zinc-900"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.name}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span className="font-mono">{item.folderName}/</span> · {item.fileCount} mục ·{' '}
                          {formatTime(item.backedUpAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRestoreFolder(item.folderName)}
                        disabled={busyAction !== null}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>
                          {busyAction === `restore:${item.folderName}`
                            ? 'Đang mở...'
                            : 'Khôi phục'}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Universal JSON Backup Fallback */}
          <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Xuất / Nhập tệp sao lưu nhanh (.ndhtex-backup.json)
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Hoạt động trên mọi trình duyệt (kể cả Firefox, Safari) để mang toàn bộ dự án sang máy tính khác trong 1 tệp duy nhất.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Tải tệp sao lưu tất cả dự án</span>
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Khôi phục từ tệp .json</span>
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
