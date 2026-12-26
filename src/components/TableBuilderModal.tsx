import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ClipboardPaste,
  Minus,
  Plus,
  Table2,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';

type ColAlign = 'l' | 'c' | 'r';
type BorderStyle = 'full' | 'horizontal' | 'outer';

interface TableBuilderModalProps {
  open: boolean;
  onClose: () => void;
  onInsertLatex: (latex: string) => void;
}

function createInitialCells(rows: number, cols: number): string[][] {
  return Array.from({length: rows}, (_, r) =>
    Array.from({length: cols}, (_, c) => (r === 0 ? `Cột ${c + 1}` : ''))
  );
}

function escapeCellForLatex(raw: string): string {
  // Giữ nguyên công thức toán $...$ và lệnh LaTeX; chỉ làm sạch dấu xuống dòng
  return raw.replace(/\r?\n/g, ' ').trim();
}

function buildTableLatex(options: {
  cells: string[][];
  aligns: ColAlign[];
  borderStyle: BorderStyle;
  boldHeader: boolean;
  wrapInTableEnv: boolean;
  caption: string;
  label: string;
}): string {
  const {cells, aligns, borderStyle, boldHeader, wrapInTableEnv, caption, label} = options;
  const cols = aligns.length;
  const colSpec =
    borderStyle === 'full'
      ? `|${aligns.join('|')}|`
      : borderStyle === 'outer'
      ? `|${aligns.join('')}|`
      : aligns.join('');

  const indent = wrapInTableEnv ? '  ' : '';
  const lines: string[] = [];

  if (wrapInTableEnv) {
    lines.push('\\begin{table}[htbp]');
    lines.push('  \\centering');
    if (caption.trim()) {
      lines.push(`  \\caption{${caption.trim()}}`);
    }
    if (label.trim()) {
      lines.push(`  \\label{tab:${label.trim().replace(/^tab:/, '')}}`);
    }
  } else {
    lines.push('\\begin{center}');
  }

  lines.push(`${indent}\\renewcommand{\\arraystretch}{1.25}`);
  lines.push(`${indent}\\begin{tabular}{${colSpec}}`);
  lines.push(`${indent}  \\hline`);

  cells.forEach((row, rIdx) => {
    const formatted = Array.from({length: cols}, (_, cIdx) => {
      const val = escapeCellForLatex(row[cIdx] ?? '');
      if (rIdx === 0 && boldHeader && val) {
        return `\\textbf{${val}}`;
      }
      return val;
    });
    lines.push(`${indent}  ${formatted.join(' & ')} \\\\`);
    if (borderStyle === 'full') {
      lines.push(`${indent}  \\hline`);
    } else if (rIdx === 0 || rIdx === cells.length - 1) {
      lines.push(`${indent}  \\hline`);
    }
  });

  lines.push(`${indent}\\end{tabular}`);
  lines.push(wrapInTableEnv ? '\\end{table}\n' : '\\end{center}\n');

  return lines.join('\n');
}

export function TableBuilderModal({open, onClose, onInsertLatex}: TableBuilderModalProps) {
  const [rows, setRows] = useState<number>(3);
  const [cols, setCols] = useState<number>(4);
  const [aligns, setAligns] = useState<ColAlign[]>(['c', 'c', 'c', 'c']);
  const [cells, setCells] = useState<string[][]>(() => createInitialCells(3, 4));
  const [borderStyle, setBorderStyle] = useState<BorderStyle>('full');
  const [boldHeader, setBoldHeader] = useState<boolean>(true);
  const [wrapInTableEnv, setWrapInTableEnv] = useState<boolean>(false);
  const [caption, setCaption] = useState<string>('Bảng số liệu thí nghiệm');
  const [label, setLabel] = useState<string>('bang-1');
  const [pasteMode, setPasteMode] = useState<boolean>(false);
  const [pasteBuffer, setPasteBuffer] = useState<string>('');

  const previewLatex = useMemo(
    () =>
      buildTableLatex({
        cells,
        aligns,
        borderStyle,
        boldHeader,
        wrapInTableEnv,
        caption,
        label,
      }),
    [cells, aligns, borderStyle, boldHeader, wrapInTableEnv, caption, label]
  );

  if (!open) return null;

  const resizeGrid = (nextRows: number, nextCols: number) => {
    const r = Math.max(1, Math.min(12, nextRows));
    const c = Math.max(1, Math.min(10, nextCols));
    setRows(r);
    setCols(c);
    setAligns((prev) => Array.from({length: c}, (_, idx) => prev[idx] ?? 'c'));
    setCells((prev) =>
      Array.from({length: r}, (_, rIdx) =>
        Array.from({length: c}, (_, cIdx) => {
          const existing = prev[rIdx]?.[cIdx];
          if (existing !== undefined) return existing;
          return rIdx === 0 ? `Cột ${cIdx + 1}` : '';
        })
      )
    );
  };

  const updateCell = (rIdx: number, cIdx: number, val: string) => {
    setCells((prev) => {
      const next = prev.map((row) => [...row]);
      next[rIdx][cIdx] = val;
      return next;
    });
  };

  const cycleAlign = (cIdx: number) => {
    const order: ColAlign[] = ['l', 'c', 'r'];
    setAligns((prev) =>
      prev.map((a, idx) => (idx === cIdx ? order[(order.indexOf(a) + 1) % order.length] : a))
    );
  };

  const handleApplyPastedData = () => {
    const rawLines = pasteBuffer
      .trim()
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0);
    if (rawLines.length === 0) return;

    const delimiter = rawLines[0].includes('\t') ? '\t' : rawLines[0].includes(';') ? ';' : ',';
    const parsed = rawLines
      .slice(0, 12)
      .map((line) => line.split(delimiter).slice(0, 10).map((cell) => cell.trim()));

    const maxCols = Math.max(1, ...parsed.map((r) => r.length));
    const normalized = parsed.map((r) =>
      Array.from({length: maxCols}, (_, idx) => r[idx] ?? '')
    );

    setRows(normalized.length);
    setCols(maxCols);
    setAligns(Array.from({length: maxCols}, () => 'c'));
    setCells(normalized);
    setPasteMode(false);
    setPasteBuffer('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Trình tạo bảng LaTeX trực quan"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        {/* Đầu hộp thoại */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-[#4168e1] dark:text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Tạo bảng LaTeX trực quan
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Nhập trực tiếp vào lưới hoặc dán bảng số liệu từ Excel / Google Sheets (hỗ trợ công thức $...$).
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

        {/* Nội dung chính */}
        <div className="min-h-0 flex-1 space-y-4 overflow-auto p-5 text-xs">
          {/* Hàng điều khiển kích thước & kiểu kẻ bảng */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="text-zinc-600 dark:text-zinc-400">Số hàng:</span>
                <button
                  type="button"
                  onClick={() => resizeGrid(rows - 1, cols)}
                  disabled={rows <= 1}
                  className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center font-mono font-semibold tabular-nums">{rows}</span>
                <button
                  type="button"
                  onClick={() => resizeGrid(rows + 1, cols)}
                  disabled={rows >= 12}
                  className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-zinc-600 dark:text-zinc-400">Số cột:</span>
                <button
                  type="button"
                  onClick={() => resizeGrid(rows, cols - 1)}
                  disabled={cols <= 1}
                  className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center font-mono font-semibold tabular-nums">{cols}</span>
                <button
                  type="button"
                  onClick={() => resizeGrid(rows, cols + 1)}
                  disabled={cols >= 10}
                  className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                {(
                  [
                    {id: 'full', label: 'Kẻ đủ ô'},
                    {id: 'horizontal', label: 'Chỉ kẻ ngang'},
                    {id: 'outer', label: 'Khung ngoài'},
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBorderStyle(b.id)}
                    className={`h-7 rounded border px-2 text-[11px] font-medium transition-colors ${
                      borderStyle === b.id
                        ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPasteMode((v) => !v)}
              className="inline-flex h-7 items-center gap-1.5 rounded border border-zinc-300 bg-white px-2.5 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-[#4168e1] dark:text-blue-400" />
              <span>Dán từ Excel / CSV</span>
            </button>
          </div>

          {/* Vùng dán dữ liệu từ Excel / Google Sheets */}
          {pasteMode && (
            <div className="space-y-2 rounded-lg border border-[#4168e1]/40 bg-[#4168e1]/5 p-3 dark:bg-[#4168e1]/10">
              <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
                Sao chép một vùng ô từ Excel / Google Sheets / Word rồi dán vào ô dưới đây (tối đa 12 hàng × 10 cột):
              </p>
              <textarea
                rows={4}
                value={pasteBuffer}
                onChange={(e) => setPasteBuffer(e.target.value)}
                placeholder={'Lần đo\t1\t2\t3\nU (V)\t2,0\t4,0\t6,0\nI (A)\t0,2\t0,4\t0,6'}
                className="w-full rounded-md border border-zinc-300 bg-white p-2 font-mono text-[11px] text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasteMode(false)}
                  className="h-7 rounded border border-zinc-200 px-2.5 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleApplyPastedData}
                  className="h-7 rounded bg-[#4168e1] px-3 text-[11px] font-medium text-white hover:bg-[#3557c4]"
                >
                  Đổ vào lưới bảng
                </button>
              </div>
            </div>
          )}

          {/* Lưới nhập nội dung các ô */}
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/70">
                  <th className="w-10 px-2 py-1.5 text-center text-[10px] font-medium text-zinc-400">
                    #
                  </th>
                  {aligns.map((align, cIdx) => (
                    <th key={cIdx} className="border-l border-zinc-200 px-1.5 py-1 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => cycleAlign(cIdx)}
                        title="Bấm để đổi căn lề cột (Trái → Giữa → Phải)"
                        className="inline-flex w-full items-center justify-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      >
                        {align === 'l' ? (
                          <AlignLeft className="h-3 w-3" />
                        ) : align === 'r' ? (
                          <AlignRight className="h-3 w-3" />
                        ) : (
                          <AlignCenter className="h-3 w-3" />
                        )}
                        <span>
                          Cột {cIdx + 1} ({align === 'l' ? 'Trái' : align === 'r' ? 'Phải' : 'Giữa'})
                        </span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cells.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={`border-t border-zinc-200 dark:border-zinc-800 ${
                      rIdx === 0 && boldHeader ? 'bg-zinc-50/70 dark:bg-zinc-900/40' : ''
                    }`}
                  >
                    <td className="px-2 py-1 text-center font-mono text-[10px] text-zinc-400 tabular-nums">
                      {rIdx + 1}
                    </td>
                    {row.map((val, cIdx) => (
                      <td
                        key={cIdx}
                        className="border-l border-zinc-200 p-0.5 dark:border-zinc-800"
                      >
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                          placeholder={rIdx === 0 ? `Tiêu đề ${cIdx + 1}` : 'Giá trị'}
                          className={`h-8 w-full min-w-[90px] rounded bg-transparent px-2 text-xs text-zinc-900 focus:bg-[#4168e1]/5 focus:outline-none dark:text-zinc-100 ${
                            rIdx === 0 && boldHeader ? 'font-semibold' : ''
                          } ${
                            aligns[cIdx] === 'l'
                              ? 'text-left'
                              : aligns[cIdx] === 'r'
                              ? 'text-right'
                              : 'text-center'
                          }`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tuỳ chọn tiêu đề & môi trường table */}
          <div className="flex flex-wrap items-center gap-5">
            <label className="flex cursor-pointer items-center gap-2 text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={boldHeader}
                onChange={(e) => setBoldHeader(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#4168e1]"
              />
              <span>In đậm hàng đầu tiên</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={wrapInTableEnv}
                onChange={(e) => setWrapInTableEnv(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#4168e1]"
              />
              <span>Bọc trong môi trường table (có chú thích &amp; nhãn)</span>
            </label>
          </div>

          {wrapInTableEnv && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Chú thích bảng (\caption)
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="h-8 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Nhãn tham chiếu (\label{'{tab:...}'})
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="h-8 w-full rounded-md border border-zinc-300 bg-white px-2.5 font-mono text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          {/* Xem trước mã LaTeX */}
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              Xem trước mã LaTeX sẽ chèn
            </span>
            <pre className="max-h-36 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 font-mono text-[11px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
              {previewLatex}
            </pre>
          </div>
        </div>

        {/* Chân hộp thoại */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-md border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={() => {
              onInsertLatex(previewLatex);
              onClose();
            }}
            className="h-8 rounded-md bg-[#4168e1] px-4 text-xs font-medium text-white hover:bg-[#3557c4]"
          >
            Chèn bảng vào mã
          </button>
        </div>
      </div>
    </div>
  );
}
