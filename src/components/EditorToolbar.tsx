import {
  Bold,
  ChevronDown,
  FileQuestion,
  ImagePlus,
  Italic,
  MessageSquareCode,
  PenTool,
  PlusSquare,
  Redo2,
  Sigma,
  Table2,
  Type,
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
  onOpenTikzStudio: () => void;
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
        preview: '\\ndhphan{I}',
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
        template:
          '\\begin{itemize}\n  \\item ${1:Ý thứ nhất}\n  \\item ${2:Ý thứ hai}\n\\end{itemize}\n${}',
      },
      {
        label: 'Danh sách đánh số',
        preview: 'enumerate',
        template:
          '\\begin{enumerate}\n  \\item ${1:Bước 1}\n  \\item ${2:Bước 2}\n\\end{enumerate}\n${}',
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
        template:
          '\\begin{ndhghinho}[${1:Ghi nhớ}]\n  ${2:Nội dung trọng tâm...}\n\\end{ndhghinho}\n${}',
      },
      {
        label: 'Hộp Lưu ý',
        preview: 'ndhluuy',
        template:
          '\\begin{ndhluuy}[${1:Lưu ý}]\n  ${2:Nội dung cần chú ý...}\n\\end{ndhluuy}\n${}',
      },
      {
        label: 'Hộp Công thức',
        preview: 'ndhcongthuc',
        template:
          '\\begin{ndhcongthuc}[${1:Công thức}]\n  \\[${2:E = mc^2}\\]\n\\end{ndhcongthuc}\n${}',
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
      {label: 'Phân số lớn', preview: '\\dfrac', template: '\\dfrac{${1:tử}}{${2:mẫu}}${}'},
      {label: 'Căn bậc n', preview: 'ⁿ√x', template: '\\sqrt[${1:n}]{${2:x}}${}'},
      {label: 'Đơn vị đứng', preview: '\\text{m/s}', template: '\\,\\text{${1:m/s}}${}'},
      {label: 'Hệ phương trình', preview: '\\heva', template: '\\heva{${1:pt 1} \\\\ ${2:pt 2}}${}'},
      {
        label: 'Chuỗi dấu = (align*)',
        preview: 'align*',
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
  onOpenTikzStudio,
}: EditorToolbarProps) {
  const [openMenu, setOpenMenu] = useState<'format' | 'math' | 'insert' | null>(null);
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

  const groupBtnClass = (active: boolean) =>
    `inline-flex h-8 items-center justify-center gap-0.5 rounded-md px-2 text-zinc-600 transition-colors disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-300 ${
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
      aria-label="Nhóm công cụ soạn thảo nhanh LaTeX"
      className="relative flex items-center gap-0.5"
    >
      {/* Nhóm 1: Định dạng chữ, hoàn tác, màu chữ, cấu trúc & hộp kiến thức */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'format' ? null : 'format'))}
        title="Định dạng chữ (Đậm/Nghiêng/Gạch chân/Hoàn tác), đề mục và hộp kiến thức"
        aria-label="Định dạng và cấu trúc"
        aria-expanded={openMenu === 'format'}
        className={groupBtnClass(openMenu === 'format')}
      >
        <Type className="h-4 w-4" />
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      {/* Nhóm 2: Công thức Toán – Vật lí – Công nghệ */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'math' ? null : 'math'))}
        title="Công thức Toán, Vật lí và Công nghệ ($...$, \\[...\\], phân số, mẫu công thức)"
        aria-label="Công thức Toán và Vật lí"
        aria-expanded={openMenu === 'math'}
        className={groupBtnClass(openMenu === 'math')}
      >
        <Sigma className="h-4 w-4" />
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      {/* Nhóm 3: Chèn Bảng, Ảnh, Câu hỏi ex_test */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenMenu((m) => (m === 'insert' ? null : 'insert'))}
        title="Chèn bảng, hình ảnh, câu hỏi ex_test hoặc vẽ hình kỹ thuật TikZ"
        aria-label="Chèn bảng, ảnh, câu hỏi và hình kỹ thuật TikZ"
        aria-expanded={openMenu === 'insert'}
        className={groupBtnClass(openMenu === 'insert')}
      >
        <PlusSquare className="h-4 w-4" />
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      {/* Popover Nhóm 1: Định dạng & Cấu trúc */}
      {openMenu === 'format' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[310px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-2.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          {/* Thanh tác vụ định dạng nhanh */}
          <div className="mb-2.5 grid grid-cols-6 gap-1 border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                onUndo();
                setOpenMenu(null);
              }}
              title="Hoàn tác (Ctrl+Z)"
              className={quickMiniBtnClass}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onRedo();
                setOpenMenu(null);
              }}
              title="Làm lại (Ctrl+Y)"
              className={quickMiniBtnClass}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onWrapSelection('\\textbf{', '}', 'chữ đậm');
                setOpenMenu(null);
              }}
              title="In đậm — \\textbf{...} (Ctrl+B)"
              className={quickMiniBtnClass}
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onWrapSelection('\\textit{', '}', 'chữ nghiêng');
                setOpenMenu(null);
              }}
              title="In nghiêng — \\textit{...} (Ctrl+I)"
              className={quickMiniBtnClass}
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onWrapSelection('\\underline{', '}', 'gạch chân');
                setOpenMenu(null);
              }}
              title="Gạch chân — \\underline{...} (Ctrl+U)"
              className={quickMiniBtnClass}
            >
              <Underline className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleComment();
                setOpenMenu(null);
              }}
              title="Bật/tắt dòng chú thích % (Ctrl+/)"
              className={quickMiniBtnClass}
            >
              <MessageSquareCode className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Bọc màu chữ */}
          <div className="mb-2.5 border-b border-zinc-100 pb-2 dark:border-zinc-800">
            <div className="mb-1.5 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              Bọc màu chữ (\textcolor)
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
                  <span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor: sw.dot}} />
                  <span className="font-mono text-[10px]">{sw.id}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[280px] space-y-2.5 overflow-auto pr-0.5">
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

      {/* Popover Nhóm 2: Công thức Toán – Vật lí – Công nghệ */}
      {openMenu === 'math' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[330px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-2.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          {/* Hàng nút toán nhanh */}
          <div className="mb-2.5 grid grid-cols-5 gap-1 border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                onWrapSelection('$', '$', 'x');
                setOpenMenu(null);
              }}
              title="Công thức trong dòng $...$ (Ctrl+M)"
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
              title="Công thức riêng dòng \\[...\\] (Ctrl+Shift+M)"
              className={`${quickMiniBtnClass} font-mono`}
            >
              \[ \]
            </button>
            <button
              type="button"
              onClick={() => {
                onInsertSnippet('\\frac{${1:tử}}{${2:mẫu}}${}');
                setOpenMenu(null);
              }}
              title="Phân số \\frac{tử}{mẫu}"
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
              title="Căn bậc hai \\sqrt{x}"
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
              title="Vectơ \\vec{F}"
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

      {/* Popover Nhóm 3: Chèn Bảng, Hình ảnh, Câu hỏi ex_test */}
      {openMenu === 'insert' && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-[276px] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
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
                Lưới ô, căn lề, dán từ Excel / CSV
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
                Tạo câu hỏi ex_test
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
                Vẽ hình kỹ thuật & mạch điện (TikZ)
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Bảng vẽ mạch điện, vật lí, 12 mẫu sẵn & xuất SVG
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
