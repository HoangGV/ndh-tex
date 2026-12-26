import {
  Check,
  Copy,
  FileCode2,
  FolderOpen,
  HardDrive,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {ProjectRecord} from '../storage/types';
import {
  COLOR_THEMES,
  DOCUMENT_TYPES,
  SUBJECTS,
  type DocumentTypeId,
  type SubjectId,
} from '../templates/ndhtexCatalog';

interface StartScreenProps {
  open: boolean;
  projects: ProjectRecord[];
  activeProjectId: string;
  onClose: () => void;
  onOpenProject: (projectId: string) => Promise<void>;
  onCreateProject: (options: {
    name: string;
    docType: DocumentTypeId;
    subject: SubjectId;
    colorPreset: string;
  }) => Promise<void>;
  onRenameProject: (projectId: string, newName: string) => Promise<void>;
  onDuplicateProject: (projectId: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onOpenDiskDirectory: () => Promise<void>;
  onOpenSingleDiskFile: () => Promise<void>;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const d = new Date(timestamp);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function getDocTypeLabel(id?: DocumentTypeId): string {
  if (!id) return 'Tài liệu LaTeX';
  return DOCUMENT_TYPES.find((d) => d.id === id)?.label ?? 'Tài liệu LaTeX';
}

function getSubjectLabel(id?: SubjectId): string {
  if (!id) return '';
  return SUBJECTS.find((s) => s.id === id)?.shortLabel ?? '';
}

export function StartScreen({
  open,
  projects,
  activeProjectId,
  onClose,
  onOpenProject,
  onCreateProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onOpenDiskDirectory,
  onOpenSingleDiskFile,
}: StartScreenProps) {
  const [query, setQuery] = useState('');
  const [selectedDocType, setSelectedDocType] = useState<DocumentTypeId>('dethi');
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('vatli');
  const [selectedColor, setSelectedColor] = useState<string>('xanh');
  const [projectName, setProjectName] = useState<string>('Đề thi Vật lí 12');
  const [isCreating, setIsCreating] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const hay = `${p.name} ${getDocTypeLabel(p.docType)} ${getSubjectLabel(p.subject)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [projects, query]);

  if (!open) return null;

  const suggestProjectName = (docType: DocumentTypeId, subject: SubjectId) => {
    const docLabel = DOCUMENT_TYPES.find((d) => d.id === docType)?.label ?? 'Tài liệu';
    const subLabel = SUBJECTS.find((s) => s.id === subject)?.shortLabel ?? '';
    return `${docLabel} ${subLabel}`.trim();
  };

  const handleSelectDocType = (nextDoc: DocumentTypeId) => {
    const prevSuggested = suggestProjectName(selectedDocType, selectedSubject);
    setSelectedDocType(nextDoc);
    if (!projectName.trim() || projectName.trim() === prevSuggested || projectName.trim() === 'Đề thi Vật lí 12') {
      setProjectName(suggestProjectName(nextDoc, selectedSubject));
    }
  };

  const handleSelectSubject = (nextSub: SubjectId) => {
    const prevSuggested = suggestProjectName(selectedDocType, selectedSubject);
    setSelectedSubject(nextSub);
    if (!projectName.trim() || projectName.trim() === prevSuggested || projectName.trim() === 'Đề thi Vật lí 12') {
      setProjectName(suggestProjectName(selectedDocType, nextSub));
    }
  };

  const handleCreate = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      await onCreateProject({
        name: projectName.trim() || suggestProjectName(selectedDocType, selectedSubject),
        docType: selectedDocType,
        subject: selectedSubject,
        colorPreset: selectedColor,
      });
      onClose();
    } finally {
      setIsCreating(false);
    }
  };

  const commitRename = async () => {
    if (!renamingId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      await onRenameProject(renamingId, trimmed);
    }
    setRenamingId(null);
    setRenameDraft('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quản lí dự án NDH τex"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        {/* Thanh đầu màn hình khởi đầu */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <img
              src="/icon-ndh-tex.webp"
              alt="Logo NDH τex"
              className="h-7 w-7 rounded object-contain"
            />
            <div>
              <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                Dự án &amp; Khung tài liệu NDH <span className="text-[#4168e1] dark:text-blue-400">τ</span>ex
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Quản lí dự án đã lưu cục bộ hoặc tạo mới theo loại tài liệu và môn học kèm gói ndhtex.sty
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 px-3 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <X className="h-3.5 w-3.5" />
            <span>Quay lại soạn thảo</span>
          </button>
        </div>

        {/* Nội dung 2 cột: Trái = Tạo dự án mới từ khung tài liệu + môn học | Phải = Danh sách dự án đã lưu */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-200 overflow-auto lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-zinc-800">
          {/* Cột trái (7/12): Tạo dự án mới */}
          <div className="space-y-5 p-6 lg:col-span-7">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Tạo dự án mới
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Mỗi dự án mới tự động sao chép sẵn <code className="font-mono">ndhtex.sty</code> và tách riêng khối giao diện để đổi mẫu bất kì lúc nào.
              </p>
            </div>

            {/* 1. Loại tài liệu */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                1. Chọn loại tài liệu
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {DOCUMENT_TYPES.map((dt) => {
                  const active = selectedDocType === dt.id;
                  return (
                    <button
                      key={dt.id}
                      type="button"
                      onClick={() => handleSelectDocType(dt.id)}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? 'border-[#4168e1] bg-[#4168e1]/8 dark:border-blue-500 dark:bg-[#4168e1]/15'
                          : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            active
                              ? 'text-[#4168e1] dark:text-blue-300'
                              : 'text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          {dt.label}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                          {dt.documentClass}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {dt.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Nội dung mẫu theo môn */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                2. Nội dung mẫu theo môn học
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {SUBJECTS.map((sub) => {
                  const active = selectedSubject === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleSelectSubject(sub.id)}
                      className={`rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#4168e1] bg-[#4168e1] text-white'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Màu chủ đề ban đầu */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  3. Màu chủ đề ban đầu
                </label>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {COLOR_THEMES.find((c) => c.id === selectedColor)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_THEMES.map((c) => {
                  const active = selectedColor === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedColor(c.id)}
                      title={c.label}
                      className={`flex h-7 w-7 items-center justify-center rounded-md border transition-transform ${
                        active
                          ? 'scale-105 border-zinc-900 ring-2 ring-[#4168e1]/40 dark:border-white'
                          : 'border-zinc-200 hover:scale-105 dark:border-zinc-700'
                      }`}
                      style={{backgroundColor: c.vua}}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Tên dự án & Nút tạo */}
            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1">
                <label
                  htmlFor="new-project-name"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  4. Tên dự án
                </label>
                <input
                  id="new-project-name"
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreate();
                  }}
                  placeholder="Ví dụ: Đề kiểm tra giữa kì I Vật lí 12"
                  className="h-9 w-full rounded-md border border-zinc-300 bg-white px-3 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <button
                type="button"
                onClick={handleCreate}
                disabled={isCreating}
                className="flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#4168e1] px-4 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#3557c4] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>{isCreating ? 'Đang khởi tạo…' : 'Tạo dự án mới'}</span>
              </button>
            </div>
          </div>

          {/* Cột phải (5/12): Danh sách dự án đã lưu & mở từ đĩa */}
          <div className="flex min-h-0 flex-col bg-zinc-50/60 p-6 lg:col-span-5 dark:bg-zinc-900/30">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Dự án gần đây
              </h3>
              <span className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                {projects.length} dự án
              </span>
            </div>

            {/* Mở từ máy tính */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onOpenDiskDirectory();
                  onClose();
                }}
                className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#4168e1] dark:text-blue-400" />
                <span>Mở thư mục</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onOpenSingleDiskFile();
                  onClose();
                }}
                className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FileCode2 className="h-3.5 w-3.5 text-[#4168e1] dark:text-blue-400" />
                <span>Mở tệp .tex</span>
              </button>
            </div>

            {/* Lọc nhanh dự án */}
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Lọc dự án theo tên, loại hoặc môn…"
                className="h-8 w-full rounded-md border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            {/* Danh sách dự án */}
            <div className="mt-3 min-h-[240px] flex-1 space-y-2 overflow-auto pr-0.5">
              {filteredProjects.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  Không tìm thấy dự án phù hợp.
                </p>
              ) : (
                filteredProjects.map((p) => {
                  const isCurrent = p.id === activeProjectId;
                  const isRenaming = renamingId === p.id;
                  const isConfirmDelete = confirmDeleteId === p.id;
                  const metaParts = [
                    getDocTypeLabel(p.docType),
                    getSubjectLabel(p.subject),
                    formatRelativeTime(p.updatedAt),
                  ].filter(Boolean);

                  return (
                    <div
                      key={p.id}
                      className={`rounded-lg border p-3 transition-colors ${
                        isCurrent
                          ? 'border-[#4168e1]/60 bg-white dark:border-blue-500/60 dark:bg-zinc-900'
                          : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700'
                      }`}
                    >
                      {isRenaming ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename();
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            className="h-7 flex-1 rounded border border-[#4168e1] bg-white px-2 text-xs text-zinc-900 focus:outline-none dark:bg-zinc-950 dark:text-zinc-100"
                          />
                          <button
                            type="button"
                            onClick={commitRename}
                            className="h-7 rounded bg-[#4168e1] px-2 text-xs font-medium text-white"
                          >
                            Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            className="h-7 rounded border border-zinc-200 px-2 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                          >
                            Huỷ
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              if (!isCurrent) await onOpenProject(p.id);
                              onClose();
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                {p.name}
                              </span>
                              {p.sourceType !== 'indexeddb' && (
                                <HardDrive
                                  className="h-3 w-3 shrink-0 text-zinc-400"
                                  aria-label="Mở từ thư mục trên đĩa"
                                />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                              {metaParts.join(' · ')}
                              {isCurrent ? ' · Đang mở' : ''}
                            </p>
                          </button>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(p.id);
                                setRenameDraft(p.name);
                                setConfirmDeleteId(null);
                              }}
                              title="Đổi tên dự án"
                              className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateProject(p.id)}
                              title="Nhân bản dự án"
                              className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(isConfirmDelete ? null : p.id)}
                              title="Xoá dự án"
                              className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {isConfirmDelete && (
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-zinc-200 pt-2 text-[11px] dark:border-zinc-800">
                          <span className="text-red-600 dark:text-red-400">
                            Xoá vĩnh viễn dự án này?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-zinc-200 px-2 py-0.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                              Huỷ
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setConfirmDeleteId(null);
                                await onDeleteProject(p.id);
                              }}
                              className="rounded bg-red-600 px-2 py-0.5 font-medium text-white hover:bg-red-700"
                            >
                              Xoá
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
