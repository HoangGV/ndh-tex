import {AlertCircle, CheckCircle2, FlaskConical, Loader2, Play, Square, X} from 'lucide-react';
import {useMemo, useRef, useState} from 'react';
import type {BusyTexCompiler} from '../compiler/busytexCompiler';
import type {LoadedTexmfPackage} from '../compiler/texmfLoader';
import {texmfPackagesToCompilerFiles} from '../compiler/texmfLoader';
import type {CompilerEngineId} from '../compiler/types';
import {buildCompactTestExamTex} from '../templates/documentFrames';
import {
  COLOR_THEMES,
  createDefaultAppearanceConfig,
  DAUTHI_OPTIONS,
  KHUNGCAU_OPTIONS,
  KIEUDS_OPTIONS,
  KIEULOIGIAI_OPTIONS,
  KIEUPHAN_OPTIONS,
  KIEUTLN_OPTIONS,
  NHANCAU_OPTIONS,
  NHANPA_OPTIONS,
  type DocumentAppearanceConfig,
} from '../templates/ndhtexCatalog';
import {loadNdhtexStyContent} from '../templates/ndhtexLoader';

interface StyleTestCase {
  id: string;
  groupId: string;
  groupLabel: string;
  valueLabel: string;
  patch: Partial<DocumentAppearanceConfig>;
}

interface StyleTestResult {
  testCase: StyleTestCase;
  ok: boolean;
  durationMs: number;
  errorSummary?: string;
}

interface DevStyleTestModalProps {
  open: boolean;
  onClose: () => void;
  getCompiler: () => BusyTexCompiler;
  engine: CompilerEngineId;
  remoteEndpoint: string;
  texmfPackages: LoadedTexmfPackage[];
}

const TEST_GROUPS = [
  {id: 'color', label: 'Màu chủ đề (16 + tự chọn)'},
  {id: 'dauthi', label: 'Đầu đề thi (15)'},
  {id: 'khungcau', label: 'Khung câu & khung nổi (9)'},
  {id: 'kieuphan', label: 'Tiêu đề phần (3)'},
  {id: 'nhancau', label: 'Nhãn câu (9)'},
  {id: 'nhanpa', label: 'Nhãn phương án A–D (16)'},
  {id: 'kieuds', label: 'Kiểu Đúng / Sai (22)'},
  {id: 'kieutln', label: 'Kiểu Trả lời ngắn (14)'},
  {id: 'kieuloigiai', label: 'Kiểu lời giải (4)'},
  {id: 'extras', label: 'Khung điểm, dòng chấm, bảng ĐA (3)'},
] as const;

function buildAllTestCases(): StyleTestCase[] {
  const cases: StyleTestCase[] = [];

  for (const c of COLOR_THEMES) {
    cases.push({
      id: `color:${c.id}`,
      groupId: 'color',
      groupLabel: 'Màu chủ đề',
      valueLabel: `${c.id} (${c.label})`,
      patch: {colorPreset: c.id},
    });
  }
  cases.push({
    id: 'color:custom',
    groupId: 'color',
    groupLabel: 'Màu chủ đề',
    valueLabel: '\\ndhmaurieng{0F766E}',
    patch: {colorPreset: 'custom', customHex: '0F766E'},
  });

  for (const opt of DAUTHI_OPTIONS.filter((o) => o.value)) {
    cases.push({
      id: `dauthi:${opt.value}`,
      groupId: 'dauthi',
      groupLabel: '\\ndhdauthi',
      valueLabel: opt.value,
      patch: {dauthi: opt.value},
    });
  }

  for (const opt of KHUNGCAU_OPTIONS.filter((o) => o.value)) {
    cases.push({
      id: `khungcau:${opt.value}`,
      groupId: 'khungcau',
      groupLabel: 'Khung câu',
      valueLabel: opt.value,
      patch: {khungCau: opt.value},
    });
  }

  for (const opt of KIEUPHAN_OPTIONS.filter((o) => o.value)) {
    cases.push({
      id: `kieuphan:${opt.value}`,
      groupId: 'kieuphan',
      groupLabel: '\\ndhkieuphan',
      valueLabel: opt.value,
      patch: {kieuPhan: opt.value},
    });
  }

  for (const opt of NHANCAU_OPTIONS.filter((o) => o.value)) {
    cases.push({
      id: `nhancau:${opt.value}`,
      groupId: 'nhancau',
      groupLabel: '\\ndhnhancau',
      valueLabel: opt.value,
      patch: {nhanCau: opt.value},
    });
  }

  for (const opt of NHANPA_OPTIONS.filter((o) => o.value)) {
    cases.push({
      id: `nhanpa:${opt.value}`,
      groupId: 'nhanpa',
      groupLabel: '\\ndhnhanpa',
      valueLabel: opt.value,
      patch: {nhanPa: opt.value},
    });
  }

  for (const opt of KIEUDS_OPTIONS.filter((o) => o.value)) {
    cases.push({
      id: `kieuds:${opt.value}`,
      groupId: 'kieuds',
      groupLabel: '\\ndhkieuds',
      valueLabel: opt.value,
      patch: {kieuDs: opt.value},
    });
  }

  for (const opt of KIEUTLN_OPTIONS.filter((o) => o.value)) {
    cases.push({
      id: `kieutln:${opt.value}`,
      groupId: 'kieutln',
      groupLabel: '\\ndhkieutln',
      valueLabel: opt.value,
      patch: {kieuTln: opt.value},
    });
  }

  for (const opt of KIEULOIGIAI_OPTIONS.filter((o) => o.value)) {
    cases.push({
      id: `kieuloigiai:${opt.value}`,
      groupId: 'kieuloigiai',
      groupLabel: '\\ndhkieuloigiai',
      valueLabel: opt.value,
      patch: {kieuLoiGiai: opt.value, exTestMode: 'loigiai'},
    });
  }

  cases.push(
    {
      id: 'extras:khungdiem',
      groupId: 'extras',
      groupLabel: 'Bổ sung',
      valueLabel: '\\ndhkhungdiem',
      patch: {khungDiem: true},
    },
    {
      id: 'extras:dongcham',
      groupId: 'extras',
      groupLabel: 'Bổ sung',
      valueLabel: '\\ndhdong{4}',
      patch: {dongCham: 4},
    },
    {
      id: 'extras:bangdapan',
      groupId: 'extras',
      groupLabel: 'Bổ sung',
      valueLabel: 'Bảng điền đáp án nhanh (12 câu)',
      patch: {bangDapAnNhanh: true, soCauBangDapAn: 12},
    }
  );

  return cases;
}

export function DevStyleTestModal({
  open,
  onClose,
  getCompiler,
  engine,
  remoteEndpoint,
  texmfPackages,
}: DevStyleTestModalProps) {
  const allCases = useMemo(() => buildAllTestCases(), []);
  const [selectedGroups, setSelectedGroups] = useState<string[]>(() =>
    TEST_GROUPS.map((g) => g.id)
  );
  const [running, setRunning] = useState(false);
  const [currentCase, setCurrentCase] = useState<StyleTestCase | null>(null);
  const [results, setResults] = useState<StyleTestResult[]>([]);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const abortRef = useRef(false);

  const activeCases = useMemo(
    () => allCases.filter((c) => selectedGroups.includes(c.groupId)),
    [allCases, selectedGroups]
  );

  const failedResults = useMemo(() => results.filter((r) => !r.ok), [results]);
  const passedCount = results.length - failedResults.length;

  if (!open) return null;

  const toggleGroup = (id: string) => {
    setSelectedGroups((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const handleRun = async () => {
    if (running || activeCases.length === 0) return;
    abortRef.current = false;
    setRunning(true);
    setResults([]);
    setFatalError(null);

    try {
      const styContent = await loadNdhtexStyContent();
      const texmfFiles = texmfPackagesToCompilerFiles(texmfPackages);
      const compiler = getCompiler();
      const baseConfig = createDefaultAppearanceConfig('dethi');

      for (const tc of activeCases) {
        if (abortRef.current) break;
        setCurrentCase(tc);

        const cfg: DocumentAppearanceConfig = {
          ...baseConfig,
          ...tc.patch,
        };
        const mainTex = buildCompactTestExamTex('vatli', cfg);

        try {
          const res = await compiler.compile({
            mainFile: 'main.tex',
            files: [
              {path: 'main.tex', content: mainTex},
              {path: 'ndhtex.sty', content: styContent},
              ...texmfFiles,
            ],
            engine,
            rerun: false,
            verbose: 'silent',
            remoteEndpoint: remoteEndpoint.trim() || undefined,
          });

          const firstError = res.issues.find((i) => i.severity === 'error');
          const ok = res.success && Boolean(res.pdf && res.pdf.byteLength > 0);
          setResults((prev) => [
            ...prev,
            {
              testCase: tc,
              ok,
              durationMs: res.durationMs,
              errorSummary: ok
                ? undefined
                : firstError
                ? `${firstError.title}${firstError.line ? ` (dòng ${firstError.line})` : ''}`
                : 'Biên dịch không tạo ra PDF.',
            },
          ]);
        } catch (err) {
          setResults((prev) => [
            ...prev,
            {
              testCase: tc,
              ok: false,
              durationMs: 0,
              errorSummary: err instanceof Error ? err.message : String(err),
            },
          ]);
        }
      }
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : String(err));
    } finally {
      setCurrentCase(null);
      setRunning(false);
    }
  };

  const handleStop = () => {
    abortRef.current = true;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Kiểm thử tự động bảng giao diện ndhtex"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-[#4168e1] dark:text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Kiểm thử hàng loạt giá trị giao diện ndhtex (Chế độ phát triển)
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Biên dịch lần lượt từng giá trị trên đề mẫu Vật lí ({engine}) và liệt kê giá trị bị lỗi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              abortRef.current = true;
              onClose();
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-auto p-5 text-xs">
          {/* Chọn nhóm kiểm thử */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                Nhóm kiểm thử ({activeCases.length} trường hợp)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => setSelectedGroups(TEST_GROUPS.map((g) => g.id))}
                  className="text-[11px] font-medium text-[#4168e1] hover:underline disabled:opacity-50 dark:text-blue-400"
                >
                  Chọn tất cả
                </button>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => setSelectedGroups([])}
                  className="text-[11px] text-zinc-500 hover:underline disabled:opacity-50 dark:text-zinc-400"
                >
                  Bỏ chọn
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {TEST_GROUPS.map((g) => {
                const checked = selectedGroups.includes(g.id);
                return (
                  <label
                    key={g.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-[11px] transition-colors ${
                      checked
                        ? 'border-[#4168e1]/50 bg-[#4168e1]/8 text-zinc-900 dark:text-zinc-100'
                        : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={running}
                      checked={checked}
                      onChange={() => toggleGroup(g.id)}
                      className="h-3.5 w-3.5 accent-[#4168e1]"
                    />
                    <span className="truncate">{g.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Thanh điều khiển & tiến độ */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="flex items-center gap-2">
              {!running ? (
                <button
                  type="button"
                  onClick={handleRun}
                  disabled={activeCases.length === 0}
                  className="flex h-8 items-center gap-1.5 rounded-md bg-[#4168e1] px-3 text-xs font-medium text-white hover:bg-[#3557c4] disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Chạy kiểm thử ({activeCases.length})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStop}
                  className="flex h-8 items-center gap-1.5 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Dừng kiểm thử</span>
                </button>
              )}

              {currentCase && (
                <span className="flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4168e1]" />
                  <span>
                    Đang biên dịch: <code className="font-mono">{currentCase.groupLabel}</code> →{' '}
                    <strong className="font-mono">{currentCase.valueLabel}</strong>
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-[11px] tabular-nums">
              <span className="text-zinc-600 dark:text-zinc-400">
                Tiến độ: {results.length}/{activeCases.length}
              </span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                Đạt: {passedCount}
              </span>
              <span className="font-medium text-red-600 dark:text-red-400">
                Lỗi: {failedResults.length}
              </span>
            </div>
          </div>

          {fatalError && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {fatalError}
            </div>
          )}

          {/* Danh sách giá trị bị lỗi */}
          {failedResults.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="font-semibold text-red-700 dark:text-red-400">
                Danh sách giá trị lỗi ({failedResults.length})
              </h3>
              <div className="divide-y divide-red-200/70 rounded-lg border border-red-200 bg-red-50/50 dark:divide-red-900/40 dark:border-red-900/50 dark:bg-red-950/20">
                {failedResults.map((r) => (
                  <div key={r.testCase.id} className="flex items-start gap-2 px-3 py-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono font-medium text-red-900 dark:text-red-200">
                        {r.testCase.groupLabel}: {r.testCase.valueLabel}
                      </p>
                      {r.errorSummary && (
                        <p className="mt-0.5 text-[11px] text-red-700 dark:text-red-300">
                          {r.errorSummary}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bảng kết quả chi tiết */}
          {results.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="font-semibold text-zinc-800 dark:text-zinc-200">
                Nhật kí kết quả biên dịch
              </h3>
              <div className="max-h-60 overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="sticky top-0 bg-zinc-50 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                    <tr className="border-b border-zinc-200 dark:border-zinc-800">
                      <th className="px-3 py-1.5 font-medium">Mục</th>
                      <th className="px-3 py-1.5 font-medium">Giá trị</th>
                      <th className="px-3 py-1.5 font-medium">Kết quả</th>
                      <th className="px-3 py-1.5 text-right font-medium">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                    {results.map((r) => (
                      <tr key={r.testCase.id}>
                        <td className="px-3 py-1.5 font-mono text-zinc-600 dark:text-zinc-400">
                          {r.testCase.groupLabel}
                        </td>
                        <td className="px-3 py-1.5 font-mono text-zinc-900 dark:text-zinc-100">
                          {r.testCase.valueLabel}
                        </td>
                        <td className="px-3 py-1.5">
                          {r.ok ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />
                              Đạt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                              <AlertCircle className="h-3 w-3" />
                              Lỗi
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-zinc-500 tabular-nums dark:text-zinc-400">
                          {r.durationMs > 0 ? `${(r.durationMs / 1000).toFixed(1)}s` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
