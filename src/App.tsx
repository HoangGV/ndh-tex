import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Download,
  FileCode2,
  FolderTree,
  Info,
  Loader2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BusyTexCompiler,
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
  CompilerFile,
  DownloadProgressEvent,
  ParsedLogIssue,
  SyncTexRect,
  TexPackageCacheState,
} from './compiler/types';
import {AboutModal} from './components/AboutModal';
import {AppearancePanel} from './components/AppearancePanel';
import {BinaryFilePreview} from './components/BinaryFilePreview';
import {CodeMirrorEditor, type CodeMirrorEditorHandle} from './components/CodeMirrorEditor';
import {ExternalConflictModal} from './components/ExternalConflictModal';
import {FileTreePanel} from './components/FileTreePanel';
import {PdfPreview} from './components/PdfPreview';
import {useWorkspace} from './hooks/useWorkspace';
import {getBaseName, normalizePath} from './storage/fileTreeUtils';
import type {EditorCursorState, EditorSurfaceTint, ProjectFileRecord} from './storage/types';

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

function matchProjectFilePath(
  candidate: string,
  files: ProjectFileRecord[],
  fallbackMain: string
): string | null {
  const cleaned = normalizePath(
    candidate.replace(/^\/work\//, '').replace(/^\.\//, '')
  );
  if (!cleaned) return null;

  const textFiles = files.filter((f) => f.kind === 'file' && !f.isBinary);
  const exact = textFiles.find((f) => f.path === cleaned);
  if (exact) return exact.path;

  const bySuffix = textFiles.find(
    (f) => cleaned.endsWith(`/${f.path}`) || f.path.endsWith(`/${cleaned}`)
  );
  if (bySuffix) return bySuffix.path;

  const base = getBaseName(cleaned);
  const byBase = textFiles.find((f) => getBaseName(f.path) === base);
  if (byBase) return byBase.path;

  return textFiles.some((f) => f.path === fallbackMain) ? fallbackMain : null;
}

export default function App() {
  const workspace = useWorkspace();
  const {
    ready,
    project,
    files,
    session,
    saveStatus,
    saveError,
    conflict,
    diskPermissionNeeded,
    updateSession,
    updateFileContent,
    saveActiveFileNow,
    openFileTab,
    closeFileTab,
    toggleFolderExpanded,
    updateCursorForFile,
    createFile,
    createFolder,
    renameEntry,
    duplicateEntry,
    moveEntry,
    deleteEntry,
    setMainFile,
    importFiles,
    openDiskDirectory,
    openSingleDiskFile,
    reconnectDiskHandle,
    resolveConflictReloadDisk,
    resolveConflictOverwriteDisk,
    resolveConflictKeepBrowser,
  } = workspace;

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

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

  const [cursorPosition, setCursorPosition] = useState<{line: number; col: number}>({
    line: 1,
    col: 1,
  });
  const [mobileTab, setMobileTab] = useState<'files' | 'code' | 'preview'>('code');
  const [draggingSplitRatio, setDraggingSplitRatio] = useState<number | null>(null);

  const compilerRef = useRef<BusyTexCompiler | null>(null);
  const editorRef = useRef<CodeMirrorEditorHandle | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const pendingJumpRef = useRef<{path: string; line: number} | null>(null);

  // Đồng bộ giao diện sáng / tối với documentElement & localStorage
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

  // Nạp gói trong public/texmf/ khi khởi động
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

  const activeFile = useMemo<ProjectFileRecord | null>(() => {
    if (!session?.activeTab) return null;
    return files.find((f) => f.kind === 'file' && f.path === session.activeTab) ?? null;
  }, [files, session?.activeTab]);

  // Thực thi lệnh nhảy dòng đang chờ sau khi chuyển tab tệp
  useEffect(() => {
    const pending = pendingJumpRef.current;
    if (!pending || !session?.activeTab || pending.path !== session.activeTab) return;
    pendingJumpRef.current = null;
    const targetLine = pending.line;
    requestAnimationFrame(() => {
      editorRef.current?.jumpToLine(targetLine);
    });
  }, [session?.activeTab]);

  const jumpToProjectFileLine = useCallback(
    (targetPath: string, line: number) => {
      setMobileTab('code');
      if (session?.activeTab === targetPath) {
        editorRef.current?.jumpToLine(line);
      } else {
        pendingJumpRef.current = {path: targetPath, line};
        openFileTab(targetPath);
      }
    },
    [session?.activeTab, openFileTab]
  );

  // Biên dịch toàn bộ dự án đa tệp bằng BusyTeX (giữ nguyên lõi Giai đoạn 1)
  const handleCompile = useCallback(async () => {
    if (isCompiling || !project || !session) return;
    setIsCompiling(true);
    setCdnError(null);
    setSyncNotice(null);
    setLiveStatusLog([]);

    const compiler = getCompiler();

    try {
      const projectCompilerFiles: CompilerFile[] = [];
      const existingPaths = new Set<string>();

      for (const file of files) {
        if (file.kind !== 'file') continue;
        existingPaths.add(file.path);
        if (file.isBinary && file.binary) {
          projectCompilerFiles.push({path: file.path, content: file.binary});
        } else {
          projectCompilerFiles.push({path: file.path, content: file.content ?? ''});
        }
      }

      const texmfFiles = texmfPackagesToCompilerFiles(texmfPackages).filter(
        (pkgFile) => !existingPaths.has(pkgFile.path)
      );

      const mainFilePath = existingPaths.has(project.mainFile)
        ? project.mainFile
        : files.find((f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex'))
            ?.path ?? project.mainFile;

      const response = await compiler.compile(
        {
          mainFile: mainFilePath,
          files: [...projectCompilerFiles, ...texmfFiles],
          engine: session.engine,
          rerun: true,
          verbose: 'silent',
          remoteEndpoint: remoteUrlInput.trim() || undefined,
        },
        (progress) => {
          setDownloadProgress(progress);
        },
        (line) => {
          setLiveStatusLog((prev) =>
            prev.length > 150 ? [...prev.slice(-120), line] : [...prev, line]
          );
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
  }, [
    isCompiling,
    project,
    session,
    files,
    getCompiler,
    texmfPackages,
    remoteUrlInput,
    refreshCacheState,
  ]);

  // Phím tắt toàn cục: Ctrl+Enter biên dịch, Ctrl+S lưu ngay, Ctrl+\ ẩn/hiện cột trái, Esc đóng modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        handleCompile();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveActiveFileNow();
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        updateSession((prev) => ({...prev, sidebarOpen: !prev.sidebarOpen}));
      } else if (e.key === 'Escape' && aboutOpen) {
        setAboutOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCompile, saveActiveFileNow, updateSession, aboutOpen]);

  const handleForwardSync = useCallback(() => {
    if (!syncTexDoc || !project) {
      setSyncNotice('Chưa có dữ liệu SyncTeX. Hãy biên dịch thành công ít nhất một lần.');
      return;
    }
    const targetSource = session?.activeTab || project.mainFile;
    const rect = forwardSearch(syncTexDoc, targetSource, cursorPosition.line);
    if (!rect) {
      setSyncNotice(
        `Không tìm thấy vị trí PDF ứng với ${getBaseName(targetSource)} dòng ${cursorPosition.line}.`
      );
      return;
    }
    setSyncHighlight(rect);
    setSyncHighlightKey((k) => k + 1);
    setSyncNotice(`SyncTeX → Trang ${rect.page} (khớp dòng ${rect.matchedLine})`);
    setMobileTab('preview');
  }, [syncTexDoc, project, session?.activeTab, cursorPosition.line]);

  const handleInverseSync = useCallback(
    (page: number, xPt: number, yPt: number) => {
      if (!syncTexDoc || !project) {
        setSyncNotice('Chưa có dữ liệu SyncTeX cho bản PDF này.');
        return;
      }
      const loc = inverseSearch(syncTexDoc, page, xPt, yPt);
      if (!loc) {
        setSyncNotice(`Không ánh xạ được vị trí tại trang ${page} về dòng mã nguồn.`);
        return;
      }
      const resolvedPath = matchProjectFilePath(loc.file, files, project.mainFile);
      if (resolvedPath) {
        jumpToProjectFileLine(resolvedPath, loc.line);
        setSyncNotice(`SyncTeX ← ${resolvedPath}, dòng ${loc.line}`);
      } else {
        setSyncNotice(`SyncTeX ← Không tìm thấy tệp «${loc.file}» trong dự án.`);
      }
    },
    [syncTexDoc, project, files, jumpToProjectFileLine]
  );

  const handleDownloadPdf = () => {
    if (!pdfBytes) return;
    const copy = new Uint8Array(pdfBytes.byteLength);
    copy.set(pdfBytes);
    const blob = new Blob([copy], {type: 'application/pdf'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (project?.name || 'ndh-tex-output')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .trim();
    a.href = url;
    a.download = `${safeName || 'ndh-tex-output'}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleUploadTexmfFile = async (file: File) => {
    const text = await file.text();
    await saveUploadedTexmfPackage(file.name, text);
    await refreshTexmfPackages();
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

  const handleEditorFontSizeChange = useCallback(
    (nextSize: number) => {
      const clamped = Math.max(10, Math.min(24, Math.round(nextSize)));
      updateSession((prev) =>
        prev.editorFontSize === clamped ? prev : {...prev, editorFontSize: clamped}
      );
    },
    [updateSession]
  );

  const handleSurfaceTintChange = useCallback(
    (tint: EditorSurfaceTint) => {
      updateSession((prev) => ({...prev, editorSurfaceTint: tint}));
    },
    [updateSession]
  );

  const handleEngineChange = useCallback(
    (engine: CompilerEngineId) => {
      updateSession((prev) => ({...prev, engine}));
    },
    [updateSession]
  );

  const handleCursorChange = useCallback(
    (info: {line: number; col: number; cursor: EditorCursorState}) => {
      setCursorPosition({line: info.line, col: info.col});
      if (session?.activeTab) {
        updateCursorForFile(session.activeTab, info.cursor);
      }
    },
    [session?.activeTab, updateCursorForFile]
  );

  // Kéo thanh chia cột 2 (Mã) / cột 3 (Xem trước PDF)
  const handleStartSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = splitContainerRef.current;
    if (!container) return;
    e.preventDefault();
    const rect = container.getBoundingClientRect();
    let latestRatio = session?.editorSplitRatio ?? 0.5;

    const onMove = (ev: PointerEvent) => {
      if (rect.width <= 0) return;
      const raw = (ev.clientX - rect.left) / rect.width;
      latestRatio = Math.max(0.25, Math.min(0.75, raw));
      setDraggingSplitRatio(latestRatio);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setDraggingSplitRatio(null);
      updateSession((prev) => ({...prev, editorSplitRatio: latestRatio}));
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Kiểm tra nhanh nếu dự án có dùng ex_test mà chưa nạp được ex_test.sty
  const missingExTestNotice = useMemo(() => {
    const hasPkg =
      texmfPackages.some((p) => p.filename.toLowerCase() === 'ex_test.sty') ||
      files.some((f) => f.kind === 'file' && getBaseName(f.path).toLowerCase() === 'ex_test.sty');
    if (hasPkg) return false;
    return files.some(
      (f) =>
        f.kind === 'file' &&
        !f.isBinary &&
        f.path.toLowerCase().endsWith('.tex') &&
        /\\usepackage(?:\[[^\]]*\])?\{[^}]*\bex_test\b[^}]*\}/.test(f.content ?? '')
    );
  }, [texmfPackages, files]);

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  const saveLabel =
    saveStatus === 'loading'
      ? 'Đang mở…'
      : saveStatus === 'saving'
      ? 'Đang lưu…'
      : saveStatus === 'disk-synced'
      ? 'Đã đồng bộ đĩa'
      : saveStatus === 'error'
      ? 'Lỗi tự lưu'
      : 'Đã lưu';

  if (!ready || !project || !session) {
    return (
      <div className="flex h-screen items-center justify-center bg-white text-sm text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-4 w-4 animate-spin text-[#4168e1]" />
          <span>Đang khôi phục phiên làm việc NDH τex…</span>
        </div>
      </div>
    );
  }

  const effectiveSplitRatio = draggingSplitRatio ?? session.editorSplitRatio ?? 0.5;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Header gọn gàng: trái (sidebar + logo + trạng thái lưu), phải (biên dịch + ngắm đích + tải PDF + sáng/tối + giới thiệu) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => updateSession((prev) => ({...prev, sidebarOpen: !prev.sidebarOpen}))}
            title={
              session.sidebarOpen
                ? 'Thu gọn thanh quản lí bên trái (Ctrl+\\)'
                : 'Mở rộng thanh quản lí bên trái (Ctrl+\\)'
            }
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 md:flex dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            {session.sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>

          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <img
              src="/icon-ndh-tex.webp"
              alt="Logo NDH τex"
              className="h-6 w-6 rounded-sm object-contain"
            />
            <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              NDH <span className="text-[#4168e1] dark:text-blue-400">τ</span>ex
            </span>
          </div>

          <span className="hidden text-zinc-300 sm:inline dark:text-zinc-700" aria-hidden="true">
            /
          </span>
          <span
            className="hidden max-w-[200px] truncate text-xs font-medium text-zinc-700 sm:inline dark:text-zinc-300"
            title={project.name}
          >
            {project.name}
          </span>

          <span
            className={`hidden text-[11px] whitespace-nowrap lg:inline ${
              saveStatus === 'error'
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-400 dark:text-zinc-500'
            }`}
            title="Mọi thay đổi đều tự động lưu vào trình duyệt (và xuống đĩa khi mở thư mục thật)"
          >
            · {saveLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCompile}
            disabled={isCompiling}
            title="Biên dịch dự án thành PDF (Ctrl+Enter)"
            className="flex h-8 items-center gap-1.5 rounded-md bg-[#4168e1] px-3 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#3557c4] disabled:opacity-60"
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
            className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ngắm đích</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!pdfBytes}
            title="Tải tệp PDF vừa biên dịch xuống máy"
            className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Tải PDF</span>
          </button>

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
            className="flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Giới thiệu</span>
          </button>
        </div>
      </header>

      {/* Thanh tiến trình tải gói BusyTeX từ CDN kèm dung lượng */}
      {downloadProgress && (
        <div className="shrink-0 border-b border-zinc-200 bg-white px-4 py-2 dark:border-zinc-800 dark:bg-zinc-950">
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
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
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

      {/* Cảnh báo lỗi lưu dữ liệu nếu có */}
      {saveError && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-1.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Lỗi tự lưu: {saveError}</span>
          </div>
        </div>
      )}

      {/* Cảnh báo thiếu ex_test.sty nếu mã nguồn có gọi gói này mà chưa có trong public/texmf */}
      {missingExTestNotice && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/90 px-4 py-1.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Dự án dùng <code className="font-mono font-semibold">ex_test.sty</code> nhưng chưa tìm
              thấy trong <code className="font-mono">public/texmf/</code>. Mở tab «Giao diện» để nạp tệp{' '}
              <code className="font-mono">.sty</code>.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              updateSession((prev) => ({...prev, sidebarOpen: true, sidebarTab: 'appearance'}));
              setMobileTab('files');
            }}
            className="text-xs font-medium text-amber-900 underline underline-offset-2 hover:text-amber-700 dark:text-amber-200"
          >
            Mở cài đặt gói
          </button>
        </div>
      )}

      {/* Chuyển 3 tab Tệp / Mã / Xem trước trên màn hình hẹp */}
      <div className="flex shrink-0 border-b border-zinc-200 bg-white md:hidden dark:border-zinc-800 dark:bg-zinc-950">
        {(
          [
            {id: 'files', label: 'Tệp'},
            {id: 'code', label: 'Mã'},
            {id: 'preview', label: 'Xem trước'},
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileTab(tab.id)}
            className={`flex-1 py-2 text-xs font-medium ${
              mobileTab === tab.id
                ? 'border-b-2 border-[#4168e1] text-[#4168e1] dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Bố cục 3 cột chuẩn: Cột 1 (Quản lí tệp & Giao diện) | Cột 2 (Mã LaTeX) | Cột 3 (Xem trước PDF) */}
      <main className="flex min-h-0 flex-1 overflow-hidden">
        {/* Cột 1: Thanh quản lí bên trái (thu gọn được) */}
        <aside
          className={`min-h-0 flex-col border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/30 ${
            mobileTab === 'files'
              ? 'flex w-full md:w-[264px] md:shrink-0 md:border-r'
              : session.sidebarOpen
              ? 'hidden md:flex md:w-[264px] md:shrink-0 md:border-r'
              : 'hidden'
          }`}
        >
          {/* Tab ngang của Cột 1 (chỉ hiện các tab đã hoàn thiện ở Giai đoạn 2: Tệp và Giao diện) */}
          <div className="flex h-9 shrink-0 items-center border-b border-zinc-200 bg-white px-1.5 dark:border-zinc-800 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => updateSession((prev) => ({...prev, sidebarTab: 'files'}))}
              title="Cây tệp và thư mục dự án"
              className={`flex h-full flex-1 items-center justify-center gap-1.5 border-b-2 text-xs font-medium transition-colors ${
                session.sidebarTab === 'files'
                  ? 'border-[#4168e1] text-[#4168e1] dark:text-blue-400'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <FolderTree className="h-3.5 w-3.5" />
              <span>Tệp</span>
            </button>
            <button
              type="button"
              onClick={() => updateSession((prev) => ({...prev, sidebarTab: 'appearance'}))}
              title="Tuỳ chỉnh sáng/tối, cỡ chữ, màu nền, bộ máy biên dịch và CDN"
              className={`flex h-full flex-1 items-center justify-center gap-1.5 border-b-2 text-xs font-medium transition-colors ${
                session.sidebarTab === 'appearance'
                  ? 'border-[#4168e1] text-[#4168e1] dark:text-blue-400'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Giao diện</span>
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden">
            {session.sidebarTab === 'files' ? (
              <FileTreePanel
                project={project}
                files={files}
                activeFilePath={session.activeTab}
                expandedFolders={session.expandedFolders}
                onToggleFolder={toggleFolderExpanded}
                onSelectFile={(path) => {
                  openFileTab(path);
                  setMobileTab('code');
                }}
                onCreateFile={createFile}
                onCreateFolder={createFolder}
                onRenameEntry={renameEntry}
                onDuplicateEntry={duplicateEntry}
                onMoveEntry={moveEntry}
                onDeleteEntry={deleteEntry}
                onSetMainFile={setMainFile}
                onImportFiles={importFiles}
                onOpenDiskDirectory={openDiskDirectory}
                onOpenSingleDiskFile={openSingleDiskFile}
                diskPermissionNeeded={diskPermissionNeeded}
                onReconnectDisk={reconnectDiskHandle}
              />
            ) : (
              <AppearancePanel
                darkMode={darkMode}
                onToggleDarkMode={setDarkMode}
                editorFontSize={session.editorFontSize}
                onFontSizeChange={handleEditorFontSizeChange}
                surfaceTint={session.editorSurfaceTint}
                onSurfaceTintChange={handleSurfaceTintChange}
                engine={session.engine}
                onEngineChange={handleEngineChange}
                cdnUrlInput={cdnUrlInput}
                onCdnUrlChange={handleSaveCdnOverride}
                remoteUrlInput={remoteUrlInput}
                onRemoteUrlChange={setRemoteUrlInput}
                cdnCheck={cdnCheck}
                checkingCdn={checkingCdn}
                onCheckCdn={handleCheckCdn}
                cacheState={cacheState}
                onClearTexCache={handleClearTexCache}
                texmfPackages={texmfPackages}
                onUploadTexmf={handleUploadTexmfFile}
                onRemoveUploadedTexmf={handleRemoveUploadedPkg}
              />
            )}
          </div>
        </aside>

        {/* Không gian Cột 2 (Mã) + Thanh chia kéo thả + Cột 3 (Xem trước PDF) */}
        <div
          ref={splitContainerRef}
          className={`min-h-0 min-w-0 flex-1 overflow-hidden ${
            mobileTab === 'files' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Cột 2: Soạn thảo mã LaTeX (CodeMirror 6 + Tab tệp + Nhật kí biên dịch) */}
          <section
            style={{
              flexBasis: `${(effectiveSplitRatio * 100).toFixed(2)}%`,
            }}
            className={`min-h-0 min-w-0 flex-col ${
              mobileTab === 'code'
                ? 'flex w-full md:w-auto md:shrink-0 md:grow-0'
                : 'hidden md:flex md:shrink-0 md:grow-0'
            }`}
          >
            {/* Thanh tab ngang các tệp đang mở */}
            <div className="flex h-9 shrink-0 items-center overflow-x-auto border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/50">
              {session.openTabs.length === 0 ? (
                <span className="px-3 text-xs text-zinc-400 dark:text-zinc-500">
                  Chưa mở tệp nào
                </span>
              ) : (
                session.openTabs.map((tabPath) => {
                  const isActive = tabPath === session.activeTab;
                  const isMain = tabPath === project.mainFile;
                  return (
                    <div
                      key={tabPath}
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => openFileTab(tabPath)}
                      onMouseDown={(e) => {
                        if (e.button === 1) {
                          e.preventDefault();
                          closeFileTab(tabPath);
                        }
                      }}
                      title={isMain ? `${tabPath} (Tệp biên dịch chính)` : tabPath}
                      className={`group flex h-full max-w-[200px] shrink-0 cursor-pointer items-center gap-1.5 border-r border-zinc-200 px-2.5 text-xs select-none transition-colors dark:border-zinc-800 ${
                        isActive
                          ? 'bg-white font-medium text-zinc-900 shadow-[inset_0_-2px_0_0_#4168e1] dark:bg-zinc-950 dark:text-zinc-100'
                          : 'text-zinc-600 hover:bg-zinc-100/80 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <FileCode2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isMain
                            ? 'text-[#4168e1] dark:text-blue-400'
                            : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      />
                      <span className="truncate">{getBaseName(tabPath)}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          closeFileTab(tabPath);
                        }}
                        title={`Đóng tab ${getBaseName(tabPath)}`}
                        aria-label={`Đóng tab ${getBaseName(tabPath)}`}
                        className="ml-0.5 rounded p-0.5 text-zinc-400 opacity-70 transition-colors hover:bg-zinc-200 hover:text-zinc-800 group-hover:opacity-100 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Vùng soạn thảo CodeMirror 6 hoặc xem tệp nhị phân */}
            <div className="min-h-0 flex-1 overflow-hidden">
              {activeFile ? (
                activeFile.isBinary ? (
                  <BinaryFilePreview file={activeFile} />
                ) : (
                  <CodeMirrorEditor
                    ref={editorRef}
                    filePath={activeFile.path}
                    value={activeFile.content ?? ''}
                    initialCursor={session.cursors[activeFile.path]}
                    darkMode={darkMode}
                    fontSize={session.editorFontSize}
                    surfaceTint={session.editorSurfaceTint}
                    onChange={(nextVal) => updateFileContent(activeFile.path, nextVal)}
                    onCursorChange={handleCursorChange}
                    onFontSizeChange={handleEditorFontSizeChange}
                    onSaveShortcut={saveActiveFileNow}
                    onCompileShortcut={handleCompile}
                  />
                )
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  <p>Chọn một tệp ở cây thư mục bên trái để bắt đầu soạn thảo.</p>
                  {files.some((f) => f.kind === 'file' && f.path === project.mainFile) && (
                    <button
                      type="button"
                      onClick={() => openFileTab(project.mainFile)}
                      className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Mở tệp chính ({project.mainFile})
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Thanh thông tin gọn ở chân cột mã */}
            <div className="flex h-7 shrink-0 items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50/70 px-3 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              <div className="min-w-0 truncate font-mono">
                {activeFile ? activeFile.path : project.mainFile}
              </div>
              <div className="flex shrink-0 items-center gap-2 tabular-nums">
                {syncNotice && (
                  <span
                    className="hidden max-w-[240px] truncate text-[#4168e1] xl:inline dark:text-blue-400"
                    title={syncNotice}
                  >
                    {syncNotice}
                  </span>
                )}
                {activeFile && !activeFile.isBinary && (
                  <span>
                    Dòng {cursorPosition.line}, Cột {cursorPosition.col}
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span title="Giữ Ctrl và lăn chuột trên cột mã để phóng to/thu nhỏ cỡ chữ">
                  {session.editorFontSize}px
                </span>
                {lastDurationMs !== null && lastSuccess !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={lastSuccess ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                      {lastSuccess ? 'Xong' : 'Lỗi'} {(lastDurationMs / 1000).toFixed(1)}s
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Thanh báo lỗi / nhật kí biên dịch ở chân cột mã */}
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
                  <div className="max-h-48 overflow-auto border-t border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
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
                              onClick={() => {
                                if (!issue.line) return;
                                const target = matchProjectFilePath(
                                  issue.file,
                                  files,
                                  project.mainFile
                                );
                                if (target) jumpToProjectFileLine(target, issue.line);
                              }}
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

          {/* Thanh chia kéo thả giữa cột Mã và cột Xem trước PDF */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Kéo để thay đổi độ rộng giữa cột mã và cột xem trước PDF"
            onPointerDown={handleStartSplitDrag}
            onDoubleClick={() => updateSession((prev) => ({...prev, editorSplitRatio: 0.5}))}
            title="Kéo sang trái/phải để đổi tỉ lệ cột mã và cột PDF (nhấp đúp để chia đều 50/50)"
            className="hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center border-x border-zinc-200 bg-zinc-100/80 transition-colors hover:bg-[#4168e1]/25 active:bg-[#4168e1]/40 md:flex dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-[#4168e1]/35"
          >
            <div className="h-8 w-0.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
          </div>

          {/* Cột 3: Xem trước PDF (PDF.js + SyncTeX) */}
          <section
            className={`min-h-0 min-w-0 flex-1 flex-col ${
              mobileTab === 'preview' ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="flex h-9 shrink-0 items-center justify-between border-b border-zinc-200 bg-zinc-50/70 px-3 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              <div className="flex items-center gap-2">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">Xem trước PDF</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono uppercase">{session.engine}</span>
              </div>
              <span className="truncate">
                {syncTexDoc
                  ? 'Nhấp đúp PDF để nhảy về dòng mã'
                  : 'Nhấn Biên dịch (Ctrl+Enter) để xem PDF'}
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
        </div>
      </main>

      <ExternalConflictModal
        conflict={conflict}
        onReloadFromDisk={resolveConflictReloadDisk}
        onOverwriteDisk={resolveConflictOverwriteDisk}
        onKeepInBrowser={resolveConflictKeepBrowser}
      />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
