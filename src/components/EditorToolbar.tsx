import {
  Bold,
  ChevronDown,
  FileQuestion,
  Heading2,
  ImagePlus,
  Italic,
  MessageSquareCode,
  Redo2,
  Sigma,
  Table2,
  Underline,
  Undo2,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';

interface EditorToolbarProps {
  disabled?: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onWrapSelection: (before: string, after: string, placeholder?: string) => void;
  onInsertSnippet: (template: string) => void;
  onToggleComment: () => void;
  onOpenTableBuilder: () => void;
  onOpenImageInsert: () => void;
  onOpenExTestBuilder: () => void;
}

interface QuickSnippetItem {
  label: string;
  preview: string;
  template: string;
}

const STRUCTURE_ITEMS: Array<{group: string; items: QuickSnippetItem[]}> = [
  {
    group: 'Đề mục & Phân phần',
    items: [
      {
        label: 'Phần đề thi (ndhphan)',
        preview: '\\ndhphan{I}{...}{...}',
        template:
          '\\ndhphan{${1:I}}{${2:Câu trắc nghiệm nhiều phương án lựa chọn.}}{${3:Thí sinh trả lời từ câu 1 đến câu 12.}}\n${}',
      },
      {
        label: 'Mục lớn La Mã (ndhmuc)',
        preview: '\\ndhmuc{...}',
        template: '\\ndhmuc{${1:Tên mục lớn}}\n${}',
      },
      {
        label: 'Mục đánh số (section)',
        preview: '\\section{...}',
        template: '\\section{${1:Tiêu đề mục}}\n${}',
      },
      {
        label: 'Mục con (subsection)',
        preview: '\\subsection{...}',
        template: '\\subsection{${1:Tiêu đề mục con}}\n${}',
      },
    ],
  },
  {
    group: 'Danh sách & Bố cục',
    items: [
      {
        label: 'Danh sách chấm đầu dòng',
        preview: 'itemize',
        template: '\\begin{itemize}\n  \\item ${1:Ý thứ nhất}\n  \\item ${2:Ý thứ hai}\n\\end{itemize}\n${}',
      },
      {
        label: 'Danh sách đánh số',
        preview: 'enumerate',
        template: '\\begin{enumerate}\n  \\item ${1:Bước 1}\n  \\item ${2:Bước 2}\n\\end{enumerate}\n${}',
      },
      {
        label: 'Chia 2 cột (multicols)',
        preview: 'multicols{2}',
        template: '\\begin{multicols}{${1:2}}\n  ${2:Nội dung chia cột...}\n\\end{multicols}\n${}',
      },
      {
        label: 'Căn giữa khối (center)',
        preview: 'center',
        template: '\\begin{center}\n  ${1:Nội dung căn giữa}\n\\end{center}\n${}',
      },
    ],
  },
  {
    group: 'Hộp kiến thức (ndhtex)',
    items: [
      {
        label: 'Hộp Ghi nhớ',
        preview: 'ndhghinho',
        template: '\\begin{ndhghinho}[${1:Ghi nhớ}]\n  ${2:Nội dung trọng tâm...}\n\\end{ndhghinho}\n${}',
      },
      {
        label: 'Hộp Lưu ý',
        preview: 'ndhluuy',
        template: '\\begin{ndhluuy}[${1:Lưu ý}]\n  ${2:Nội dung cần chú ý...}\n\\end{ndhluuy}\n${}',
      },
      {
        label: 'Hộp Công thức',
        preview: 'ndhcongthuc',
        template: '\\begin{ndhcongthuc}[${1:Công thức}]\n  \\[${2:E = mc^2}\\]\n\\end{ndhcongthuc}\n${}',
      },
      {
        label: 'Chèn dòng chấm tự luận',
        preview: '\\ndhdong{4}',
        template: '\\ndhdong{${1:4}}\n${}',
      },
    ],
  },
];

const MATH_PHYSICS_GROUPS: Array<{group: string; items: QuickSnippetItem[]}> = [
  {
    group: 'Cấu trúc toán học hay dùng',
    items: [
      {label: 'Phân số', preview: 'a / b', template: '\\frac{${1:tử}}{${2:mẫu}}${}'},
      {label: 'Phân số lớn', preview: 'dfrac', template: '\\dfrac{${1:tử}}{${2:mẫu}}${}'},
      {label: 'Căn bậc hai', preview: '√x', template: '\\sqrt{${1:x}}${}'},
      {label: 'Căn bậc n', preview: 'ⁿ√x', template: '\\sqrt[${1:n}]{${2:x}}${}'},
      {label: 'Vectơ', preview: 'F⃗', template: '\\vec{${1:F}}${}'},
      {label: 'Đơn vị đứng', preview: 'm/s', template: '\\,\\text{${1:m/s}}${}'},
      {label: 'Hệ phương trình', preview: '\\heva', template: '\\heva{${1:pt 1} \\\\ ${2:pt 2}}${}'},
      {
        label: 'Chuỗi dấu = (align*)',
        preview: 'align*',
        template: '\\begin{align*}\n  ${1:y} &= ${2:biểu thức 1} \\\\\n  &= ${3:kết quả}\n\\end{align*}\n${}',
      },
    ],
  },
  {
    group: 'Mẫu công thức Vật lí & Công nghệ',
    items: [
      {
        label: 'Dao động điều hoà',
        preview: 'x = A cos(ωt + φ)',
        template: '$x = ${1:A}\\cos(${2:\\omega} t + ${3:\\varphi})\\ (\\text{${4:cm}})$${}',
      },
      {
        label: 'Tổng trở mạch RLC',
        preview: 'Z = √(R² + (ZL−ZC)²)',
        template: '$Z = \\sqrt{R^2 + (Z_L - Z_C)^2}$${}',
      },
      {
        label: 'Công suất xoay chiều',
        preview: 'P = UI cos φ',
        template: '$P = UI\\cos\\varphi = ${1:220}\\cdot ${2:2}\\cdot ${3:0{,}8} = ${4:352}\\,\\text{W}$${}',
      },
      {
        label: 'Nhiệt lượng trao đổi',
        preview: 'Q = m c Δt',
        template: '$Q = m c \\Delta t = ${1:m}\\cdot ${2:c}\\cdot (${3:t_2} - ${4:t_1})$${}',
      },
      {
        label: 'Định luật Ôm toàn mạch',
        preview: 'I = E / (R + r)',
        template: '$I = \\dfrac{\\mathscr{E}}{R_N + r}$${}',
      },
      {
        label: 'Hiệu suất động cơ / máy',
        preview: 'H = P_ci / P_tp',
        template: '$H = \\dfrac{${1:P_{\\text{có ích}}}}{${2:P_{\\text{toàn phần}}}}\\cdot 100\\% = ${3:85}\\%$$${}',
      },
    ],
  },
];

const TEXT_COLOR_SWATCHES = [
  {id: 'ndhdam', label: 'Màu đậm chủ đề', dot: '#1E40AF'},
  {id: 'ndhvua', label: 'Màu chính chủ đề', dot: '#3B82F6'},
  {id: 'red', label: 'Đỏ nổi bật', dot: '#DC2626'},
  {id: 'teal', label: 'Xanh ngọc', dot: '#0D9488'},
  {id: 'orange', label: 'Cam nhấn mạnh', dot: '#EA580C'},
];

export function EditorToolbar({
  disabled = false,
  onUndo,
  onRedo,
  onWrapSelection,
  onInsertSnippet,
  onToggleComment,
  onOpenTableBuilder,
  onOpenImageInsert,
  onOpenExTestBuilder,
}: EditorToolbarProps) {
  const [openMenu, setOpenMenu] = useState<'structure' | 'math' | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const iconBtnClass =
    'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-zinc-600 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100';
  const labelBtnClass =
    'inline-flex h-7 shrink-0 items-center gap-1 rounded px-2 text-[11px] font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100';

  return (
    <div
      ref={barRef}
      className="relative shrink-0 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div
        role="toolbar"
        aria-label="Thanh công cụ soạn thảo nhanh LaTeX"
        className="flex h-9 items-center gap-0.5 overflow-x-auto px-2"
      >
      {/* Hoàn tác / Làm lại */}
      <button
        type="button"
        disabled={disabled}
        onClick={onUndo}
        title="Hoàn tác (Ctrl+Z)"
        className={iconBtnClass}
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onRedo}
        title="Làm lại (Ctrl+Y)"
        className={iconBtnClass}
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <div className="mx-1 h-4 w-px shrink-0 bg-zinc-200 dark:bg-zinc-800" />

      {/* Định dạng chữ cơ bản */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onWrapSelection('\\textbf{', '}', 'chữ đậm')}
        title="In đậm — \\textbf{...} (Ctrl+B)"
        className={iconBtnClass}
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onWrapSelection('\\textit{', '}', 'chữ nghiêng')}
        title="In nghiêng — \\textit{...} (Ctrl+I)"
        className={iconBtnClass}
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onWrapSelection('\\underline{', '}', 'gạch chân')}
        title="Gạch chân — \\underline{...} (Ctrl+U)"
        className={iconBtnClass}
      >
        <Underline className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onToggleComment}
        title="Bật/tắt dòng chú thích % (Ctrl+/)"
        className={iconBtnClass}
      >
        <MessageSquareCode className="h-3.5 w-3.5" />
      </button>

      {/* Menu Cấu trúc & Hộp kiến thức */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'structure' ? null : 'structure'))}
        title="Chèn đề mục, danh sách, chia cột, màu chữ và hộp kiến thức ndhtex"
        className={`${labelBtnClass} ${
          openMenu === 'structure'
            ? 'bg-[#4168e1]/12 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
            : ''
        }`}
      >
        <Heading2 className="h-3.5 w-3.5" />
        <span className="hidden xl:inline">Cấu trúc</span>
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      <div className="mx-1 h-4 w-px shrink-0 bg-zinc-200 dark:bg-zinc-800" />

      {/* Công thức Toán - Vật lí */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onWrapSelection('$', '$', 'x')}
        title="Công thức trong dòng $...$ (Ctrl+M)"
        className={`${labelBtnClass} font-mono`}
      >
        $x$
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onWrapSelection('\\[\n  ', '\n\\]', 'E = mc^2')}
        title="Công thức riêng dòng \\[...\\] (Ctrl+Shift+M)"
        className={`${labelBtnClass} font-mono`}
      >
        \[ \]
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onInsertSnippet('\\frac{${1:tử}}{${2:mẫu}}${}')}
        title="Chèn phân số \\frac{tử}{mẫu}"
        className={`${labelBtnClass} hidden font-mono sm:inline-flex`}
      >
        a/b
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'math' ? null : 'math'))}
        title="Chèn nhanh công thức Toán, Vật lí và Công nghệ"
        className={`${labelBtnClass} ${
          openMenu === 'math'
            ? 'bg-[#4168e1]/12 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
            : ''
        }`}
      >
        <Sigma className="h-3.5 w-3.5" />
        <span className="hidden lg:inline">Công thức</span>
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      <div className="mx-1 h-4 w-px shrink-0 bg-zinc-200 dark:bg-zinc-800" />

      {/* 3 công cụ chèn chuyên sâu: Bảng, Ảnh, Câu hỏi ex_test */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpenMenu(null);
          onOpenTableBuilder();
        }}
        title="Tạo bảng LaTeX trực quan (hỗ trợ dán từ Excel / Google Sheets)"
        className={labelBtnClass}
      >
        <Table2 className="h-3.5 w-3.5 text-[#4168e1] dark:text-blue-400" />
        <span>Bảng</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpenMenu(null);
          onOpenImageInsert();
        }}
        title="Chèn hình ảnh có sẵn, tải ảnh từ máy hoặc dán ảnh từ clipboard"
        className={labelBtnClass}
      >
        <ImagePlus className="h-3.5 w-3.5 text-[#4168e1] dark:text-blue-400" />
        <span>Ảnh</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpenMenu(null);
          onOpenExTestBuilder();
        }}
        title="Tạo nhanh câu hỏi chuẩn ex_test (Trắc nghiệm, Đúng/Sai, Trả lời ngắn, Tự luận)"
        className={labelBtnClass}
      >
        <FileQuestion className="h-3.5 w-3.5 text-[#4168e1] dark:text-blue-400" />
        <span>Câu hỏi</span>
      </button>
      </div>

      {/* Popover Cấu trúc & Màu chữ */}
      {openMenu === 'structure' && (
        <div className="absolute top-full left-2 z-40 mt-1 w-[320px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-2.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="mb-2 border-b border-zinc-100 pb-2 dark:border-zinc-800">
            <div className="mb-1.5 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              Bọc màu đoạn chữ (\textcolor)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TEXT_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => {
                    onWrapSelection(`\\textcolor{${sw.id}}{`, '}', 'chữ nổi bật');
                    setOpenMenu(null);
                  }}
                  title={sw.label}
                  className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-700 transition-colors hover:border-[#4168e1] hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{backgroundColor: sw.dot}}
                  />
                  <span className="font-mono text-[10px]">{sw.id}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[300px] space-y-2.5 overflow-auto pr-0.5">
            {STRUCTURE_ITEMS.map((grp) => (
              <div key={grp.group}>
                <div className="mb-1 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  {grp.group}
                </div>
                <div className="space-y-0.5">
                  {grp.items.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        onInsertSnippet(item.template);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs text-zinc-800 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                        {item.preview}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Popover Công thức Toán - Vật lí - Công nghệ */}
      {openMenu === 'math' && (
        <div className="absolute top-full left-2 z-40 mt-1 w-[340px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-2.5 shadow-xl sm:left-24 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="max-h-[340px] space-y-3 overflow-auto pr-0.5">
            {MATH_PHYSICS_GROUPS.map((grp) => (
              <div key={grp.group}>
                <div className="mb-1 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  {grp.group}
                </div>
                <div className="grid grid-cols-1 gap-0.5">
                  {grp.items.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        onInsertSnippet(item.template);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs text-zinc-800 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <span>{item.label}</span>
                      <span className="truncate font-mono text-[10px] text-[#4168e1] dark:text-blue-400">
                        {item.preview}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
