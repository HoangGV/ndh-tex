import {Check, FileBadge2, RotateCcw, X} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';

export interface ExamMetadata {
  so: string;
  truong: string;
  kyThi: string;
  mon: string;
  thoiGian: string;
  maDe: string;
  vietTat: string;
  syncFooter: boolean;
}

const DEFAULT_EXAM_METADATA: ExamMetadata = {
  so: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
  truong: 'TRƯỜNG THPT ABC',
  kyThi: 'ĐỀ THI THỬ TỐT NGHIỆP THPT -- NĂM HỌC 2026 -- 2027',
  mon: 'VẬT LÍ',
  thoiGian: '50 phút',
  maDe: '0201',
  vietTat: 'NDH',
  syncFooter: true,
};

interface BraceArgsResult {
  args: string[];
  start: number;
  end: number;
}

function findCommandWithArgs(tex: string, cmd: string, argCount: number): BraceArgsResult | null {
  const re = new RegExp(`\\\\${cmd}(?![a-zA-Z@])`);
  const m = re.exec(tex);
  if (!m) return null;

  let cursor = m.index + m[0].length;
  const args: string[] = [];

  for (let i = 0; i < argCount; i++) {
    while (cursor < tex.length && /\s/.test(tex[cursor])) cursor++;
    if (tex[cursor] !== '{') return null;
    let depth = 0;
    const contentStart = cursor + 1;
    let closedAt = -1;
    for (let j = cursor; j < tex.length; j++) {
      const ch = tex[j];
      if (ch === '\\' && j + 1 < tex.length) {
        j++;
        continue;
      }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          closedAt = j;
          break;
        }
      }
    }
    if (closedAt === -1) return null;
    args.push(tex.slice(contentStart, closedAt));
    cursor = closedAt + 1;
  }

  return {args, start: m.index, end: cursor};
}

export function parseExamMetadataFromTex(tex: string): {
  meta: ExamMetadata;
  hasKhaiBao: boolean;
} {
  const kb = findCommandWithArgs(tex, 'ndhkhaibao', 6);
  const vt = findCommandWithArgs(tex, 'ndhviettat', 1);
  const ct = findCommandWithArgs(tex, 'ndhchantrang', 1);

  if (!kb) {
    return {
      meta: {
        ...DEFAULT_EXAM_METADATA,
        vietTat: vt ? vt.args[0] : DEFAULT_EXAM_METADATA.vietTat,
        maDe: ct ? ct.args[0] : DEFAULT_EXAM_METADATA.maDe,
      },
      hasKhaiBao: false,
    };
  }

  const maDe = kb.args[5] ?? '';
  const syncFooter = !ct || ct.args[0].trim() === maDe.trim();

  return {
    meta: {
      so: kb.args[0] ?? '',
      truong: kb.args[1] ?? '',
      kyThi: kb.args[2] ?? '',
      mon: kb.args[3] ?? '',
      thoiGian: kb.args[4] ?? '',
      maDe,
      vietTat: vt ? vt.args[0] : DEFAULT_EXAM_METADATA.vietTat,
      syncFooter,
    },
    hasKhaiBao: true,
  };
}

export function applyExamMetadataToTex(tex: string, meta: ExamMetadata): string {
  let out = tex;
  const khaiBaoLine = `\\ndhkhaibao{${meta.so.trim()}}{${meta.truong.trim()}}{${meta.kyThi.trim()}}{${meta.mon.trim()}}{${meta.thoiGian.trim()}}{${meta.maDe.trim()}}`;
  const vietTatLine = `\\ndhviettat{${meta.vietTat.trim()}}`;
  const chanTrangLine = `\\ndhchantrang{${meta.maDe.trim()}}`;

  const kb = findCommandWithArgs(out, 'ndhkhaibao', 6);
  if (kb) {
    out = out.slice(0, kb.start) + khaiBaoLine + out.slice(kb.end);
  } else {
    const docMatch = /\\begin\{document\}\s*/.exec(out);
    const block = `% ---------- Khai báo thông tin đề ----------\n${khaiBaoLine}\n${vietTatLine}\n${chanTrangLine}\n\\ndhdauthi{chuan}\n`;
    if (docMatch) {
      const insertAt = docMatch.index + docMatch[0].length;
      out = out.slice(0, insertAt) + block + out.slice(insertAt);
      return out;
    }
    return `${block}\n${out}`;
  }

  const vt = findCommandWithArgs(out, 'ndhviettat', 1);
  if (vt) {
    out = out.slice(0, vt.start) + vietTatLine + out.slice(vt.end);
  } else if (meta.vietTat.trim()) {
    const kbNow = findCommandWithArgs(out, 'ndhkhaibao', 6);
    if (kbNow) {
      out = out.slice(0, kbNow.end) + `\n${vietTatLine}` + out.slice(kbNow.end);
    }
  }

  if (meta.syncFooter) {
    const ct = findCommandWithArgs(out, 'ndhchantrang', 1);
    if (ct) {
      out = out.slice(0, ct.start) + chanTrangLine + out.slice(ct.end);
    }
  }

  return out;
}

interface ExamMetadataModalProps {
  open: boolean;
  texContent: string;
  onClose: () => void;
  onApply: (nextTex: string) => void;
}

export function ExamMetadataModal({open, texContent, onClose, onApply}: ExamMetadataModalProps) {
  const parsed = useMemo(() => parseExamMetadataFromTex(texContent), [texContent]);
  const [form, setForm] = useState<ExamMetadata>(parsed.meta);

  useEffect(() => {
    if (open) {
      setForm(parsed.meta);
    }
  }, [open, parsed.meta]);

  if (!open) return null;

  const displayKyThi = form.kyThi.replace(/---/g, '—').replace(/--/g, '–');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = applyExamMetadataToTex(texContent, form);
    onApply(updated);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Khai báo thông tin đề và tiêu ngữ"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <FileBadge2 className="h-4 w-4 text-[#4168e1] dark:text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Tiêu ngữ &amp; Khai báo thông tin đề
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {parsed.hasKhaiBao
                  ? 'Chỉnh sửa trực tiếp thông tin đầu đề thi mà không cần tìm mã LaTeX.'
                  : 'Tài liệu chưa có khối khai báo đầu đề — lưu sẽ tự động chèn ngay đầu tài liệu.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-auto p-5 text-xs">
          {/* Live mini header preview */}
          <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="grid grid-cols-12 items-start gap-3 text-center leading-snug text-zinc-900 dark:text-zinc-100">
              <div className="col-span-5 space-y-0.5">
                <div className="truncate text-[11px] font-medium">
                  {form.so || 'SỞ GIÁO DỤC VÀ ĐÀO TẠO'}
                </div>
                <div className="truncate text-[11px] font-bold">
                  {form.truong || 'TRƯỜNG THPT...'}
                </div>
                <div className="mx-auto my-1 h-px w-14 bg-zinc-400 dark:bg-zinc-600" />
                <div className="text-[10px] italic text-zinc-500 dark:text-zinc-400">
                  (Đề gồm ... trang)
                </div>
              </div>
              <div className="col-span-7 space-y-0.5">
                <div className="truncate text-[11px] font-bold">
                  {displayKyThi || 'ĐỀ KIỂM TRA'}
                </div>
                <div className="truncate text-[11px] font-bold">
                  Môn: {form.mon || 'VẬT LÍ'}
                </div>
                <div className="truncate text-[10px] italic text-zinc-600 dark:text-zinc-400">
                  Thời gian làm bài: {form.thoiGian || '50 phút'}, không kể thời gian phát đề
                </div>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-zinc-200/80 pt-2 text-[10px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              <span>Họ, tên thí sinh: .................... · SBD: ............</span>
              {form.maDe.trim() && (
                <span className="border border-zinc-400 px-1.5 py-0.5 font-semibold text-zinc-800 dark:border-zinc-600 dark:text-zinc-200">
                  Mã đề {form.maDe.trim()}
                </span>
              )}
            </div>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Sở / Phòng Giáo dục &amp; Đào tạo
              </label>
              <input
                type="text"
                value={form.so}
                onChange={(e) => setForm((f) => ({...f, so: e.target.value}))}
                placeholder="VD: SỞ GIÁO DỤC VÀ ĐÀO TẠO"
                className="h-8.5 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Trường / Đơn vị tổ chức
              </label>
              <input
                type="text"
                value={form.truong}
                onChange={(e) => setForm((f) => ({...f, truong: e.target.value}))}
                placeholder="VD: TRƯỜNG THPT NGUYỄN HỮU CẢNH"
                className="h-8.5 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Tên kỳ thi &amp; Năm học
              </label>
              <input
                type="text"
                value={form.kyThi}
                onChange={(e) => setForm((f) => ({...f, kyThi: e.target.value}))}
                placeholder="VD: ĐỀ THI THỬ TỐT NGHIỆP THPT -- NĂM HỌC 2026 -- 2027"
                className="h-8.5 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Môn thi
              </label>
              <input
                type="text"
                value={form.mon}
                onChange={(e) => setForm((f) => ({...f, mon: e.target.value}))}
                placeholder="VD: VẬT LÍ"
                className="h-8.5 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Thời gian làm bài
              </label>
              <input
                type="text"
                value={form.thoiGian}
                onChange={(e) => setForm((f) => ({...f, thoiGian: e.target.value}))}
                placeholder="VD: 50 phút"
                className="h-8.5 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Mã đề (để trống nếu không ghi)
              </label>
              <input
                type="text"
                value={form.maDe}
                onChange={(e) => setForm((f) => ({...f, maDe: e.target.value}))}
                placeholder="VD: 0201"
                className="h-8.5 w-full rounded-md border border-zinc-300 bg-white px-2.5 font-mono text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Chữ viết tắt trường (dùng cho kiểu đầu đề có logo)
              </label>
              <input
                type="text"
                value={form.vietTat}
                onChange={(e) => setForm((f) => ({...f, vietTat: e.target.value}))}
                placeholder="VD: NDH"
                className="h-8.5 w-full rounded-md border border-zinc-300 bg-white px-2.5 font-mono text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={form.syncFooter}
              onChange={(e) => setForm((f) => ({...f, syncFooter: e.target.checked}))}
              className="h-3.5 w-3.5 accent-[#4168e1]"
            />
            <span>Đồng bộ mã đề xuống chân trang</span>
          </label>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setForm(DEFAULT_EXAM_METADATA)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Mặc định</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-md border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Huỷ
            </button>
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#4168e1] px-4 text-xs font-medium text-white hover:bg-[#3557c4]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Áp dụng vào đề</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
