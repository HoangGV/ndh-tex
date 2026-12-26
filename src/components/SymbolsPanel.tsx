import {Search} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  LATEX_SYMBOLS,
  SYMBOL_CATEGORIES,
  type LatexSymbolItem,
  type SymbolCategoryId,
} from '../data/latexSymbols';

const RECENT_SYMBOLS_KEY = 'ndh-tex-recent-symbols';

interface SymbolsPanelProps {
  onInsertSymbol: (insertText: string, cursorBack?: number) => void;
}

function loadRecentIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SYMBOLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function SymbolsPanel({onInsertSymbol}: SymbolsPanelProps) {
  const [category, setCategory] = useState<SymbolCategoryId>('physics');
  const [search, setSearch] = useState<string>('');
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentIds());

  const handlePick = (item: LatexSymbolItem) => {
    onInsertSymbol(item.insert, item.cursorBack);
    setRecentIds((prev) => {
      const next = [item.id, ...prev.filter((id) => id !== item.id)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_SYMBOLS_KEY, JSON.stringify(next));
      } catch {
        // Bỏ qua
      }
      return next;
    });
  };

  const recentItems = useMemo(() => {
    const byId = new Map(LATEX_SYMBOLS.map((s) => [s.id, s]));
    return recentIds.map((id) => byId.get(id)).filter((s): s is LatexSymbolItem => Boolean(s));
  }, [recentIds]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return LATEX_SYMBOLS.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.insert.toLowerCase().includes(q) ||
          item.glyph.toLowerCase().includes(q) ||
          (item.keywords && item.keywords.toLowerCase().includes(q))
      );
    }
    return LATEX_SYMBOLS.filter((item) => item.category === category);
  }, [category, search]);

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kí hiệu (ôm, alpha, độ C, vectơ)…"
            aria-label="Tìm kiếm kí hiệu LaTeX"
            className="h-7 w-full rounded-md border border-zinc-200 bg-white pr-2.5 pl-8 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>

        {!search.trim() && (
          <div className="flex flex-wrap gap-1">
            {SYMBOL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  category === cat.id
                    ? 'bg-[#4168e1] text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-3 py-2.5 space-y-3">
        {/* Dùng gần đây */}
        {!search.trim() && recentItems.length > 0 && (
          <section className="space-y-1.5">
            <h3 className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Dùng gần đây
            </h3>
            <div className="grid grid-cols-4 gap-1">
              {recentItems.map((item) => (
                <button
                  key={`recent-${item.id}`}
                  type="button"
                  onClick={() => handlePick(item)}
                  title={`${item.label} — chèn ${item.insert}`}
                  className="flex h-9 flex-col items-center justify-center rounded border border-zinc-200 bg-white px-1 text-zinc-800 transition-colors hover:border-[#4168e1] hover:bg-[#4168e1]/8 hover:text-[#4168e1] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-blue-400 dark:hover:text-blue-300"
                >
                  <span className="truncate text-xs font-medium">{item.glyph}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Lưới kí hiệu */}
        {visibleItems.length === 0 ? (
          <p className="py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Không tìm thấy kí hiệu phù hợp.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePick(item)}
                title={`${item.label}\nLệnh: ${item.insert}`}
                className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded border border-zinc-200 bg-white px-1.5 py-1 text-center transition-colors hover:border-[#4168e1] hover:bg-[#4168e1]/8 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-400"
              >
                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {item.glyph}
                </span>
                <span className="w-full truncate font-mono text-[9px] text-zinc-400 dark:text-zinc-500">
                  {item.insert.replace(/\n/g, ' ').slice(0, 14)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
