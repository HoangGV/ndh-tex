import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Download,
  FileUp,
  Info,
  Loader2,
  Moon,
  Play,
  RefreshCw,
  Settings2,
  Sun,
  Trash2,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BusyTexCompiler,
  DEFAULT_FALLBACK_CDN_URL,
  resolveCdnBaseUrl,
  resolveRemoteEndpoint,
  testCdnConnection,
  type CdnCheckResult,
} from './compiler/busytexCompiler';
import {
  forwardSearch,
  inverseSearch,
  parseSyncTex,
  type SyncTexDocument,
} from './compiler/synctexParser';
import {
  loadLocalTexmfPackages,
  removeUploadedTexmfPackage,
  saveUploadedTexmfPackage,
  texmfPackagesToCompilerFiles,
  type LoadedTexmfPackage,
} from './compiler/texmfLoader';
import type {
  CompilerEngineId,
  DownloadProgressEvent,
  ParsedLogIssue,
  SyncTexRect,
  TexPackageCacheState,
} from './compiler/types';
import {AboutModal} from './components/AboutModal';
import {PdfPreview} from './components/PdfPreview';
import {STAGE1_SAMPLES} from './data/stage1Samples';

const THEME_STORAGE_KEY = 'ndh-tex-theme';
const CDN_OVERRIDE_KEY = 'ndh-tex-cdn-override';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  if (kb >= 1) return `${kb.toFixed(0)} KB`;
  return `${bytes} B`;
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [sampleId, setSampleId] = useState<string>(STAGE1_SAMPLES[0].id);
  const [sourceCode, setSourceCode] = useState<string>(STAGE1_SAMPLES[0].code);
  const [engine, setEngine] = useState<CompilerEngineId>('xelatex');

  const [cdnUrlInput, setCdnUrlInput] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(CDN_OVERRIDE_KEY);
      if (saved) return saved;
    } catch {
      // Bỏ qua
    }
    return resolveCdnBaseUrl();
  });
  const [remoteUrlInput, setRemoteUrlInput] = useState<string>(() => resolveRemoteEndpoint());
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [cdnCheck, setCdnCheck] = useState<CdnCheckResult | null>(null);
  const [checkingCdn, setCheckingCdn] = useState<boolean>(false);

  const [texmfPackages, setTexmfPackages] = useState<LoadedTexmfPackage[]>([]);
  const [cacheState, setCacheState] = useState<TexPackageCacheState | null>(null);

  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgressEvent | null>(null);
  const [cdnError, setCdnError] = useState<string | null>(null);

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [syncTexDoc, setSyncTexDoc] = useState<SyncTexDocument | null>(null);
  const [syncHighlight, setSyncHighlight] = useState<SyncTexRect | null>(null);
  const [syncHighlightKey, setSyncHighlightKey] = useState<number>(0);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [compileLog, setCompileLog] = useState<string>('');
  const [liveStatusLog, setLiveStatusLog] = useState<string[]>([]);
  const [issues, setIssues] = useState<ParsedLogIssue[]>([]);
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);
  const [lastSuccess, setLastSuccess] = useState<boolean | null>(null);
  const [logPanelOpen, setLogPanelOpen] = useState<boolean>(false);
  const [showFullRawLog, setShowFullRawLog] = useState<boolean>(false);

  const [cursorLine, setCursorLine] = useState<number>(1);
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<'code' | 'preview'>('code');

  const compilerRef = useRef<BusyTexCompiler | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const texmfInputRef = useRef<HTMLInputElement | null>(null);

  // Đồng bộ giao diện sáng / tối
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Bỏ qua
    }
  }, [darkMode]);

  // Nạp các gói trong public/texmf/ khi khởi động
  const refreshTexmfPackages = useCallback(async () => {
    const loaded = await loadLocalTexmfPackages();
    setTexmfPackages(loaded);
  }, []);

  useEffect(() => {
    refreshTexmfPackages();
  }, [refreshTexmfPackages]);

  // Tạo hoặc cập nhật thực thể BusyTexCompiler theo CDN hiện tại
  const getCompiler = useCallback(() => {
    const normalizedCdn = resolveCdnBaseUrl(cdnUrlInput);
    if (!compilerRef.current || compilerRef.current.getCdnBaseUrl() !== normalizedCdn) {
      compilerRef.current?.dispose();
      compilerRef.current = new BusyTexCompiler({
        cdnBaseUrl: normalizedCdn,
        remoteEndpoint: remoteUrlInput.trim(),
      });
    }
    return compilerRef.current;
  }, [cdnUrlInput, remoteUrlInput]);

  const refreshCacheState = useCallback(async () => {
    const compiler = getCompiler();
    try {
      const state = await compiler.getPackageCacheState();
      setCacheState(state);
    } catch {
      setCacheState(null);
    }
  }, [getCompiler]);

  useEffect(() => {
    refreshCacheState();
  }, [refreshCacheState]);

  useEffect(() => {
    return () => {
      compilerRef.current?.dispose();
    };
  }, []);

  const exTestPkg = useMemo(
    () => texmfPackages.find((p) => p.filename.toLowerCase() === 'ex_test.sty') ?? null,
    [texmfPackages]
  );

  const lineCount = useMemo(() => sourceCode.split('\n').length, [sourceCode]);

  const updateCursorLineFromTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    const before = el.value.slice(0, el.selectionStart);
    const line = before.split('\n').length;
    setCursorLine(line);
  }, []);

  const jumpToEditorLine = useCallback((line: number) => {
    const el = textareaRef.current;
    if (!el) return;
    const lines = el.value.split('\n');
    const clamped = Math.max(1, Math.min(line, lines.length));
    let charOffset = 0;
    for (let i = 0; i < clamped - 1; i++) {
      charOffset += lines[i].length + 1;
    }
    const lineEnd = charOffset + lines[clamped - 1].length;
    el.focus();
    el.setSelectionRange(charOffset, lineEnd);

    // Cuộn tới gần giữa vùng soạn thảo
    const lineHeightPx = 22;
    const targetScrollTop = Math.max(0, (clamped - 1) * lineHeightPx - el.clientHeight * 0.35);
    el.scrollTop = targetScrollTop;
    if (gutterRef.current) {
      gutterRef.current.scrollTop = targetScrollTop;
    }

    setCursorLine(clamped);
    setHighlightedLine(clamped);
    setMobileTab('code');
  }, []);

  const handleCompile = useCallback(async () => {
    if (isCompiling) return;
    setIsCompiling(true);
    setCdnError(null);
    setSyncNotice(null);
    setLiveStatusLog([]);

    const compiler = getCompiler();

    try {
      const texmfFiles = texmfPackagesToCompilerFiles(texmfPackages);
      const response = await compiler.compile(
        {
          mainFile: 'main.tex',
          files: [{path: 'main.tex', content: sourceCode}, ...texmfFiles],
          engine,
          rerun: true,
          verbose: 'silent',
          remoteEndpoint: remoteUrlInput.trim() || undefined,
        },
        (progress) => {
          setDownloadProgress(progress);
        },
        (line) => {
          setLiveStatusLog((prev) => (prev.length > 150 ? [...prev.slice(-120), line] : [...prev, line]));
        }
      );

      if (response.aborted) return;

      setCompileLog(response.log);
      setIssues(response.issues);
      setLastDurationMs(response.durationMs);
      setLastSuccess(response.success);

      const hasErrors = response.issues.some((i) => i.severity === 'error');
      if (!response.success || hasErrors) {
        setLogPanelOpen(true);
      }

      if (response.success && response.pdf) {
        setPdfBytes(response.pdf);
        if (response.synctex && response.synctex.byteLength > 0) {
          try {
            const parsed = await parseSyncTex(response.synctex);
            setSyncTexDoc(parsed);
          } catch (syncErr) {
            setSyncTexDoc(null);
            setSyncNotice(
              `PDF đã tạo xong nhưng không đọc được SyncTeX: ${
                syncErr instanceof Error ? syncErr.message : String(syncErr)
              }`
            );
          }
        } else {
          setSyncTexDoc(null);
        }
      }

      await refreshCacheState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCdnError(msg);
      setLastSuccess(false);
    } finally {
      setIsCompiling(false);
      setDownloadProgress(null);
    }
  }, [isCompiling, getCompiler, texmfPackages, sourceCode, engine, remoteUrlInput, refreshCacheState]);

  // Phím tắt Ctrl+Enter để biên dịch, Ctrl+Shift+S để ngắm đích, Esc đóng modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleCompile();
      } else if (e.key === 'Escape' && aboutOpen) {
        setAboutOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCompile, aboutOpen]);

  const handleForwardSync = useCallback(() => {
    if (!syncTexDoc) {
      setSyncNotice('Chưa có dữ liệu SyncTeX. Hãy biên dịch thành công ít nhất một lần.');
      return;
    }
    const rect = forwardSearch(syncTexDoc, 'main.tex', cursorLine);
    if (!rect) {
      setSyncNotice(`Không tìm thấy vị trí PDF ứng với dòng ${cursorLine}. Hãy đặt con trỏ vào nội dung trong \\begin{document}.`);
      return;
    }
    setSyncHighlight(rect);
    setSyncHighlightKey((k) => k + 1);
    setSyncNotice(`SyncTeX → Trang ${rect.page} (khớp dòng ${rect.matchedLine})`);
    setMobileTab('preview');
  }, [syncTexDoc, cursorLine]);

  const handleInverseSync = useCallback(
    (page: number, xPt: number, yPt: number) => {
      if (!syncTexDoc) {
        setSyncNotice('Chưa có dữ liệu SyncTeX cho bản PDF này.');
        return;
      }
      const loc = inverseSearch(syncTexDoc, page, xPt, yPt);
      if (!loc) {
        setSyncNotice(`Không ánh xạ được vị trí tại trang ${page} về dòng mã nguồn.`);
        return;
      }
      jumpToEditorLine(loc.line);
      setSyncNotice(`SyncTeX ← Nhảy tới ${loc.file}, dòng ${loc.line}`);
    },
    [syncTexDoc, jumpToEditorLine]
  );

  const handleDownloadPdf = () => {
    if (!pdfBytes) return;
    const copy = new Uint8Array(pdfBytes.byteLength);
    copy.set(pdfBytes);
    const blob = new Blob([copy], {type: 'application/pdf'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ndh-tex-output.pdf';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleSelectSample = (nextId: string) => {
    const found = STAGE1_SAMPLES.find((s) => s.id === nextId);
    if (!found) return;
    setSampleId(found.id);
    setSourceCode(found.code);
    setHighlightedLine(null);
    setSyncNotice(null);
  };

  const handleUploadTexmfFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await saveUploadedTexmfPackage(file.name, text);
    await refreshTexmfPackages();
    e.target.value = '';
  };

  const handleRemoveUploadedPkg = async (filename: string) => {
    await removeUploadedTexmfPackage(filename);
    await refreshTexmfPackages();
  };

  const handleSaveCdnOverride = (value: string) => {
    setCdnUrlInput(value);
    setCdnCheck(null);
    try {
      if (value.trim()) localStorage.setItem(CDN_OVERRIDE_KEY, value.trim());
      else localStorage.removeItem(CDN_OVERRIDE_KEY);
    } catch {
      // Bỏ qua
    }
  };

  const handleCheckCdn = async () => {
    setCheckingCdn(true);
    const result = await testCdnConnection(cdnUrlInput);
    if (result.ok && result.resolvedUrl && result.resolvedUrl !== cdnUrlInput) {
      handleSaveCdnOverride(result.resolvedUrl);
    }
    setCdnCheck(result);
    setCheckingCdn(false);
  };

  const handleClearTexCache = async () => {
    const compiler = getCompiler();
    await compiler.clearCache();
    await refreshCacheState();
    setSyncNotice('Đã xoá bộ nhớ đệm gói TeX. Lần biên dịch tới sẽ tải lại từ CDN.');
  };

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const usingFallbackCdn = !import.meta.env.VITE_TEX_ASSETS_URL && cdnUrlInput === DEFAULT_FALLBACK_CDN_URL;
  const activeSample = STAGE1_SAMPLES.find((s) => s.id === sampleId) ?? STAGE1_SAMPLES[0];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Header theo hợp đồng 3 vùng sạch sẽ */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-6 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <img
            src="/icon-ndh-tex.webp"
            alt="Logo NDH τex"
            className="h-7 w-7 rounded-sm object-contain"
          />
          <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            NDH <span className="text-[#4168e1] dark:text-blue-400">τ</span>ex
          </span>
        </div>

        <div className="hidden items-center gap-2 text-xs text-zinc-500 md:flex dark:text-zinc-400">
          <span>Giai đoạn 1</span>
          <span aria-hidden="true">·</span>
          <span>Lõi biên dịch BusyTeX &amp; SyncTeX</span>
          {lastDurationMs !== null && lastSuccess !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {lastSuccess ? 'Biên dịch xong' : 'Có lỗi'} ({(lastDurationMs / 1000).toFixed(2)}s)
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            title={darkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            title="Giới thiệu NDH τex và giấy phép mã nguồn mở (AGPL-3.0)"
            className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Giới thiệu</span>
          </button>
        </div>
      </header>

      {/* Thanh thao tác chính của Giai đoạn 1 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50/70 px-4 py-2 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="stage1-sample-select">
            Chọn mẫu kiểm thử
          </label>
          <select
            id="stage1-sample-select"
            value={sampleId}
            onChange={(e) => handleSelectSample(e.target.value)}
            title="Chọn tài liệu mẫu để kiểm thử lõi biên dịch"
            className="h-8 max-w-[270px] rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-800 focus:border-[#4168e1] focus:outline-none sm:max-w-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            {STAGE1_SAMPLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <div
            className="flex items-center rounded-md border border-zinc-300 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900"
            role="group"
            aria-label="Chọn bộ máy biên dịch"
          >
            <button
              type="button"
              onClick={() => setEngine('xelatex')}
              title="Biên dịch bằng XeLaTeX (khuyên dùng cho tiếng Việt + ex_test.sty với bộ font tex-gyre có sẵn)"
              className={`rounded-xs px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                engine === 'xelatex'
                  ? 'bg-[#4168e1] text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              XeLaTeX
            </button>
            <button
              type="button"
              onClick={() => setEngine('pdflatex')}
              title="Biên dịch bằng pdfLaTeX (cần vntex qua VITE_TEX_REMOTE_URL hoặc public/texmf nếu dùng gói vietnam)"
              className={`rounded-xs px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                engine === 'pdflatex'
                  ? 'bg-[#4168e1] text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              pdfLaTeX
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCompile}
            disabled={isCompiling}
            title="Biên dịch mã LaTeX thành PDF (Ctrl+Enter)"
            className="flex h-8 items-center gap-1.5 rounded-md bg-[#4168e1] px-3.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#3557c4] disabled:opacity-60"
          >
            {isCompiling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>{isCompiling ? 'Đang biên dịch…' : 'Biên dịch'}</span>
          </button>

          <button
            type="button"
            onClick={handleForwardSync}
            disabled={!syncTexDoc}
            title="Ngắm đích: nhảy từ dòng đang đặt con trỏ sang vị trí tương ứng trên PDF (SyncTeX)"
            className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>Ngắm đích</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!pdfBytes}
            title="Tải tệp PDF vừa biên dịch xuống máy"
            className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Tải PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            title="Cấu hình CDN BusyTeX, gói public/texmf và bộ nhớ đệm ngoại tuyến"
            className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              settingsOpen
                ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:text-blue-300'
                : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">CDN &amp; Gói</span>
          </button>
        </div>
      </div>

      {/* Bảng thông báo thiếu ex_test.sty (chỉ hiện khi chọn mẫu cần ex_test mà chưa có tệp) */}
      {activeSample.requiresExTest && !exTestPkg && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50/90 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Chưa tìm thấy <code className="font-mono font-semibold">public/texmf/ex_test.sty</code>.
              Hãy chép tệp vào thư mục đó hoặc chọn tệp từ máy để nạp thử ngay vào hệ tệp ảo.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={texmfInputRef}
              type="file"
              accept=".sty,.cls,.def,.tex"
              onChange={handleUploadTexmfFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => texmfInputRef.current?.click()}
              title="Chọn tệp ex_test.sty từ máy tính để nạp ngay vào hệ tệp ảo"
              className="flex items-center gap-1.5 rounded-md border border-amber-400 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 whitespace-nowrap transition-colors hover:bg-amber-100 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200 dark:hover:bg-zinc-800"
            >
              <FileUp className="h-3.5 w-3.5" />
              <span>Nạp ex_test.sty</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectSample('physics-standalone')}
              title="Chuyển sang mẫu Vật lí không dùng ex_test.sty để kiểm thử ngay"
              className="text-xs font-medium text-amber-900 underline underline-offset-2 hover:text-amber-700 dark:text-amber-200"
            >
              Dùng mẫu không cần ex_test
            </button>
          </div>
        </div>
      )}

      {/* Bảng cấu hình CDN, gói texmf và bộ nhớ đệm */}
      {settingsOpen && (
        <div className="border-b border-zinc-200 bg-zinc-50 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/80">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block font-medium text-zinc-700 dark:text-zinc-300" htmlFor="cdn-url">
                  Địa chỉ CDN BusyTeX (VITE_TEX_ASSETS_URL)
                </label>
                <button
                  type="button"
                  onClick={handleCheckCdn}
                  disabled={checkingCdn}
                  className="text-[11px] font-medium text-[#4168e1] hover:underline disabled:opacity-50 dark:text-blue-400"
                >
                  {checkingCdn ? 'Đang kiểm tra…' : 'Kiểm tra CDN'}
                </button>
              </div>
              <input
                id="cdn-url"
                type="url"
                value={cdnUrlInput}
                onChange={(e) => handleSaveCdnOverride(e.target.value)}
                placeholder="https://hoanggv.github.io/ndh-tex-assets/busytex"
                className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              {cdnCheck && (
                <p
                  className={`text-[11px] ${
                    cdnCheck.ok
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {cdnCheck.message}
                </p>
              )}
              {usingFallbackCdn && !cdnCheck && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Đang dùng CDN dự phòng của TeXlyre. Bạn có thể dán URL CDN GitHub Pages của mình vào đây (không có dấu / ở cuối).
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block font-medium text-zinc-700 dark:text-zinc-300" htmlFor="remote-url">
                Máy chủ gói lẻ theo yêu cầu (VITE_TEX_REMOTE_URL, tuỳ chọn)
              </label>
              <input
                id="remote-url"
                type="url"
                value={remoteUrlInput}
                onChange={(e) => setRemoteUrlInput(e.target.value)}
                placeholder="Để trống nếu chỉ dùng bộ gói basic / recommended / extra"
                className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                <span>
                  Bộ đệm ngoại tuyến:{' '}
                  <strong>WASM {cacheState?.wasmCached ? 'đã lưu' : 'chưa tải'}</strong> ·{' '}
                  <strong>basic {cacheState?.basic ? 'đã lưu' : 'chưa tải'}</strong> ·{' '}
                  <strong>recommended {cacheState?.recommended ? 'đã lưu' : 'tải khi cần'}</strong> ·{' '}
                  <strong>extra {cacheState?.extra ? 'đã lưu' : 'tải khi cần'}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleClearTexCache}
                  title="Xoá toàn bộ cache bộ máy BusyTeX (WASM và các gói TeX Live)"
                  className="inline-flex items-center gap-1 text-red-600 hover:underline dark:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Xoá cache TeX</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Gói mở rộng cục bộ (public/texmf/)
                </span>
                <button
                  type="button"
                  onClick={() => texmfInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-[#4168e1] hover:underline dark:text-blue-400"
                >
                  <FileUp className="h-3 w-3" />
                  <span>Nạp tệp .sty</span>
                </button>
                <input
                  ref={texmfInputRef}
                  type="file"
                  accept=".sty,.cls,.def,.tex"
                  onChange={handleUploadTexmfFile}
                  className="hidden"
                />
              </div>
              {texmfPackages.length === 0 ? (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Chưa có gói nào trong <code>public/texmf/</code>. Chép <code>ex_test.sty</code> vào
                  thư mục này hoặc bấm «Nạp tệp .sty».
                </p>
              ) : (
                <ul className="space-y-1">
                  {texmfPackages.map((pkg) => (
                    <li
                      key={pkg.filename}
                      className="flex items-center justify-between gap-2 rounded border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      <span className="truncate font-mono text-[11px]">
                        {pkg.filename}{' '}
                        <span className="font-sans text-zinc-500">
                          ({formatBytes(pkg.sizeBytes)} ·{' '}
                          {pkg.source === 'public-texmf' ? 'public/texmf' : 'nạp từ máy'} ·{' '}
                          {pkg.detectedCommands.length} lệnh)
                        </span>
                      </span>
                      {pkg.source === 'user-upload' && (
                        <button
                          type="button"
                          onClick={() => handleRemoveUploadedPkg(pkg.filename)}
                          title="Gỡ gói nạp tạm này"
                          className="text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Thanh tiến trình tải gói từ CDN kèm dung lượng thực */}
      {downloadProgress && (
        <div className="border-b border-zinc-200 bg-white px-4 py-2 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700 dark:text-zinc-200">
              {downloadProgress.label}
              {downloadProgress.fromCache ? ' (từ bộ nhớ đệm ngoại tuyến)' : ''}
            </span>
            <span className="font-mono text-zinc-600 tabular-nums dark:text-zinc-400">
              {downloadProgress.total > 0
                ? `${formatBytes(downloadProgress.loaded)} / ${formatBytes(downloadProgress.total)} (${downloadProgress.percent}%)`
                : `${downloadProgress.percent}%`}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full bg-[#4168e1] transition-[width] duration-150"
              style={{width: `${Math.max(4, Math.min(100, downloadProgress.percent))}%`}}
            />
          </div>
        </div>
      )}

      {/* Thông báo lỗi tải CDN kèm nút Thử lại */}
      {cdnError && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <p className="font-semibold">Lỗi tải hoặc khởi chạy bộ máy BusyTeX</p>
              <p className="mt-0.5 text-red-700 dark:text-red-300">{cdnError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCompile}
            title="Thử tải lại tài nguyên từ CDN và biên dịch lại"
            className="flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {/* Chuyển tab trên màn hình hẹp */}
      <div className="flex border-b border-zinc-200 bg-white md:hidden dark:border-zinc-800 dark:bg-zinc-950">
        <button
          type="button"
          onClick={() => setMobileTab('code')}
          className={`flex-1 py-2 text-xs font-medium ${
            mobileTab === 'code'
              ? 'border-b-2 border-[#4168e1] text-[#4168e1]'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          Mã LaTeX
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 py-2 text-xs font-medium ${
            mobileTab === 'preview'
              ? 'border-b-2 border-[#4168e1] text-[#4168e1]'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          Xem trước PDF
        </button>
      </div>

      {/* Không gian làm việc 2 cột cho Giai đoạn 1: Mã LaTeX | Xem trước PDF */}
      <main className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        {/* Cột Mã LaTeX */}
        <section
          className={`min-h-0 flex-col border-zinc-200 md:border-r dark:border-zinc-800 ${
            mobileTab === 'code' ? 'flex' : 'hidden md:flex'
          }`}
        >
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-zinc-200 bg-zinc-50/60 px-3 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
            <span className="font-mono text-zinc-700 dark:text-zinc-300">main.tex</span>
            <div className="flex items-center gap-2 tabular-nums">
              {syncNotice && (
                <span className="max-w-[260px] truncate text-[#4168e1] dark:text-blue-400">
                  {syncNotice}
                </span>
              )}
              <span>Dòng {cursorLine}</span>
              <span aria-hidden="true">·</span>
              <span>{lineCount} dòng</span>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 overflow-hidden bg-white dark:bg-zinc-950">
            {/* Cột số dòng đồng bộ cuộn */}
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-12 shrink-0 select-none overflow-hidden border-r border-zinc-200 bg-zinc-50/70 py-3 pr-2.5 text-right font-mono text-xs leading-[22px] text-zinc-400 tabular-nums dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-500"
            >
              {Array.from({length: lineCount}, (_, idx) => {
                const ln = idx + 1;
                const isTarget = highlightedLine === ln;
                return (
                  <div
                    key={ln}
                    className={
                      isTarget
                        ? 'font-semibold text-[#4168e1] dark:text-blue-400'
                        : undefined
                    }
                  >
                    {ln}
                  </div>
                );
              })}
            </div>

            <textarea
              ref={textareaRef}
              value={sourceCode}
              onChange={(e) => {
                setSourceCode(e.target.value);
                setHighlightedLine(null);
              }}
              onClick={updateCursorLineFromTextarea}
              onKeyUp={updateCursorLineFromTextarea}
              onScroll={(e) => {
                if (gutterRef.current) {
                  gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                }
              }}
              spellCheck={false}
              aria-label="Trình soạn thảo mã nguồn LaTeX"
              className="min-h-0 flex-1 resize-none overflow-auto bg-transparent px-3 py-3 font-mono text-xs leading-[22px] text-zinc-900 focus:outline-none dark:text-zinc-100"
            />
          </div>

          {/* Thanh báo lỗi / log biên dịch ở chân cột mã */}
          {(issues.length > 0 || compileLog || liveStatusLog.length > 0) && (
            <div className="shrink-0 border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/80">
              <div className="flex h-8 items-center justify-between px-3 text-xs">
                <button
                  type="button"
                  onClick={() => setLogPanelOpen((o) => !o)}
                  className="flex items-center gap-2 font-medium text-zinc-700 hover:text-zinc-900 dark:text-zinc-200 dark:hover:text-white"
                >
                  {logPanelOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronUp className="h-3.5 w-3.5" />
                  )}
                  <span>Nhật kí biên dịch</span>
                  {errorCount > 0 && (
                    <span className="text-red-600 tabular-nums dark:text-red-400">
                      · {errorCount} lỗi
                    </span>
                  )}
                  {warningCount > 0 && (
                    <span className="text-amber-600 tabular-nums dark:text-amber-400">
                      · {warningCount} cảnh báo
                    </span>
                  )}
                </button>

                {logPanelOpen && (
                  <button
                    type="button"
                    onClick={() => setShowFullRawLog((v) => !v)}
                    className="text-[11px] font-medium text-[#4168e1] hover:underline dark:text-blue-400"
                  >
                    {showFullRawLog ? 'Xem lỗi đã phân tích' : 'Xem log đầy đủ'}
                  </button>
                )}
              </div>

              {logPanelOpen && (
                <div className="max-h-52 overflow-auto border-t border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                  {showFullRawLog ? (
                    <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {compileLog || liveStatusLog.join('\n') || 'Chưa có nội dung log.'}
                    </pre>
                  ) : issues.length > 0 ? (
                    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                      {issues.map((issue) => (
                        <li key={issue.id} className="py-2 first:pt-0 last:pb-0">
                          <button
                            type="button"
                            onClick={() => issue.line && jumpToEditorLine(issue.line)}
                            disabled={!issue.line}
                            className="w-full text-left disabled:cursor-default"
                          >
                            <div className="flex items-center gap-2">
                              {issue.severity === 'error' ? (
                                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
                              ) : (
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                              )}
                              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                {issue.title}
                              </span>
                              <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                                {issue.file}
                                {issue.line ? `:${issue.line}` : ''}
                              </span>
                            </div>
                            <p className="mt-0.5 pl-5.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                              {issue.explanation}
                            </p>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-zinc-500 dark:text-zinc-400">
                      Không phát hiện lỗi hay cảnh báo. Bấm «Xem log đầy đủ» để đọc chi tiết từ TeX.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Cột Xem trước PDF */}
        <section
          className={`min-h-0 flex-col ${
            mobileTab === 'preview' ? 'flex' : 'hidden md:flex'
          }`}
        >
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-zinc-200 bg-zinc-50/60 px-3 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
            <span>Xem trước PDF (PDF.js)</span>
            <span>
              {syncTexDoc
                ? 'SyncTeX sẵn sàng · Nhấp đúp PDF để nhảy về mã'
                : 'Nhấn Biên dịch để tạo PDF và SyncTeX'}
            </span>
          </div>

          <div className="min-h-0 flex-1">
            <PdfPreview
              pdfBytes={pdfBytes}
              isCompiling={isCompiling}
              syncHighlight={syncHighlight}
              syncHighlightKey={syncHighlightKey}
              onInverseSync={handleInverseSync}
            />
          </div>
        </section>
      </main>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
