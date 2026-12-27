import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  Crosshair,
  Download,
  FileCode2,
  FolderKanban,
  FolderTree,
  HardDrive,
  ImageDown,
  Info,
  Link2,
  ListTree,
  Loader2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RefreshCw,
  Search,
  Sigma,
  SlidersHorizontal,
  Sun,
  Unlink2,
  WifiOff,
  X,
  Zap,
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
  forwardSearchNearest,
  inverseSearch,
  inverseSearchByPageY,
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
import {DevStyleTestModal} from './components/DevStyleTestModal';
import {EditorToolbar} from './components/EditorToolbar';
import {ErrorPanel} from './components/ErrorPanel';
import {ExamMetadataModal} from './components/ExamMetadataModal';
import {ExportModal} from './components/ExportModal';
import {ExTestInsertModal} from './components/ExTestInsertModal';
import {ExternalConflictModal} from './components/ExternalConflictModal';
import {FileTreePanel} from './components/FileTreePanel';
import {ImageInsertModal} from './components/ImageInsertModal';
import {OutlinePanel} from './components/OutlinePanel';
import {PdfPreview, type PdfPreviewHandle} from './components/PdfPreview';
import {PWAInstallButton} from './components/PWAInstallButton';
import {QuickPreview} from './components/QuickPreview';
import {SearchPanel} from './components/SearchPanel';
import {StartScreen} from './components/StartScreen';
import {SymbolsPanel} from './components/SymbolsPanel';
import {TableBuilderModal} from './components/TableBuilderModal';
import {DrawStudioPage} from './components/DrawStudioPage';
import {LocalBackupModal} from './components/LocalBackupModal';
import type {EditorLineDiagnostic} from './editor/diagnosticsExtension';
import {useAppUpdate} from './hooks/useAppUpdate';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {useWorkspace} from './hooks/useWorkspace';
import {getBaseName, normalizePath} from './storage/fileTreeUtils';
import type {FsDirectoryHandle} from './storage/fsAccess';
import {
  backupProjectToDirectory,
  checkBackupPermissionSilently,
  isLocalFolderBackupSupported,
  loadBackupDirHandle,
  loadLocalBackupPrefs,
  saveLocalBackupPrefs,
  type BackupPermissionState,
  type LocalBackupPrefs,
} from './storage/localBackup';
import type {EditorCursorState, EditorSurfaceTint, ProjectFileRecord, ProjectRecord} from './storage/types';
import {
  applyAppearanceToTex,
  detectQuickAnswerQuestionCount,
  parseAppearanceFromTex,
} from './templates/appearanceEngine';
import {
  createDefaultAppearanceConfig,
  type DocumentAppearanceConfig,
  type DocumentTypeId,
  type SubjectId,
} from './templates/ndhtexCatalog';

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
    projects,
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
    addBinaryFile,
    openDiskDirectory,
    openSingleDiskFile,
    reconnectDiskHandle,
    resolveConflictReloadDisk,
    resolveConflictOverwriteDisk,
    resolveConflictKeepBrowser,
    refreshProjectsList,
    ensureNdhtexStyInProject,
    switchProject,
    createNewProjectFromTemplate,
    applyDocumentTypeFrame,
    renameProject,
    duplicateProject,
    removeProject,
  } = workspace;

  const appUpdate = useAppUpdate();
  const isOnline = useOnlineStatus();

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
      if (saved && saved !== 'https://texlyre.github.io/texlyre-busytex/core/busytex') {
        return saved;
      }
      if (saved) {
        localStorage.removeItem(CDN_OVERRIDE_KEY);
      }
    } catch {
      // Bỏ qua
    }
    return resolveCdnBaseUrl();
  });
  const [remoteUrlInput, setRemoteUrlInput] = useState<string>(() => resolveRemoteEndpoint());
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [startScreenOpen, setStartScreenOpen] = useState<boolean>(false);
  const [devTestOpen, setDevTestOpen] = useState<boolean>(false);
  const [tableModalOpen, setTableModalOpen] = useState<boolean>(false);
  const [imageModalOpen, setImageModalOpen] = useState<boolean>(false);
  const [exTestModalOpen, setExTestModalOpen] = useState<boolean>(false);
  const [examMetadataOpen, setExamMetadataOpen] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [localBackupOpen, setLocalBackupOpen] = useState<boolean>(false);
  const [isDrawRoute, setIsDrawRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname === '/ve' || window.location.pathname === '/ve/';
  });
  const [backupDirHandle, setBackupDirHandle] = useState<FsDirectoryHandle | null>(null);
  const [backupPermission, setBackupPermission] = useState<BackupPermissionState>(() =>
    isLocalFolderBackupSupported() ? 'unconfigured' : 'unsupported'
  );
  const [backupPrefs, setBackupPrefs] = useState<LocalBackupPrefs>(() => loadLocalBackupPrefs());
  const [renameSyncNotice, setRenameSyncNotice] = useState<string | null>(null);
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
  const [autoCompileScheduled, setAutoCompileScheduled] = useState<boolean>(false);
  const [sourceRevision, setSourceRevision] = useState<number>(0);

  const [cursorPosition, setCursorPosition] = useState<{line: number; col: number}>({
    line: 1,
    col: 1,
  });
  const [mobileTab, setMobileTab] = useState<'files' | 'code' | 'preview'>('code');
  const [previewMode, setPreviewMode] = useState<'quick' | 'pdf'>('quick');
  const [draggingSplitRatio, setDraggingSplitRatio] = useState<number | null>(null);
  const [searchFocusSignal, setSearchFocusSignal] = useState<number>(0);

  const compilerRef = useRef<BusyTexCompiler | null>(null);
  const editorRef = useRef<CodeMirrorEditorHandle | null>(null);
  const pdfPreviewRef = useRef<PdfPreviewHandle | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const pendingJumpRef = useRef<{path: string; line: number} | null>(null);
  const isCompilingRef = useRef<boolean>(false);
  const queuedRecompileRef = useRef<boolean>(false);
  const sourceRevisionRef = useRef<number>(0);
  const lastCompiledRevisionRef = useRef<number>(-1);
  const autoCompileTimerRef = useRef<number | null>(null);
  const styleCompileTimerRef = useRef<number | null>(null);
  const scrollSyncLockRef = useRef<{source: 'editor' | 'pdf'; until: number} | null>(null);

  // Giữ tham chiếu mới nhất cho hàng đợi tự biên dịch mà không đóng gói dữ liệu cũ
  const latestWorkspaceRef = useRef({
    project,
    files,
    session,
    texmfPackages,
    remoteUrlInput,
  });
  latestWorkspaceRef.current = {
    project,
    files,
    session,
    texmfPackages,
    remoteUrlInput,
  };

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
      if (styleCompileTimerRef.current !== null) {
        window.clearTimeout(styleCompileTimerRef.current);
      }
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

  // Biên dịch toàn bộ dự án đa tệp bằng BusyTeX (giữ nguyên lõi Giai đoạn 1 + hỗ trợ hàng đợi tự biên dịch)
  const handleCompile = useCallback(async () => {
    const latest = latestWorkspaceRef.current;
    if (!latest.project || !latest.session) return;

    if (autoCompileTimerRef.current !== null) {
      window.clearTimeout(autoCompileTimerRef.current);
      autoCompileTimerRef.current = null;
      setAutoCompileScheduled(false);
    }

    if (isCompilingRef.current) {
      queuedRecompileRef.current = true;
      return;
    }

    isCompilingRef.current = true;
    setIsCompiling(true);
    setCdnError(null);
    setSyncNotice(null);
    setLiveStatusLog([]);

    const compiler = getCompiler();

    try {
      const snap = latestWorkspaceRef.current;
      if (!snap.project || !snap.session) return;

      const projectCompilerFiles: CompilerFile[] = [];
      const existingPaths = new Set<string>();

      for (const file of snap.files) {
        if (file.kind !== 'file') continue;
        existingPaths.add(file.path);
        if (file.isBinary && file.binary) {
          projectCompilerFiles.push({path: file.path, content: file.binary});
        } else {
          let textContent = file.content ?? '';
          if (file.path.toLowerCase().endsWith('ndhtex.sty')) {
            if (
              textContent.includes('\\newtcolorbox{ndhghinho}') &&
              !textContent.includes('\\newtcolorbox{ndhcongthuc}')
            ) {
              textContent = textContent.replace(
                '\\newtcolorbox{ndhghinho}[1][Ghi nhớ]{ndhhop,title={#1}}',
                '\\newtcolorbox{ndhghinho}[1][Ghi nhớ]{ndhhop,title={#1}}\n\\newtcolorbox{ndhcongthuc}[1][Công thức]{ndhhop,colback=ndhnhat!75!white,colframe=ndhdam,title={#1}}'
              );
            }
            // Vá tự động lỗi tràn dòng kỳ thi dài ở bản ndhtex.sty cũ đã lưu trong trình duyệt
            if (textContent.includes('\\textbf{#3}\\\\ \\textbf{Môn: #4}')) {
              textContent = textContent
                .replace(
                  '\\begin{minipage}[t]{0.42\\linewidth}\\centering',
                  '\\begin{minipage}[t]{0.40\\linewidth}\\centering'
                )
                .replace(
                  '\\begin{minipage}[t]{0.57\\linewidth}\\centering',
                  '\\begin{minipage}[t]{0.59\\linewidth}\\centering'
                )
                .replace(
                  '\\textbf{#3}\\\\ \\textbf{Môn: #4}\\\\ \\textit{Thời gian làm bài: #5, không kể thời gian phát đề}',
                  '\\ndhvuadong{\\textbf{#3}}\\\\ \\ndhvuadong{\\textbf{Môn: #4}}\\\\ \\ndhvuadong{\\textit{Thời gian làm bài: #5, không kể thời gian phát đề}}'
                );
            }
            if (
              textContent.includes(
                '& \\textbf{\\ndh@ky}\\newline\\textbf{Môn: \\ndh@mon}\\newline\\ndh@thoigian\\\\'
              )
            ) {
              textContent = textContent.replace(
                '& \\textbf{\\ndh@ky}\\newline\\textbf{Môn: \\ndh@mon}\\newline\\ndh@thoigian\\\\',
                '& \\ndhvuadong{\\textbf{\\ndh@ky}}\\newline\\ndhvuadong{\\textbf{Môn: \\ndh@mon}}\\newline\\ndhvuadong{\\ndh@thoigian}\\\\'
              );
            }
            if (
              textContent.includes(
                '\\textbf{\\ndh@ky}\\\\ \\textbf{Môn: \\ndh@mon}\\\\ \\ndh@thoigian'
              )
            ) {
              textContent = textContent.replace(
                '\\textbf{\\ndh@ky}\\\\ \\textbf{Môn: \\ndh@mon}\\\\ \\ndh@thoigian',
                '\\ndhvuadong{\\textbf{\\ndh@ky}}\\\\ \\ndhvuadong{\\textbf{Môn: \\ndh@mon}}\\\\ \\ndhvuadong{\\ndh@thoigian}'
              );
            }
            if (
              textContent.includes(
                '& \\textbf{\\ndh@ky}\\newline Môn: \\textbf{\\ndh@mon} --- \\textit{\\ndh@tg}'
              )
            ) {
              textContent = textContent.replace(
                '& \\textbf{\\ndh@ky}\\newline Môn: \\textbf{\\ndh@mon} --- \\textit{\\ndh@tg}',
                '& \\ndhvuadong{\\textbf{\\ndh@ky}}\\newline Môn: \\textbf{\\ndh@mon} --- \\textit{\\ndh@tg}'
              );
            }
          }
          projectCompilerFiles.push({path: file.path, content: textContent});
        }
      }

      const texmfFiles = texmfPackagesToCompilerFiles(snap.texmfPackages).filter(
        (pkgFile) => !existingPaths.has(pkgFile.path)
      );

      const mainFilePath = existingPaths.has(snap.project.mainFile)
        ? snap.project.mainFile
        : snap.files.find(
            (f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex')
          )?.path ?? snap.project.mainFile;

      const response = await compiler.compile(
        {
          mainFile: mainFilePath,
          files: [...projectCompilerFiles, ...texmfFiles],
          engine: snap.session.engine,
          projectId: snap.project.id,
          rerun: true,
          verbose: 'silent',
          remoteEndpoint: snap.remoteUrlInput.trim() || undefined,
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
        lastCompiledRevisionRef.current = sourceRevisionRef.current;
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

      void refreshCacheState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCdnError(msg);
      setLastSuccess(false);
    } finally {
      isCompilingRef.current = false;
      setIsCompiling(false);
      setDownloadProgress(null);

      // Nếu người dùng gõ thêm trong lúc đang biên dịch, tự chạy tiếp 1 lượt với bản mới nhất
      if (queuedRecompileRef.current) {
        queuedRecompileRef.current = false;
        window.setTimeout(() => {
          handleCompile();
        }, 60);
      }
    }
  }, [getCompiler, refreshCacheState]);

  const handleCompileAndShowPdf = useCallback(() => {
    setPreviewMode('pdf');
    setMobileTab('preview');
    void handleCompile();
  }, [handleCompile]);

  const handleSwitchToPdfTab = useCallback(() => {
    setPreviewMode('pdf');
    // Chỉ biên dịch khi chưa có PDF hoặc mã nguồn đã thay đổi sau lần dịch gần nhất
    if (!pdfBytes || lastCompiledRevisionRef.current !== sourceRevisionRef.current) {
      void handleCompile();
    }
  }, [pdfBytes, handleCompile]);

  // Tự biên dịch PDF khi ngừng gõ (chỉ chạy ở chế độ Dịch PDF để chế độ Xem nhanh luôn nhẹ và tức thì)
  useEffect(() => {
    if (sourceRevision === 0 || !session?.autoCompile || previewMode !== 'pdf') {
      if (autoCompileTimerRef.current !== null) {
        window.clearTimeout(autoCompileTimerRef.current);
        autoCompileTimerRef.current = null;
      }
      setAutoCompileScheduled(false);
      return;
    }

    if (autoCompileTimerRef.current !== null) {
      window.clearTimeout(autoCompileTimerRef.current);
    }

    setAutoCompileScheduled(true);
    const delay = Math.max(400, session.autoCompileDelayMs || 1500);
    autoCompileTimerRef.current = window.setTimeout(() => {
      autoCompileTimerRef.current = null;
      setAutoCompileScheduled(false);
      handleCompile();
    }, delay);

    return () => {
      if (autoCompileTimerRef.current !== null) {
        window.clearTimeout(autoCompileTimerRef.current);
        autoCompileTimerRef.current = null;
      }
    };
  }, [sourceRevision, session?.autoCompile, session?.autoCompileDelayMs, previewMode, handleCompile]);

  const handleEditorContentChange = useCallback(
    (filePath: string, nextVal: string) => {
      updateFileContent(filePath, nextVal);
      setSourceRevision((r) => {
        const next = r + 1;
        sourceRevisionRef.current = next;
        return next;
      });
    },
    [updateFileContent]
  );

  const handleForwardSync = useCallback(() => {
    if (!syncTexDoc || !project) {
      setSyncNotice('Chưa có dữ liệu SyncTeX. Hãy bấm Dịch PDF thành công ít nhất một lần.');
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
    setPreviewMode('pdf');
    setSyncHighlight(rect);
    setSyncHighlightKey((k) => k + 1);
    setSyncNotice(`SyncTeX → Trang ${rect.page} (khớp dòng ${rect.matchedLine})`);
    setMobileTab('preview');
  }, [syncTexDoc, project, session?.activeTab, cursorPosition.line]);

  // Phím tắt toàn cục: Ctrl+Enter biên dịch, Ctrl+S lưu ngay, Ctrl+\ ẩn/hiện cột trái, Ctrl+Shift+J ngắm đích, Ctrl+Shift+F tìm toàn dự án, Esc đóng modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        handleCompileAndShowPdf();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveActiveFileNow();
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        updateSession((prev) => ({...prev, sidebarOpen: !prev.sidebarOpen}));
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        handleForwardSync();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        updateSession((prev) => ({...prev, sidebarOpen: true, sidebarTab: 'search'}));
        setMobileTab('files');
        setSearchFocusSignal((n) => n + 1);
      } else if (e.key === 'Escape') {
        if (exportModalOpen) setExportModalOpen(false);
        else if (localBackupOpen) setLocalBackupOpen(false);
        else if (tableModalOpen) setTableModalOpen(false);
        else if (imageModalOpen) setImageModalOpen(false);
        else if (exTestModalOpen) setExTestModalOpen(false);
        else if (devTestOpen) setDevTestOpen(false);
        else if (startScreenOpen) setStartScreenOpen(false);
        else if (aboutOpen) setAboutOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCompileAndShowPdf,
    handleForwardSync,
    saveActiveFileNow,
    updateSession,
    aboutOpen,
    startScreenOpen,
    devTestOpen,
    tableModalOpen,
    imageModalOpen,
    exTestModalOpen,
    localBackupOpen,
    exportModalOpen,
  ]);

  // Đồng bộ định tuyến trang vẽ độc lập /ve với nút Back/Forward của trình duyệt
  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname;
      setIsDrawRoute(p === '/ve' || p === '/ve/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openDrawStudio = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/ve') {
      window.history.pushState({route: 've'}, '', '/ve');
    }
    setIsDrawRoute(true);
  }, []);

  const closeDrawStudio = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      (window.location.pathname === '/ve' || window.location.pathname === '/ve/')
    ) {
      window.history.pushState({route: 'editor'}, '', '/');
    }
    setIsDrawRoute(false);
  }, []);

  // Khôi phục handle thư mục sao lưu máy tính & kiểm tra quyền hoàn toàn im lặng khi mở trang
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const handle = await loadBackupDirHandle();
      if (cancelled) return;
      setBackupDirHandle(handle);
      const perm = await checkBackupPermissionSilently(handle);
      if (cancelled) return;
      setBackupPermission(perm);
      if (handle) {
        setBackupPrefs((prev) => ({...prev, folderName: handle.name}));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Tự động sao lưu lặng lẽ dự án hiện tại sau 5 giây ngừng gõ (nếu người dùng đã bật & cấp quyền)
  useEffect(() => {
    if (
      sourceRevision <= 0 ||
      !ready ||
      !project ||
      files.length === 0 ||
      !backupDirHandle ||
      backupPermission !== 'granted' ||
      !backupPrefs.autoBackupEnabled
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await backupProjectToDirectory(backupDirHandle, project, files);
          setBackupPrefs((prev) => ({
            ...prev,
            folderName: backupDirHandle.name,
            lastBackupAt: res.backedUpAt,
            lastProjectName: project.name,
          }));
        } catch {
          // Nếu trình duyệt vừa thu hồi quyền hoặc thư mục không còn tồn tại, cập nhật trạng thái nhẹ nhàng
          const perm = await checkBackupPermissionSilently(backupDirHandle);
          setBackupPermission(perm);
        }
      })();
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [
    sourceRevision,
    ready,
    project,
    files,
    backupDirHandle,
    backupPermission,
    backupPrefs.autoBackupEnabled,
  ]);

  const handleUpdateBackupState = useCallback(
    (next: {
      dirHandle?: FsDirectoryHandle | null;
      permission?: BackupPermissionState;
      prefsPatch?: Partial<LocalBackupPrefs>;
    }) => {
      if (next.dirHandle !== undefined) setBackupDirHandle(next.dirHandle);
      if (next.permission !== undefined) setBackupPermission(next.permission);
      if (next.prefsPatch) {
        const saved = saveLocalBackupPrefs(next.prefsPatch);
        setBackupPrefs(saved);
      }
    },
    []
  );

  const handleProjectRestoredFromBackup = useCallback(
    async (restored: ProjectRecord) => {
      await refreshProjectsList();
      await switchProject(restored.id);
    },
    [refreshProjectsList, switchProject]
  );

  const handleReplaceInFiles = useCallback(
    (replacements: Array<{filePath: string; nextContent: string}>) => {
      if (replacements.length === 0) return;
      for (const item of replacements) {
        updateFileContent(item.filePath, item.nextContent);
      }
      setSourceRevision((r) => r + 1);
    },
    [updateFileContent]
  );

  const handleInsertSymbol = useCallback(
    (insertText: string, cursorBack?: number) => {
      if (!activeFile || activeFile.isBinary) {
        if (project && files.some((f) => f.kind === 'file' && f.path === project.mainFile)) {
          openFileTab(project.mainFile);
        }
        return;
      }
      setMobileTab('code');
      editorRef.current?.insertText(insertText, cursorBack ?? 0);
    },
    [activeFile, project, files, openFileTab]
  );

  const handleInsertFromDrawStudio = useCallback(
    (code: string) => {
      closeDrawStudio();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          handleInsertSymbol(code);
        });
      });
    },
    [closeDrawStudio, handleInsertSymbol]
  );

  const handleSaveSvgFromDrawStudio = useCallback(
    async (fileName: string, svgContent: string) => {
      const bytes = new TextEncoder().encode(svgContent);
      await addBinaryFile('images', fileName, bytes);
    },
    [addBinaryFile]
  );

  const handleToolbarInsertSnippet = useCallback(
    (template: string) => {
      if (!activeFile || activeFile.isBinary) return;
      setMobileTab('code');
      editorRef.current?.insertSnippet(template);
    },
    [activeFile]
  );

  const handleToolbarWrapSelection = useCallback(
    (before: string, after: string, placeholder?: string) => {
      if (!activeFile || activeFile.isBinary) return;
      setMobileTab('code');
      editorRef.current?.wrapSelection(before, after, placeholder);
    },
    [activeFile]
  );

  // Đồng bộ cuộn Mã -> PDF (khi bật Đồng bộ cuộn)
  const handleEditorVisibleLineChange = useCallback(
    (topLine: number) => {
      if (!session?.syncScrollEnabled || !syncTexDoc || !activeFile || activeFile.isBinary) return;
      const now = performance.now();
      if (
        scrollSyncLockRef.current &&
        scrollSyncLockRef.current.source === 'pdf' &&
        now < scrollSyncLockRef.current.until
      ) {
        return;
      }
      const rect = forwardSearchNearest(syncTexDoc, activeFile.path, topLine);
      if (!rect) return;
      scrollSyncLockRef.current = {source: 'editor', until: now + 360};
      pdfPreviewRef.current?.scrollToPosition(rect.page, rect.y, 'auto');
    },
    [session?.syncScrollEnabled, syncTexDoc, activeFile]
  );

  // Đồng bộ cuộn PDF -> Mã (chỉ cuộn khi trang PDF đang xem ứng với tệp đang mở)
  const handlePdfVisiblePositionChange = useCallback(
    (page: number, yPt: number) => {
      if (
        !session?.syncScrollEnabled ||
        !syncTexDoc ||
        !project ||
        !activeFile ||
        activeFile.isBinary
      ) {
        return;
      }
      const now = performance.now();
      if (
        scrollSyncLockRef.current &&
        scrollSyncLockRef.current.source === 'editor' &&
        now < scrollSyncLockRef.current.until
      ) {
        return;
      }
      const projectTexPaths = files
        .filter((f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex'))
        .map((f) => f.path);
      const loc = inverseSearchByPageY(syncTexDoc, page, yPt, projectTexPaths);
      if (!loc) return;
      const matched = matchProjectFilePath(loc.file, files, project.mainFile);
      if (matched !== activeFile.path) return;
      scrollSyncLockRef.current = {source: 'pdf', until: now + 360};
      editorRef.current?.scrollToLine(loc.line);
    },
    [session?.syncScrollEnabled, syncTexDoc, project, activeFile, files]
  );

  const handleInverseSync = useCallback(
    (page: number, xPt: number, yPt: number) => {
      if (!syncTexDoc || !project) {
        setSyncNotice('Chưa có dữ liệu SyncTeX cho bản PDF này.');
        return;
      }
      const projectTexPaths = files
        .filter((f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex'))
        .map((f) => f.path);
      const loc = inverseSearch(syncTexDoc, page, xPt, yPt, projectTexPaths);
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
      setSourceRevision((r) => r + 1);
    },
    [updateSession]
  );

  const handleToggleAutoCompile = useCallback(
    (enabled: boolean) => {
      updateSession((prev) => ({...prev, autoCompile: enabled}));
    },
    [updateSession]
  );

  const handleAutoCompileDelayChange = useCallback(
    (delayMs: number) => {
      updateSession((prev) => ({...prev, autoCompileDelayMs: delayMs}));
    },
    [updateSession]
  );

  const handleToggleSyncScroll = useCallback(
    (enabled: boolean) => {
      updateSession((prev) => ({...prev, syncScrollEnabled: enabled}));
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

  // Đọc cấu hình giao diện ndhtex hiện tại trực tiếp từ tệp chính (main.tex)
  const mainFileRecord = useMemo<ProjectFileRecord | null>(() => {
    if (!project) return null;
    return (
      files.find((f) => f.kind === 'file' && !f.isBinary && f.path === project.mainFile) ??
      files.find(
        (f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex')
      ) ??
      null
    );
  }, [files, project]);

  const documentConfig = useMemo<DocumentAppearanceConfig>(
    () => parseAppearanceFromTex(mainFileRecord?.content ?? ''),
    [mainFileRecord?.content]
  );

  const detectedQuestionCount = useMemo(
    () => detectQuickAnswerQuestionCount(mainFileRecord?.content ?? ''),
    [mainFileRecord?.content]
  );

  const hasNdhtexSty = useMemo(
    () => files.some((f) => f.kind === 'file' && getBaseName(f.path).toLowerCase() === 'ndhtex.sty'),
    [files]
  );

  const clearCompiledOutput = useCallback(() => {
    lastCompiledRevisionRef.current = -1;
    setPdfBytes(null);
    setSyncTexDoc(null);
    setSyncHighlight(null);
    setSyncNotice(null);
    setIssues([]);
    setCompileLog('');
    setLiveStatusLog([]);
    setLastDurationMs(null);
    setLastSuccess(null);
    setCdnError(null);
  }, []);

  const scheduleStyleRecompile = useCallback(() => {
    setPreviewMode('pdf');
    if (styleCompileTimerRef.current !== null) {
      window.clearTimeout(styleCompileTimerRef.current);
    }
    styleCompileTimerRef.current = window.setTimeout(() => {
      styleCompileTimerRef.current = null;
      handleCompile();
    }, 120);
  }, [handleCompile]);

  const handleUpdateDocumentConfig = useCallback(
    async (nextConfig: DocumentAppearanceConfig) => {
      const snap = latestWorkspaceRef.current;
      if (!snap.project) return;
      await ensureNdhtexStyInProject();

      const freshFiles = latestWorkspaceRef.current.files;
      const targetMain =
        freshFiles.find(
          (f) => f.kind === 'file' && !f.isBinary && f.path === snap.project?.mainFile
        ) ??
        freshFiles.find(
          (f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex')
        );
      if (!targetMain) return;

      const updatedTex = applyAppearanceToTex(targetMain.content ?? '', nextConfig);
      updateFileContent(targetMain.path, updatedTex);
      scheduleStyleRecompile();
    },
    [ensureNdhtexStyInProject, updateFileContent, scheduleStyleRecompile]
  );

  const handleResetDocumentDefaults = useCallback(() => {
    const defaults = createDefaultAppearanceConfig(documentConfig.docType);
    void handleUpdateDocumentConfig(defaults);
  }, [documentConfig.docType, handleUpdateDocumentConfig]);

  const handleSwitchDocumentTypeFrame = useCallback(
    async (docType: DocumentTypeId, subject: SubjectId) => {
      const nextConfig = createDefaultAppearanceConfig(docType);
      await applyDocumentTypeFrame(docType, subject, nextConfig);
      scheduleStyleRecompile();
    },
    [applyDocumentTypeFrame, scheduleStyleRecompile]
  );

  const examMetadataTargetFile = useMemo<ProjectFileRecord | null>(() => {
    if (
      activeFile &&
      !activeFile.isBinary &&
      activeFile.path.toLowerCase().endsWith('.tex') &&
      /\\ndhkhaibao\b/.test(activeFile.content ?? '')
    ) {
      return activeFile;
    }
    return mainFileRecord;
  }, [activeFile, mainFileRecord]);

  const handleApplyExamMetadata = useCallback(
    (nextTex: string) => {
      const target = examMetadataTargetFile;
      if (!target) return;
      updateFileContent(target.path, nextTex);
      setSourceRevision((r) => r + 1);
      if (previewMode === 'pdf') {
        scheduleStyleRecompile();
      }
    },
    [examMetadataTargetFile, previewMode, scheduleStyleRecompile, updateFileContent]
  );

  const handleOpenStartScreen = useCallback(() => {
    void refreshProjectsList();
    setStartScreenOpen(true);
  }, [refreshProjectsList]);

  const handleSwitchProject = useCallback(
    async (projectId: string) => {
      clearCompiledOutput();
      await switchProject(projectId);
    },
    [clearCompiledOutput, switchProject]
  );

  const handleCreateProjectFromTemplate = useCallback(
    async (options: {
      name: string;
      docType: DocumentTypeId;
      subject: SubjectId;
      colorPreset: string;
    }) => {
      clearCompiledOutput();
      await createNewProjectFromTemplate(options);
    },
    [clearCompiledOutput, createNewProjectFromTemplate]
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      const deletingActive = project?.id === projectId;
      await removeProject(projectId);
      if (deletingActive) {
        clearCompiledOutput();
      }
    },
    [project?.id, removeProject, clearCompiledOutput]
  );

  const handleOpenDiskDirectory = useCallback(async () => {
    await openDiskDirectory();
    clearCompiledOutput();
    await refreshProjectsList();
  }, [openDiskDirectory, clearCompiledOutput, refreshProjectsList]);

  const handleOpenSingleDiskFile = useCallback(async () => {
    await openSingleDiskFile();
    clearCompiledOutput();
    await refreshProjectsList();
  }, [openSingleDiskFile, clearCompiledOutput, refreshProjectsList]);

  // Ánh xạ lỗi/cảnh báo sang từng tệp để đánh dấu trực tiếp trên CodeMirror 6 và tab đang mở
  const diagnosticsByFile = useMemo(() => {
    const map = new Map<string, EditorLineDiagnostic[]>();
    if (!project) return map;
    for (const issue of issues) {
      if (!issue.line) continue;
      const target = matchProjectFilePath(issue.file, files, project.mainFile);
      if (!target) continue;
      const list = map.get(target) ?? [];
      list.push({
        line: issue.line,
        severity: issue.severity,
        title: issue.title,
        explanation: issue.explanation,
      });
      map.set(target, list);
    }
    return map;
  }, [issues, files, project]);

  const errorCountByFile = useMemo(() => {
    const counts = new Map<string, number>();
    for (const [path, list] of diagnosticsByFile.entries()) {
      const errs = list.filter((d) => d.severity === 'error').length;
      if (errs > 0) counts.set(path, errs);
    }
    return counts;
  }, [diagnosticsByFile]);

  const handleSelectIssue = useCallback(
    (issue: ParsedLogIssue) => {
      if (!project) return;
      const target = matchProjectFilePath(issue.file, files, project.mainFile);
      if (!target) return;
      if (issue.line) {
        jumpToProjectFileLine(target, issue.line);
      } else {
        openFileTab(target);
        setMobileTab('code');
      }
    },
    [project, files, jumpToProjectFileLine, openFileTab]
  );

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
    if (isDrawRoute) {
      return (
        <DrawStudioPage
          onBackToEditor={closeDrawStudio}
          onInsertAndReturn={handleInsertFromDrawStudio}
        />
      );
    }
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
    <>
      {isDrawRoute && (
        <DrawStudioPage
          onBackToEditor={closeDrawStudio}
          onInsertAndReturn={handleInsertFromDrawStudio}
          onSaveSvgToProject={handleSaveSvgFromDrawStudio}
          activeProjectName={project.name}
        />
      )}
      <div
        className={
          isDrawRoute
            ? 'hidden'
            : 'flex h-screen flex-col overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100'
        }
      >
      {/* Header gọn gàng: trái (sidebar + logo + trạng thái lưu), phải (biên dịch + ngắm đích + tải PDF + sao lưu + sáng/tối + giới thiệu) */}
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

          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            /
          </span>
          <button
            type="button"
            onClick={handleOpenStartScreen}
            title="Mở danh sách dự án hoặc tạo tài liệu mới theo khung chuẩn"
            className="inline-flex h-7 max-w-[130px] items-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 sm:max-w-[240px] sm:px-2 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <FolderKanban className="h-3.5 w-3.5 shrink-0 text-[#4168e1] dark:text-blue-400" />
            <span className="truncate">{project.name}</span>
            <ChevronDown className="h-3 w-3 shrink-0 text-zinc-400" />
          </button>

          <span
            className={`hidden text-[11px] whitespace-nowrap 2xl:inline ${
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
          {/* Thanh công cụ soạn thảo nhanh tách từng biểu tượng trực quan */}
          <EditorToolbar
            disabled={!activeFile || Boolean(activeFile.isBinary)}
            onUndo={() => editorRef.current?.undo()}
            onRedo={() => editorRef.current?.redo()}
            onWrapSelection={handleToolbarWrapSelection}
            onInsertSnippet={handleToolbarInsertSnippet}
            onToggleComment={() => editorRef.current?.toggleComment()}
            onOpenTableBuilder={() => setTableModalOpen(true)}
            onOpenImageInsert={() => setImageModalOpen(true)}
            onOpenExTestBuilder={() => setExTestModalOpen(true)}
            onOpenTikzStudio={openDrawStudio}
            onOpenExamMetadata={() => setExamMetadataOpen(true)}
          />

          <div className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />

          {/* Nhóm biên dịch: Tự biên dịch + Biên dịch ngay */}
          <div
            role="group"
            aria-label="Biên dịch LaTeX"
            className="flex items-center overflow-hidden rounded-md border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900"
          >
            <button
              type="button"
              onClick={() => handleToggleAutoCompile(!session.autoCompile)}
              title={
                session.autoCompile ? 'Tự biên dịch: Đang bật' : 'Tự biên dịch: Đang tắt'
              }
              aria-label="Bật hoặc tắt tự biên dịch"
              aria-pressed={session.autoCompile}
              className={`flex h-8 w-8 items-center justify-center border-r border-zinc-200 transition-colors dark:border-zinc-700 ${
                session.autoCompile
                  ? 'bg-[#4168e1]/12 text-[#4168e1] hover:bg-[#4168e1]/20 dark:bg-[#4168e1]/25 dark:text-blue-300'
                  : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleCompileAndShowPdf}
              disabled={isCompiling}
              title={
                isCompiling
                  ? 'Đang biên dịch PDF…'
                  : 'Biên dịch PDF (Ctrl + Enter)'
              }
              aria-label="Biên dịch dự án thành PDF"
              className="relative flex h-8 w-8 items-center justify-center bg-[#4168e1] text-white transition-colors hover:bg-[#3557c4] disabled:opacity-60"
            >
              {isCompiling ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {!isCompiling && autoCompileScheduled && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-300" />
              )}
            </button>
          </div>

          {/* Nhóm thao tác PDF: Nhảy đến vị trí + Tải PDF + Xuất ảnh */}
          <div
            role="group"
            aria-label="Thao tác PDF"
            className="flex items-center overflow-hidden rounded-md border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900"
          >
            <button
              type="button"
              onClick={handleForwardSync}
              disabled={!syncTexDoc}
              title="Nhảy đến vị trí tương ứng trên PDF (Ctrl+Shift+J)"
              aria-label="Nhảy đến vị trí tương ứng trên PDF"
              className="flex h-8 w-8 items-center justify-center border-r border-zinc-200 text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!pdfBytes}
              title="Tải PDF"
              aria-label="Tải PDF"
              className="flex h-8 w-8 items-center justify-center border-r border-zinc-200 text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              disabled={!pdfBytes}
              title="Xuất ảnh"
              aria-label="Xuất ảnh"
              className="flex h-8 w-8 items-center justify-center text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <ImageDown className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Nhóm sao lưu, giao diện, cài đặt PWA & thông tin */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setLocalBackupOpen(true)}
              title={
                backupDirHandle && backupPermission === 'granted' && backupPrefs.autoBackupEnabled
                  ? `Sao lưu máy tính: Đang tự động sao lưu vào "${backupDirHandle.name}"`
                  : backupDirHandle
                  ? `Sao lưu máy tính: Đã chọn thư mục "${backupDirHandle.name}"`
                  : 'Sao lưu máy tính'
              }
              aria-label="Sao lưu dự án về máy tính"
              className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                backupDirHandle && backupPermission === 'granted' && backupPrefs.autoBackupEnabled
                  ? 'text-[#4168e1] hover:bg-[#4168e1]/10 dark:text-blue-400 dark:hover:bg-blue-950/40'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              <HardDrive className="h-4 w-4" />
            </button>

            <PWAInstallButton variant="icon" />

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? 'Giao diện sáng' : 'Giao diện tối'}
              aria-label={darkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              title={`NDH Tex v${appUpdate.currentVersion}`}
              aria-label={`NDH Tex v${appUpdate.currentVersion}`}
              className="relative flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Info className="h-4 w-4" />
              {appUpdate.hasUpdate && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#4168e1]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Chỉ báo khi trình duyệt mất kết nối mạng (PWA ngoại tuyến) */}
      {!isOnline && (
        <div className="flex shrink-0 items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>
            Đang ở chế độ ngoại tuyến — ứng dụng vẫn hoạt động với các dự án và gói TeX đã lưu đệm
            trong trình duyệt.
          </span>
        </div>
      )}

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
        {/* Cột 1: Thanh quản lí bên trái (5 tab: Tệp, Mục lục, Tìm kiếm, Kí hiệu, Giao diện) */}
        <aside
          className={`min-h-0 flex-col border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/30 ${
            mobileTab === 'files'
              ? 'flex w-full md:w-[280px] md:shrink-0 md:border-r'
              : session.sidebarOpen
              ? 'hidden md:flex md:w-[280px] md:shrink-0 md:border-r'
              : 'hidden'
          }`}
        >
          {/* 5 tab ngang của Cột 1 */}
          <div className="grid h-11 shrink-0 grid-cols-5 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            {(
              [
                {id: 'files', label: 'Tệp', title: 'Cây tệp và thư mục dự án', icon: FolderTree},
                {id: 'outline', label: 'Mục lục', title: 'Mục lục đề mục, câu hỏi và hình vẽ', icon: ListTree},
                {id: 'search', label: 'Tìm', title: 'Tìm kiếm và thay thế toàn dự án (Ctrl+Shift+F)', icon: Search},
                {id: 'symbols', label: 'Kí hiệu', title: 'Chèn nhanh kí hiệu Toán, Vật lí, Công nghệ, ex_test', icon: Sigma},
                {id: 'appearance', label: 'Giao diện', title: 'Sáng/tối, cỡ chữ, màu nền, bộ máy biên dịch và CDN', icon: SlidersHorizontal},
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = session.sidebarTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => updateSession((prev) => ({...prev, sidebarTab: tab.id}))}
                  title={tab.title}
                  className={`flex flex-col items-center justify-center gap-0.5 border-b-2 px-1 text-[10px] font-medium transition-colors ${
                    active
                      ? 'border-[#4168e1] text-[#4168e1] dark:text-blue-400'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="min-h-0 flex-1 overflow-hidden">
            {session.sidebarTab === 'files' && (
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
                onOpenDiskDirectory={handleOpenDiskDirectory}
                onOpenSingleDiskFile={handleOpenSingleDiskFile}
                diskPermissionNeeded={diskPermissionNeeded}
                onReconnectDisk={reconnectDiskHandle}
                onReferenceSyncNotice={(message) => {
                  setRenameSyncNotice(message);
                  setSourceRevision((r) => r + 1);
                  window.setTimeout(() => {
                    setRenameSyncNotice((curr) => (curr === message ? null : curr));
                  }, 6000);
                }}
              />
            )}

            {session.sidebarTab === 'outline' && (
              <OutlinePanel
                files={files}
                mainFile={project.mainFile}
                activeFilePath={session.activeTab}
                activeCursorLine={cursorPosition.line}
                onJumpToLocation={jumpToProjectFileLine}
              />
            )}

            {session.sidebarTab === 'search' && (
              <SearchPanel
                files={files}
                focusSignal={searchFocusSignal}
                onJumpToMatch={jumpToProjectFileLine}
                onReplaceInFiles={handleReplaceInFiles}
              />
            )}

            {session.sidebarTab === 'symbols' && (
              <SymbolsPanel onInsertSymbol={handleInsertSymbol} />
            )}

            {session.sidebarTab === 'appearance' && (
              <AppearancePanel
                darkMode={darkMode}
                onToggleDarkMode={setDarkMode}
                editorFontSize={session.editorFontSize}
                onFontSizeChange={handleEditorFontSizeChange}
                surfaceTint={session.editorSurfaceTint}
                onSurfaceTintChange={handleSurfaceTintChange}
                engine={session.engine}
                onEngineChange={handleEngineChange}
                autoCompile={session.autoCompile}
                onToggleAutoCompile={handleToggleAutoCompile}
                autoCompileDelayMs={session.autoCompileDelayMs}
                onAutoCompileDelayChange={handleAutoCompileDelayChange}
                syncScrollEnabled={session.syncScrollEnabled}
                onToggleSyncScroll={handleToggleSyncScroll}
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
                documentConfig={documentConfig}
                currentSubject={project.subject ?? 'vatli'}
                detectedQuestionCount={detectedQuestionCount}
                hasNdhtexSty={hasNdhtexSty}
                onUpdateDocumentConfig={handleUpdateDocumentConfig}
                onResetDocumentDefaults={handleResetDocumentDefaults}
                onSwitchDocumentTypeFrame={handleSwitchDocumentTypeFrame}
                onOpenExamMetadata={() => setExamMetadataOpen(true)}
                onOpenDevTestRunner={import.meta.env.DEV ? () => setDevTestOpen(true) : undefined}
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
            <div className="no-scrollbar flex h-9 shrink-0 items-center overflow-x-auto border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/50">
              {session.openTabs.length === 0 ? (
                <span className="px-3 text-xs text-zinc-400 dark:text-zinc-500">
                  Chưa mở tệp nào
                </span>
              ) : (
                session.openTabs.map((tabPath) => {
                  const isActive = tabPath === session.activeTab;
                  const isMain = tabPath === project.mainFile;
                  const tabErrors = errorCountByFile.get(tabPath) ?? 0;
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
                      className={`group flex h-full max-w-[220px] shrink-0 cursor-pointer items-center gap-1.5 border-r border-zinc-200 px-2.5 text-xs select-none transition-colors dark:border-zinc-800 ${
                        isActive
                          ? 'bg-white font-medium text-zinc-900 shadow-[inset_0_-2px_0_0_#4168e1] dark:bg-zinc-950 dark:text-zinc-100'
                          : 'text-zinc-600 hover:bg-zinc-100/80 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <FileCode2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          tabErrors > 0
                            ? 'text-red-600 dark:text-red-400'
                            : isMain
                            ? 'text-[#4168e1] dark:text-blue-400'
                            : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      />
                      <span className="truncate">{getBaseName(tabPath)}</span>
                      {tabErrors > 0 && (
                        <span
                          className="shrink-0 text-[10px] font-semibold text-red-600 tabular-nums dark:text-red-400"
                          title={`${tabErrors} lỗi biên dịch trong tệp này`}
                        >
                          {tabErrors}
                        </span>
                      )}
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
                    diagnostics={diagnosticsByFile.get(activeFile.path)}
                    projectFiles={files}
                    texmfPackages={texmfPackages}
                    darkMode={darkMode}
                    fontSize={session.editorFontSize}
                    surfaceTint={session.editorSurfaceTint}
                    onChange={(nextVal) => handleEditorContentChange(activeFile.path, nextVal)}
                    onCursorChange={handleCursorChange}
                    onVisibleLineChange={handleEditorVisibleLineChange}
                    onFontSizeChange={handleEditorFontSizeChange}
                    onSaveShortcut={saveActiveFileNow}
                    onCompileShortcut={handleCompileAndShowPdf}
                    onForwardSyncShortcut={handleForwardSync}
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
                    <span
                      className={
                        lastSuccess
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }
                    >
                      {lastSuccess ? 'Xong' : 'Lỗi'} {(lastDurationMs / 1000).toFixed(1)}s
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Bảng báo lỗi & nhật kí biên dịch chi tiết */}
            <ErrorPanel
              open={logPanelOpen}
              onToggleOpen={() => setLogPanelOpen((o) => !o)}
              issues={issues}
              compileLog={compileLog}
              liveStatusLog={liveStatusLog}
              lastSuccess={lastSuccess}
              lastDurationMs={lastDurationMs}
              isCompiling={isCompiling}
              onSelectIssue={handleSelectIssue}
            />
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

          {/* Cột 3: Xem nhanh (KaTeX tức thì) & Xem trước PDF thật (XeLaTeX + SyncTeX) */}
          <section
            className={`min-h-0 min-w-0 flex-1 flex-col ${
              mobileTab === 'preview' ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50/80 px-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="flex min-w-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode('quick')}
                  className={`relative inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    previewMode === 'quick'
                      ? 'text-[#4168e1] after:absolute after:right-1 after:bottom-0 after:left-1 after:h-0.5 after:rounded-full after:bg-[#4168e1] dark:text-blue-400 dark:after:bg-blue-400'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>Xem nhanh</span>
                </button>

                <button
                  type="button"
                  onClick={handleSwitchToPdfTab}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    previewMode === 'pdf'
                      ? 'bg-[#4168e1] text-white shadow-xs hover:bg-[#3557c4]'
                      : 'border border-[#4168e1]/35 bg-[#4168e1]/10 text-[#4168e1] hover:bg-[#4168e1]/18 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25'
                  }`}
                  title="Chuyển sang bản PDF thật từ XeLaTeX (tự động dịch nếu mã nguồn đã thay đổi)"
                >
                  {isCompiling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  <span>Dịch PDF</span>
                </button>

                {previewMode === 'pdf' && (
                  <div className="hidden min-w-0 items-center gap-2 pl-1 text-[11px] text-zinc-500 sm:flex dark:text-zinc-400">
                    <span className="font-mono uppercase">{session.engine}</span>
                    {lastSuccess === false && pdfBytes && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate text-amber-700 dark:text-amber-400">
                          Đang giữ bản PDF trước (mã đang có lỗi)
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {previewMode === 'pdf' && (
                  <button
                    type="button"
                    onClick={() => handleToggleSyncScroll(!session.syncScrollEnabled)}
                    title={
                      session.syncScrollEnabled
                        ? 'Đồng bộ cuộn Mã ↔ PDF đang bật — bấm để tạm tắt'
                        : 'Đồng bộ cuộn Mã ↔ PDF đang tắt — bấm để bật'
                    }
                    className={`inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      session.syncScrollEnabled
                        ? 'text-[#4168e1] hover:bg-[#4168e1]/10 dark:text-blue-400 dark:hover:bg-[#4168e1]/20'
                        : 'text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {session.syncScrollEnabled ? (
                      <Link2 className="h-3 w-3" />
                    ) : (
                      <Unlink2 className="h-3 w-3" />
                    )}
                    <span className="hidden sm:inline">Đồng bộ cuộn</span>
                  </button>
                )}
              </div>
            </div>

            <div className="min-h-0 flex-1">
              {previewMode === 'quick' ? (
                <QuickPreview
                  activeFile={activeFile}
                  mainFile={mainFileRecord}
                  files={files}
                  cursorFilePath={activeFile?.path ?? project.mainFile}
                  cursorLine={cursorPosition.line}
                  onJumpToSource={jumpToProjectFileLine}
                  onRequestPdfCompile={handleCompileAndShowPdf}
                />
              ) : (
                <PdfPreview
                  ref={pdfPreviewRef}
                  pdfBytes={pdfBytes}
                  isCompiling={isCompiling}
                  syncHighlight={syncHighlight}
                  syncHighlightKey={syncHighlightKey}
                  onInverseSync={handleInverseSync}
                  onVisiblePositionChange={handlePdfVisiblePositionChange}
                />
              )}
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

      <StartScreen
        open={startScreenOpen}
        projects={projects}
        activeProjectId={project.id}
        onClose={() => setStartScreenOpen(false)}
        onOpenProject={handleSwitchProject}
        onCreateProject={handleCreateProjectFromTemplate}
        onRenameProject={renameProject}
        onDuplicateProject={duplicateProject}
        onDeleteProject={handleDeleteProject}
        onOpenDiskDirectory={handleOpenDiskDirectory}
        onOpenSingleDiskFile={handleOpenSingleDiskFile}
      />

      {import.meta.env.DEV && (
        <DevStyleTestModal
          open={devTestOpen}
          onClose={() => setDevTestOpen(false)}
          getCompiler={getCompiler}
          engine={session.engine}
          remoteEndpoint={remoteUrlInput}
          texmfPackages={texmfPackages}
        />
      )}

      <TableBuilderModal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        onInsertLatex={(latex) => handleInsertSymbol(latex)}
      />

      <ImageInsertModal
        open={imageModalOpen}
        files={files}
        onClose={() => setImageModalOpen(false)}
        onAddImageFile={addBinaryFile}
        onInsertLatex={(latex) => handleInsertSymbol(latex)}
      />

      <ExTestInsertModal
        open={exTestModalOpen}
        files={files}
        onClose={() => setExTestModalOpen(false)}
        onInsertLatex={(latex) => handleInsertSymbol(latex)}
        onInsertSnippet={handleToolbarInsertSnippet}
      />

      <LocalBackupModal
        isOpen={localBackupOpen}
        onClose={() => setLocalBackupOpen(false)}
        activeProject={project}
        activeFiles={files}
        dirHandle={backupDirHandle}
        permission={backupPermission}
        prefs={backupPrefs}
        onUpdateBackupState={handleUpdateBackupState}
        onProjectRestored={handleProjectRestoredFromBackup}
      />

      <ExamMetadataModal
        open={examMetadataOpen}
        texContent={examMetadataTargetFile?.content ?? ''}
        onClose={() => setExamMetadataOpen(false)}
        onApply={handleApplyExamMetadata}
      />

      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        pdfBytes={pdfBytes}
        projectName={project.name}
        onSaveToProjectImages={(name, bytes) => addBinaryFile('images', name, bytes)}
      />

      {/* Ngăn xếp thông báo nổi (Toast) ở góc dưới bên phải */}
      {(renameSyncNotice || (appUpdate.hasUpdate && !appUpdate.bannerDismissed)) && (
        <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2">
          {renameSyncNotice && (
            <div
              role="status"
              className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-lg border border-[#4168e1]/30 bg-white px-3.5 py-2.5 text-xs text-zinc-800 shadow-lg dark:border-blue-500/40 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <span className="flex-1 leading-relaxed">{renameSyncNotice}</span>
              <button
                type="button"
                onClick={() => setRenameSyncNotice(null)}
                aria-label="Đóng thông báo"
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {appUpdate.hasUpdate && !appUpdate.bannerDismissed && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto flex items-center gap-3 rounded-lg border border-[#4168e1]/35 bg-white px-3.5 py-2.5 text-xs text-zinc-800 shadow-lg dark:border-blue-500/40 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#4168e1] dark:bg-blue-400" />
              <span className="font-medium whitespace-nowrap">
                Có phiên bản mới
                {appUpdate.remoteVersion ? (
                  <span className="ml-1 font-mono text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                    (v{appUpdate.remoteVersion})
                  </span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => void appUpdate.applyUpdate()}
                className="h-7 rounded-md bg-[#4168e1] px-2.5 text-[11px] font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#3557c4]"
              >
                Cập nhật
              </button>
              <button
                type="button"
                onClick={appUpdate.dismissUpdateBanner}
                title="Để sau"
                aria-label="Đóng thông báo cập nhật"
                className="rounded p-0.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      <AboutModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        appUpdate={appUpdate}
        isOnline={isOnline}
      />
      </div>
    </>
  );
}
