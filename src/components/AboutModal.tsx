import {CheckCircle2, ExternalLink, Loader2, RefreshCw, X} from 'lucide-react';
import type {AppUpdateState} from '../hooks/useAppUpdate';
import {PWAInstallButton} from './PWAInstallButton';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  appUpdate?: AppUpdateState;
  isOnline?: boolean;
}

export function AboutModal({open, onClose, appUpdate, isOnline = true}: AboutModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <img
              src="/icon-ndh-tex.webp"
              alt="Biểu trưng NDH τex"
              className="h-9 w-9 shrink-0 rounded-md object-contain"
            />
            <div>
              <div className="flex items-baseline gap-2">
                <h2 id="about-modal-title" className="text-base font-semibold tracking-tight">
                  NDH τex
                </h2>
                {appUpdate && (
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                    v{appUpdate.currentVersion}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Trình soạn thảo LaTeX trực tuyến cho giáo viên Việt Nam
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Đóng hộp thoại (Esc)"
            className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-auto px-6 py-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <p className="text-xs leading-relaxed">
            NDH τex chạy hoàn toàn trên trình duyệt bằng WebAssembly, hỗ trợ soạn đề thi, bài giảng
            và tài liệu Vật lí, Công nghệ công nghiệp và Công nghệ nông nghiệp mà không cần cài đặt
            TeX Live trên máy tính.
          </p>

          {/* Cài đặt PWA & Kiểm tra cập nhật */}
          {appUpdate && (
            <div className="space-y-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Ứng dụng ngoại tuyến (PWA) & Cập nhật
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {!isOnline
                      ? 'Đang làm việc ở chế độ ngoại tuyến'
                      : appUpdate.offlineReady
                      ? 'Đã sẵn sàng chạy ngoại tuyến trên trình duyệt'
                      : 'Hỗ trợ cài đặt thành ứng dụng độc lập và lưu bộ nhớ đệm ngoại tuyến'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <PWAInstallButton variant="full" />
                  <button
                    type="button"
                    disabled={appUpdate.checking}
                    onClick={() => void appUpdate.checkForUpdates(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    {appUpdate.checking ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>Kiểm tra cập nhật</span>
                  </button>
                </div>
              </div>

              {appUpdate.hasUpdate && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#4168e1]/30 bg-[#4168e1]/8 px-3 py-2 text-xs text-[#4168e1] dark:border-blue-500/40 dark:bg-[#4168e1]/15 dark:text-blue-300">
                  <span>
                    Đã có bản cập nhật mới
                    {appUpdate.remoteVersion ? ` (v${appUpdate.remoteVersion})` : ''}. Tải lại để áp
                    dụng.
                  </span>
                  <button
                    type="button"
                    onClick={() => void appUpdate.applyUpdate()}
                    className="rounded-md bg-[#4168e1] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3557c4]"
                  >
                    Cập nhật ngay
                  </button>
                </div>
              )}

              {appUpdate.checkMessage && !appUpdate.hasUpdate && (
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{appUpdate.checkMessage}</span>
                </div>
              )}

              {/* Nhật kí phiên bản từ changelog.json */}
              {appUpdate.changelog && appUpdate.changelog.releases.length > 0 && (
                <div className="mt-2 space-y-2.5 rounded-md border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                  <div className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                    Nhật kí thay đổi (changelog.json)
                  </div>
                  <div className="max-h-40 space-y-3 overflow-auto pr-1">
                    {appUpdate.changelog.releases.map((rel) => (
                      <div key={rel.version} className="space-y-1">
                        <div className="flex items-baseline gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#4168e1] tabular-nums dark:text-blue-400">
                            v{rel.version}
                          </span>
                          <span className="text-[11px] text-zinc-400 tabular-nums dark:text-zinc-500">
                            {rel.date}
                          </span>
                          <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                            {rel.title}
                          </span>
                        </div>
                        <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                          {rel.highlights.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Giấy phép mã nguồn mở */}
          <div className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Giấy phép mã nguồn mở
            </h3>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Lõi biên dịch LaTeX sử dụng{' '}
              <span className="font-medium text-zinc-900 dark:text-zinc-200">
                texlyre-busytex (v1.4.1)
              </span>{' '}
              — phân phối theo giấy phép{' '}
              <span className="font-medium text-zinc-900 dark:text-zinc-200">
                GNU Affero General Public License v3.0 (AGPL-3.0-or-later)
              </span>
              , kế thừa từ BusyTeX WebAssembly (MIT) và TeX Live 2026.
            </p>
            <ul className="space-y-1.5 text-xs">
              <li>
                <a
                  href="https://github.com/TeXlyre/texlyre-busytex"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#4168e1] hover:underline dark:text-blue-400"
                >
                  <span>Mã nguồn texlyre-busytex (AGPL-3.0)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.gnu.org/licenses/agpl-3.0.html"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#4168e1] hover:underline dark:text-blue-400"
                >
                  <span>Toàn văn giấy phép GNU AGPL-3.0</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/mozilla/pdf.js"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#4168e1] hover:underline dark:text-blue-400"
                >
                  <span>PDF.js (Apache-2.0)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex shrink-0 justify-end border-t border-zinc-200 px-6 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#4168e1] px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#3557c4]"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
