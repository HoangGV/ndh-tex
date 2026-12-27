import {
  Baseline,
  Bold,
  BookMarked,
  ChevronDown,
  FileBadge2,
  FileQuestion,
  Heading,
  ImagePlus,
  Italic,
  List,
  PenTool,
  PlusSquare,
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
  onToggleComment?: () => void;
  onOpenTableBuilder: () => void;
  onOpenImageInsert: () => void;
  onOpenExTestBuilder: () => void;
  onOpenTikzStudio: () => void;
  onOpenExamMetadata: () => void;
}

interface QuickSnippetItem {
  label: string;
  desc: string;
  template: string;
}

const HEADING_ITEMS: QuickSnippetItem[] = [
  {
    label: 'Phần đề thi',
    desc: 'PHẦN I, II, III kèm hướng dẫn',
    template:
      '\\ndhphan{${1:I}}{${2:Câu trắc nghiệm nhiều phương án lựa chọn.}}{${3:Thí sinh trả lời từ câu 1 đến câu 12.}}\n${}',
  },
  {
    label: 'Mục lớn La Mã',
    desc: 'Tiêu đề mục I, II nổi bật',
    template: '\\ndhmuc{${1:Tên mục lớn}}\n${}',
  },
  {
    label: 'Mục đánh số',
    desc: 'Mục cấp 1 (1, 2, 3...)',
    template: '\\section{${1:Tiêu đề mục}}\n${}',
  },
  {
    label: 'Mục con',
    desc: 'Mục cấp 2 (1.1, 1.2...)',
    template: '\\subsection{${1:Tiêu đề mục con}}\n${}',
  },
];

const LIST_ITEMS: QuickSnippetItem[] = [
  {
    label: 'Danh sách chấm đầu dòng',
    desc: 'Gạch / chấm tròn từng ý',
    template:
      '\\begin{itemize}\n  \\item ${1:Ý thứ nhất}\n  \\item ${2:Ý thứ hai}\n\\end{itemize}\n${}',
  },
  {
    label: 'Danh sách đánh số',
    desc: 'Đánh số thứ tự 1, 2, 3...',
    template:
      '\\begin{enumerate}\n  \\item ${1:Bước 1}\n  \\item ${2:Bước 2}\n\\end{enumerate}\n${}',
  },
  {
    label: 'Chia 2 cột',
    desc: 'Bố cục nội dung thành 2 cột',
    template: '\\begin{multicols}{${1:2}}\n  ${2:Nội dung chia cột...}\n\\end{multicols}\n${}',
  },
  {
    label: 'Căn giữa khối',
    desc: 'Căn giữa đoạn chữ hoặc hình',
    template: '\\begin{center}\n  ${1:Nội dung căn giữa}\n\\end{center}\n${}',
  },
];

const KNOWLEDGE_BOX_ITEMS: QuickSnippetItem[] = [
  {
    label: 'Hộp Ghi nhớ',
    desc: 'Khung tóm tắt kiến thức trọng tâm',
    template:
      '\\begin{ndhghinho}[${1:Ghi nhớ}]\n  ${2:Nội dung trọng tâm...}\n\\end{ndhghinho}\n${}',
  },
  {
    label: 'Hộp Chú ý',
    desc: 'Khung màu cam nhấn mạnh lưu ý',
    template:
      '\\begin{ndhchuy}[${1:Chú ý}]\n  ${2:Nội dung cần lưu ý...}\n\\end{ndhchuy}\n${}',
  },
  {
    label: 'Hộp Công thức',
    desc: 'Khung đóng nổi công thức quan trọng',
    template:
      '\\begin{ndhcongthuc}[${1:Công thức}]\n  \\[${2:E = mc^2}\\]\n\\end{ndhcongthuc}\n${}',
  },
  {
    label: 'Hộp Định nghĩa',
    desc: 'Khung trình bày khái niệm / định nghĩa',
    template:
      '\\begin{ndhdinhnghia}[${1:Tên định nghĩa}]\n  ${2:Nội dung định nghĩa...}\n\\end{ndhdinhnghia}\n${}',
  },
  {
    label: 'Hộp Phương pháp giải',
    desc: 'Khung hướng dẫn các bước làm bài',
    template:
      '\\begin{ndhphuongphap}[${1:Phương pháp giải}]\n  ${2:Các bước thực hiện...}\n\\end{ndhphuongphap}\n${}',
  },
  {
    label: 'Dòng chấm tự luận',
    desc: 'Chèn hàng chấm kẻ cho học sinh viết',
    template: '\\ndhdong{${1:4}}\n${}',
  },
];

const MATH_PHYSICS_GROUPS: Array<{
  group: string;
  items: Array<{label: string; preview: string; template: string}>;
}> = [
  {
    group: 'Cấu trúc toán học hay dùng',
    items: [
      {label: 'Phân số lớn', preview: 'a / b', template: '\\dfrac{${1:tử}}{${2:mẫu}}${}'},
      {label: 'Căn bậc n', preview: 'ⁿ√x', template: '\\sqrt[${1:n}]{${2:x}}${}'},
      {label: 'Đơn vị đứng', preview: 'm/s', template: '\\,\\text{${1:m/s}}${}'},
      {label: 'Hệ phương trình', preview: '{ pt1 ; pt2', template: '\\heva{${1:pt 1} \\\\ ${2:pt 2}}${}'},
      {
        label: 'Chuỗi nhiều dòng dấu =',
        preview: 'a = b = c',
        template:
          '\\begin{align*}\n  ${1:y} &= ${2:biểu thức 1} \\\\\n  &= ${3:kết quả}\n\\end{align*}\n${}',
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
        template:
          '$P = UI\\cos\\varphi = ${1:220}\\cdot ${2:2}\\cdot ${3:0{,}8} = ${4:352}\\,\\text{W}$${}',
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
        template:
          '$H = \\dfrac{${1:P_{\\text{có ích}}}}{${2:P_{\\text{toàn phần}}}}\\cdot 100\\% = ${3:85}\\%$$${}',
      },
    ],
  },
];

const TEXT_COLOR_SWATCHES = [
  {id: 'ndhdam', label: 'Đậm chủ đề', dot: '#1E40AF'},
  {id: 'ndhvua', label: 'Chính chủ đề', dot: '#3B82F6'},
  {id: 'red', label: 'Đỏ', dot: '#DC2626'},
  {id: 'blue', label: 'Xanh dương', dot: '#2563EB'},
  {id: 'teal', label: 'Xanh ngọc', dot: '#0D9488'},
  {id: 'green!55!black', label: 'Xanh lá', dot: '#15803D'},
  {id: 'orange', label: 'Cam', dot: '#EA580C'},
  {id: 'violet', label: 'Tím', dot: '#7C3AED'},
  {id: 'brown', label: 'Nâu', dot: '#92400E'},
  {id: 'black', label: 'Đen', dot: '#18181B'},
];

type ToolbarMenuId = 'color' | 'heading' | 'list' | 'box' | 'math' | 'insert' | null;

export function EditorToolbar({
  disabled = false,
  onUndo,
  onRedo,
  onWrapSelection,
  onInsertSnippet,
  onOpenTableBuilder,
  onOpenImageInsert,
  onOpenExTestBuilder,
  onOpenTikzStudio,
  onOpenExamMetadata,
}: EditorToolbarProps) {
  const [openMenu, setOpenMenu] = useState<ToolbarMenuId>(null);
  const [activeColorDot, setActiveColorDot] = useState<string>('#1E40AF');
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
    'inline-flex h-8 w-7 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100';

  const dropdownBtnClass = (active: boolean) =>
    `inline-flex h-8 items-center justify-center gap-0.5 rounded-md px-1.5 text-zinc-600 transition-colors disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-300 ${
      active
        ? 'bg-[#4168e1]/12 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
        : 'hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
    }`;

  const quickMiniBtnClass =
    'flex h-7 items-center justify-center rounded border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-700 transition-colors hover:border-[#4168e1] hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800';

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="Thanh công cụ soạn thảo"
      className="relative flex items-center gap-0.5"
    >
      {/* Hoàn tác & Làm lại */}
      <button
        type="button"
        disabled={disabled}
        onClick={onUndo}
        title="Hoàn tác (Ctrl + Z)"
        aria-label="Hoàn tác"
        className={iconBtnClass}
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onRedo}
        title="Làm lại (Ctrl + Y)"
        aria-label="Làm lại"
        className={iconBtnClass}
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <div className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />

      {/* In đậm, In nghiêng, Gạch chân, Màu chữ */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onWrapSelection('\\textbf{', '}', 'chữ đậm')}
        title="In đậm (Ctrl + B)"
        aria-label="In đậm"
        className={iconBtnClass}
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onWrapSelection('\\textit{', '}', 'chữ nghiêng')}
        title="In nghiêng (Ctrl + I)"
        aria-label="In nghiêng"
        className={iconBtnClass}
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onWrapSelection('\\underline{', '}', 'gạch chân')}
        title="Gạch chân (Ctrl + U)"
        aria-label="Gạch chân"
        className={iconBtnClass}
      >
        <Underline className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'color' ? null : 'color'))}
        title="Màu chữ"
        aria-label="Màu chữ"
        aria-expanded={openMenu === 'color'}
        className={dropdownBtnClass(openMenu === 'color')}
      >
        <span className="relative flex flex-col items-center justify-center">
          <Baseline className="h-3.5 w-3.5" />
          <span
            className="mt-px h-[2px] w-3 rounded-full"
            style={{backgroundColor: activeColorDot}}
          />
        </span>
        <ChevronDown className="h-2.5 w-2.5 opacity-60" />
      </button>

      <div className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />

      {/* Đề mục (H), Danh sách, Hộp kiến thức */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'heading' ? null : 'heading'))}
        title="Đề mục"
        aria-label="Đề mục"
        aria-expanded={openMenu === 'heading'}
        className={dropdownBtnClass(openMenu === 'heading')}
      >
        <Heading className="h-3.5 w-3.5" />
        <ChevronDown className="h-2.5 w-2.5 opacity-60" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'list' ? null : 'list'))}
        title="Danh sách"
        aria-label="Danh sách"
        aria-expanded={openMenu === 'list'}
        className={dropdownBtnClass(openMenu === 'list')}
      >
        <List className="h-3.5 w-3.5" />
        <ChevronDown className="h-2.5 w-2.5 opacity-60" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'box' ? null : 'box'))}
        title="Hộp kiến thức"
        aria-label="Hộp kiến thức"
        aria-expanded={openMenu === 'box'}
        className={dropdownBtnClass(openMenu === 'box')}
      >
        <BookMarked className="h-3.5 w-3.5" />
        <ChevronDown className="h-2.5 w-2.5 opacity-60" />
      </button>

      <div className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />

      {/* Công thức & Chèn */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'math' ? null : 'math'))}
        title="Công thức"
        aria-label="Công thức"
        aria-expanded={openMenu === 'math'}
        className={dropdownBtnClass(openMenu === 'math')}
      >
        <Sigma className="h-4 w-4" />
        <ChevronDown className="h-2.5 w-2.5 opacity-60" />
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'insert' ? null : 'insert'))}
        title="Chèn"
        aria-label="Chèn"
        aria-expanded={openMenu === 'insert'}
        className={dropdownBtnClass(openMenu === 'insert')}
      >
        <PlusSquare className="h-4 w-4" />
        <ChevronDown className="h-2.5 w-2.5 opacity-60" />
      </button>

      {/* Popover: Bảng màu chữ */}
      {openMenu === 'color' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[240px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-2.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="mb-2 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Chọn màu chữ
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {TEXT_COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.id}
                type="button"
                onClick={() => {
                  setActiveColorDot(sw.dot);
                  onWrapSelection(`\\textcolor{${sw.id}}{`, '}', 'chữ nổi bật');
                  setOpenMenu(null);
                }}
                className="flex items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50/70 px-2 py-1.5 text-left text-xs text-zinc-700 transition-colors hover:border-[#4168e1] hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                  style={{backgroundColor: sw.dot}}
                />
                <span className="truncate">{sw.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popover: Đề mục */}
      {openMenu === 'heading' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[250px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="px-2 py-1 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Đề mục &amp; Phân phần
          </div>
          <div className="space-y-0.5">
            {HEADING_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onInsertSnippet(item.template);
                  setOpenMenu(null);
                }}
                className="flex w-full flex-col rounded-md px-2 py-1.5 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  {item.label}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popover: Danh sách & Bố cục */}
      {openMenu === 'list' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[250px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="px-2 py-1 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Danh sách &amp; Bố cục
          </div>
          <div className="space-y-0.5">
            {LIST_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onInsertSnippet(item.template);
                  setOpenMenu(null);
                }}
                className="flex w-full flex-col rounded-md px-2 py-1.5 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  {item.label}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popover: Hộp kiến thức */}
      {openMenu === 'box' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[265px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="px-2 py-1 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Hộp kiến thức
          </div>
          <div className="space-y-0.5">
            {KNOWLEDGE_BOX_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onInsertSnippet(item.template);
                  setOpenMenu(null);
                }}
                className="flex w-full flex-col rounded-md px-2 py-1.5 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  {item.label}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popover: Công thức Toán – Vật lí – Công nghệ */}
      {openMenu === 'math' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[330px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-2.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="mb-2.5 grid grid-cols-5 gap-1 border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                onWrapSelection('$', '$', 'x');
                setOpenMenu(null);
              }}
              title="Công thức trong dòng (Ctrl + M)"
              className={`${quickMiniBtnClass} font-mono`}
            >
              $x$
            </button>
            <button
              type="button"
              onClick={() => {
                onWrapSelection('\\[\n  ', '\n\\]', 'E = mc^2');
                setOpenMenu(null);
              }}
              title="Công thức riêng dòng (Ctrl + Shift + M)"
              className={`${quickMiniBtnClass} font-mono`}
            >
              [ ]
            </button>
            <button
              type="button"
              onClick={() => {
                onInsertSnippet('\\frac{${1:tử}}{${2:mẫu}}${}');
                setOpenMenu(null);
              }}
              title="Phân số"
              className={`${quickMiniBtnClass} font-mono`}
            >
              a/b
            </button>
            <button
              type="button"
              onClick={() => {
                onInsertSnippet('\\sqrt{${1:x}}${}');
                setOpenMenu(null);
              }}
              title="Căn bậc hai"
              className={`${quickMiniBtnClass} font-mono`}
            >
              √x
            </button>
            <button
              type="button"
              onClick={() => {
                onInsertSnippet('\\vec{${1:F}}${}');
                setOpenMenu(null);
              }}
              title="Vectơ"
              className={`${quickMiniBtnClass} font-mono`}
            >
              F⃗
            </button>
          </div>

          <div className="max-h-[300px] space-y-2.5 overflow-auto pr-0.5">
            {MATH_PHYSICS_GROUPS.map((grp) => (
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

      {/* Popover: Chèn */}
      {openMenu === 'insert' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[280px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenExamMetadata();
            }}
            className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <FileBadge2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4168e1] dark:text-blue-400" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                Tiêu ngữ &amp; thông tin đề
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Sở GD, trường, kỳ thi, môn, thời gian, mã đề
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenTableBuilder();
            }}
            className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Table2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4168e1] dark:text-blue-400" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                Tạo bảng trực quan
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Lưới ô, chỉnh % bề ngang giấy, dán từ Excel
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenImageInsert();
            }}
            className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <ImagePlus className="mt-0.5 h-4 w-4 shrink-0 text-[#4168e1] dark:text-blue-400" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                Chèn hình ảnh
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Chọn ảnh, tải từ máy hoặc dán Ctrl+V
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenExTestBuilder();
            }}
            className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <FileQuestion className="mt-0.5 h-4 w-4 shrink-0 text-[#4168e1] dark:text-blue-400" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                Tạo câu hỏi trắc nghiệm
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                4 lựa chọn, Đúng/Sai, Trả lời ngắn, Tự luận
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenTikzStudio();
            }}
            className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <PenTool className="mt-0.5 h-4 w-4 shrink-0 text-[#4168e1] dark:text-blue-400" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                Vẽ hình kỹ thuật &amp; mạch điện
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Bảng vẽ mạch điện, vật lí, mẫu sẵn &amp; xuất SVG
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
