import {
  CircuitBoard,
  FileInput,
  Hash,
  HelpCircle,
  Image as ImageIcon,
  Search,
  Table2,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {buildProjectOutline, type OutlineItem, type OutlineItemKind} from '../editor/outlineParser';
import {getBaseName} from '../storage/fileTreeUtils';
import type {ProjectFileRecord} from '../storage/types';

interface OutlinePanelProps {
  files: ProjectFileRecord[];
  mainFile: string;
  activeFilePath: string | null;
  activeCursorLine: number;
  onJumpToLocation: (filePath: string, line: number) => void;
}

function getOutlineIcon(kind: OutlineItemKind) {
  switch (kind) {
    case 'question':
      return <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#4168e1] dark:text-blue-400" />;
    case 'figure':
      return <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />;
    case 'table':
      return <Table2 className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />;
    case 'diagram':
      return <CircuitBoard className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />;
    case 'input':
      return <FileInput className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />;
    default:
      return <Hash className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />;
  }
}

export function OutlinePanel({
  files,
  mainFile,
  activeFilePath,
  activeCursorLine,
  onJumpToLocation,
}: OutlinePanelProps) {
  const [scope, setScope] = useState<'project' | 'active'>('project');
  const [filter, setFilter] = useState<string>('');

  const items = useMemo(
    () => buildProjectOutline(files, mainFile, scope, activeFilePath),
    [files, mainFile, scope, activeFilePath]
  );

  const filteredItems = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.filePath.toLowerCase().includes(q)
    );
  }, [items, filter]);

  // Xác định mục đang chứa con trỏ hiện tại để đánh dấu nổi bật
  const activeItemId = useMemo(() => {
    if (!activeFilePath) return null;
    let best: OutlineItem | null = null;
    for (const item of filteredItems) {
      if (item.filePath === activeFilePath && item.line <= activeCursorLine) {
        if (!best || item.line >= best.line) best = item;
      }
    }
    return best?.id ?? null;
  }, [filteredItems, activeFilePath, activeCursorLine]);

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
        <div className="grid grid-cols-2 gap-1 rounded-md border border-zinc-200 bg-zinc-100/70 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => setScope('project')}
            className={`h-6 rounded text-[11px] font-medium transition-colors ${
              scope === 'project'
                ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
            }`}
          >
            Toàn dự án
          </button>
          <button
            type="button"
            onClick={() => setScope('active')}
            className={`h-6 rounded text-[11px] font-medium transition-colors ${
              scope === 'active'
                ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
            }`}
          >
            Tệp đang mở
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Lọc mục, câu hỏi, hình vẽ…"
            aria-label="Lọc mục lục tài liệu"
            className="h-7 w-full rounded-md border border-zinc-200 bg-white pr-2.5 pl-8 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto py-1.5">
        {filteredItems.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {items.length === 0
              ? 'Chưa phát hiện mục tiêu đề (\\section), câu hỏi (\\begin{ex}) hay hình vẽ nào.'
              : 'Không tìm thấy mục nào khớp từ khoá lọc.'}
          </div>
        ) : (
          <ul className="space-y-0.5 px-1.5">
            {filteredItems.map((item) => {
              const isCurrent = item.id === activeItemId;
              const isHeading =
                item.kind === 'part' ||
                item.kind === 'chapter' ||
                item.kind === 'section' ||
                item.kind === 'subsection';

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onJumpToLocation(item.filePath, item.line)}
                    style={{paddingLeft: `${8 + item.level * 12}px`}}
                    title={`${item.title} (${item.filePath}:${item.line})`}
                    className={`flex w-full items-center gap-1.5 rounded py-1.5 pr-2 text-left text-xs transition-colors ${
                      isCurrent
                        ? 'bg-[#4168e1]/10 font-medium text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                        : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
                    }`}
                  >
                    {getOutlineIcon(item.kind)}
                    <span
                      className={`min-w-0 flex-1 truncate ${
                        isHeading ? 'font-medium text-zinc-900 dark:text-zinc-100' : ''
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-400 tabular-nums dark:text-zinc-500">
                      {scope === 'project' && item.filePath !== activeFilePath
                        ? `${getBaseName(item.filePath)}:${item.line}`
                        : `:${item.line}`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
