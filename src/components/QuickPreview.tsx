import 'katex/dist/katex.min.css';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Cpu,
  FileText,
  Image as ImageIcon,
  ListTree,
  Pencil,
  Play,
  X,
} from 'lucide-react';
import type {ProjectFileRecord} from '../storage/types';
import {
  renderLatexToSegments,
  type LatexMediaRef,
  type RenderedLatexSegment,
} from '../preview/katexRenderer';
import {
  parseLatexForQuickPreview,
  type KnowledgeBoxBlock,
  type NdhBoxKind,
  type QuestionBlock,
  type QuickPreviewBlock,
} from '../preview/quickPreviewParser';

interface QuickPreviewProps {
  activeFile: ProjectFileRecord | null;
  mainFile: ProjectFileRecord | null;
  files: ProjectFileRecord[];
  cursorFilePath: string;
  cursorLine: number;
  onJumpToSource: (filePath: string, line: number) => void;
  onRequestPdfCompile: () => void;
}

const QUESTION_KIND_LABELS: Record<QuestionBlock['questionKind'], string> = {
  mcq: 'Trắc nghiệm',
  tf: 'Đúng - Sai',
  short: 'Trả lời ngắn',
  essay: 'Tự luận',
};

const CHOICE_TINTS = [
  {
    idle: 'border-sky-200/80 bg-sky-50/45 text-zinc-800 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-zinc-100',
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300',
  },
  {
    idle: 'border-indigo-200/80 bg-indigo-50/40 text-zinc-800 dark:border-indigo-900/60 dark:bg-indigo-950/20 dark:text-zinc-100',
    badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300',
  },
  {
    idle: 'border-amber-200/80 bg-amber-50/45 text-zinc-800 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-zinc-100',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300',
  },
  {
    idle: 'border-rose-200/80 bg-rose-50/40 text-zinc-800 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-zinc-100',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300',
  },
];

function getBoxToneClasses(kind: NdhBoxKind): {
  card: string;
  headerText: string;
  subLabel: string;
} {
  if (kind === 'ndhluuy' || kind === 'ndhchuy') {
    return {
      card: 'border-amber-200/90 bg-amber-50/50 dark:border-amber-800/60 dark:bg-amber-950/20',
      headerText: 'text-amber-900 dark:text-amber-200',
      subLabel: 'text-amber-700/80 dark:text-amber-400/90',
    };
  }
  if (kind === 'ndhphuongphap' || kind === 'ndhdang') {
    return {
      card: 'border-emerald-200/90 bg-emerald-50/45 dark:border-emerald-800/60 dark:bg-emerald-950/20',
      headerText: 'text-emerald-900 dark:text-emerald-200',
      subLabel: 'text-emerald-700/80 dark:text-emerald-400/90',
    };
  }
  if (kind === 'ndhcongthuc') {
    return {
      card: 'border-[#4168e1]/30 bg-[#4168e1]/[0.05] dark:border-blue-800/60 dark:bg-blue-950/25',
      headerText: 'text-[#2844a6] dark:text-blue-200',
      subLabel: 'text-[#4168e1] dark:text-blue-400',
    };
  }
  return {
    card: 'border-sky-200/90 bg-sky-50/45 dark:border-sky-800/60 dark:bg-sky-950/20',
    headerText: 'text-sky-950 dark:text-sky-100',
    subLabel: 'text-sky-700/80 dark:text-sky-400/90',
  };
}

function resolveImageBlobUrl(
  rawPath: string | undefined,
  imageUrlMap: Map<string, string>
): string | null {
  if (!rawPath) return null;
  const cleaned = rawPath.trim().replace(/^\.\//, '').toLowerCase();
  if (imageUrlMap.has(cleaned)) return imageUrlMap.get(cleaned) ?? null;

  for (const ext of ['.png', '.jpg', '.jpeg', '.webp', '.svg']) {
    if (imageUrlMap.has(cleaned + ext)) return imageUrlMap.get(cleaned + ext) ?? null;
  }

  // Khớp theo đuôi đường dẫn khi dùng \graphicspath{{images/}}
  for (const [key, url] of imageUrlMap.entries()) {
    if (key.endsWith('/' + cleaned) || key === cleaned) return url;
    for (const ext of ['.png', '.jpg', '.jpeg', '.webp', '.svg']) {
      if (key.endsWith('/' + cleaned + ext)) return url;
    }
  }
  return null;
}

const LatexRichContent: React.FC<{
  source: string;
  imageUrlMap: Map<string, string>;
  onRequestPdfCompile: () => void;
  className?: string;
}> = React.memo(({source, imageUrlMap, onRequestPdfCompile, className}) => {
  const segments = useMemo<RenderedLatexSegment[]>(() => renderLatexToSegments(source), [source]);

  if (segments.length === 0) return null;

  return (
    <div className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === 'html' && seg.html) {
          return (
            <div
              key={idx}
              className="leading-relaxed [&_.katex-display]:my-1.5 [&_.katex-display]:overflow-x-auto [&_.katex]:text-[1.03em]"
              dangerouslySetInnerHTML={{__html: seg.html}}
            />
          );
        }
        if (seg.type === 'media' && seg.media) {
          return (
            <InlineMediaChip
              key={idx}
              media={seg.media}
              imageUrlMap={imageUrlMap}
              onRequestPdfCompile={onRequestPdfCompile}
            />
          );
        }
        return null;
      })}
    </div>
  );
});
LatexRichContent.displayName = 'LatexRichContent';

const InlineMediaChip: React.FC<{
  media: LatexMediaRef;
  imageUrlMap: Map<string, string>;
  onRequestPdfCompile: () => void;
}> = ({media, imageUrlMap, onRequestPdfCompile}) => {
  if (media.kind === 'image') {
    const resolvedUrl = resolveImageBlobUrl(media.path, imageUrlMap);
    if (resolvedUrl) {
      return (
        <figure className="my-2 flex flex-col items-center">
          <img
            src={resolvedUrl}
            alt={media.caption || media.path || 'Hình minh hoạ'}
            referrerPolicy="no-referrer"
            className="max-h-60 max-w-full rounded-lg border border-zinc-200 bg-white object-contain p-1 dark:border-zinc-700 dark:bg-zinc-950"
          />
          {media.caption && (
            <figcaption className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {media.caption}
            </figcaption>
          )}
        </figure>
      );
    }
    return (
      <div className="my-2 inline-flex items-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
        <ImageIcon className="h-4 w-4 shrink-0 text-zinc-400" />
        <span>Chưa tìm thấy tệp ảnh:</span>
        <code className="font-mono text-zinc-800 dark:text-zinc-200">{media.path}</code>
      </div>
    );
  }

  return (
    <div className="my-2 flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50/90 px-3 py-2 text-xs text-zinc-600 dark:border-zinc-700/80 dark:bg-zinc-800/60 dark:text-zinc-300">
      <div className="flex min-w-0 items-center gap-2">
        <Cpu className="h-4 w-4 shrink-0 text-[#4168e1] dark:text-blue-400" />
        <span className="truncate font-medium">
          {media.kind === 'circuitikz' ? 'Sơ đồ mạch điện (CircuiTikZ)' : 'Hình vẽ đồ hoạ (TikZ)'}
        </span>
      </div>
      <button
        type="button"
        onClick={onRequestPdfCompile}
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 whitespace-nowrap transition-colors hover:border-[#4168e1]/50 hover:text-[#4168e1] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:text-blue-400"
      >
        <Play className="h-2.5 w-2.5" />
        Xem trong Dịch PDF
      </button>
    </div>
  );
};

export const QuickPreview: React.FC<QuickPreviewProps> = ({
  activeFile,
  mainFile,
  files,
  cursorFilePath,
  cursorLine,
  onJumpToSource,
  onRequestPdfCompile,
}) => {
  const [showAnswers, setShowAnswers] = useState<boolean>(true);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [outlineOpen, setOutlineOpen] = useState<boolean>(false);

  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const lastScrolledBlockIdRef = useRef<string | null>(null);

  const doc = useMemo(
    () => parseLatexForQuickPreview(activeFile, mainFile, files),
    [activeFile, mainFile, files]
  );

  // Tạo Blob URL cho toàn bộ ảnh nhị phân trong dự án (dọn dẹp tự động khi danh sách tệp đổi)
  const imageUrlMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of files) {
      if (f.kind !== 'file' || !f.isBinary || !f.binary) continue;
      const lowerPath = f.path.toLowerCase();
      if (!/\.(png|jpe?g|webp|gif|svg)$/i.test(lowerPath)) continue;
      const mime = lowerPath.endsWith('.svg')
        ? 'image/svg+xml'
        : lowerPath.endsWith('.jpg') || lowerPath.endsWith('.jpeg')
          ? 'image/jpeg'
          : lowerPath.endsWith('.webp')
            ? 'image/webp'
            : lowerPath.endsWith('.gif')
              ? 'image/gif'
              : 'image/png';
      const copy = new Uint8Array(f.binary.byteLength);
      copy.set(f.binary);
      const url = URL.createObjectURL(new Blob([copy], {type: mime}));
      map.set(lowerPath, url);
    }
    return map;
  }, [files]);

  useEffect(() => {
    return () => {
      for (const url of imageUrlMap.values()) {
        URL.revokeObjectURL(url);
      }
    };
  }, [imageUrlMap]);

  // Xác định khối tương ứng với vị trí con trỏ hiện tại trong trình soạn thảo
  const activeBlockId = useMemo<string | null>(() => {
    if (!cursorFilePath || cursorLine <= 0) return null;
    for (const block of doc.blocks) {
      if (
        block.sourceFile === cursorFilePath &&
        cursorLine >= block.startLine &&
        cursorLine <= block.endLine
      ) {
        return block.id;
      }
    }
    return null;
  }, [doc.blocks, cursorFilePath, cursorLine]);

  // Khi con trỏ chuyển sang một khối mới trong mã LaTeX, cuộn nhẹ thẻ tương ứng vào khung nhìn
  useEffect(() => {
    if (!activeBlockId || activeBlockId === lastScrolledBlockIdRef.current) return;
    lastScrolledBlockIdRef.current = activeBlockId;
    const el = cardRefs.current.get(activeBlockId);
    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }
  }, [activeBlockId]);

  const collapsibleIds = useMemo(
    () =>
      doc.blocks
        .filter((b) => b.type === 'question' || b.type === 'box')
        .map((b) => b.id),
    [doc.blocks]
  );

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allCollapsed =
    collapsibleIds.length > 0 && collapsibleIds.every((id) => collapsedIds.has(id));

  const handleToggleCollapseAll = () => {
    if (allCollapsed) {
      setCollapsedIds(new Set());
    } else {
      setCollapsedIds(new Set(collapsibleIds));
    }
  };

  const outlineItems = useMemo(
    () =>
      doc.blocks.filter(
        (b): b is Extract<QuickPreviewBlock, {type: 'section' | 'question' | 'box'}> =>
          b.type === 'section' || b.type === 'question' || b.type === 'box'
      ),
    [doc.blocks]
  );

  const jumpToBlockCard = (block: QuickPreviewBlock) => {
    setOutlineOpen(false);
    const el = cardRefs.current.get(block.id);
    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
    onJumpToSource(block.sourceFile, block.startLine);
  };

  const statsSummaryText = useMemo(() => {
    const s = doc.stats;
    if (s.totalQuestions > 0) {
      const breakdown = `${s.mcqCount}·${s.tfCount}·${s.shortCount}${s.essayCount > 0 ? `·${s.essayCount}` : ''}`;
      return `${s.totalQuestions} câu · ${breakdown}`;
    }
    if (s.boxCount > 0 || s.sectionCount > 0) {
      const parts: string[] = [];
      if (s.sectionCount > 0) parts.push(`${s.sectionCount} mục`);
      if (s.boxCount > 0) parts.push(`${s.boxCount} hộp kiến thức`);
      return parts.join(' · ');
    }
    return 'Cấu trúc trực tiếp';
  }, [doc.stats]);

  const registerCardRef = (id: string) => (el: HTMLElement | null) => {
    if (el) cardRefs.current.set(id, el);
    else cardRefs.current.delete(id);
  };

  return (
    <div className="relative flex h-full flex-col bg-zinc-50/75 dark:bg-zinc-950/65">
      {/* Thanh điều khiển Xem nhanh gọn gàng */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAnswers((prev) => !prev)}
            aria-pressed={showAnswers}
            title={
              showAnswers
                ? 'Đáp án & lời giải đang hiện — bấm để ẩn'
                : 'Đáp án & lời giải đang ẩn — bấm để hiện'
            }
            className={`inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
              showAnswers
                ? 'border-[#4168e1]/35 bg-[#4168e1]/12 text-[#4168e1] hover:bg-[#4168e1]/20 dark:border-blue-500/40 dark:bg-[#4168e1]/25 dark:text-blue-300'
                : 'border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Đáp án</span>
          </button>

          {collapsibleIds.length > 0 && (
            <button
              type="button"
              onClick={handleToggleCollapseAll}
              aria-pressed={allCollapsed}
              title={
                allCollapsed
                  ? 'Đang thu gọn tất cả — bấm để mở hết'
                  : 'Bấm để thu gọn toàn bộ thẻ câu hỏi và hộp kiến thức'
              }
              className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                allCollapsed
                  ? 'border-[#4168e1]/35 bg-[#4168e1]/12 text-[#4168e1] hover:bg-[#4168e1]/20 dark:border-blue-500/40 dark:bg-[#4168e1]/25 dark:text-blue-300'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              {allCollapsed ? (
                <ChevronsUpDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronsDownUp className="h-3.5 w-3.5" />
              )}
              <span>{allCollapsed ? 'Mở hết' : 'Thu gọn'}</span>
            </button>
          )}

          {outlineItems.length > 0 && (
            <button
              type="button"
              onClick={() => setOutlineOpen((o) => !o)}
              aria-expanded={outlineOpen}
              className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                outlineOpen
                  ? 'border-[#4168e1]/35 bg-[#4168e1]/12 text-[#4168e1] dark:border-blue-500/40 dark:bg-[#4168e1]/25 dark:text-blue-300'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
              title="Mở nhanh mục lục các phần và câu hỏi"
            >
              <ListTree className="h-3.5 w-3.5" />
              <span>Mục lục</span>
            </button>
          )}
        </div>

        <div
          className="shrink-0 truncate text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400"
          title="Tổng số câu (Trắc nghiệm · Đúng-Sai · Trả lời ngắn · Tự luận)"
        >
          {statsSummaryText}
        </div>
      </div>

      {/* Bảng mục lục thả xuống khi người dùng bấm Mục lục */}
      {outlineOpen && (
        <div className="absolute top-9 right-3 left-3 z-20 max-h-72 overflow-y-auto rounded-lg border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          <div className="mb-1.5 flex items-center justify-between px-2 py-0.5">
            <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
              Mục lục tài liệu ({outlineItems.length})
            </span>
            <button
              type="button"
              onClick={() => setOutlineOpen(false)}
              className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
              aria-label="Đóng mục lục"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {outlineItems.map((item) => {
              const label =
                item.type === 'section'
                  ? item.title
                  : item.type === 'question'
                    ? `${item.labelPrefix} ${item.index} · ${QUESTION_KIND_LABELS[item.questionKind]}${item.codeId ? ` · ${item.codeId}` : ''}`
                    : item.title;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToBlockCard(item)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                    item.type === 'section'
                      ? 'font-semibold text-zinc-900 dark:text-zinc-100'
                      : 'pl-4 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-400 tabular-nums">
                    d.{item.startLine}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Danh sách thẻ cấu trúc Xem nhanh */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
        {doc.blocks.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <FileText className="mb-3 h-8 w-8 text-zinc-300 dark:text-zinc-600" />
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
              Chưa có khối nội dung nào để hiển thị
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Hãy thêm câu hỏi <code className="font-mono">\begin&#123;ex&#125;</code>, hộp kiến thức{' '}
              <code className="font-mono">\begin&#123;ndhghinho&#125;</code> hoặc nội dung vào giữa{' '}
              <code className="font-mono">\begin&#123;document&#125;</code> và{' '}
              <code className="font-mono">\end&#123;document&#125;</code>.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-3">
            {doc.blocks.map((block) => {
              const isActive = block.id === activeBlockId;

              if (block.type === 'header') {
                return (
                  <div
                    key={block.id}
                    ref={registerCardRef(block.id)}
                    className={`rounded-xl border bg-white p-4 transition-colors dark:bg-zinc-900 ${
                      isActive
                        ? 'border-[#4168e1]/60 ring-2 ring-[#4168e1]/20'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        {(block.organization || block.school) && (
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                            {[block.organization, block.school].filter(Boolean).join(' · ')}
                          </div>
                        )}
                        <h2 className="mt-0.5 text-base font-bold text-zinc-900 dark:text-zinc-50">
                          {block.examTitle}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                          {block.subject && <span>Môn: {block.subject}</span>}
                          {block.duration && (
                            <>
                              {block.subject && <span aria-hidden="true">·</span>}
                              <span>Thời gian: {block.duration}</span>
                            </>
                          )}
                          {block.examCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                                Mã đề {block.examCode}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJumpToSource(block.sourceFile, block.startLine)}
                        title={`Chỉnh sửa thông tin đầu đề (dòng ${block.startLine})`}
                        className="rounded-md border border-zinc-200 p-1.5 text-zinc-400 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-700 dark:border-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              }

              if (block.type === 'section') {
                return (
                  <div
                    key={block.id}
                    ref={registerCardRef(block.id)}
                    className={`flex items-center justify-between gap-2 pt-2 pb-1 ${
                      block.level === 1
                        ? 'border-b border-zinc-200 dark:border-zinc-800'
                        : ''
                    }`}
                  >
                    <h3
                      className={`min-w-0 font-semibold text-zinc-900 dark:text-zinc-100 ${
                        block.level === 1
                          ? 'text-sm'
                          : block.level === 2
                            ? 'text-[13px]'
                            : 'text-xs text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <LatexRichContent
                        source={block.title}
                        imageUrlMap={imageUrlMap}
                        onRequestPdfCompile={onRequestPdfCompile}
                      />
                    </h3>
                    <button
                      type="button"
                      onClick={() => onJumpToSource(block.sourceFile, block.startLine)}
                      title={`Nhảy tới dòng ${block.startLine}`}
                      className="shrink-0 rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  </div>
                );
              }

              if (block.type === 'question') {
                const collapsed = collapsedIds.has(block.id);
                return (
                  <QuestionCard
                    key={block.id}
                    block={block}
                    isActive={isActive}
                    collapsed={collapsed}
                    showAnswers={showAnswers}
                    imageUrlMap={imageUrlMap}
                    cardRef={registerCardRef(block.id)}
                    onToggleCollapse={() => toggleCollapse(block.id)}
                    onJumpToSource={() => onJumpToSource(block.sourceFile, block.startLine)}
                    onRequestPdfCompile={onRequestPdfCompile}
                  />
                );
              }

              if (block.type === 'box') {
                const collapsed = collapsedIds.has(block.id);
                return (
                  <KnowledgeBoxCard
                    key={block.id}
                    block={block}
                    isActive={isActive}
                    collapsed={collapsed}
                    imageUrlMap={imageUrlMap}
                    cardRef={registerCardRef(block.id)}
                    onToggleCollapse={() => toggleCollapse(block.id)}
                    onJumpToSource={() => onJumpToSource(block.sourceFile, block.startLine)}
                    onRequestPdfCompile={onRequestPdfCompile}
                  />
                );
              }

              if (block.type === 'figure') {
                return (
                  <div
                    key={block.id}
                    ref={registerCardRef(block.id)}
                    className={`rounded-xl border bg-white p-3.5 transition-colors dark:bg-zinc-900 ${
                      isActive
                        ? 'border-[#4168e1]/60 ring-2 ring-[#4168e1]/20'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-medium">
                        {block.kind === 'circuitikz'
                          ? 'Sơ đồ mạch điện'
                          : block.kind === 'tikz'
                            ? 'Hình vẽ TikZ'
                            : 'Hình ảnh'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onJumpToSource(block.sourceFile, block.startLine)}
                        title={`Chỉnh sửa (dòng ${block.startLine})`}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <InlineMediaChip
                      media={{
                        kind: block.kind,
                        path: block.imagePath,
                        caption: block.caption,
                      }}
                      imageUrlMap={imageUrlMap}
                      onRequestPdfCompile={onRequestPdfCompile}
                    />
                  </div>
                );
              }

              // Prose block
              return (
                <div
                  key={block.id}
                  ref={registerCardRef(block.id)}
                  onDoubleClick={() => onJumpToSource(block.sourceFile, block.startLine)}
                  className={`rounded-xl border bg-white px-4 py-3 text-sm text-zinc-800 transition-colors dark:bg-zinc-900 dark:text-zinc-200 ${
                    isActive
                      ? 'border-[#4168e1]/60 ring-2 ring-[#4168e1]/20'
                      : 'border-zinc-200/90 dark:border-zinc-800'
                  }`}
                >
                  <LatexRichContent
                    source={block.content}
                    imageUrlMap={imageUrlMap}
                    onRequestPdfCompile={onRequestPdfCompile}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

const QuestionCard: React.FC<{
  block: QuestionBlock;
  isActive: boolean;
  collapsed: boolean;
  showAnswers: boolean;
  imageUrlMap: Map<string, string>;
  cardRef: (el: HTMLElement | null) => void;
  onToggleCollapse: () => void;
  onJumpToSource: () => void;
  onRequestPdfCompile: () => void;
}> = React.memo(
  ({
    block,
    isActive,
    collapsed,
    showAnswers,
    imageUrlMap,
    cardRef,
    onToggleCollapse,
    onJumpToSource,
    onRequestPdfCompile,
  }) => {
    return (
      <article
        ref={cardRef}
        className={`rounded-xl border bg-white transition-colors dark:bg-zinc-900 ${
          isActive
            ? 'border-[#4168e1]/65 ring-2 ring-[#4168e1]/20'
            : 'border-zinc-200 dark:border-zinc-800'
        }`}
      >
        {/* Đầu thẻ câu hỏi */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Mở rộng câu hỏi' : 'Thu gọn câu hỏi'}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-zinc-200 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              {collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="text-[13px] font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
                {block.labelPrefix} {block.index}
              </span>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                ·
              </span>
              <span className="font-medium text-[#4168e1] dark:text-blue-400">
                {QUESTION_KIND_LABELS[block.questionKind]}
              </span>
              {block.codeId && (
                <>
                  <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                    ·
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {block.codeId}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onJumpToSource}
            title={`Chỉnh sửa trong mã LaTeX (dòng ${block.startLine})`}
            aria-label={`Chỉnh sửa ${block.labelPrefix} ${block.index} tại dòng ${block.startLine}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-200 text-zinc-500 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>

        {!collapsed && (
          <div className="space-y-3 border-t border-zinc-100 px-4 pt-3 pb-4 dark:border-zinc-800/80">
            {/* Đề bài */}
            <LatexRichContent
              source={block.stem}
              imageUrlMap={imageUrlMap}
              onRequestPdfCompile={onRequestPdfCompile}
              className="text-[14px] text-zinc-900 dark:text-zinc-100"
            />

            {/* Phương án trắc nghiệm 4 lựa chọn */}
            {block.questionKind === 'mcq' && block.choices && block.choices.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {block.choices.map((choice, idx) => {
                  const highlightCorrect = showAnswers && choice.isCorrect;
                  const tone = CHOICE_TINTS[idx % CHOICE_TINTS.length];
                  return (
                    <div
                      key={`${block.id}-c-${idx}`}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[13.5px] transition-colors ${
                        highlightCorrect
                          ? 'border-emerald-400 bg-emerald-50/85 text-emerald-950 dark:border-emerald-600/80 dark:bg-emerald-950/40 dark:text-emerald-100'
                          : tone.idle
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                            highlightCorrect
                              ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                              : tone.badge
                          }`}
                        >
                          {choice.label}
                        </span>
                        <LatexRichContent
                          source={choice.content}
                          imageUrlMap={imageUrlMap}
                          onRequestPdfCompile={onRequestPdfCompile}
                          className="min-w-0 break-words"
                        />
                      </div>
                      {highlightCorrect && (
                        <Check
                          className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-label="Đáp án đúng"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Các mệnh đề Đúng / Sai */}
            {block.questionKind === 'tf' && block.choices && block.choices.length > 0 && (
              <div className="space-y-1.5">
                {block.choices.map((stmt, idx) => (
                  <div
                    key={`${block.id}-tf-${idx}`}
                    className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-[13.5px] ${
                      showAnswers && stmt.isCorrect
                        ? 'border-emerald-300/90 bg-emerald-50/55 dark:border-emerald-800/70 dark:bg-emerald-950/25'
                        : 'border-zinc-200/90 bg-zinc-50/55 dark:border-zinc-800 dark:bg-zinc-950/40'
                    }`}
                  >
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="shrink-0 font-semibold text-zinc-700 dark:text-zinc-300">
                        {stmt.label})
                      </span>
                      <LatexRichContent
                        source={stmt.content}
                        imageUrlMap={imageUrlMap}
                        onRequestPdfCompile={onRequestPdfCompile}
                        className="min-w-0 text-zinc-800 dark:text-zinc-100"
                      />
                    </div>
                    {showAnswers && (
                      <span
                        className={`shrink-0 text-xs font-semibold whitespace-nowrap ${
                          stmt.isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {stmt.isCorrect ? '✓ Đúng' : '✕ Sai'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Trả lời ngắn */}
            {block.questionKind === 'short' && showAnswers && block.shortAnswer && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200/90 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-100">
                <span className="font-semibold">Đáp số:</span>
                <LatexRichContent
                  source={block.shortAnswer}
                  imageUrlMap={imageUrlMap}
                  onRequestPdfCompile={onRequestPdfCompile}
                  className="font-semibold"
                />
              </div>
            )}

            {/* Lời giải */}
            {showAnswers && block.solution && (
              <div className="rounded-lg border border-sky-200/80 bg-sky-50/55 px-3.5 py-2.5 text-[13px] text-zinc-800 dark:border-sky-900/60 dark:bg-sky-950/25 dark:text-zinc-200">
                <div className="mb-1 text-xs font-semibold text-sky-800 dark:text-sky-300">
                  Lời giải
                </div>
                <LatexRichContent
                  source={block.solution}
                  imageUrlMap={imageUrlMap}
                  onRequestPdfCompile={onRequestPdfCompile}
                />
              </div>
            )}
          </div>
        )}
      </article>
    );
  }
);
QuestionCard.displayName = 'QuestionCard';

const KnowledgeBoxCard: React.FC<{
  block: KnowledgeBoxBlock;
  isActive: boolean;
  collapsed: boolean;
  imageUrlMap: Map<string, string>;
  cardRef: (el: HTMLElement | null) => void;
  onToggleCollapse: () => void;
  onJumpToSource: () => void;
  onRequestPdfCompile: () => void;
}> = React.memo(
  ({
    block,
    isActive,
    collapsed,
    imageUrlMap,
    cardRef,
    onToggleCollapse,
    onJumpToSource,
    onRequestPdfCompile,
  }) => {
    const tone = getBoxToneClasses(block.boxKind);
    return (
      <article
        ref={cardRef}
        className={`rounded-xl border transition-colors ${tone.card} ${
          isActive ? 'ring-2 ring-[#4168e1]/30' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Mở rộng hộp kiến thức' : 'Thu gọn hộp kiến thức'}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-black/10 bg-white/70 text-zinc-600 transition-colors hover:bg-white dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-300"
            >
              {collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            <BookOpen className={`h-3.5 w-3.5 shrink-0 ${tone.subLabel}`} />
            <h4 className={`truncate text-[13px] font-bold ${tone.headerText}`}>{block.title}</h4>
          </div>

          <button
            type="button"
            onClick={onJumpToSource}
            title={`Chỉnh sửa khối ${block.boxKind} (dòng ${block.startLine})`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-black/10 bg-white/70 text-zinc-500 transition-colors hover:bg-white hover:text-zinc-900 dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>

        {!collapsed && (
          <div className="border-t border-black/5 px-4 pt-2.5 pb-3.5 text-[13.5px] text-zinc-800 dark:border-white/10 dark:text-zinc-100">
            <LatexRichContent
              source={block.body}
              imageUrlMap={imageUrlMap}
              onRequestPdfCompile={onRequestPdfCompile}
            />
          </div>
        )}
      </article>
    );
  }
);
KnowledgeBoxCard.displayName = 'KnowledgeBoxCard';
