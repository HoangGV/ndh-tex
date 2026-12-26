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
  // Cấu trúc tài liệu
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
  snippetCompletion('\\usepackage{${1:tên-gói}}${}', {
    label: '\\usepackage',
    detail: 'Khai báo gói lệnh LaTeX',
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
  {label: '\\centering', detail: 'Căn giữa hình/bảng', type: 'function'},
  {label: '\\newpage', detail: 'Ngắt sang trang mới', type: 'keyword'},
  {label: '\\vspace{${1:6pt}}', detail: 'Khoảng trống dọc', type: 'function'},
  {label: '\\hspace{${1:1cm}}', detail: 'Khoảng trống ngang', type: 'function'},

  // Gói ex_test (đề thi Vật lí / Công nghệ Việt Nam)
  snippetCompletion(
    '\\begin{ex}\n  ${1:Nội dung câu hỏi...}\n  \\choice\n  {\\True ${2:Đáp án A}}\n  {${3:Đáp án B}}\n  {${4:Đáp án C}}\n  {${5:Đáp án D}}\n  \\loigiai{\n    ${6:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
    {
      label: '\\begin{ex}',
      detail: 'Câu trắc nghiệm 4 lựa chọn (ex_test)',
      type: 'class',
      boost: 15,
    }
  ),
  snippetCompletion(
    '\\begin{ex}\n  ${1:Nội dung câu hỏi đúng/sai...}\n  \\choiceTF\n  {\\True ${2:Ý a)}}\n  {${3:Ý b)}}\n  {\\True ${4:Ý c)}}\n  {${5:Ý d)}}\n  \\loigiai{\n    ${6:Lời giải...}\n  }\n\\end{ex}\n${}',
    {
      label: '\\begin{ex} (Đúng/Sai)',
      detail: 'Câu trắc nghiệm Đúng/Sai 4 ý (ex_test)',
      type: 'class',
      boost: 14,
    }
  ),
  snippetCompletion(
    '\\begin{ex}\n  ${1:Nội dung câu trả lời ngắn...}\n  \\shortans{${2:12,5}}\n  \\loigiai{\n    ${3:Lời giải...}\n  }\n\\end{ex}\n${}',
    {
      label: '\\begin{ex} (Trả lời ngắn)',
      detail: 'Câu trả lời ngắn (ex_test)',
      type: 'class',
      boost: 13,
    }
  ),
  snippetCompletion(
    '\\begin{bt}\n  ${1:Nội dung bài tập tự luận...}\n  \\loigiai{\n    ${2:Lời giải...}\n  }\n\\end{bt}\n${}',
    {
      label: '\\begin{bt}',
      detail: 'Bài tập tự luận (ex_test)',
      type: 'class',
      boost: 12,
    }
  ),
  snippetCompletion('\\choice\n{\\True ${1:A}}\n{${2:B}}\n{${3:C}}\n{${4:D}}${}', {
    label: '\\choice',
    detail: '4 phương án trắc nghiệm (ex_test)',
    type: 'function',
    boost: 14,
  }),
  snippetCompletion('\\choiceTF\n{\\True ${1:a}}\n{${2:b}}\n{${3:c}}\n{${4:d}}${}', {
    label: '\\choiceTF',
    detail: '4 mệnh đề Đúng/Sai (ex_test)',
    type: 'function',
    boost: 13,
  }),
  snippetCompletion('\\shortans{${1:đáp số}}${}', {
    label: '\\shortans',
    detail: 'Đáp án trả lời ngắn (ex_test)',
    type: 'function',
    boost: 13,
  }),
  snippetCompletion('\\loigiai{\n  ${1:Lời giải chi tiết}\n}${}', {
    label: '\\loigiai',
    detail: 'Khối lời giải (ex_test)',
    type: 'function',
    boost: 13,
  }),
  {label: '\\True ', detail: 'Đánh dấu đáp án đúng (ex_test)', type: 'constant', boost: 14},
  {label: '\\haicot', detail: 'Xếp đáp án 2 cột (ex_test)', type: 'function'},
  {label: '\\motcot', detail: 'Xếp đáp án 1 cột (ex_test)', type: 'function'},
  {label: '\\boncot', detail: 'Xếp đáp án 4 cột (ex_test)', type: 'function'},
  snippetCompletion('\\immini{\n  ${1:Nội dung câu hỏi}\n}{\n  ${2:Hình vẽ TikZ/ảnh}\n}${}', {
    label: '\\immini',
    detail: 'Đặt chữ bên trái, hình bên phải (ex_test)',
    type: 'function',
    boost: 11,
  }),
  snippetCompletion('\\heva{${1:pt 1} \\\\ ${2:pt 2}}${}', {
    label: '\\heva',
    detail: 'Hệ phương trình dấu ngoặc nhọn (ex_test)',
    type: 'function',
  }),
  snippetCompletion('\\hoac{${1:th 1} \\\\ ${2:th 2}}${}', {
    label: '\\hoac',
    detail: 'Tuyển phương trình dấu ngoặc vuông (ex_test)',
    type: 'function',
  }),
  snippetCompletion('\\Opensolutionfile{ans}[${1:ans/ans-main}]${}', {
    label: '\\Opensolutionfile',
    detail: 'Mở tệp ghi đáp án tự động (ex_test)',
    type: 'keyword',
  }),
  snippetCompletion('\\Closesolutionfile{ans}${}', {
    label: '\\Closesolutionfile',
    detail: 'Đóng tệp ghi đáp án (ex_test)',
    type: 'keyword',
  }),
  snippetCompletion('\\inputansbox{${1:10}}{${2:ans/ans-main}}${}', {
    label: '\\inputansbox',
    detail: 'In bảng đáp án tự động (ex_test)',
    type: 'function',
  }),
  snippetCompletion('\\dotlineEX{${1:4}}${}', {
    label: '\\dotlineEX',
    detail: 'Chèn dòng chấm cho học sinh viết (ex_test)',
    type: 'function',
  }),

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
  snippetCompletion('\\sum_{${1:i=1}}^{${2:n}} ${}', {
    label: '\\sum',
    detail: 'Tổng sigma',
    type: 'function',
  }),
  snippetCompletion('\\int_{${1:a}}^{${2:b}} ${3:f(x)}\\,\\mathrm{d}x${}', {
    label: '\\int',
    detail: 'Tích phân xác định',
    type: 'function',
  }),
  snippetCompletion('\\lim_{${1:x \\to 0}} ${}', {
    label: '\\lim',
    detail: 'Giới hạn',
    type: 'function',
  }),
  snippetCompletion('\\left( ${1:} \\right)${}', {
    label: '\\left(',
    detail: 'Ngoặc tròn tự co giãn',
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
    '\\begin{figure}[H]\n  \\centering\n  \\includegraphics[width=${1:0.65}\\textwidth]{${2:images/hinh.png}}\n  \\caption{${3:Tên hình}}\n  \\label{fig:${4:hinh1}}\n\\end{figure}\n${}',
    {
      label: '\\begin{figure}',
      detail: 'Khung hình có chú thích',
      type: 'class',
    }
  ),
  snippetCompletion(
    '\\begin{tikzpicture}[scale=${1:1}]\n  \\draw[->] (0,0) -- (3,0) node[right] {$x$};\n  \\draw[->] (0,0) -- (0,2.5) node[above] {$y$};\n  ${2:}\n\\end{tikzpicture}\n${}',
    {
      label: '\\begin{tikzpicture}',
      detail: 'Hình vẽ TikZ cơ bản',
      type: 'class',
      boost: 11,
    }
  ),
  snippetCompletion(
    '\\begin{circuitikz}[american]\n  \\draw (0,0) to[battery1, l=$E$] (0,2.5)\n        to[R, l=$R$] (3.5,2.5)\n        to[lamp, l=$\\text{Đ}$] (3.5,0) -- (0,0);\n\\end{circuitikz}\n${}',
    {
      label: '\\begin{circuitikz}',
      detail: 'Sơ đồ mạch điện (circuitikz)',
      type: 'class',
      boost: 11,
    }
  ),
  snippetCompletion(
    '\\begin{tikzpicture}\n\\begin{axis}[\n  axis lines=middle,\n  xlabel={$t\\ (\\text{s})$},\n  ylabel={$x\\ (\\text{cm})$},\n  grid=major,\n  width=8cm, height=5cm\n]\n  \\addplot[domain=0:6.28, samples=100, thick, blue] {4*cos(deg(x))};\n\\end{axis}\n\\end{tikzpicture}\n${}',
    {
      label: '\\begin{axis}',
      detail: 'Đồ thị hàm số / dao động (pgfplots)',
      type: 'class',
      boost: 10,
    }
  ),

  // Một số kí hiệu Hi Lạp phổ biến nhất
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

const ENVIRONMENTS: Array<{name: string; detail: string}> = [
  {name: 'ex', detail: 'Câu hỏi trắc nghiệm / ngắn (ex_test)'},
  {name: 'bt', detail: 'Bài tập tự luận (ex_test)'},
  {name: 'vd', detail: 'Ví dụ minh hoạ (ex_test)'},
  {name: 'tikzpicture', detail: 'Hình vẽ TikZ'},
  {name: 'circuitikz', detail: 'Sơ đồ mạch điện'},
  {name: 'axis', detail: 'Hệ trục đồ thị (pgfplots)'},
  {name: 'align*', detail: 'Căn lề công thức (không đánh số)'},
  {name: 'align', detail: 'Căn lề công thức (đánh số)'},
  {name: 'equation', detail: 'Phương trình (đánh số)'},
  {name: 'equation*', detail: 'Phương trình (không đánh số)'},
  {name: 'tabular', detail: 'Bảng dữ liệu'},
  {name: 'table', detail: 'Khung bảng có chú thích'},
  {name: 'figure', detail: 'Khung hình có chú thích'},
  {name: 'itemize', detail: 'Danh sách chấm đầu dòng'},
  {name: 'enumerate', detail: 'Danh sách đánh số'},
  {name: 'center', detail: 'Căn giữa khối nội dung'},
  {name: 'minipage', detail: 'Khối trang con theo chiều rộng'},
  {name: 'multicols', detail: 'Chia nhiều cột'},
  {name: 'cases', detail: 'Hàm nhiều nhánh'},
  {name: 'pmatrix', detail: 'Ma trận ngoặc tròn'},
  {name: 'document', detail: 'Thân tài liệu LaTeX'},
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

export function createLatexCompletionSource(
  getContextData: () => LatexCompletionContextData
) {
  return (context: CompletionContext): CompletionResult | null => {
    const lineBefore = context.state.doc.lineAt(context.pos).text.slice(
      0,
      context.pos - context.state.doc.lineAt(context.pos).from
    );
    const {files, texmfPackages} = getContextData();

    // 1. Gợi ý tên môi trường bên trong \begin{...} hoặc \end{...}
    const envMatch = /\\(begin|end)\{([A-Za-z*]*)$/.exec(lineBefore);
    if (envMatch) {
      const isBegin = envMatch[1] === 'begin';
      const partial = envMatch[2];
      const from = context.pos - partial.length;
      return {
        from,
        options: ENVIRONMENTS.map((env) =>
          isBegin
            ? snippetCompletion(`${env.name}}\n  \${1:}\n\\end{${env.name}}`, {
                label: env.name,
                detail: env.detail,
                type: 'class',
              })
            : {
                label: env.name,
                detail: env.detail,
                type: 'class',
              }
        ),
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
    const dynamicFromTexmf: Completion[] = [];
    for (const pkg of texmfPackages) {
      for (const cmd of pkg.detectedCommands) {
        const label = cmd.startsWith('\\') ? cmd : `\\${cmd}`;
        if (existingLabels.has(label)) continue;
        existingLabels.add(label);
        dynamicFromTexmf.push({
          label,
          detail: `Lệnh từ ${pkg.filename}`,
          type: 'function',
        });
      }
    }

    return {
      from: cmdMatch.from,
      options: [...STATIC_COMMANDS, ...dynamicFromTexmf],
      validFor: /^\\[A-Za-z@*]*$/,
    };
  };
}
