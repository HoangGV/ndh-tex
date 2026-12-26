import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  FileCode2,
} from 'lucide-react';
import {useState} from 'react';
import type {ParsedLogIssue} from '../compiler/types';

type ErrorPanelTab = 'all' | 'errors' | 'warnings' | 'raw';

interface ErrorPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  issues: ParsedLogIssue[];
  compileLog: string;
  liveStatusLog: string[];
  lastSuccess: boolean | null;
  lastDurationMs: number | null;
  isCompiling: boolean;
  onSelectIssue: (issue: ParsedLogIssue) => void;
}

export function ErrorPanel({
  open,
  onToggleOpen,
  issues,
  compileLog,
  liveStatusLog,
  lastSuccess,
  lastDurationMs,
  isCompiling,
  onSelectIssue,
}: ErrorPanelProps) {
  const [activeTab, setActiveTab] = useState<ErrorPanelTab>('all');
  const [expandedRawId, setExpandedRawId] = useState<string | null>(null);
  const [copiedLog, setCopiedLog] = useState<boolean>(false);

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  const filteredIssues = issues.filter((issue) => {
    if (activeTab === 'errors') return issue.severity === 'error';
    if (activeTab === 'warnings') return issue.severity === 'warning';
    return true;
  });

  const rawText = compileLog || liveStatusLog.join('\n');

  const handleCopyLog = async () => {
    if (!rawText) return;
    try {
      await navigator.clipboard.writeText(rawText);
      setCopiedLog(true);
      window.setTimeout(() => setCopiedLog(false), 1800);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  if (issues.length === 0 && !rawText && lastSuccess === null && !isCompiling) {
    return null;
  }

  return (
    <div className="shrink-0 border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/80">
      {/* Thanh tiêu đề bảng báo lỗi */}
      <div className="flex h-8 items-center justify-between gap-2 px-3 text-xs">
        <button
          type="button"
          onClick={onToggleOpen}
          className="flex min-w-0 items-center gap-2 font-medium text-zinc-700 hover:text-zinc-900 dark:text-zinc-200 dark:hover:text-white"
        >
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="whitespace-nowrap">Bảng báo lỗi &amp; Nhật kí</span>

          {errorCount > 0 ? (
            <span className="flex items-center gap-1 text-red-600 tabular-nums dark:text-red-400">
              <AlertCircle className="h-3 w-3" />
              {errorCount} lỗi
            </span>
          ) : lastSuccess === true ? (
            <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              Không có lỗi
            </span>
          ) : null}

          {warningCount > 0 && (
            <span className="flex items-center gap-1 text-amber-600 tabular-nums dark:text-amber-400">
              <AlertTriangle className="h-3 w-3" />
              {warningCount} cảnh báo
            </span>
          )}

          {lastDurationMs !== null && !isCompiling && (
            <span className="hidden text-[11px] font-normal text-zinc-400 tabular-nums sm:inline dark:text-zinc-500">
              · {(lastDurationMs / 1000).toFixed(2)}s
            </span>
          )}
        </button>

        {open && (
          <div className="flex items-center gap-1 shrink-0">
            {(
              [
                {id: 'all', label: `Tất cả (${issues.length})`},
                {id: 'errors', label: `Lỗi (${errorCount})`},
                {id: 'warnings', label: `Cảnh báo (${warningCount})`},
                {id: 'raw', label: 'Log đầy đủ'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#4168e1]/12 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                    : 'text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {activeTab === 'raw' && rawText && (
              <button
                type="button"
                onClick={handleCopyLog}
                title="Sao chép toàn bộ nhật kí biên dịch"
                className="ml-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {copiedLog ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Nội dung chi tiết */}
      {open && (
        <div className="max-h-56 overflow-auto border-t border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
          {activeTab === 'raw' ? (
            <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
              {rawText || 'Chưa có nội dung nhật kí biên dịch.'}
            </pre>
          ) : filteredIssues.length > 0 ? (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {filteredIssues.map((issue) => {
                const isExpanded = expandedRawId === issue.id;
                return (
                  <li key={issue.id} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectIssue(issue)}
                        className="group min-w-0 flex-1 text-left"
                        title={
                          issue.line
                            ? `Nhảy tới ${issue.file}, dòng ${issue.line}`
                            : `Mở tệp ${issue.file}`
                        }
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          {issue.severity === 'error' ? (
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          )}
                          <span className="font-medium text-zinc-900 group-hover:text-[#4168e1] dark:text-zinc-100 dark:group-hover:text-blue-400">
                            {issue.title}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                            <FileCode2 className="h-3 w-3" />
                            {issue.file}
                            {issue.line ? `:${issue.line}` : ''}
                          </span>
                        </div>
                        <p className="mt-0.5 pl-5.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                          {issue.explanation}
                        </p>
                      </button>

                      {issue.raw && (
                        <button
                          type="button"
                          onClick={() => setExpandedRawId(isExpanded ? null : issue.id)}
                          title="Xem trích đoạn log gốc từ TeX"
                          className="mt-0.5 flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                          <span>Log gốc</span>
                        </button>
                      )}
                    </div>

                    {isExpanded && issue.raw && (
                      <pre className="mt-1.5 ml-5.5 overflow-x-auto rounded border border-zinc-200 bg-zinc-50 p-2 font-mono text-[10px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                        {issue.raw}
                      </pre>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-1 text-zinc-500 dark:text-zinc-400">
              {activeTab === 'errors'
                ? 'Không có lỗi biên dịch nào.'
                : activeTab === 'warnings'
                ? 'Không có cảnh báo nào.'
                : 'Biên dịch sạch — không phát hiện lỗi hay cảnh báo nào.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
