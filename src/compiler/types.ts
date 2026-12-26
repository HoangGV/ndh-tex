export type CompilerEngineId = 'pdflatex' | 'xelatex';

export type FutureCompilerBackend = CompilerEngineId | 'typst';

export interface CompilerFile {
  path: string;
  content: string | Uint8Array;
}

export interface CompileRequest {
  mainFile: string;
  files: CompilerFile[];
  engine: CompilerEngineId;
  projectId?: string;
  forceClean?: boolean;
  bibtex?: boolean | null;
  biber?: boolean | null;
  makeindex?: boolean | null;
  rerun?: boolean | null;
  verbose?: 'silent' | 'info' | 'debug';
  remoteEndpoint?: string;
}

export interface ParsedLogIssue {
  id: string;
  severity: 'error' | 'warning';
  file: string;
  line: number | null;
  title: string;
  explanation: string;
  raw: string;
}

export interface CompileResponse {
  success: boolean;
  aborted?: boolean;
  pdf?: Uint8Array;
  synctex?: Uint8Array;
  log: string;
  exitCode: number;
  durationMs: number;
  engine: CompilerEngineId;
  issues: ParsedLogIssue[];
  passes?: number;
  usedAuxCache?: boolean;
}

export interface DownloadProgressEvent {
  file: string;
  label: string;
  loaded: number;
  total: number;
  percent: number;
  fromCache: boolean;
  stage: 'script' | 'wasm' | 'data' | 'init' | 'compile';
}

export interface TexPackageCacheState {
  basic: boolean;
  recommended: boolean;
  extra: boolean;
  wasmCached: boolean;
  cacheEntries: number;
}

export interface SyncTexRect {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  matchedLine: number;
}

export interface SyncTexSourceLocation {
  file: string;
  line: number;
  column?: number;
}

export interface BusyTexCompilerOptions {
  cdnBaseUrl: string;
  remoteEndpoint?: string;
  workerUrl?: string;
}

/**
 * Giao diện chuẩn cho bộ máy biên dịch tài liệu.
 * Mọi bộ máy (BusyTeX cho pdfLaTeX/XeLaTeX, hoặc sau này là Typst)
 * đều cài đặt giao diện này để tách biệt lõi biên dịch khỏi giao diện người dùng.
 */
export interface LatexCompiler {
  readonly id: string;
  readonly supportedEngines: readonly CompilerEngineId[];
  initialize(
    onProgress?: (event: DownloadProgressEvent) => void,
    onLog?: (line: string) => void
  ): Promise<void>;
  isInitialized(): boolean;
  compile(
    request: CompileRequest,
    onProgress?: (event: DownloadProgressEvent) => void,
    onLog?: (line: string) => void
  ): Promise<CompileResponse>;
  cancelCurrent(): void;
  getPackageCacheState(): Promise<TexPackageCacheState>;
  clearCache(): Promise<void>;
  dispose(): void;
}
