import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  FileImage,
  FilePlus2,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Pencil,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import type {RelocateEntryResult} from '../hooks/useWorkspace';
import {
  buildFileTree,
  getBaseName,
  getParentDir,
  isBinaryExtension,
  isDescendantOrSame,
  joinPath,
  listAllFolderPaths,
  validateEntryName,
} from '../storage/fileTreeUtils';
import {isDirectoryPickerSupported} from '../storage/fsAccess';
import {previewProjectReferenceUpdates} from '../storage/referenceUpdater';
import type {FileTreeNode, ProjectFileRecord, ProjectRecord} from '../storage/types';

interface FileTreePanelProps {
  project: ProjectRecord;
  files: ProjectFileRecord[];
  activeFilePath: string | null;
  expandedFolders: string[];
  onToggleFolder: (folderPath: string) => void;
  onSelectFile: (path: string) => void;
  onCreateFile: (parentDir: string, name: string) => Promise<string | null>;
  onCreateFolder: (parentDir: string, name: string) => Promise<string | null>;
  onRenameEntry: (
    oldPath: string,
    newName: string,
    updateReferences?: boolean
  ) => Promise<RelocateEntryResult>;
  onDuplicateEntry: (path: string) => Promise<void>;
  onMoveEntry: (
    sourcePath: string,
    targetDir: string,
    updateReferences?: boolean
  ) => Promise<RelocateEntryResult>;
  onDeleteEntry: (path: string, kind: 'file' | 'folder') => Promise<void>;
  onSetMainFile: (path: string) => void;
  onImportFiles: (fileList: FileList, targetDir: string) => Promise<void>;
  onOpenDiskDirectory: () => Promise<void>;
  onOpenSingleDiskFile: () => Promise<void>;
  diskPermissionNeeded?: boolean;
  onReconnectDisk?: () => Promise<void>;
  onReferenceSyncNotice?: (message: string) => void;
}

interface ContextMenuState {
  x: number;
  y: number;
  target: FileTreeNode | null; // null = vùng trống gốc dự án
}

type ModalState =
  | null
  | {type: 'create-file'; parentDir: string}
  | {type: 'create-folder'; parentDir: string}
  | {type: 'rename'; node: FileTreeNode}
  | {type: 'move'; node: FileTreeNode}
  | {type: 'delete'; node: FileTreeNode};

function getFileIcon(node: FileTreeNode) {
  const lower = node.name.toLowerCase();
  if (lower.endsWith('.tex') || lower.endsWith('.sty') || lower.endsWith('.cls')) {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#4168e1] dark:text-blue-400" />;
  }
  if (lower.endsWith('.bib')) {
    return <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />;
  }
  if (node.isBinary || isBinaryExtension(node.path)) {
    return <FileImage className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />;
  }
  return <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />;
}

export function FileTreePanel({
  project,
  files,
  activeFilePath,
  expandedFolders,
  onToggleFolder,
  onSelectFile,
  onCreateFile,
  onCreateFolder,
  onRenameEntry,
  onDuplicateEntry,
  onMoveEntry,
  onDeleteEntry,
  onSetMainFile,
  onImportFiles,
  onOpenDiskDirectory,
  onOpenSingleDiskFile,
  diskPermissionNeeded,
  onReconnectDisk,
  onReferenceSyncNotice,
}: FileTreePanelProps) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [inputValue, setInputValue] = useState<string>('');
  const [moveTargetDir, setMoveTargetDir] = useState<string>('');
  const [syncReferences, setSyncReferences] = useState<boolean>(true);
  const [modalError, setModalError] = useState<string | null>(null);
  const [draggedPath, setDraggedPath] = useState<string | null>(null);
  const [dropTargetDir, setDropTargetDir] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const importTargetDirRef = useRef<string>('');

  const tree = useMemo(
    () => buildFileTree(files, project.mainFile),
    [files, project.mainFile]
  );

  const allFolders = useMemo(() => listAllFolderPaths(files), [files]);
  const expandedSet = useMemo(() => new Set(expandedFolders), [expandedFolders]);
  const dirPickerSupported = isDirectoryPickerSupported();

  // Đóng menu chuột phải khi nhấp ngoài hoặc nhấn Esc
  useEffect(() => {
    if (!contextMenu) return;
    const onClose = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('click', onClose);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', onClose);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenu]);

  const openCreateModal = (type: 'create-file' | 'create-folder', parentDir: string) => {
    setContextMenu(null);
    setModalError(null);
    setInputValue(type === 'create-file' ? 'moi.tex' : 'thu-muc-moi');
    setModal({type, parentDir});
  };

  const referencePreview = useMemo(() => {
    if (!modal) return null;
    if (modal.type === 'rename') {
      const trimmed = inputValue.trim();
      if (!trimmed || trimmed === modal.node.name) return null;
      const newPath = joinPath(getParentDir(modal.node.path), trimmed);
      return previewProjectReferenceUpdates(files, modal.node.path, newPath, modal.node.kind);
    }
    if (modal.type === 'move') {
      const newPath = joinPath(moveTargetDir, getBaseName(modal.node.path));
      if (newPath === modal.node.path) return null;
      return previewProjectReferenceUpdates(files, modal.node.path, newPath, modal.node.kind);
    }
    return null;
  }, [modal, inputValue, moveTargetDir, files]);

  const openRenameModal = (node: FileTreeNode) => {
    setContextMenu(null);
    setModalError(null);
    setInputValue(node.name);
    setSyncReferences(true);
    setModal({type: 'rename', node});
  };

  const openMoveModal = (node: FileTreeNode) => {
    setContextMenu(null);
    setModalError(null);
    setMoveTargetDir(getParentDir(node.path));
    setSyncReferences(true);
    setModal({type: 'move', node});
  };

  const openDeleteModal = (node: FileTreeNode) => {
    setContextMenu(null);
    setModalError(null);
    setModal({type: 'delete', node});
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setModalError(null);

    if (modal.type === 'create-file' || modal.type === 'create-folder') {
      const err = validateEntryName(inputValue);
      if (err) {
        setModalError(err);
        return;
      }
      const actionErr =
        modal.type === 'create-file'
          ? await onCreateFile(modal.parentDir, inputValue.trim())
          : await onCreateFolder(modal.parentDir, inputValue.trim());
      if (actionErr) {
        setModalError(actionErr);
        return;
      }
      setModal(null);
      return;
    }

    if (modal.type === 'rename') {
      const err = validateEntryName(inputValue);
      if (err) {
        setModalError(err);
        return;
      }
      if (inputValue.trim() === modal.node.name) {
        setModal(null);
        return;
      }
      const res = await onRenameEntry(modal.node.path, inputValue.trim(), syncReferences);
      if (res.error) {
        setModalError(res.error);
        return;
      }
      if (res.totalReplacements > 0 && onReferenceSyncNotice) {
        onReferenceSyncNotice(
          `Đã đổi tên «${modal.node.name}» → «${inputValue.trim()}» và tự động cập nhật ${res.totalReplacements} tham chiếu trong ${res.updatedFilesCount} tệp (${res.updatedFilePaths.join(', ')}).`
        );
      }
      setModal(null);
      return;
    }

    if (modal.type === 'move') {
      const res = await onMoveEntry(modal.node.path, moveTargetDir, syncReferences);
      if (res.error) {
        setModalError(res.error);
        return;
      }
      if (res.totalReplacements > 0 && onReferenceSyncNotice) {
        const destPath = joinPath(moveTargetDir, getBaseName(modal.node.path));
        onReferenceSyncNotice(
          `Đã di chuyển «${modal.node.path}» → «${destPath}» và cập nhật ${res.totalReplacements} tham chiếu trong ${res.updatedFilesCount} tệp.`
        );
      }
      setModal(null);
      return;
    }

    if (modal.type === 'delete') {
      await onDeleteEntry(modal.node.path, modal.node.kind);
      setModal(null);
    }
  };

  const openContextMenuAt = (e: React.MouseEvent, target: FileTreeNode | null) => {
    e.preventDefault();
    e.stopPropagation();
    const x = Math.min(e.clientX, window.innerWidth - 210);
    const y = Math.min(e.clientY, window.innerHeight - 260);
    setContextMenu({x: Math.max(8, x), y: Math.max(8, y), target});
  };

  const triggerImport = (targetDir: string) => {
    setContextMenu(null);
    importTargetDirRef.current = targetDir;
    importInputRef.current?.click();
  };

  const handleDropOnDir = async (e: React.DragEvent, targetDir: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetDir(null);
    if (draggedPath) {
      const src = draggedPath;
      setDraggedPath(null);
      if (getParentDir(src) === targetDir) return;
      const res = await onMoveEntry(src, targetDir, true);
      if (!res.error && res.totalReplacements > 0 && onReferenceSyncNotice) {
        const destPath = joinPath(targetDir, getBaseName(src));
        onReferenceSyncNotice(
          `Đã di chuyển «${src}» → «${destPath}» và tự động cập nhật ${res.totalReplacements} tham chiếu trong ${res.updatedFilesCount} tệp.`
        );
      }
      return;
    }
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await onImportFiles(e.dataTransfer.files, targetDir);
    }
  };

  const renderNode = (node: FileTreeNode, depth: number) => {
    const isExpanded = node.kind === 'folder' && expandedSet.has(node.path);
    const isSelected = node.kind === 'file' && node.path === activeFilePath;
    const isMain = node.kind === 'file' && node.path === project.mainFile;
    const isDropOver = node.kind === 'folder' && dropTargetDir === node.path;

    return (
      <div key={node.path}>
        <div
          draggable
          onDragStart={(e) => {
            setDraggedPath(node.path);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragEnd={() => {
            setDraggedPath(null);
            setDropTargetDir(null);
          }}
          onDragOver={(e) => {
            if (node.kind !== 'folder') return;
            if (draggedPath && isDescendantOrSame(node.path, draggedPath)) return;
            e.preventDefault();
            e.stopPropagation();
            setDropTargetDir(node.path);
          }}
          onDragLeave={() => {
            if (dropTargetDir === node.path) setDropTargetDir(null);
          }}
          onDrop={(e) => {
            if (node.kind === 'folder') {
              handleDropOnDir(e, node.path);
            }
          }}
          onClick={() => {
            if (node.kind === 'folder') onToggleFolder(node.path);
            else onSelectFile(node.path);
          }}
          onContextMenu={(e) => openContextMenuAt(e, node)}
          style={{paddingLeft: `${10 + depth * 14}px`}}
          title={
            isMain
              ? `${node.path} (Tệp biên dịch chính — nhấp chuột phải để tuỳ chọn)`
              : `${node.path} (Nhấp chuột phải để đổi tên, nhân bản, di chuyển hoặc xoá)`
          }
          className={`group flex h-7 cursor-pointer items-center gap-1.5 pr-2 text-xs select-none transition-colors ${
            isDropOver
              ? 'bg-[#4168e1]/15 text-[#4168e1] ring-1 ring-inset ring-[#4168e1]'
              : isSelected
              ? 'bg-[#4168e1]/10 font-medium text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
              : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
          }`}
        >
          {node.kind === 'folder' ? (
            <>
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              )}
              {isExpanded ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
              )}
            </>
          ) : (
            <>
              <span className="w-3.5 shrink-0" />
              {getFileIcon(node)}
            </>
          )}

          <span className="min-w-0 flex-1 truncate">{node.name}</span>

          {isMain && (
            <span
              className="shrink-0 text-[10px] font-medium text-[#4168e1] dark:text-blue-400"
              title="Tệp chính được đưa vào trình biên dịch"
            >
              Chính
            </span>
          )}
        </div>

        {node.kind === 'folder' && isExpanded && (
          <div>
            {node.children.length === 0 ? (
              <div
                style={{paddingLeft: `${30 + depth * 14}px`}}
                className="py-1 text-[11px] italic text-zinc-400 dark:text-zinc-500"
              >
                Trống
              </div>
            ) : (
              node.children.map((child) => renderNode(child, depth + 1))
            )}
          </div>
        )}
      </div>
    );
  };

  const sourceLabel =
    project.sourceType === 'fs-directory'
      ? 'Thư mục trên máy'
      : project.sourceType === 'fs-single-file'
      ? 'Tệp trên máy'
      : 'Lưu trong trình duyệt';

  return (
    <div className="flex h-full flex-col">
      {/* Thông tin dự án & nút thao tác tệp */}
      <div className="border-b border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {project.name}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{sourceLabel}</p>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => openCreateModal('create-file', '')}
              title="Tạo tệp mới trong dự án"
              className="flex h-7 w-7 items-center justify-center rounded text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => openCreateModal('create-folder', '')}
              title="Tạo thư mục mới trong dự án"
              className="flex h-7 w-7 items-center justify-center rounded text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => triggerImport('')}
              title="Nhập thêm tệp (.tex, .bib, .sty, ảnh...) từ máy tính"
              className="flex h-7 w-7 items-center justify-center rounded text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Nút mở thư mục thật / mở tệp .tex thật trên đĩa */}
        <div className="mt-2 flex items-center gap-1.5">
          {dirPickerSupported && (
            <button
              type="button"
              onClick={onOpenDiskDirectory}
              title="Mở thư mục dự án trên máy tính (tự ghi trực tiếp xuống đĩa qua File System Access API)"
              className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <FolderOpen className="h-3 w-3 shrink-0" />
              <span>Mở thư mục</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSingleDiskFile}
            title="Mở một tệp .tex riêng lẻ từ máy tính"
            className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <FileCode2 className="h-3 w-3 shrink-0" />
            <span>Mở tệp .tex</span>
          </button>
        </div>

        {diskPermissionNeeded && onReconnectDisk && (
          <button
            type="button"
            onClick={onReconnectDisk}
            className="mt-2 w-full rounded border border-amber-300 bg-amber-50 px-2 py-1.5 text-left text-[11px] text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
          >
            Cấp lại quyền ghi xuống thư mục trên máy để đồng bộ tự động.
          </button>
        )}

        <input
          ref={importInputRef}
          type="file"
          multiple
          onChange={async (e) => {
            if (e.target.files && e.target.files.length > 0) {
              await onImportFiles(e.target.files, importTargetDirRef.current);
            }
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>

      {/* Cây thư mục chính */}
      <div
        className={`min-h-0 flex-1 overflow-auto py-1.5 ${
          dropTargetDir === '' ? 'bg-[#4168e1]/5 ring-1 ring-inset ring-[#4168e1]/50' : ''
        }`}
        onContextMenu={(e) => openContextMenuAt(e, null)}
        onDragOver={(e) => {
          e.preventDefault();
          setDropTargetDir('');
        }}
        onDragLeave={() => {
          if (dropTargetDir === '') setDropTargetDir(null);
        }}
        onDrop={(e) => handleDropOnDir(e, '')}
      >
        {tree.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Thư mục dự án đang trống. Nhấn nút tạo tệp mới ở trên để bắt đầu.
          </div>
        ) : (
          tree.map((node) => renderNode(node, 0))
        )}
      </div>

      {/* Menu chuột phải */}
      {contextMenu && (
        <div
          style={{left: contextMenu.x, top: contextMenu.y}}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 min-w-[196px] rounded-md border border-zinc-200 bg-white py-1 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          role="menu"
        >
          {(!contextMenu.target || contextMenu.target.kind === 'folder') && (
            <>
              <button
                type="button"
                onClick={() => openCreateModal('create-file', contextMenu.target?.path || '')}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-zinc-500" />
                <span>Tạo tệp mới tại đây</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal('create-folder', contextMenu.target?.path || '')}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FolderPlus className="h-3.5 w-3.5 text-zinc-500" />
                <span>Tạo thư mục mới tại đây</span>
              </button>
              <button
                type="button"
                onClick={() => triggerImport(contextMenu.target?.path || '')}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Upload className="h-3.5 w-3.5 text-zinc-500" />
                <span>Nhập tệp vào đây</span>
              </button>
            </>
          )}

          {contextMenu.target && (
            <>
              {contextMenu.target.kind === 'folder' && (
                <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              )}

              {contextMenu.target.kind === 'file' &&
                contextMenu.target.name.toLowerCase().endsWith('.tex') &&
                contextMenu.target.path !== project.mainFile && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetMainFile(contextMenu.target!.path);
                      setContextMenu(null);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Star className="h-3.5 w-3.5 text-[#4168e1]" />
                    <span>Đặt làm tệp biên dịch chính</span>
                  </button>
                )}

              <button
                type="button"
                onClick={() => openRenameModal(contextMenu.target!)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Pencil className="h-3.5 w-3.5 text-zinc-500" />
                <span>Đổi tên</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const targetPath = contextMenu.target!.path;
                  setContextMenu(null);
                  await onDuplicateEntry(targetPath);
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Copy className="h-3.5 w-3.5 text-zinc-500" />
                <span>Nhân bản</span>
              </button>

              <button
                type="button"
                onClick={() => openMoveModal(contextMenu.target!)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FolderInput className="h-3.5 w-3.5 text-zinc-500" />
                <span>Di chuyển tới thư mục…</span>
              </button>

              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />

              <button
                type="button"
                onClick={() => openDeleteModal(contextMenu.target!)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xoá…</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Hộp thoại Tạo mới / Đổi tên / Di chuyển / Xác nhận xoá */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModal(null)}
        >
          <form
            onSubmit={handleModalSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-lg border border-zinc-200 bg-white p-5 text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <h3 className="text-sm font-semibold">
              {modal.type === 'create-file' && 'Tạo tệp mới'}
              {modal.type === 'create-folder' && 'Tạo thư mục mới'}
              {modal.type === 'rename' && `Đổi tên ${modal.node.kind === 'folder' ? 'thư mục' : 'tệp'}`}
              {modal.type === 'move' && `Di chuyển «${modal.node.name}»`}
              {modal.type === 'delete' && `Xác nhận xoá ${modal.node.kind === 'folder' ? 'thư mục' : 'tệp'}`}
            </h3>

            {(modal.type === 'create-file' || modal.type === 'create-folder') && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Vị trí: <span className="font-mono">{modal.parentDir || '/ (gốc dự án)'}</span>
                </p>
                <input
                  type="text"
                  autoFocus
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                />
              </div>
            )}

            {modal.type === 'rename' && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Đường dẫn hiện tại: <span className="font-mono">{modal.node.path}</span>
                </p>
                <input
                  type="text"
                  autoFocus
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                />
              </div>
            )}

            {modal.type === 'move' && (
              <div className="mt-3 space-y-2">
                <label className="block text-xs text-zinc-600 dark:text-zinc-400" htmlFor="move-dir-select">
                  Chọn thư mục đích:
                </label>
                <select
                  id="move-dir-select"
                  value={moveTargetDir}
                  onChange={(e) => setMoveTargetDir(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {allFolders
                    .filter((dir) =>
                      modal.node.kind === 'folder'
                        ? !isDescendantOrSame(dir, modal.node.path)
                        : true
                    )
                    .map((dir) => (
                      <option key={dir || '__root__'} value={dir}>
                        {dir ? `/${dir}` : '/ (thư mục gốc dự án)'}
                      </option>
                    ))}
                </select>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Đường dẫn mới:{' '}
                  <span className="font-mono">
                    {joinPath(moveTargetDir, getBaseName(modal.node.path))}
                  </span>
                </p>
              </div>
            )}

            {(modal.type === 'rename' || modal.type === 'move') && (
              <div className="mt-3 rounded-md border border-zinc-200 bg-zinc-50/80 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                <label className="flex cursor-pointer items-start gap-2 text-xs text-zinc-700 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={syncReferences}
                    onChange={(e) => setSyncReferences(e.target.checked)}
                    className="mt-0.5 rounded border-zinc-300 accent-[#4168e1]"
                  />
                  <span>
                    Tự động cập nhật tham chiếu LaTeX (\input, \include, \includegraphics, \bibliography…)
                  </span>
                </label>
                {referencePreview && referencePreview.totalMatches > 0 ? (
                  <div className="mt-2 space-y-1 border-t border-zinc-200 pt-2 text-[11px] text-[#4168e1] dark:border-zinc-800 dark:text-blue-400">
                    <div className="font-medium">
                      Phát hiện {referencePreview.totalMatches} tham chiếu trong{' '}
                      {referencePreview.files.length} tệp:
                    </div>
                    <ul className="max-h-24 space-y-0.5 overflow-auto font-mono text-[10.5px] text-zinc-600 dark:text-zinc-400">
                      {referencePreview.files.map((item) => (
                        <li key={item.filePath} className="truncate">
                          {item.filePath} (dòng {item.lines.slice(0, 6).join(', ')}
                          {item.lines.length > 6 ? '…' : ''})
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Chưa thấy lệnh LaTeX nào tham chiếu trực tiếp tới đường dẫn cũ.
                  </p>
                )}
              </div>
            )}

            {modal.type === 'delete' && (
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                <p>
                  Bạn có chắc chắn muốn xoá{' '}
                  <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {modal.node.path}
                  </span>
                  ?
                </p>
                {modal.node.kind === 'folder' && (
                  <p className="text-amber-700 dark:text-amber-400">
                    Toàn bộ tệp và thư mục con bên trong sẽ bị xoá vĩnh viễn.
                  </p>
                )}
                {modal.node.path === project.mainFile && (
                  <p className="text-red-600 dark:text-red-400">
                    Đây đang là tệp biên dịch chính của dự án.
                  </p>
                )}
              </div>
            )}

            {modalError && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">{modalError}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Huỷ
              </button>
              <button
                type="submit"
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium text-white transition-colors ${
                  modal.type === 'delete'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#4168e1] hover:bg-[#3557c4]'
                }`}
              >
                {modal.type === 'delete' ? 'Xoá' : 'Xác nhận'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
