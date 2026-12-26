import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  Replace,
  Search,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import type {ProjectFileRecord} from '../storage/types';

interface SearchPanelProps {
  files: ProjectFileRecord[];
  focusSignal: number;
  onJumpToMatch: (filePath: string, line: number) => void;
  onReplaceInFiles: (replacements: Array<{filePath: string; nextContent: string}>) => void;
}

interface LineMatch {
  line: number;
  lineText: string;
  matchStart: number;
  matchEnd: number;
}

interface FileSearchGroup {
  filePath: string;
  matches: LineMatch[];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSearchRegex(
  query: string,
  opts: {caseSensitive: boolean; wholeWord: boolean; useRegex: boolean}
): {regex: RegExp | null; error: string | null} {
  if (!query) return {regex: null, error: null};
  try {
    let pattern = opts.useRegex ? query : escapeRegExp(query);
    if (opts.wholeWord) {
      pattern = `\\b(?:${pattern})\\b`;
    }
    const flags = opts.caseSensitive ? 'g' : 'gi';
    return {regex: new RegExp(pattern, flags), error: null};
  } catch (err) {
    return {
      regex: null,
      error: err instanceof Error ? err.message : 'Biểu thức chính quy không hợp lệ.',
    };
  }
}

export function SearchPanel({
  files,
  focusSignal,
  onJumpToMatch,
  onReplaceInFiles,
}: SearchPanelProps) {
  const [query, setQuery] = useState<string>('');
  const [replaceText, setReplaceText] = useState<string>('');
  const [showReplace, setShowReplace] = useState<boolean>(false);
  const [caseSensitive, setCaseSensitive] = useState<boolean>(false);
  const [wholeWord, setWholeWord] = useState<boolean>(false);
  const [useRegex, setUseRegex] = useState<boolean>(false);
  const [collapsedFiles, setCollapsedFiles] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusSignal > 0) {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    }
  }, [focusSignal]);

  const {regex, error: regexError} = useMemo(
    () => buildSearchRegex(query, {caseSensitive, wholeWord, useRegex}),
    [query, caseSensitive, wholeWord, useRegex]
  );

  const groups = useMemo<FileSearchGroup[]>(() => {
    if (!regex) return [];
    const results: FileSearchGroup[] = [];
    const textFiles = files
      .filter((f) => f.kind === 'file' && !f.isBinary && typeof f.content === 'string')
      .sort((a, b) => a.path.localeCompare(b.path, 'vi'));

    for (const file of textFiles) {
      const lines = (file.content ?? '').split(/\r?\n/);
      const matches: LineMatch[] = [];

      for (let i = 0; i < lines.length; i++) {
        const lineText = lines[i];
        regex.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = regex.exec(lineText)) !== null) {
          if (m[0].length === 0) {
            regex.lastIndex += 1;
            continue;
          }
          matches.push({
            line: i + 1,
            lineText,
            matchStart: m.index,
            matchEnd: m.index + m[0].length,
          });
          if (matches.length >= 250) break;
        }
        if (matches.length >= 250) break;
      }

      if (matches.length > 0) {
        results.push({filePath: file.path, matches});
      }
    }
    return results;
  }, [files, regex]);

  const totalMatches = useMemo(
    () => groups.reduce((acc, g) => acc + g.matches.length, 0),
    [groups]
  );

  const handleReplaceInFile = (filePath: string) => {
    if (!regex) return;
    const target = files.find((f) => f.kind === 'file' && !f.isBinary && f.path === filePath);
    if (!target || typeof target.content !== 'string') return;

    const freshRegex = new RegExp(regex.source, regex.flags);
    const nextContent = target.content.replace(freshRegex, replaceText);
    if (nextContent !== target.content) {
      onReplaceInFiles([{filePath, nextContent}]);
      setStatusMessage(`Đã thay thế trong ${filePath}.`);
    }
  };

  const handleReplaceAll = () => {
    if (!regex || groups.length === 0) return;
    const updates: Array<{filePath: string; nextContent: string}> = [];

    for (const group of groups) {
      const target = files.find(
        (f) => f.kind === 'file' && !f.isBinary && f.path === group.filePath
      );
      if (!target || typeof target.content !== 'string') continue;
      const freshRegex = new RegExp(regex.source, regex.flags);
      const nextContent = target.content.replace(freshRegex, replaceText);
      if (nextContent !== target.content) {
        updates.push({filePath: group.filePath, nextContent});
      }
    }

    if (updates.length > 0) {
      onReplaceInFiles(updates);
      setStatusMessage(`Đã thay thế ${totalMatches} kết quả trên ${updates.length} tệp.`);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
        {/* Ô nhập tìm kiếm */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowReplace((s) => !s)}
            title={showReplace ? 'Ẩn dòng thay thế' : 'Mở dòng thay thế'}
            className="flex h-7 w-6 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            {showReplace ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setStatusMessage(null);
              }}
              placeholder="Tìm trong toàn dự án…"
              aria-label="Tìm kiếm trong toàn dự án"
              className="h-7 w-full rounded-md border border-zinc-200 bg-white pr-2 pl-7 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Ô nhập thay thế */}
        {showReplace && (
          <div className="flex items-center gap-1 pl-7">
            <input
              type="text"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder="Thay thế bằng…"
              aria-label="Nội dung thay thế"
              className="h-7 min-w-0 flex-1 rounded-md border border-zinc-200 bg-white px-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <button
              type="button"
              onClick={handleReplaceAll}
              disabled={totalMatches === 0}
              title="Thay thế tất cả kết quả trong toàn dự án"
              className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Replace className="h-3 w-3" />
              <span>Tất cả</span>
            </button>
          </div>
        )}

        {/* Tuỳ chọn khớp */}
        <div className="flex items-center justify-between gap-1 pl-7">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCaseSensitive((v) => !v)}
              title="Phân biệt chữ hoa / chữ thường"
              className={`h-6 rounded border px-1.5 font-mono text-[11px] transition-colors ${
                caseSensitive
                  ? 'border-[#4168e1] bg-[#4168e1]/12 text-[#4168e1] dark:text-blue-300'
                  : 'border-zinc-200 bg-white text-zinc-500 hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              Aa
            </button>
            <button
              type="button"
              onClick={() => setWholeWord((v) => !v)}
              title="Khớp nguyên từ"
              className={`h-6 rounded border px-1.5 font-mono text-[11px] transition-colors ${
                wholeWord
                  ? 'border-[#4168e1] bg-[#4168e1]/12 text-[#4168e1] dark:text-blue-300'
                  : 'border-zinc-200 bg-white text-zinc-500 hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              \b
            </button>
            <button
              type="button"
              onClick={() => setUseRegex((v) => !v)}
              title="Dùng biểu thức chính quy (Regex)"
              className={`h-6 rounded border px-1.5 font-mono text-[11px] transition-colors ${
                useRegex
                  ? 'border-[#4168e1] bg-[#4168e1]/12 text-[#4168e1] dark:text-blue-300'
                  : 'border-zinc-200 bg-white text-zinc-500 hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              .*
            </button>
          </div>

          {query && !regexError && (
            <span className="text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
              {totalMatches} kết quả / {groups.length} tệp
            </span>
          )}
        </div>

        {regexError && (
          <p className="pl-7 text-[11px] text-red-600 dark:text-red-400">
            Regex không hợp lệ: {regexError}
          </p>
        )}

        {statusMessage && (
          <p className="pl-7 text-[11px] text-emerald-700 dark:text-emerald-400">
            {statusMessage}
          </p>
        )}
      </div>

      {/* Danh sách kết quả theo từng tệp */}
      <div className="min-h-0 flex-1 overflow-auto py-1.5">
        {!query ? (
          <div className="px-3 py-6 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Nhập từ khoá để tìm trên mọi tệp <code className="font-mono">.tex</code>,{' '}
            <code className="font-mono">.bib</code> trong dự án (phím tắt{' '}
            <kbd className="rounded border border-zinc-300 px-1 py-0.5 text-[10px] dark:border-zinc-700">
              Ctrl+Shift+F
            </kbd>
            ).
          </div>
        ) : groups.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Không tìm thấy kết quả nào khớp «{query}».
          </div>
        ) : (
          <div className="space-y-1 px-1.5">
            {groups.map((group) => {
              const collapsed = Boolean(collapsedFiles[group.filePath]);
              return (
                <div key={group.filePath}>
                  <div className="flex items-center justify-between gap-1 rounded px-1.5 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800/60">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedFiles((prev) => ({
                          ...prev,
                          [group.filePath]: !prev[group.filePath],
                        }))
                      }
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      {collapsed ? (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      )}
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#4168e1] dark:text-blue-400" />
                      <span className="truncate font-mono text-[11px]">{group.filePath}</span>
                      <span className="shrink-0 text-[10px] font-normal text-zinc-400 tabular-nums">
                        ({group.matches.length})
                      </span>
                    </button>

                    {showReplace && (
                      <button
                        type="button"
                        onClick={() => handleReplaceInFile(group.filePath)}
                        title={`Thay thế tất cả trong ${group.filePath}`}
                        className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium text-[#4168e1] hover:bg-[#4168e1]/10 dark:text-blue-400"
                      >
                        Thay tệp
                      </button>
                    )}
                  </div>

                  {!collapsed && (
                    <ul className="space-y-0.5 pl-4">
                      {group.matches.map((m, idx) => {
                        const snippetStart = Math.max(0, m.matchStart - 18);
                        const snippetEnd = Math.min(m.lineText.length, m.matchEnd + 36);
                        const prefix =
                          (snippetStart > 0 ? '…' : '') +
                          m.lineText.slice(snippetStart, m.matchStart);
                        const matched = m.lineText.slice(m.matchStart, m.matchEnd);
                        const suffix =
                          m.lineText.slice(m.matchEnd, snippetEnd) +
                          (snippetEnd < m.lineText.length ? '…' : '');

                        return (
                          <li key={`${group.filePath}:${m.line}:${idx}`}>
                            <button
                              type="button"
                              onClick={() => onJumpToMatch(group.filePath, m.line)}
                              className="flex w-full items-baseline gap-2 rounded px-1.5 py-1 text-left font-mono text-[11px] text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/70"
                            >
                              <span className="w-7 shrink-0 text-right text-[10px] text-zinc-400 tabular-nums">
                                {m.line}
                              </span>
                              <span className="min-w-0 flex-1 truncate">
                                {prefix}
                                <mark className="rounded-xs bg-[#4168e1]/20 px-0.5 font-semibold text-zinc-900 dark:bg-blue-500/35 dark:text-white">
                                  {matched}
                                </mark>
                                {suffix}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
