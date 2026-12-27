import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import type {LoadedTexmfPackage} from '../compiler/texmfLoader';
import type {ProjectFileRecord} from '../storage/types';

export interface LatexCompletionContextData {
  files: ProjectFileRecord[];
  texmfPackages: LoadedTexmfPackage[];
}

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.svg', '.eps']);

const STATIC_COMMANDS: Completion[] = [
  // Cấu trúc tài liệu & định dạng văn bản
  snippetCompletion('\\documentclass[${1:12pt,a4paper}]{${2:article}}\n${}', {
    label: '\\documentclass',
    detail: 'Khai báo lớp tài liệu',
    type: 'keyword',
  }),
  snippetCompletion('\\section{${1:Tiêu đề mục}}\n${}', {
    label: '\\section',
    detail: 'Mục lớn (đánh số)',
    type: 'keyword',
    boost: 10,
  }),
  snippetCompletion('\\section*{${1:Tiêu đề mục}}\n${}', {
    label: '\\section*',
    detail: 'Mục lớn (không đánh số)',
    type: 'keyword',
    boost: 9,
  }),
  snippetCompletion('\\subsection{${1:Tiêu đề mục con}}\n${}', {
    label: '\\subsection',
    detail: 'Mục con',
    type: 'keyword',
    boost: 9,
  }),
  snippetCompletion('\\subsection*{${1:Tiêu đề mục con}}\n${}', {
    label: '\\subsection*',
    detail: 'Mục con (không đánh số)',
    type: 'keyword',
  }),
  snippetCompletion('\\subsubsection{${1:Tiêu đề mục nhỏ}}\n${}', {
    label: '\\subsubsection',
    detail: 'Mục cấp 3',
    type: 'keyword',
  }),
  snippetCompletion('\\chapter{${1:Tên chương}}\n${}', {
    label: '\\chapter',
    detail: 'Chương mới (report/book)',
    type: 'keyword',
  }),
  snippetCompletion('\\textbf{${1:chữ đậm}}${}', {
    label: '\\textbf',
    detail: 'In đậm (Ctrl+B)',
    type: 'function',
    boost: 8,
  }),
  snippetCompletion('\\textit{${1:chữ nghiêng}}${}', {
    label: '\\textit',
    detail: 'In nghiêng (Ctrl+I)',
    type: 'function',
    boost: 8,
  }),
  snippetCompletion('\\underline{${1:gạch chân}}${}', {
    label: '\\underline',
    detail: 'Gạch chân (Ctrl+U)',
    type: 'function',
  }),
  snippetCompletion('\\emph{${1:nhấn mạnh}}${}', {
    label: '\\emph',
    detail: 'Nhấn mạnh văn bản',
    type: 'function',
  }),
  snippetCompletion('\\textcolor{${1:ndhdam}}{${2:nội dung}}${}', {
    label: '\\textcolor',
    detail: 'Đổi màu đoạn chữ',
    type: 'function',
  }),
  snippetCompletion('\\usepackage{${1:tên-gói}}${}', {
    label: '\\usepackage',
    detail: 'Khai báo gói lệnh LaTeX',
    type: 'keyword',
  }),
  snippetCompletion('\\newcommand{\\${1:tenlenh}}[${2:1}]{${3:nội dung}}${}', {
    label: '\\newcommand',
    detail: 'Định nghĩa lệnh mới',
    type: 'keyword',
  }),
  snippetCompletion('\\renewcommand{\\${1:tenlenh}}[${2:1}]{${3:nội dung}}${}', {
    label: '\\renewcommand',
    detail: 'Định nghĩa lại lệnh có sẵn',
    type: 'keyword',
  }),
  snippetCompletion('\\input{${1:duong-dan.tex}}${}', {
    label: '\\input',
    detail: 'Nhúng tệp .tex khác',
    type: 'keyword',
    boost: 8,
  }),
  snippetCompletion('\\includegraphics[width=${1:0.7}\\textwidth]{${2:images/hinh.png}}${}', {
    label: '\\includegraphics',
    detail: 'Chèn hình ảnh',
    type: 'function',
    boost: 8,
  }),
  snippetCompletion('\\label{${1:nhan}}${}', {
    label: '\\label',
    detail: 'Đặt nhãn tham chiếu',
    type: 'function',
  }),
  snippetCompletion('\\ref{${1:nhan}}${}', {
    label: '\\ref',
    detail: 'Tham chiếu nhãn',
    type: 'function',
  }),
  snippetCompletion('\\eqref{${1:pt}}${}', {
    label: '\\eqref',
    detail: 'Tham chiếu phương trình có ngoặc',
    type: 'function',
  }),
  snippetCompletion('\\cite{${1:ma-tai-lieu}}${}', {
    label: '\\cite',
    detail: 'Trích dẫn tài liệu .bib',
    type: 'function',
  }),
  snippetCompletion('\\caption{${1:Chú thích}}${}', {
    label: '\\caption',
    detail: 'Chú thích hình/bảng',
    type: 'function',
  }),
  snippetCompletion('\\multicolumn{${1:2}}{${2:|c|}}{${3:Nội dung}}${}', {
    label: '\\multicolumn',
    detail: 'Gộp nhiều cột trong bảng',
    type: 'function',
  }),
  snippetCompletion('\\multirow{${1:2}}{${2:*}}{${3:Nội dung}}${}', {
    label: '\\multirow',
    detail: 'Gộp nhiều hàng trong bảng',
    type: 'function',
  }),
  snippetCompletion('\\vspace{${1:6pt}}${}', {
    label: '\\vspace',
    detail: 'Khoảng trống dọc',
    type: 'function',
  }),
  snippetCompletion('\\hspace{${1:1cm}}${}', {
    label: '\\hspace',
    detail: 'Khoảng trống ngang',
    type: 'function',
  }),
  {label: '\\centering', detail: 'Căn giữa hình/bảng', type: 'function'},
  {label: '\\newpage', detail: 'Ngắt sang trang mới', type: 'keyword'},
  {label: '\\clearpage', detail: 'Ngắt trang và đẩy hết hình/bảng', type: 'keyword'},

  // Gói ex_test (đề thi Vật lí / Công nghệ Việt Nam)
  snippetCompletion(
    '\\begin{ex}\n  ${1:Nội dung câu hỏi...}\n  \\choice\n  {\\True ${2:Đáp án A}}\n  {${3:Đáp án B}}\n  {${4:Đáp án C}}\n  {${5:Đáp án D}}\n  \\loigiai{\n    ${6:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
    {
      label: '\\begin{ex}',
      detail: 'Câu trắc nghiệm 4 lựa chọn',
      type: 'class',
      boost: 19,
    }
  ),
  snippetCompletion(
    '\\begin{ex}\n\\immini[thm]{${1:Nội dung câu hỏi...}\n\\haicot\n  {\\True ${2:Đáp án A}}\n  {${3:Đáp án B}}\n  {${4:Đáp án C}}\n  {${5:Đáp án D}}\n}{\n  ${6:% Chèn hình TikZ hoặc \\includegraphics tại đây}\n}\n  \\loigiai{\n    ${7:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
    {
      label: '\\begin{ex}',
      detail: 'Câu trắc nghiệm kèm hình nhỏ',
      type: 'class',
      boost: 18,
    }
  ),
  snippetCompletion(
    '\\begin{ex}\n  ${1:Nội dung câu hỏi...}\n  \\begin{center}\n    ${2:% Chèn hình TikZ hoặc \\includegraphics tại đây}\n  \\end{center}\n  \\choice\n  {\\True ${3:Đáp án A}}\n  {${4:Đáp án B}}\n  {${5:Đáp án C}}\n  {${6:Đáp án D}}\n  \\loigiai{\n    ${7:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
    {
      label: '\\begin{ex}',
      detail: 'Câu trắc nghiệm kèm hình lớn',
      type: 'class',
      boost: 17,
    }
  ),
  snippetCompletion(
    '\\begin{ex}\n  ${1:Nội dung câu hỏi đúng/sai...}\n  \\choiceTF[t]\n  {\\True ${2:Ý a)}}\n  {${3:Ý b)}}\n  {\\True ${4:Ý c)}}\n  {${5:Ý d)}}\n  \\loigiai{\n    ${6:Lời giải...}\n  }\n\\end{ex}\n${}',
    {
      label: '\\begin{ex}',
      detail: 'Câu trắc nghiệm Đúng/Sai',
      type: 'class',
      boost: 16,
    }
  ),
  snippetCompletion(
    '\\begin{ex}\n  ${1:Nội dung câu trả lời ngắn...}\n  \\shortans{${2:12,5}}\n  \\loigiai{\n    ${3:Lời giải...}\n  }\n\\end{ex}\n${}',
    {
      label: '\\begin{ex}',
      detail: 'Câu trả lời ngắn',
      type: 'class',
      boost: 15,
    }
  ),
  snippetCompletion(
    '\\begin{bt}\n  ${1:Nội dung bài tập tự luận...}\n  \\loigiai{\n    ${2:Lời giải...}\n  }\n\\end{bt}\n${}',
    {
      label: '\\begin{bt}',
      detail: 'Bài tập tự luận',
      type: 'class',
      boost: 12,
    }
  ),
  snippetCompletion(
    '\\begin{vd}\n  ${1:Nội dung ví dụ minh hoạ...}\n  \\loigiai{\n    ${2:Hướng dẫn giải...}\n  }\n\\end{vd}\n${}',
    {
      label: '\\begin{vd}',
      detail: 'Ví dụ minh hoạ',
      type: 'class',
      boost: 11,
    }
  ),
  snippetCompletion('\\choice\n{\\True ${1:Đáp án A}}\n{${2:Đáp án B}}\n{${3:Đáp án C}}\n{${4:Đáp án D}}${}', {
    label: '\\choice',
    detail: '4 phương án trắc nghiệm',
    type: 'function',
    boost: 14,
  }),
  snippetCompletion('\\choiceTF[t]\n{\\True ${1:Ý a)}}\n{${2:Ý b)}}\n{\\True ${3:Ý c)}}\n{${4:Ý d)}}${}', {
    label: '\\choiceTF[t]',
    detail: '4 mệnh đề Đúng/Sai chuẩn',
    type: 'function',
    boost: 14,
  }),
  snippetCompletion('\\shortans{${1:đáp số}}${}', {
    label: '\\shortans',
    detail: 'Đáp án trả lời ngắn',
    type: 'function',
    boost: 13,
  }),
  snippetCompletion('\\loigiai{\n  ${1:Lời giải chi tiết}\n}${}', {
    label: '\\loigiai',
    detail: 'Khối lời giải',
    type: 'function',
    boost: 13,
  }),
  {label: '\\True ', detail: 'Đánh dấu đáp án đúng', type: 'constant', boost: 14},
  {label: '\\haicot', detail: 'Xếp đáp án 2 cột', type: 'function'},
  {label: '\\motcot', detail: 'Xếp đáp án 1 cột', type: 'function'},
  {label: '\\boncot', detail: 'Xếp đáp án 4 cột', type: 'function'},
  snippetCompletion('\\immini[thm]{${1:Nội dung câu hỏi}\n}{\n  ${2:% Chèn hình TikZ hoặc \\includegraphics}\n}${}', {
    label: '\\immini[thm]',
    detail: 'Đặt chữ bên trái, hình bên phải căn đỉnh',
    type: 'function',
    boost: 14,
  }),
  snippetCompletion('\\heva{${1:pt 1} \\\\ ${2:pt 2}}${}', {
    label: '\\heva',
    detail: 'Hệ phương trình dấu ngoặc nhọn',
    type: 'function',
  }),
  snippetCompletion('\\hoac{${1:th 1} \\\\ ${2:th 2}}${}', {
    label: '\\hoac',
    detail: 'Tuyển phương trình dấu ngoặc vuông',
    type: 'function',
  }),
  snippetCompletion('\\Opensolutionfile{ans}[${1:ans/ans-main}]${}', {
    label: '\\Opensolutionfile',
    detail: 'Mở tệp ghi đáp án tự động',
    type: 'keyword',
  }),
  snippetCompletion('\\Closesolutionfile{ans}${}', {
    label: '\\Closesolutionfile',
    detail: 'Đóng tệp ghi đáp án',
    type: 'keyword',
  }),
  snippetCompletion('\\inputansbox{${1:10}}{${2:ans/ans-main}}${}', {
    label: '\\inputansbox',
    detail: 'In bảng đáp án tự động',
    type: 'function',
  }),
  snippetCompletion('\\dotlineEX{${1:4}}${}', {
    label: '\\dotlineEX',
    detail: 'Chèn dòng chấm cho học sinh viết',
    type: 'function',
  }),

  // Gói ndhtex.sty (giao diện tài liệu NDH τex)
  snippetCompletion(
    '\\ndhkhaibao{${1:SỞ GD\\&ĐT}}{${2:TRƯỜNG THPT}}{${3:ĐỀ KIỂM TRA}}{${4:VẬT LÍ 12}}{${5:50 phút}}{${6:101}}${}',
    {
      label: '\\ndhkhaibao',
      detail: 'Khai báo thông tin đầu đề (ndhtex)',
      type: 'function',
      boost: 12,
    }
  ),
  snippetCompletion('\\ndhdauthi{${1:chuan}}${}', {
    label: '\\ndhdauthi',
    detail: 'Vẽ đầu đề thi theo kiểu chọn (ndhtex)',
    type: 'function',
    boost: 11,
  }),
  snippetCompletion('\\ndhphan{${1:I}}{${2:Câu trắc nghiệm nhiều phương án lựa chọn.}}{${3:Hướng dẫn làm bài}}${}', {
    label: '\\ndhphan',
    detail: 'Tiêu đề phần I/II/III (ndhtex)',
    type: 'function',
    boost: 11,
  }),
  snippetCompletion('\\ndhtieude{${1:PHIẾU HỌC TẬP}}{${2:Tên chủ đề bài học}}${}', {
    label: '\\ndhtieude',
    detail: 'Tiêu đề chuyên đề/phiếu (ndhtex)',
    type: 'function',
    boost: 10,
  }),
  snippetCompletion('\\ndhmuc{${1:Tên mục lớn}}${}', {
    label: '\\ndhmuc',
    detail: 'Mục lớn đánh số La Mã (ndhtex)',
    type: 'function',
    boost: 10,
  }),
  snippetCompletion('\\ndhdautrang{${1:Tiêu đề trái}}{${2:Tiêu đề phải}}${}', {
    label: '\\ndhdautrang',
    detail: 'Đầu trang tài liệu giảng dạy (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhchantrang{${1:101}}${}', {
    label: '\\ndhchantrang',
    detail: 'Chân trang kèm mã đề (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhviettat{${1:THPT}}${}', {
    label: '\\ndhviettat',
    detail: 'Chữ viết tắt cho đầu đề logo (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhdong{${1:4}}${}', {
    label: '\\ndhdong',
    detail: 'Chèn n dòng chấm tự luận (ndhtex)',
    type: 'function',
    boost: 10,
  }),
  snippetCompletion('\\ndhkhungcau{${1:vien}}${}', {
    label: '\\ndhkhungcau',
    detail: 'Khung câu hỏi (vien/trai/nen/bong/gach)',
    type: 'function',
  }),
  snippetCompletion('\\ndhkhungnoi{${1:thenoi}}${}', {
    label: '\\ndhkhungnoi',
    detail: 'Khung nổi câu hỏi (huyhieu/thenoi/tab/neon)',
    type: 'function',
  }),
  snippetCompletion('\\ndhkieuphan{${1:vien}}${}', {
    label: '\\ndhkieuphan',
    detail: 'Kiểu tiêu đề phần (vien/dai/the)',
    type: 'function',
  }),
  snippetCompletion('\\ndhnhancau{${1:viendac}}${}', {
    label: '\\ndhnhancau',
    detail: 'Kiểu nhãn câu (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhnhanpa{${1:trondac}}${}', {
    label: '\\ndhnhanpa',
    detail: 'Kiểu nhãn phương án A–D (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhkieuds{${1:bangoroi}}${}', {
    label: '\\ndhkieuds',
    detail: 'Kiểu hiển thị Đúng/Sai (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhkieutln{${1:o4chuan}}${}', {
    label: '\\ndhkieutln',
    detail: 'Kiểu ô Trả lời ngắn (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhkieuloigiai{${1:nhan}}${}', {
    label: '\\ndhkieuloigiai',
    detail: 'Kiểu tiêu đề Lời giải (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhmau{${1:xanh}}${}', {
    label: '\\ndhmau',
    detail: 'Đổi bảng màu chủ đề (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\ndhmaurieng{${1:2563EB}}${}', {
    label: '\\ndhmaurieng',
    detail: 'Đặt màu chủ đề tự chọn theo mã HEX',
    type: 'function',
  }),
  snippetCompletion(
    '\\ndhbiakieu{${1:mang}}{${2:TÀI LIỆU BỒI DƯỠNG}}{${3:TÊN SÁCH}}{${4:Phụ đề}}{${5:Tác giả}}{${6:Năm học 2026 -- 2027}}${}',
    {
      label: '\\ndhbiakieu',
      detail: 'Tạo trang bìa sách (ndhtex)',
      type: 'function',
    }
  ),
  snippetCompletion('\\ndhchuong{${1:dai}}${}', {
    label: '\\ndhchuong',
    detail: 'Kiểu tiêu đề chương sách (ndhtex)',
    type: 'function',
  }),
  snippetCompletion('\\begin{ndhghinho}[${1:Ghi nhớ}]\n  ${2:Nội dung trọng tâm...}\n\\end{ndhghinho}\n${}', {
    label: '\\begin{ndhghinho}',
    detail: 'Hộp kiến thức ghi nhớ (ndhtex)',
    type: 'class',
    boost: 10,
  }),
  snippetCompletion('\\begin{ndhluuy}[${1:Lưu ý}]\n  ${2:Nội dung cần chú ý...}\n\\end{ndhluuy}\n${}', {
    label: '\\begin{ndhluuy}',
    detail: 'Hộp lưu ý (ndhtex)',
    type: 'class',
  }),
  snippetCompletion('\\begin{ndhcongthuc}[${1:Công thức}]\n  ${2:E = mc^2}\n\\end{ndhcongthuc}\n${}', {
    label: '\\begin{ndhcongthuc}',
    detail: 'Hộp công thức nổi bật (ndhtex)',
    type: 'class',
  }),
  {label: '\\ndhkhungdiem', detail: 'Khung điểm và lời phê (ndhtex)', type: 'function'},
  {label: '\\ndhhet', detail: 'Dòng HẾT đề thi (ndhtex)', type: 'function'},

  // Toán học & Vật lí
  snippetCompletion('\\frac{${1:tử}}{${2:mẫu}}${}', {
    label: '\\frac',
    detail: 'Phân số',
    type: 'function',
    boost: 12,
  }),
  snippetCompletion('\\dfrac{${1:tử}}{${2:mẫu}}${}', {
    label: '\\dfrac',
    detail: 'Phân số kích thước lớn',
    type: 'function',
    boost: 10,
  }),
  snippetCompletion('\\tfrac{${1:tử}}{${2:mẫu}}${}', {
    label: '\\tfrac',
    detail: 'Phân số nhỏ trong dòng',
    type: 'function',
  }),
  snippetCompletion('\\binom{${1:n}}{${2:k}}${}', {
    label: '\\binom',
    detail: 'Tổ hợp nhị thức',
    type: 'function',
  }),
  snippetCompletion('\\sqrt{${1:x}}${}', {
    label: '\\sqrt',
    detail: 'Căn bậc hai',
    type: 'function',
    boost: 10,
  }),
  snippetCompletion('\\sqrt[${1:n}]{${2:x}}${}', {
    label: '\\sqrt[n]',
    detail: 'Căn bậc n',
    type: 'function',
  }),
  snippetCompletion('\\vec{${1:F}}${}', {
    label: '\\vec',
    detail: 'Vectơ (1 chữ cái)',
    type: 'function',
    boost: 10,
  }),
  snippetCompletion('\\overrightarrow{${1:AB}}${}', {
    label: '\\overrightarrow',
    detail: 'Vectơ nhiều chữ cái',
    type: 'function',
  }),
  snippetCompletion('\\overline{${1:x}}${}', {
    label: '\\overline',
    detail: 'Gạch ngang trên (giá trị trung bình)',
    type: 'function',
  }),
  snippetCompletion('\\widehat{${1:ABC}}${}', {
    label: '\\widehat',
    detail: 'Kí hiệu góc',
    type: 'function',
  }),
  snippetCompletion('\\text{ ${1:m/s}}${}', {
    label: '\\text',
    detail: 'Chữ đứng / đơn vị trong công thức',
    type: 'function',
    boost: 10,
  }),
  snippetCompletion('\\mathrm{${1:d}}${}', {
    label: '\\mathrm',
    detail: 'Kí hiệu đứng (toán học)',
    type: 'function',
  }),
  snippetCompletion('\\sum_{${1:i=1}}^{${2:n}} ${3:a_i}${}', {
    label: '\\sum',
    detail: 'Tổng sigma',
    type: 'function',
  }),
  snippetCompletion('\\int_{${1:a}}^{${2:b}} ${3:f(x)}\\,\\mathrm{d}x${}', {
    label: '\\int',
    detail: 'Tích phân xác định',
    type: 'function',
  }),
  snippetCompletion('\\lim_{${1:x \\to 0}} ${2:f(x)}${}', {
    label: '\\lim',
    detail: 'Giới hạn',
    type: 'function',
  }),
  snippetCompletion('\\left( ${1:biểu thức} \\right)${}', {
    label: '\\left(',
    detail: 'Ngoặc tròn tự co giãn',
    type: 'function',
  }),
  snippetCompletion('\\left[ ${1:biểu thức} \\right]${}', {
    label: '\\left[',
    detail: 'Ngoặc vuông tự co giãn',
    type: 'function',
  }),
  snippetCompletion('\\left\\{ ${1:biểu thức} \\right\\}${}', {
    label: '\\left\\{',
    detail: 'Ngoặc nhọn tự co giãn',
    type: 'function',
  }),
  snippetCompletion('\\SI{${1:9,8}}{${2:\\meter\\per\\second\\squared}}${}', {
    label: '\\SI',
    detail: 'Giá trị kèm đơn vị (siunitx)',
    type: 'function',
  }),
  snippetCompletion('\\qty{${1:220}}{${2:\\volt}}${}', {
    label: '\\qty',
    detail: 'Giá trị kèm đơn vị siunitx v3',
    type: 'function',
  }),
  snippetCompletion('\\unit{${1:\\meter\\per\\second}}${}', {
    label: '\\unit',
    detail: 'Đơn vị vật lí (siunitx)',
    type: 'function',
  }),

  // Môi trường toán, bảng, hình, TikZ & mạch điện
  snippetCompletion('\\begin{align*}\n  ${1:a} &= ${2:b} \\\\\n  &= ${3:c}\n\\end{align*}\n${}', {
    label: '\\begin{align*}',
    detail: 'Chuỗi phương trình căn dấu =',
    type: 'class',
    boost: 11,
  }),
  snippetCompletion('\\begin{equation}\n  ${1:E = mc^2}\n  \\label{eq:${2:1}}\n\\end{equation}\n${}', {
    label: '\\begin{equation}',
    detail: 'Phương trình đánh số',
    type: 'class',
  }),
  snippetCompletion('\\begin{itemize}\n  \\item ${1:Mục 1}\n  \\item ${2:Mục 2}\n\\end{itemize}\n${}', {
    label: '\\begin{itemize}',
    detail: 'Danh sách chấm đầu dòng',
    type: 'class',
  }),
  snippetCompletion('\\begin{enumerate}\n  \\item ${1:Bước 1}\n  \\item ${2:Bước 2}\n\\end{enumerate}\n${}', {
    label: '\\begin{enumerate}',
    detail: 'Danh sách đánh số',
    type: 'class',
  }),
  snippetCompletion(
    '\\begin{tabular}{|c|c|c|}\n  \\hline\n  ${1:Cột 1} & ${2:Cột 2} & ${3:Cột 3} \\\\\n  \\hline\n  ${4:Giá trị} & ${5:Giá trị} & ${6:Giá trị} \\\\\n  \\hline\n\\end{tabular}\n${}',
    {
      label: '\\begin{tabular}',
      detail: 'Bảng kẻ khung 3 cột',
      type: 'class',
      boost: 10,
    }
  ),
  snippetCompletion(
    '\\begin{table}[H]\n  \\centering\n  \\caption{${1:Tên bảng}}\n  \\label{tab:${2:bang1}}\n  \\begin{tabular}{|c|c|c|}\n    \\hline\n    ${3:Cột 1} & ${4:Cột 2} & ${5:Cột 3} \\\\\n    \\hline\n    ${6:Giá trị} & ${7:Giá trị} & ${8:Giá trị} \\\\\n    \\hline\n  \\end{tabular}\n\\end{table}\n${}',
    {
      label: '\\begin{table}',
      detail: 'Khung bảng có chú thích',
      type: 'class',
    }
  ),
  snippetCompletion(
    '\\begin{figure}[H]\n  \\centering\n  \\includegraphics[width=${1:0.65}\\textwidth]{${2:images/hinh.png}}\n  \\caption{${3:Tên hình}}\n  \\label{fig:${4:hinh1}}\n\\end{figure}\n${}',
    {
      label: '\\begin{figure}',
      detail: 'Khung hình có chú thích',
      type: 'class',
    }
  ),
  snippetCompletion(
    '\\begin{multicols}{${1:2}}\n  ${2:Nội dung chia cột...}\n\\end{multicols}\n${}',
    {
      label: '\\begin{multicols}',
      detail: 'Chia nội dung nhiều cột',
      type: 'class',
    }
  ),
  snippetCompletion(
    '\\begin{minipage}{${1:0.48}\\linewidth}\n  ${2:Nội dung...}\n\\end{minipage}\n${}',
    {
      label: '\\begin{minipage}',
      detail: 'Khối trang con theo chiều rộng',
      type: 'class',
    }
  ),
  snippetCompletion(
    '\\begin{cases}\n  ${1:biểu thức 1} & \\text{khi } ${2:điều kiện 1} \\\\\n  ${3:biểu thức 2} & \\text{khi } ${4:điều kiện 2}\n\\end{cases}${}',
    {
      label: '\\begin{cases}',
      detail: 'Hàm nhiều nhánh',
      type: 'class',
    }
  ),
  snippetCompletion(
    '\\begin{pmatrix}\n  ${1:a} & ${2:b} \\\\\n  ${3:c} & ${4:d}\n\\end{pmatrix}${}',
    {
      label: '\\begin{pmatrix}',
      detail: 'Ma trận ngoặc tròn',
      type: 'class',
    }
  ),
  snippetCompletion(
    '\\begin{tikzpicture}[scale=${1:1}]\n  \\draw[->] (0,0) -- (3,0) node[right] {$x$};\n  \\draw[->] (0,0) -- (0,2.5) node[above] {$y$};\n  ${2:% Lệnh vẽ thêm}\n\\end{tikzpicture}\n${}',
    {
      label: '\\begin{tikzpicture}',
      detail: 'Hình vẽ TikZ cơ bản',
      type: 'class',
      boost: 11,
    }
  ),
  snippetCompletion(
    '\\begin{circuitikz}[american]\n  \\draw (0,0) to[battery1, l=$${1:E}$] (0,2.5)\n        to[R, l=$${2:R}$] (3.5,2.5)\n        to[lamp, l=$${3:\\text{Đ}}$] (3.5,0) -- (0,0);\n\\end{circuitikz}\n${}',
    {
      label: '\\begin{circuitikz}',
      detail: 'Sơ đồ mạch điện (circuitikz)',
      type: 'class',
      boost: 11,
    }
  ),
  snippetCompletion(
    '\\begin{tikzpicture}\n\\begin{axis}[\n  axis lines=middle,\n  xlabel={$${1:t\\ (\\text{s})}$},\n  ylabel={$${2:x\\ (\\text{cm})}$},\n  grid=major,\n  width=8cm, height=5cm\n]\n  \\addplot[domain=${3:0:6.28}, samples=100, thick, blue] {${4:4*cos(deg(x))}};\n\\end{axis}\n\\end{tikzpicture}\n${}',
    {
      label: '\\begin{axis}',
      detail: 'Đồ thị hàm số / dao động (pgfplots)',
      type: 'class',
      boost: 10,
    }
  ),

  // Một số kí hiệu Hi Lạp & toán tử phổ biến
  {label: '\\alpha', detail: 'α (alpha)', type: 'constant'},
  {label: '\\beta', detail: 'β (beta)', type: 'constant'},
  {label: '\\gamma', detail: 'γ (gamma)', type: 'constant'},
  {label: '\\Delta', detail: 'Δ (Delta — độ biến thiên)', type: 'constant', boost: 8},
  {label: '\\delta', detail: 'δ (delta)', type: 'constant'},
  {label: '\\varepsilon', detail: 'ε (epsilon)', type: 'constant'},
  {label: '\\lambda', detail: 'λ (bước sóng)', type: 'constant', boost: 8},
  {label: '\\mu', detail: 'μ (hệ số ma sát / micro)', type: 'constant'},
  {label: '\\pi', detail: 'π (số pi)', type: 'constant', boost: 8},
  {label: '\\rho', detail: 'ρ (khối lượng riêng / điện trở suất)', type: 'constant'},
  {label: '\\varphi', detail: 'φ (pha ban đầu)', type: 'constant', boost: 8},
  {label: '\\Phi', detail: 'Φ (từ thông)', type: 'constant'},
  {label: '\\omega', detail: 'ω (tần số góc)', type: 'constant', boost: 8},
  {label: '\\Omega', detail: 'Ω (đơn vị điện trở Ôm)', type: 'constant', boost: 8},
  {label: '\\theta', detail: 'θ (góc theta)', type: 'constant'},
  {label: '\\eta', detail: 'η (hiệu suất)', type: 'constant'},
  {label: '\\approx', detail: '≈ (xấp xỉ)', type: 'constant'},
  {label: '\\Rightarrow', detail: '⇒ (suy ra)', type: 'constant', boost: 8},
  {label: '\\Leftrightarrow', detail: '⇔ (tương đương)', type: 'constant'},
  {label: '\\cdot', detail: '· (dấu nhân chấm)', type: 'constant'},
  {label: '\\times', detail: '× (dấu nhân chéo)', type: 'constant'},
  {label: '\\pm', detail: '± (cộng trừ / sai số)', type: 'constant'},
  {label: '\\infty', detail: '∞ (vô cực)', type: 'constant'},
  {label: '\\le', detail: '≤ (nhỏ hơn hoặc bằng)', type: 'constant'},
  {label: '\\ge', detail: '≥ (lớn hơn hoặc bằng)', type: 'constant'},
  {label: '\\neq', detail: '≠ (khác)', type: 'constant'},
];

interface EnvironmentSnippetSpec {
  label: string;
  envName: string;
  detail: string;
  /** Phần mã sau `\begin{` (bắt đầu từ `tenMoiTruong}` đến hết `\end{tenMoiTruong}`) */
  beginTemplate: string;
  boost?: number;
}

const ENVIRONMENT_SNIPPETS: EnvironmentSnippetSpec[] = [
  {
    label: 'ex',
    envName: 'ex',
    detail: 'Câu trắc nghiệm 4 phương án',
    beginTemplate:
      'ex}\n  ${1:Nội dung câu hỏi...}\n  \\choice\n  {\\True ${2:Đáp án A}}\n  {${3:Đáp án B}}\n  {${4:Đáp án C}}\n  {${5:Đáp án D}}\n  \\loigiai{\n    ${6:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
    boost: 19,
  },
  {
    label: 'ex (Câu hỏi có hình)',
    envName: 'ex',
    detail: 'Câu trắc nghiệm kèm hình bên phải (\\immini[thm] + \\haicot)',
    beginTemplate:
      'ex}\n\\immini[thm]{${1:Nội dung câu hỏi...}\n\\haicot\n  {\\True ${2:Đáp án A}}\n  {${3:Đáp án B}}\n  {${4:Đáp án C}}\n  {${5:Đáp án D}}\n}{\n  ${6:% Chèn hình TikZ hoặc \\includegraphics tại đây}\n}\n  \\loigiai{\n    ${7:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
    boost: 18,
  },
  {
    label: 'ex (Câu hỏi có hình lớn)',
    envName: 'ex',
    detail: 'Câu hỏi → hình căn giữa (center) → 4 đáp án \\choice',
    beginTemplate:
      'ex}\n  ${1:Nội dung câu hỏi...}\n  \\begin{center}\n    ${2:% Chèn hình TikZ hoặc \\includegraphics tại đây}\n  \\end{center}\n  \\choice\n  {\\True ${3:Đáp án A}}\n  {${4:Đáp án B}}\n  {${5:Đáp án C}}\n  {${6:Đáp án D}}\n  \\loigiai{\n    ${7:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
    boost: 17,
  },
  {
    label: 'ex (Đúng/Sai)',
    envName: 'ex',
    detail: 'Câu Đúng/Sai 4 ý \\choiceTF[t]',
    beginTemplate:
      'ex}\n  ${1:Nội dung câu hỏi đúng/sai...}\n  \\choiceTF[t]\n  {\\True ${2:Ý a)}}\n  {${3:Ý b)}}\n  {\\True ${4:Ý c)}}\n  {${5:Ý d)}}\n  \\loigiai{\n    ${6:Lời giải...}\n  }\n\\end{ex}\n${}',
    boost: 16,
  },
  {
    label: 'ex (Trả lời ngắn)',
    envName: 'ex',
    detail: 'Câu trả lời ngắn',
    beginTemplate:
      'ex}\n  ${1:Nội dung câu trả lời ngắn...}\n  \\shortans{${2:12,5}}\n  \\loigiai{\n    ${3:Lời giải...}\n  }\n\\end{ex}\n${}',
    boost: 15,
  },
  {
    label: 'bt',
    envName: 'bt',
    detail: 'Bài tập tự luận',
    beginTemplate:
      'bt}\n  ${1:Nội dung bài tập tự luận...}\n  \\loigiai{\n    ${2:Lời giải...}\n  }\n\\end{bt}\n${}',
    boost: 12,
  },
  {
    label: 'vd',
    envName: 'vd',
    detail: 'Ví dụ minh hoạ',
    beginTemplate:
      'vd}\n  ${1:Nội dung ví dụ minh hoạ...}\n  \\loigiai{\n    ${2:Hướng dẫn giải...}\n  }\n\\end{vd}\n${}',
    boost: 11,
  },
  {
    label: 'ndhghinho',
    envName: 'ndhghinho',
    detail: 'Hộp kiến thức ghi nhớ (ndhtex)',
    beginTemplate: 'ndhghinho}[${1:Ghi nhớ}]\n  ${2:Nội dung trọng tâm...}\n\\end{ndhghinho}\n${}',
    boost: 10,
  },
  {
    label: 'ndhluuy',
    envName: 'ndhluuy',
    detail: 'Hộp lưu ý (ndhtex)',
    beginTemplate: 'ndhluuy}[${1:Lưu ý}]\n  ${2:Nội dung cần chú ý...}\n\\end{ndhluuy}\n${}',
  },
  {
    label: 'ndhcongthuc',
    envName: 'ndhcongthuc',
    detail: 'Hộp công thức nổi bật (ndhtex)',
    beginTemplate: 'ndhcongthuc}[${1:Công thức}]\n  ${2:E = mc^2}\n\\end{ndhcongthuc}\n${}',
  },
  {
    label: 'tikzpicture',
    envName: 'tikzpicture',
    detail: 'Hình vẽ TikZ',
    beginTemplate:
      'tikzpicture}[scale=${1:1}]\n  \\draw[->] (0,0) -- (3,0) node[right] {$x$};\n  \\draw[->] (0,0) -- (0,2.5) node[above] {$y$};\n  ${2:% Lệnh vẽ thêm}\n\\end{tikzpicture}\n${}',
    boost: 10,
  },
  {
    label: 'circuitikz',
    envName: 'circuitikz',
    detail: 'Sơ đồ mạch điện',
    beginTemplate:
      'circuitikz}[american]\n  \\draw (0,0) to[battery1, l=$${1:E}$] (0,2.5)\n        to[R, l=$${2:R}$] (3.5,2.5)\n        to[lamp, l=$${3:\\text{Đ}}$] (3.5,0) -- (0,0);\n\\end{circuitikz}\n${}',
    boost: 10,
  },
  {
    label: 'axis',
    envName: 'axis',
    detail: 'Hệ trục đồ thị (pgfplots)',
    beginTemplate:
      'axis}[\n  axis lines=middle,\n  xlabel={$${1:t\\ (\\text{s})}$},\n  ylabel={$${2:x\\ (\\text{cm})}$},\n  grid=major,\n  width=8cm, height=5cm\n]\n  \\addplot[domain=${3:0:6.28}, samples=100, thick, blue] {${4:4*cos(deg(x))}};\n\\end{axis}\n${}',
  },
  {
    label: 'align*',
    envName: 'align*',
    detail: 'Căn lề công thức (không đánh số)',
    beginTemplate: 'align*}\n  ${1:a} &= ${2:b} \\\\\n  &= ${3:c}\n\\end{align*}\n${}',
    boost: 10,
  },
  {
    label: 'align',
    envName: 'align',
    detail: 'Căn lề công thức (đánh số)',
    beginTemplate: 'align}\n  ${1:a} &= ${2:b} \\\\\n  &= ${3:c}\n\\end{align}\n${}',
  },
  {
    label: 'equation',
    envName: 'equation',
    detail: 'Phương trình (đánh số)',
    beginTemplate: 'equation}\n  ${1:E = mc^2}\n  \\label{eq:${2:1}}\n\\end{equation}\n${}',
  },
  {
    label: 'equation*',
    envName: 'equation*',
    detail: 'Phương trình (không đánh số)',
    beginTemplate: 'equation*}\n  ${1:E = mc^2}\n\\end{equation*}\n${}',
  },
  {
    label: 'tabular',
    envName: 'tabular',
    detail: 'Bảng dữ liệu kẻ khung',
    beginTemplate:
      'tabular}{|c|c|c|}\n  \\hline\n  ${1:Cột 1} & ${2:Cột 2} & ${3:Cột 3} \\\\\n  \\hline\n  ${4:Giá trị} & ${5:Giá trị} & ${6:Giá trị} \\\\\n  \\hline\n\\end{tabular}\n${}',
    boost: 10,
  },
  {
    label: 'table',
    envName: 'table',
    detail: 'Khung bảng có chú thích',
    beginTemplate:
      'table}[H]\n  \\centering\n  \\caption{${1:Tên bảng}}\n  \\label{tab:${2:bang1}}\n  \\begin{tabular}{|c|c|c|}\n    \\hline\n    ${3:Cột 1} & ${4:Cột 2} & ${5:Cột 3} \\\\\n    \\hline\n    ${6:Giá trị} & ${7:Giá trị} & ${8:Giá trị} \\\\\n    \\hline\n  \\end{tabular}\n\\end{table}\n${}',
  },
  {
    label: 'figure',
    envName: 'figure',
    detail: 'Khung hình có chú thích',
    beginTemplate:
      'figure}[H]\n  \\centering\n  \\includegraphics[width=${1:0.65}\\textwidth]{${2:images/hinh.png}}\n  \\caption{${3:Tên hình}}\n  \\label{fig:${4:hinh1}}\n\\end{figure}\n${}',
  },
  {
    label: 'itemize',
    envName: 'itemize',
    detail: 'Danh sách chấm đầu dòng',
    beginTemplate: 'itemize}\n  \\item ${1:Mục 1}\n  \\item ${2:Mục 2}\n\\end{itemize}\n${}',
  },
  {
    label: 'enumerate',
    envName: 'enumerate',
    detail: 'Danh sách đánh số',
    beginTemplate: 'enumerate}\n  \\item ${1:Bước 1}\n  \\item ${2:Bước 2}\n\\end{enumerate}\n${}',
  },
  {
    label: 'center',
    envName: 'center',
    detail: 'Căn giữa khối nội dung',
    beginTemplate: 'center}\n  ${1:Nội dung căn giữa}\n\\end{center}\n${}',
  },
  {
    label: 'minipage',
    envName: 'minipage',
    detail: 'Khối trang con theo chiều rộng',
    beginTemplate: 'minipage}{${1:0.48}\\linewidth}\n  ${2:Nội dung...}\n\\end{minipage}\n${}',
  },
  {
    label: 'multicols',
    envName: 'multicols',
    detail: 'Chia nhiều cột',
    beginTemplate: 'multicols}{${1:2}}\n  ${2:Nội dung chia cột...}\n\\end{multicols}\n${}',
  },
  {
    label: 'cases',
    envName: 'cases',
    detail: 'Hàm nhiều nhánh',
    beginTemplate:
      'cases}\n  ${1:biểu thức 1} & \\text{khi } ${2:điều kiện 1} \\\\\n  ${3:biểu thức 2} & \\text{khi } ${4:điều kiện 2}\n\\end{cases}${}',
  },
  {
    label: 'pmatrix',
    envName: 'pmatrix',
    detail: 'Ma trận ngoặc tròn',
    beginTemplate: 'pmatrix}\n  ${1:a} & ${2:b} \\\\\n  ${3:c} & ${4:d}\n\\end{pmatrix}${}',
  },
  {
    label: 'bmatrix',
    envName: 'bmatrix',
    detail: 'Ma trận ngoặc vuông',
    beginTemplate: 'bmatrix}\n  ${1:a} & ${2:b} \\\\\n  ${3:c} & ${4:d}\n\\end{bmatrix}${}',
  },
  {
    label: 'document',
    envName: 'document',
    detail: 'Thân tài liệu LaTeX',
    beginTemplate: 'document}\n${1:Nội dung tài liệu...}\n\\end{document}\n${}',
  },
];

function collectProjectLabels(files: ProjectFileRecord[]): Array<{label: string; file: string}> {
  const results: Array<{label: string; file: string}> = [];
  const seen = new Set<string>();
  const regex = /\\label\{([^}\s]+)\}/g;

  for (const f of files) {
    if (f.kind !== 'file' || f.isBinary || !f.content) continue;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(f.content)) !== null) {
      const key = m[1];
      if (!seen.has(key)) {
        seen.add(key);
        results.push({label: key, file: f.path});
      }
    }
  }
  return results;
}

function collectBibEntries(files: ProjectFileRecord[]): Array<{key: string; title: string}> {
  const results: Array<{key: string; title: string}> = [];
  const seen = new Set<string>();
  const entryRegex = /@\w+\s*\{\s*([^,\s]+)\s*,([\s\S]*?)(?=\n@|\s*$)/g;

  for (const f of files) {
    if (f.kind !== 'file' || f.isBinary || !f.content || !f.path.toLowerCase().endsWith('.bib')) {
      continue;
    }
    let m: RegExpExecArray | null;
    while ((m = entryRegex.exec(f.content)) !== null) {
      const key = m[1];
      if (seen.has(key)) continue;
      seen.add(key);
      const titleMatch = /title\s*=\s*[\{"]([^\}"]+)[\}"]/i.exec(m[2]);
      results.push({key, title: titleMatch ? titleMatch[1].trim() : f.path});
    }
  }
  return results;
}

/**
 * Quét lệnh và số tham số từ các tệp .sty/.cls trong dự án và public/texmf
 * để khi bấm Tab cũng tự động sinh đủ cặp ngoặc `{...}` và điểm dừng điền giá trị.
 */
function buildDynamicStyCompletions(
  files: ProjectFileRecord[],
  texmfPackages: LoadedTexmfPackage[],
  existingLabels: Set<string>
): Completion[] {
  const result: Completion[] = [];
  const argCounts = new Map<string, {args: number; source: string}>();

  const scanContent = (content: string, source: string) => {
    const cmdDefRe =
      /\\(?:(?:re)?newcommand\*?|DeclareRobustCommand\*?|providecommand\*?)\s*\{\s*(\\[A-Za-z]+)\s*\}(?:\s*\[(\d+)\])?/g;
    let m: RegExpExecArray | null;
    while ((m = cmdDefRe.exec(content)) !== null) {
      const label = m[1];
      if (existingLabels.has(label) || label.includes('@')) continue;
      const args = m[2] ? Math.min(6, Math.max(0, Number(m[2]))) : 0;
      if (!argCounts.has(label)) {
        argCounts.set(label, {args, source});
      }
    }
  };

  for (const f of files) {
    if (
      f.kind === 'file' &&
      !f.isBinary &&
      f.content &&
      (f.path.toLowerCase().endsWith('.sty') || f.path.toLowerCase().endsWith('.cls'))
    ) {
      scanContent(f.content, f.path);
    }
  }

  for (const pkg of texmfPackages) {
    if (pkg.content) {
      scanContent(pkg.content, pkg.filename);
    }
    for (const cmd of pkg.detectedCommands) {
      const label = cmd.startsWith('\\') ? cmd : `\\${cmd}`;
      if (existingLabels.has(label) || argCounts.has(label) || label.includes('@')) continue;
      argCounts.set(label, {args: 0, source: pkg.filename});
    }
  }

  for (const [label, info] of argCounts.entries()) {
    existingLabels.add(label);
    if (info.args > 0) {
      const placeholders = Array.from(
        {length: info.args},
        (_, i) => `{$\{${i + 1}:tham số ${i + 1}\}}`
      ).join('');
      result.push(
        snippetCompletion(`${label}${placeholders}\${}`, {
          label,
          detail: `${info.args} tham số · ${info.source}`,
          type: 'function',
        })
      );
    } else {
      result.push({
        label,
        detail: `Lệnh từ ${info.source}`,
        type: 'function',
      });
    }
  }

  return result;
}

export function createLatexCompletionSource(
  getContextData: () => LatexCompletionContextData
) {
  return (context: CompletionContext): CompletionResult | null => {
    const lineBefore = context.state.doc.lineAt(context.pos).text.slice(
      0,
      context.pos - context.state.doc.lineAt(context.pos).from
    );
    const {files, texmfPackages} = getContextData();
    const nextChar = context.state.doc.sliceString(context.pos, context.pos + 1);

    // 1. Gợi ý tên môi trường bên trong \begin{...} hoặc \end{...}
    const envMatch = /\\(begin|end)\{([A-Za-z*]*)$/.exec(lineBefore);
    if (envMatch) {
      const isBegin = envMatch[1] === 'begin';
      const partial = envMatch[2];
      const from = context.pos - partial.length;
      // Nếu closeBrackets đã tự chèn sẵn dấu `}` ngay sau con trỏ thì thay thế cả dấu `}` đó để tránh `}}`
      const to = nextChar === '}' ? context.pos + 1 : context.pos;

      if (isBegin) {
        return {
          from,
          to,
          options: ENVIRONMENT_SNIPPETS.map((env) =>
            snippetCompletion(env.beginTemplate, {
              label: env.label,
              detail: env.detail,
              type: 'class',
              boost: env.boost,
            })
          ),
        };
      }

      const seenEndNames = new Set<string>();
      const endOptions: Completion[] = [];
      for (const env of ENVIRONMENT_SNIPPETS) {
        if (seenEndNames.has(env.envName)) continue;
        seenEndNames.add(env.envName);
        endOptions.push({
          label: env.envName,
          detail: env.detail,
          type: 'class',
          apply: `${env.envName}}`,
        });
      }
      return {
        from,
        to,
        options: endOptions,
      };
    }

    // 2. Gợi ý nhãn động trong \ref{...}, \eqref{...}, \pageref{...}
    const refMatch = /\\(?:eq|page)?ref\{([^}\s]*)$/.exec(lineBefore);
    if (refMatch) {
      const partial = refMatch[1];
      const labels = collectProjectLabels(files);
      if (labels.length > 0) {
        return {
          from: context.pos - partial.length,
          options: labels.map((item) => ({
            label: item.label,
            detail: item.file,
            type: 'variable',
          })),
        };
      }
    }

    // 3. Gợi ý khoá trích dẫn động trong \cite{...}
    const citeMatch = /\\cite(?:\[[^\]]*\])?\{([^}]*)$/.exec(lineBefore);
    if (citeMatch) {
      const lastSegment = citeMatch[1].split(',').pop()?.trimStart() ?? '';
      const entries = collectBibEntries(files);
      if (entries.length > 0) {
        return {
          from: context.pos - lastSegment.length,
          options: entries.map((entry) => ({
            label: entry.key,
            detail: entry.title,
            type: 'variable',
          })),
        };
      }
    }

    // 4. Gợi ý tệp .tex trong \input{...} hoặc \include{...}
    const inputMatch = /\\(?:input|include)\{([^}\s]*)$/.exec(lineBefore);
    if (inputMatch) {
      const partial = inputMatch[1];
      const texFiles = files.filter(
        (f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex')
      );
      if (texFiles.length > 0) {
        return {
          from: context.pos - partial.length,
          options: texFiles.map((f) => ({
            label: f.path,
            detail: 'Tệp .tex trong dự án',
            type: 'text',
          })),
        };
      }
    }

    // 5. Gợi ý hình ảnh trong \includegraphics[...]{...}
    const imgMatch = /\\includegraphics(?:\[[^\]]*\])?\{([^}\s]*)$/.exec(lineBefore);
    if (imgMatch) {
      const partial = imgMatch[1];
      const imgFiles = files.filter((f) => {
        if (f.kind !== 'file') return false;
        const dot = f.path.lastIndexOf('.');
        if (dot === -1) return false;
        return IMAGE_EXTENSIONS.has(f.path.slice(dot).toLowerCase());
      });
      if (imgFiles.length > 0) {
        return {
          from: context.pos - partial.length,
          options: imgFiles.map((f) => ({
            label: f.path,
            detail: 'Hình ảnh trong dự án',
            type: 'text',
          })),
        };
      }
    }

    // 6. Gợi ý lệnh LaTeX bắt đầu bằng dấu \
    const cmdMatch = context.matchBefore(/\\[A-Za-z@*]*$/);
    if (!cmdMatch) return null;
    if (cmdMatch.from === cmdMatch.to && !context.explicit) return null;

    const existingLabels = new Set(STATIC_COMMANDS.map((c) => c.label));
    const dynamicFromSty = buildDynamicStyCompletions(files, texmfPackages, existingLabels);

    return {
      from: cmdMatch.from,
      options: [...STATIC_COMMANDS, ...dynamicFromSty],
      validFor: /^\\[A-Za-z@*]*$/,
    };
  };
}
