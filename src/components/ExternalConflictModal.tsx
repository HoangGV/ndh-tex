import {AlertTriangle} from 'lucide-react';
import type {ExternalConflictState} from '../storage/types';

interface ExternalConflictModalProps {
  conflict: ExternalConflictState | null;
  onReloadFromDisk: () => void;
  onOverwriteDisk: () => void;
  onKeepInBrowser: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString('vi-VN');
  } catch {
    return String(ts);
  }
}

export function ExternalConflictModal({
  conflict,
  onReloadFromDisk,
  onOverwriteDisk,
  onKeepInBrowser,
}: ExternalConflictModalProps) {
  if (!conflict) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-modal-title"
    >
      <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-5 text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1.5">
            <h2 id="conflict-modal-title" className="text-sm font-semibold">
              Tệp đã bị chỉnh sửa bên ngoài
            </h2>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Tệp <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{conflict.path}</span>{' '}
              trên ổ đĩa đã được sửa đổi bởi ứng dụng khác sau lần đọc gần nhất.
            </p>
            <div className="rounded border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-[11px] text-zinc-600 tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              <p>Bản trên đĩa sửa lúc: {formatTime(conflict.diskLastModified)}</p>
              <p>Lần đồng bộ trước: {formatTime(conflict.expectedLastModified)}</p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onKeepInBrowser}
            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Chưa ghi đĩa
          </button>
          <button
            type="button"
            onClick={onReloadFromDisk}
            className="rounded-md border border-[#4168e1] bg-white px-3 py-1.5 text-xs font-medium text-[#4168e1] hover:bg-[#4168e1]/10 dark:bg-zinc-900 dark:text-blue-300"
          >
            Nạp lại từ đĩa
          </button>
          <button
            type="button"
            onClick={onOverwriteDisk}
            className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
          >
            Ghi đè lên đĩa
          </button>
        </div>
      </div>
    </div>
  );
}
