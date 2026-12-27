import {clearAllPackageCache, ensureCacheVersion, isPackageCached} from 'texlyre-busytex';
import {parseLatexLog} from './logParser';
import type {
  BusyTexCompilerOptions,
  CompileRequest,
  CompileResponse,
  CompilerEngineId,
  DownloadProgressEvent,
  LatexCompiler,
  TexPackageCacheState,
} from './types';

export const ENGINE_CACHE_NAME = 'ndh-tex-engine-cache-v1';
const PREFERRED_TIER_STORAGE_KEY = 'ndh-tex-preferred-tier-v1';

function readPreferredTierIndex(): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = Number(localStorage.getItem(PREFERRED_TIER_STORAGE_KEY));
    return Number.isInteger(raw) && raw >= 0 && raw <= 2 ? raw : 0;
  } catch {
    return 0;
  }
}

function savePreferredTierIndex(tierIndex: number): void {
  if (typeof localStorage === 'undefined') return;
  if (!Number.isInteger(tierIndex) || tierIndex < 0 || tierIndex > 2) return;
  try {
    localStorage.setItem(PREFERRED_TIER_STORAGE_KEY, String(tierIndex));
  } catch {
    // Bỏ qua nếu bộ nhớ cục bộ bị giới hạn
  }
}

function clearPreferredTierIndex(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(PREFERRED_TIER_STORAGE_KEY);
  } catch {
    // Bỏ qua nếu bộ nhớ cục bộ bị giới hạn
  }
}

/**
 * URL CDN dự phòng chính thức của TeXlyre BusyTeX (GitHub Pages)
 * chỉ dùng khi biến môi trường VITE_TEX_ASSETS_URL chưa được cấu hình lúc build.
 */
export const DEFAULT_FALLBACK_CDN_URL = 'https://texlyre.github.io/texlyre-busytex/core/busytex';

export function resolveCdnBaseUrl(overrideUrl?: string): string {
  const raw = (overrideUrl ?? import.meta.env.VITE_TEX_ASSETS_URL ?? '').trim();
  const base = raw || DEFAULT_FALLBACK_CDN_URL;
  return base.replace(/\/+$/, '');
}

export function resolveRemoteEndpoint(overrideUrl?: string): string {
  return (overrideUrl ?? import.meta.env.VITE_TEX_REMOTE_URL ?? '').trim();
}

function mapEngineToDriver(engine: CompilerEngineId): 'pdftex_bibtex8' | 'xetex_bibtex8_dvipdfmx' {
  return engine === 'xelatex' ? 'xetex_bibtex8_dvipdfmx' : 'pdftex_bibtex8';
}

interface PendingCompile {
  requestId: number;
  resolve: (res: CompileResponse) => void;
  reject: (err: Error) => void;
  engine: CompilerEngineId;
  mainFile: string;
  startedAt: number;
  onProgress?: (event: DownloadProgressEvent) => void;
  onLog?: (line: string) => void;
}

export class BusyTexCompiler implements LatexCompiler {
  readonly id = 'texlyre-busytex';
  readonly supportedEngines: readonly CompilerEngineId[] = ['pdflatex', 'xelatex'];

  private cdnBaseUrl: string;
  private remoteEndpoint: string;
  private workerUrl: string;
  private worker: Worker | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private nextRequestId = 1;
  private activeCompile: PendingCompile | null = null;
  private initProgressCb?: (event: DownloadProgressEvent) => void;
  private initLogCb?: (line: string) => void;

  constructor(options: BusyTexCompilerOptions) {
    this.cdnBaseUrl = resolveCdnBaseUrl(options.cdnBaseUrl);
    this.remoteEndpoint = resolveRemoteEndpoint(options.remoteEndpoint);
    this.workerUrl = options.workerUrl || '/workers/busytex-bridge.worker.js';
  }

  getCdnBaseUrl(): string {
    return this.cdnBaseUrl;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  private getPackageUrls() {
    return {
      basic: `${this.cdnBaseUrl}/texlive-basic.js`,
      recommended: `${this.cdnBaseUrl}/texlive-recommended.js`,
      extra: `${this.cdnBaseUrl}/texlive-extra.js`,
      wasm: `${this.cdnBaseUrl}/busytex.wasm`,
    };
  }

  async initialize(
    onProgress?: (event: DownloadProgressEvent) => void,
    onLog?: (line: string) => void
  ): Promise<void> {
    if (this.initialized && this.worker) return;
    if (this.initPromise) return this.initPromise;

    this.initProgressCb = onProgress;
    this.initLogCb = onLog;

    this.initPromise = (async () => {
      await ensureCacheVersion();

      const urls = this.getPackageUrls();

      await new Promise<void>((resolve, reject) => {
        const worker = new Worker(this.workerUrl);
        this.worker = worker;

        let settled = false;
        const settle = (fn: () => void) => {
          if (settled) return;
          settled = true;
          fn();
        };

        worker.onmessage = (event: MessageEvent) => {
          const msg = event.data || {};
          if (msg.type === 'download_progress') {
            this.activeCompile?.onProgress?.(msg.payload);
            this.initProgressCb?.(msg.payload);
            return;
          }
          if (msg.type === 'print') {
            this.activeCompile?.onLog?.(msg.message);
            this.initLogCb?.(msg.message);
            return;
          }
          if (msg.type === 'initialized') {
            this.initialized = true;
            settle(() => resolve());
            return;
          }
          if (msg.type === 'init_error') {
            this.dispose();
            settle(() => reject(new Error(msg.message || 'Không thể khởi tạo BusyTeX từ CDN.')));
            return;
          }
          if (msg.type === 'compile_result') {
            const pending = this.activeCompile;
            if (!pending || pending.requestId !== msg.requestId) return;
            this.activeCompile = null;
            const durationMs = Math.round(performance.now() - pending.startedAt);
            const issues = parseLatexLog(msg.log || '', pending.mainFile);
            const success = Boolean(msg.success);
            if (success && typeof msg.mountedTierIndex === 'number') {
              savePreferredTierIndex(msg.mountedTierIndex);
            }
            pending.resolve({
              success,
              pdf: msg.pdf instanceof Uint8Array ? msg.pdf : undefined,
              synctex: msg.synctex instanceof Uint8Array ? msg.synctex : undefined,
              log: msg.log || '',
              exitCode: typeof msg.exitCode === 'number' ? msg.exitCode : 1,
              durationMs,
              engine: pending.engine,
              issues,
              passes: typeof msg.passes === 'number' ? msg.passes : undefined,
              usedAuxCache: typeof msg.usedAuxCache === 'boolean' ? msg.usedAuxCache : undefined,
            });
            return;
          }
          if (msg.type === 'compile_error') {
            const pending = this.activeCompile;
            if (!pending || pending.requestId !== msg.requestId) return;
            this.activeCompile = null;
            pending.reject(new Error(msg.message || 'Biên dịch gặp lỗi không xác định.'));
          }
        };

        worker.onerror = (err) => {
          err.preventDefault();
          const message = err.message || 'Lỗi tải Web Worker BusyTeX.';
          if (!this.initialized) {
            this.dispose();
            settle(() => reject(new Error(message)));
          } else if (this.activeCompile) {
            const pending = this.activeCompile;
            this.activeCompile = null;
            pending.reject(new Error(message));
          }
        };

        // Nạp thẳng tầng gần nhất đã dùng thành công để tránh nạp trùng basic rồi gỡ ra nạp lại extra sau khi tải lại trang
        const initialTierIndex = readPreferredTierIndex();
        const tierList = [urls.basic, urls.recommended, urls.extra];
        worker.postMessage({
          type: 'init',
          cdnBaseUrl: this.cdnBaseUrl,
          engineMode: 'combined',
          initialTierIndex,
          preloadPackages: [tierList[initialTierIndex] ?? urls.basic],
          catalogPackages: tierList,
          texmfLocal: [],
        });
      });
    })();

    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  cancelCurrent(): void {
    if (!this.activeCompile) return;
    const pending = this.activeCompile;
    this.activeCompile = null;
    const durationMs = Math.round(performance.now() - pending.startedAt);
    pending.resolve({
      success: false,
      aborted: true,
      log: 'Đã huỷ lượt biên dịch cũ do có lượt biên dịch mới hơn.',
      exitCode: -1,
      durationMs,
      engine: pending.engine,
      issues: [],
    });
  }

  async compile(
    request: CompileRequest,
    onProgress?: (event: DownloadProgressEvent) => void,
    onLog?: (line: string) => void
  ): Promise<CompileResponse> {
    if (!this.initialized || !this.worker) {
      await this.initialize(onProgress, onLog);
    }

    // Nếu đang có lượt biên dịch trước, đánh dấu huỷ kết quả cũ
    if (this.activeCompile) {
      this.cancelCurrent();
      // Khi WebAssembly đang chạy đồng bộ trong worker, cần khởi tạo lại worker để dừng hẳn lượt cũ
      this.dispose();
      await this.initialize(onProgress, onLog);
    }

    const requestId = this.nextRequestId++;
    const driver = mapEngineToDriver(request.engine);
    const remoteEndpoint = request.remoteEndpoint ?? this.remoteEndpoint;

    return await new Promise<CompileResponse>((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('Web Worker BusyTeX chưa sẵn sàng.'));
        return;
      }

      this.activeCompile = {
        requestId,
        resolve,
        reject,
        engine: request.engine,
        mainFile: request.mainFile,
        startedAt: performance.now(),
        onProgress,
        onLog,
      };

      this.worker.postMessage({
        type: 'compile',
        requestId,
        projectId: request.projectId ?? null,
        forceClean: Boolean(request.forceClean),
        files: request.files,
        mainTexPath: request.mainFile,
        bibtex: request.bibtex ?? null,
        biber: request.biber ?? null,
        makeindex: request.makeindex ?? null,
        rerun: request.rerun ?? true,
        verbose: request.verbose ?? 'silent',
        driver,
        dataPackagesJs: null,
        remoteEndpoint,
      });
    });
  }

  async getPackageCacheState(): Promise<TexPackageCacheState> {
    const urls = this.getPackageUrls();
    const [basic, recommended, extra] = await Promise.all([
      isPackageCached(urls.basic),
      isPackageCached(urls.recommended),
      isPackageCached(urls.extra),
    ]);

    let wasmCached = false;
    let cacheEntries = 0;

    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(ENGINE_CACHE_NAME);
        const keys = await cache.keys();
        cacheEntries = keys.length;
        wasmCached = keys.some((req) => req.url.endsWith('/busytex.wasm'));
      } catch {
        // Bỏ qua nếu Cache API bị giới hạn
      }
    }

    return {basic, recommended, extra, wasmCached, cacheEntries};
  }

  async clearCache(): Promise<void> {
    this.dispose();
    clearPreferredTierIndex();
    await clearAllPackageCache();
    if (typeof caches !== 'undefined') {
      try {
        await caches.delete(ENGINE_CACHE_NAME);
      } catch {
        // Bỏ qua nếu không xoá được Cache Storage
      }
    }
  }

  dispose(): void {
    if (this.activeCompile) {
      this.cancelCurrent();
    }
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initialized = false;
    this.initPromise = null;
  }
}

export function createLatexCompiler(options: BusyTexCompilerOptions): LatexCompiler {
  return new BusyTexCompiler(options);
}

export interface CdnCheckResult {
  ok: boolean;
  message: string;
  wasmSizeBytes?: number;
  resolvedUrl?: string;
}

export async function testCdnConnection(cdnBaseUrl: string): Promise<CdnCheckResult> {
  let base = resolveCdnBaseUrl(cdnBaseUrl);
  try {
    let pipelineRes = await fetch(`${base}/busytex_pipeline.js`, {method: 'HEAD'});
    if (!pipelineRes.ok && !base.endsWith('/busytex')) {
      const subBase = `${base}/busytex`;
      const subRes = await fetch(`${subBase}/busytex_pipeline.js`, {method: 'HEAD'});
      if (subRes.ok) {
        base = subBase;
        pipelineRes = subRes;
      }
    }

    const wasmRes = await fetch(`${base}/busytex.wasm`, {method: 'HEAD'});

    if (!pipelineRes.ok || !wasmRes.ok) {
      return {
        ok: false,
        message: `CDN chưa truy cập được tệp lõi tại ${base} (busytex_pipeline.js: HTTP ${pipelineRes.status}, busytex.wasm: HTTP ${wasmRes.status}).`,
      };
    }

    const wasmSizeBytes = Number(wasmRes.headers.get('content-length') || 0);
    const mb = wasmSizeBytes > 0 ? ` (${(wasmSizeBytes / 1024 / 1024).toFixed(1)} MB)` : '';
    return {
      ok: true,
      wasmSizeBytes,
      resolvedUrl: base,
      message: `CDN hoạt động tốt tại ${base} — busytex_pipeline.js và busytex.wasm${mb} đều trả về HTTP 200.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Không kết nối được tới CDN (${err instanceof Error ? err.message : String(err)}).`,
    };
  }
}

