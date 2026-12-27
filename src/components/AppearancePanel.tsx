import {FileUp, Minus, Moon, Plus, Sun, Trash2} from 'lucide-react';
import {useRef, useState} from 'react';
import type {CdnCheckResult} from '../compiler/busytexCompiler';
import type {LoadedTexmfPackage} from '../compiler/texmfLoader';
import type {CompilerEngineId, TexPackageCacheState} from '../compiler/types';
import type {EditorSurfaceTint} from '../storage/types';
import type {
  DocumentAppearanceConfig,
  DocumentTypeId,
  SubjectId,
} from '../templates/ndhtexCatalog';
import {DocumentStylePanel} from './DocumentStylePanel';

interface AppearancePanelProps {
  darkMode: boolean;
  onToggleDarkMode: (dark: boolean) => void;
  editorFontSize: number;
  onFontSizeChange: (nextSize: number) => void;
  surfaceTint: EditorSurfaceTint;
  onSurfaceTintChange: (tint: EditorSurfaceTint) => void;
  engine: CompilerEngineId;
  onEngineChange: (engine: CompilerEngineId) => void;
  autoCompile: boolean;
  onToggleAutoCompile: (enabled: boolean) => void;
  autoCompileDelayMs: number;
  onAutoCompileDelayChange: (delayMs: number) => void;
  syncScrollEnabled: boolean;
  onToggleSyncScroll: (enabled: boolean) => void;
  cdnUrlInput: string;
  onCdnUrlChange: (url: string) => void;
  remoteUrlInput: string;
  onRemoteUrlChange: (url: string) => void;
  cdnCheck: CdnCheckResult | null;
  checkingCdn: boolean;
  onCheckCdn: () => void;
  cacheState: TexPackageCacheState | null;
  onClearTexCache: () => void;
  texmfPackages: LoadedTexmfPackage[];
  onUploadTexmf: (file: File) => Promise<void>;
  onRemoveUploadedTexmf: (filename: string) => Promise<void>;
  /** Cấu hình giao diện tài liệu ndhtex.sty */
  documentConfig: DocumentAppearanceConfig;
  currentSubject: SubjectId;
  detectedQuestionCount: number;
  hasNdhtexSty: boolean;
  onUpdateDocumentConfig: (next: DocumentAppearanceConfig) => void;
  onResetDocumentDefaults: () => void;
  onSwitchDocumentTypeFrame: (docType: DocumentTypeId, subject: SubjectId) => Promise<void>;
  onOpenExamMetadata?: () => void;
  onOpenDevTestRunner?: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  if (kb >= 1) return `${kb.toFixed(0)} KB`;
  return `${bytes} B`;
}

export function AppearancePanel({
  darkMode,
  onToggleDarkMode,
  editorFontSize,
  onFontSizeChange,
  surfaceTint,
  onSurfaceTintChange,
  engine,
  onEngineChange,
  autoCompile,
  onToggleAutoCompile,
  autoCompileDelayMs,
  onAutoCompileDelayChange,
  syncScrollEnabled,
  onToggleSyncScroll,
  cdnUrlInput,
  onCdnUrlChange,
  remoteUrlInput,
  onRemoteUrlChange,
  cdnCheck,
  checkingCdn,
  onCheckCdn,
  cacheState,
  onClearTexCache,
  texmfPackages,
  onUploadTexmf,
  onRemoveUploadedTexmf,
  documentConfig,
  currentSubject,
  detectedQuestionCount,
  hasNdhtexSty,
  onUpdateDocumentConfig,
  onResetDocumentDefaults,
  onSwitchDocumentTypeFrame,
  onOpenExamMetadata,
  onOpenDevTestRunner,
}: AppearancePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [subTab, setSubTab] = useState<'document' | 'system'>('document');

  return (
    <div className="flex h-full flex-col overflow-hidden text-xs">
      {/* Thanh chuyển 2 mục: Giao diện tài liệu (ndhtex) | Trình soạn & Hệ thống */}
      <div className="shrink-0 border-b border-zinc-200 bg-zinc-50/70 p-2 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="grid grid-cols-2 gap-1 rounded-md bg-zinc-200/70 p-0.5 dark:bg-zinc-800">
          <button
            type="button"
            onClick={() => setSubTab('document')}
            className={`h-7 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
              subTab === 'document'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Tài liệu (ndhtex)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('system')}
            className={`h-7 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
              subTab === 'system'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Trình soạn &amp; CDN
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-3 py-3">
        {subTab === 'document' ? (
          <DocumentStylePanel
            config={documentConfig}
            currentSubject={currentSubject}
            detectedQuestionCount={detectedQuestionCount}
            hasNdhtexSty={hasNdhtexSty}
            onUpdateConfig={onUpdateDocumentConfig}
            onResetDefaults={onResetDocumentDefaults}
            onSwitchDocumentTypeFrame={onSwitchDocumentTypeFrame}
            onOpenExamMetadata={onOpenExamMetadata}
            onOpenDevTestRunner={onOpenDevTestRunner}
          />
        ) : (
          <div className="space-y-5">
            {/* Chủ đề sáng / tối */}
            <section className="space-y-2">
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">Chế độ hiển thị</h3>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleDarkMode(false)}
                  className={`flex h-8 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors ${
                    !darkMode
                      ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1]'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Sáng</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleDarkMode(true)}
                  className={`flex h-8 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors ${
                    darkMode
                      ? 'border-[#4168e1] bg-[#4168e1]/20 text-blue-300'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Tối</span>
                </button>
              </div>
            </section>

            {/* Màu nền vùng soạn thảo */}
            <section className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">Màu nền soạn thảo</h3>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {id: 'paper', label: 'Trắng tinh'},
                    {id: 'neutral', label: 'Xám dịu'},
                    {id: 'warm', label: 'Giấy ngà'},
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSurfaceTintChange(opt.id)}
                    className={`h-8 rounded-md border text-[11px] font-medium transition-colors ${
                      surfaceTint === opt.id
                        ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Cỡ chữ trình soạn thảo */}
            <section className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">Cỡ chữ mã nguồn</h3>
                <span className="font-mono text-zinc-600 tabular-nums dark:text-zinc-400">
                  {editorFontSize} px
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onFontSizeChange(Math.max(10, editorFontSize - 1))}
                  title="Giảm cỡ chữ mã nguồn (Ctrl + lăn chuột xuống)"
                  className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="range"
                  min={10}
                  max={24}
                  value={editorFontSize}
                  onChange={(e) => onFontSizeChange(Number(e.target.value))}
                  aria-label="Cỡ chữ trình soạn thảo"
                  className="flex-1 accent-[#4168e1]"
                />
                <button
                  type="button"
                  onClick={() => onFontSizeChange(Math.min(24, editorFontSize + 1))}
                  title="Tăng cỡ chữ mã nguồn (Ctrl + lăn chuột lên)"
                  className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </section>

            {/* Trình biên dịch */}
            <section className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">Bộ máy biên dịch</h3>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onEngineChange('xelatex')}
                  className={`h-8 rounded-md border text-xs font-medium transition-colors ${
                    engine === 'xelatex'
                      ? 'border-[#4168e1] bg-[#4168e1] text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  XeLaTeX
                </button>
                <button
                  type="button"
                  onClick={() => onEngineChange('pdflatex')}
                  className={`h-8 rounded-md border text-xs font-medium transition-colors ${
                    engine === 'pdflatex'
                      ? 'border-[#4168e1] bg-[#4168e1] text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  pdfLaTeX
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                XeLaTeX khuyên dùng cho tiếng Việt và gói{' '}
                <code className="font-mono">ex_test</code> trên BusyTeX.
              </p>
            </section>

            {/* Tự biên dịch & đồng bộ hai chiều */}
            <section className="space-y-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">
                Biên dịch &amp; Đồng bộ
              </h3>

              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="text-zinc-700 dark:text-zinc-300">Tự biên dịch khi ngừng gõ</span>
                <input
                  type="checkbox"
                  checked={autoCompile}
                  onChange={(e) => onToggleAutoCompile(e.target.checked)}
                  className="h-4 w-4 accent-[#4168e1]"
                />
              </label>

              {autoCompile && (
                <div className="space-y-1">
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                    Độ trễ sau khi ngừng gõ
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        {ms: 800, label: '0,8s'},
                        {ms: 1500, label: '1,5s'},
                        {ms: 2500, label: '2,5s'},
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.ms}
                        type="button"
                        onClick={() => onAutoCompileDelayChange(opt.ms)}
                        className={`h-7 rounded border text-[11px] font-medium tabular-nums transition-colors ${
                          autoCompileDelayMs === opt.ms
                            ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center justify-between gap-2 pt-1">
                <span className="text-zinc-700 dark:text-zinc-300">Đồng bộ cuộn Mã ↔ PDF</span>
                <input
                  type="checkbox"
                  checked={syncScrollEnabled}
                  onChange={(e) => onToggleSyncScroll(e.target.checked)}
                  className="h-4 w-4 accent-[#4168e1]"
                />
              </label>
            </section>

            {/* Cấu hình CDN & Cache ngoại tuyến */}
            <section className="space-y-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  CDN BusyTeX &amp; Cache
                </h3>
                <button
                  type="button"
                  onClick={onCheckCdn}
                  disabled={checkingCdn}
                  className="text-[11px] font-medium text-[#4168e1] hover:underline disabled:opacity-50 dark:text-blue-400"
                >
                  {checkingCdn ? 'Đang kiểm tra…' : 'Kiểm tra CDN'}
                </button>
              </div>

              <div className="space-y-1">
                <label
                  className="block text-[11px] text-zinc-500 dark:text-zinc-400"
                  htmlFor="sidebar-cdn-url"
                >
                  VITE_TEX_ASSETS_URL
                </label>
                <input
                  id="sidebar-cdn-url"
                  type="url"
                  value={cdnUrlInput}
                  onChange={(e) => onCdnUrlChange(e.target.value)}
                  placeholder="https://cdn-tex.ndh.io.vn/v1/busytex"
                  className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-[11px] text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              {cdnCheck && (
                <p
                  className={`text-[11px] leading-relaxed ${
                    cdnCheck.ok
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {cdnCheck.message}
                </p>
              )}

              <div className="space-y-1">
                <label
                  className="block text-[11px] text-zinc-500 dark:text-zinc-400"
                  htmlFor="sidebar-remote-url"
                >
                  VITE_TEX_REMOTE_URL (tuỳ chọn)
                </label>
                <input
                  id="sidebar-remote-url"
                  type="url"
                  value={remoteUrlInput}
                  onChange={(e) => onRemoteUrlChange(e.target.value)}
                  placeholder="Để trống nếu dùng bộ gói tĩnh"
                  className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-[11px] text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-1 rounded-md border border-zinc-200 bg-zinc-50/70 p-2 text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                <div className="flex justify-between">
                  <span>WASM lõi</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-200">
                    {cacheState?.wasmCached ? 'Đã lưu' : 'Chưa tải'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>texlive-basic</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-200">
                    {cacheState?.basic ? 'Đã lưu' : 'Chưa tải'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>texlive-recommended</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-200">
                    {cacheState?.recommended ? 'Đã lưu' : 'Tải khi cần'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>texlive-extra</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-200">
                    {cacheState?.extra ? 'Đã lưu' : 'Tải khi cần'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClearTexCache}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
                <span>Xoá bộ nhớ đệm TeX</span>
              </button>
            </section>

            {/* Gói mở rộng public/texmf */}
            <section className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  Gói cục bộ (texmf)
                </h3>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4168e1] hover:underline dark:text-blue-400"
                >
                  <FileUp className="h-3 w-3" />
                  <span>Nạp .sty</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".sty,.cls,.def,.tex"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) await onUploadTexmf(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>

              {texmfPackages.length === 0 ? (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Chưa nạp gói nào từ <code>public/texmf/</code>.
                </p>
              ) : (
                <ul className="space-y-1">
                  {texmfPackages.map((pkg) => (
                    <li
                      key={pkg.filename}
                      className="flex items-center justify-between gap-2 rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono font-medium text-zinc-800 dark:text-zinc-200">
                          {pkg.filename}
                        </p>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                          {formatBytes(pkg.sizeBytes)} ·{' '}
                          {pkg.source === 'public-texmf' ? 'public/texmf' : 'nạp từ máy'}
                        </p>
                      </div>
                      {pkg.source === 'user-upload' && (
                        <button
                          type="button"
                          onClick={() => onRemoveUploadedTexmf(pkg.filename)}
                          title="Gỡ gói nạp tạm"
                          className="text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
