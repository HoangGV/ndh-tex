import {MonitorDown, Share, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  /** 'icon' dùng trên thanh tiêu đề gọn; 'full' dùng trong hộp thoại Giới thiệu */
  variant?: 'icon' | 'full';
}

export function PWAInstallButton({variant = 'icon'}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={handleClick}
          title={
            isIOS
              ? 'Cài đặt NDH τex lên màn hình chính iPhone / iPad'
              : 'Cài đặt NDH τex thành ứng dụng (PWA) để mở nhanh và dùng ngoại tuyến'
          }
          aria-label="Cài đặt ứng dụng NDH τex"
          className="flex h-8 w-8 items-center justify-center rounded-md text-[#4168e1] transition-colors hover:bg-[#4168e1]/12 dark:text-blue-400 dark:hover:bg-[#4168e1]/20"
        >
          <MonitorDown className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-2 rounded-md border border-[#4168e1]/40 bg-[#4168e1]/10 px-3 py-1.5 text-xs font-medium text-[#4168e1] transition-colors hover:bg-[#4168e1]/18 dark:border-blue-500/40 dark:bg-[#4168e1]/20 dark:text-blue-300"
        >
          <MonitorDown className="h-3.5 w-3.5" />
          <span>{isIOS ? 'Hướng dẫn cài trên iPhone / iPad' : 'Cài đặt ứng dụng (PWA)'}</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Hướng dẫn cài đặt NDH τex trên iPhone hoặc iPad"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold">Cài đặt NDH τex trên iPhone / iPad</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              <li>
                Nhấn nút{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-100">
                  <Share className="h-3 w-3" /> Chia sẻ (Share)
                </span>{' '}
                trên thanh công cụ của Safari.
              </li>
              <li>
                Cuộn xuống và chọn{' '}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  Thêm vào Màn hình chính (Add to Home Screen)
                </strong>
                .
              </li>
              <li>
                Nhấn <strong className="text-zinc-900 dark:text-zinc-100">Thêm</strong> để mở NDH τex như ứng dụng độc lập.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-md bg-[#4168e1] py-2 text-xs font-medium text-white transition-colors hover:bg-[#3557c4]"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
}
