import {ExternalLink, X} from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({open, onClose}: AboutModalProps) {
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
        className="w-full max-w-lg rounded-lg border border-zinc-200 bg-white p-6 text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <img
              src="/icon-ndh-tex.webp"
              alt="Biểu trưng NDH τex"
              className="h-9 w-9 shrink-0 rounded-md object-contain"
            />
            <div>
              <h2 id="about-modal-title" className="text-base font-semibold tracking-tight">
                NDH τex
              </h2>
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

        <div className="mt-4 space-y-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <p>
            NDH τex chạy hoàn toàn trên trình duyệt bằng WebAssembly, hỗ trợ soạn đề thi, bài giảng
            và tài liệu Vật lí, Công nghệ công nghiệp và Công nghệ nông nghiệp mà không cần cài đặt
            TeX Live trên máy tính.
          </p>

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

        <div className="mt-6 flex justify-end border-t border-zinc-200 pt-4 dark:border-zinc-800">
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
