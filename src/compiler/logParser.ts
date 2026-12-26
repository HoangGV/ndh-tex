import type {ParsedLogIssue} from './types';

function extractUndefinedCommand(contextLines: string[]): string | null {
  for (let i = 1; i < contextLines.length; i++) {
    const ln = contextLines[i];
    const match = /^l\.\d+\s+.*(\\[A-Za-z@]+|\\.)$/.exec(ln.trimEnd());
    if (match) return match[1];
    const cmdMatch = /(\\?[A-Za-z@]+)\s*$/.exec(ln.trimEnd());
    if (ln.startsWith('l.') && cmdMatch && cmdMatch[1].startsWith('\\')) {
      return cmdMatch[1];
    }
  }
  return null;
}

function explainErrorInVietnamese(
  rawMessage: string,
  contextLines: string[]
): {title: string; explanation: string} {
  const msg = rawMessage.trim();

  const missingFile = /File [`']([^`']+)[`'] not found/i.exec(msg);
  if (missingFile) {
    const filename = missingFile[1];
    if (filename.includes('ex_test')) {
      return {
        title: `Thiếu gói ${filename}`,
        explanation:
          'Không tìm thấy tệp ex_test.sty trong public/texmf/. Hãy kiểm tra lại thư mục public/texmf/ hoặc mở tab «Giao diện» để nạp tệp ex_test.sty từ máy tính.',
      };
    }
    if (filename === 'vietnam.sty' || filename === 'vntex.sty') {
      return {
        title: `Gói ${filename} chưa có trong gói mặc định BusyTeX`,
        explanation:
          'Bộ gói tĩnh TeX Live của BusyTeX không đóng gói sẵn vntex cho pdfLaTeX. Hãy chuyển sang trình biên dịch XeLaTeX (dùng fontspec + texgyretermes có sẵn tiếng Việt) hoặc cấu hình VITE_TEX_REMOTE_URL.',
      };
    }
    if (filename === 'fontawesome.sty') {
      return {
        title: 'Thiếu gói fontawesome cũ',
        explanation:
          'TeX Live 2026 trên BusyTeX dùng fontawesome5. Hãy thêm \\usepackage{fontawesome5} trước \\usepackage{ex_test}.',
      };
    }
    return {
      title: `Không tìm thấy tệp «${filename}»`,
      explanation: `Hệ thống không tìm thấy tệp "${filename}". Hãy kiểm tra lại chính tả tên gói \\usepackage, đường dẫn \\input hoặc tên tệp ảnh trong dự án.`,
    };
  }

  if (/Undefined control sequence/i.test(msg)) {
    const cmd = extractUndefinedCommand(contextLines);
    return {
      title: cmd ? `Lệnh ${cmd} chưa được định nghĩa` : 'Lệnh LaTeX chưa được định nghĩa',
      explanation: cmd
        ? `Lệnh «${cmd}» viết sai chính tả hoặc thiếu gói lệnh (\\usepackage{...}) cung cấp lệnh này ở phần đầu tài liệu.`
        : 'Có lệnh viết sai chính tả hoặc thiếu gói lệnh (\\usepackage{...}) tương ứng ở phần đầu tài liệu.',
    };
  }

  if (/Missing \$ inserted/i.test(msg)) {
    return {
      title: 'Thiếu dấu $ cho công thức toán',
      explanation:
        'Kí hiệu toán học (như _, ^, \\frac, \\alpha...) đang nằm ngoài môi trường toán. Hãy bọc trong $...$ hoặc \\[...\\], hoặc viết \\_ nếu muốn in dấu gạch dưới.',
    };
  }

  if (/Missing \\begin\{document\}/i.test(msg)) {
    return {
      title: 'Thiếu lệnh \\begin{document}',
      explanation:
        'Có văn bản hoặc nội dung xuất hiện trước \\begin{document} (phần khai báo đầu tài liệu). Hãy chuyển nội dung đó vào sau \\begin{document}.',
    };
  }

  if (/Double superscript/i.test(msg)) {
    return {
      title: 'Lặp chỉ số trên (^)',
      explanation:
        'Một biểu thức có hai dấu ^ liên tiếp (ví dụ x^2^3). Hãy dùng ngoặc nhọn để nhóm rõ ràng, ví dụ {x^2}^3 hoặc x^{2^3}.',
    };
  }

  if (/Double subscript/i.test(msg)) {
    return {
      title: 'Lặp chỉ số dưới (_)',
      explanation:
        'Một biểu thức có hai dấu _ liên tiếp (ví dụ x_1_2). Hãy nhóm bằng ngoặc nhọn, ví dụ x_{12} hoặc {x_1}_2.',
    };
  }

  if (/Misplaced alignment tab character &/i.test(msg)) {
    return {
      title: 'Dấu & đặt sai vị trí',
      explanation:
        'Dấu & chỉ dùng để ngăn cột trong bảng (tabular) hoặc căn lề (align). Nếu muốn in kí tự «&» trong văn bản, hãy viết \\&.',
    };
  }

  if (/Extra alignment tab has been changed to \\cr/i.test(msg)) {
    return {
      title: 'Số cột trong bảng vượt quá khai báo',
      explanation:
        'Dòng hiện tại có nhiều dấu & hơn số cột đã khai báo ở \\begin{tabular}{...}. Hãy kiểm tra lại số lượng cột hoặc thêm \\\\ để xuống dòng.',
    };
  }

  if (/Missing number, treated as zero|Illegal unit of measure/i.test(msg)) {
    return {
      title: 'Thiếu giá trị số hoặc sai đơn vị đo',
      explanation:
        'Lệnh yêu cầu một con số hoặc đơn vị kích thước hợp lệ (cm, mm, pt, em, \\textwidth...) nhưng lại gặp kí tự khác.',
    };
  }

  if (/Environment ([^\s]+) undefined/i.test(msg)) {
    const envName = /Environment ([^\s]+) undefined/i.exec(msg)?.[1] ?? '';
    return {
      title: `Môi trường «${envName}» chưa được khai báo`,
      explanation: `Môi trường \\begin{${envName}} không tồn tại hoặc thiếu gói lệnh chứa nó (ví dụ: ex_test cho ex/bt, amsmath cho align, tikz cho tikzpicture).`,
    };
  }

  if (/ended by \\end\{([^}]+)\}/i.test(msg)) {
    const envName = /ended by \\end\{([^}]+)\}/i.exec(msg)?.[1] ?? '';
    return {
      title: `Đóng sai môi trường \\end{${envName}}`,
      explanation:
        'Tên môi trường ở \\begin{...} và \\end{...} không khớp nhau, hoặc thiếu một cặp đóng/mở môi trường ở phía trên.',
    };
  }

  if (/Too many \}'s|Extra \}|Missing \} inserted|Runaway argument|Paragraph ended before/i.test(msg)) {
    return {
      title: 'Thiếu hoặc thừa dấu ngoặc nhọn { }',
      explanation:
        'Kiểm tra lại các cặp dấu ngoặc nhọn { và } quanh dòng báo lỗi — có thể một lệnh như \\frac, \\loigiai hoặc \\choice chưa đóng đủ ngoặc.',
    };
  }

  if (/Display math should end with \$\$/i.test(msg)) {
    return {
      title: 'Sai dấu đóng công thức toán',
      explanation: 'Công thức toán đang mở và đóng không khớp kiểu ($ với $, \\[ với \\]).',
    };
  }

  if (/Emergency stop|Fatal error occurred/i.test(msg)) {
    return {
      title: 'Biên dịch dừng khẩn cấp',
      explanation:
        'Quá trình biên dịch gặp lỗi nghiêm trọng phía trước nên không thể tạo tệp PDF. Hãy bấm vào lỗi đầu tiên trong danh sách để sửa.',
    };
  }

  if (/Package fontspec Error:/i.test(msg)) {
    return {
      title: 'Lỗi nạp phông chữ (fontspec)',
      explanation:
        'Không tìm thấy tên phông chữ khai báo trong \\setmainfont. Trên BusyTeX nên dùng phông có sẵn như texgyretermes-regular.otf.',
    };
  }

  if (/Package (tikz|pgf|pgfplots) Error:/i.test(msg)) {
    const pkg = /Package ([^\s]+) Error:/i.exec(msg)?.[1] ?? 'TikZ';
    return {
      title: `Lỗi vẽ hình ${pkg}`,
      explanation: `Cú pháp vẽ hình trong môi trường TikZ/PGF có lỗi (thường do thiếu dấu chấm phẩy ; cuối lệnh \\draw/\\node hoặc sai tuỳ chọn). Chi tiết: ${msg.replace(/^!\s*/, '')}`,
    };
  }

  if (/Package ([^\s]+) Error:/i.test(msg)) {
    const pkg = /Package ([^\s]+) Error:/i.exec(msg)?.[1] ?? '';
    return {
      title: `Lỗi từ gói ${pkg}`,
      explanation: msg.replace(/^!\s*/, ''),
    };
  }

  return {
    title: msg.replace(/^!\s*/, '').slice(0, 96) || 'Lỗi biên dịch LaTeX',
    explanation: msg.replace(/^!\s*/, ''),
  };
}

function cleanTexFilePath(raw: string): string {
  return raw
    .replace(/^\/project_dir\//, '')
    .replace(/^\/work\//, '')
    .replace(/^\.\//, '');
}

/**
 * Phân tích log của pdfLaTeX / XeLaTeX thành danh sách lỗi và cảnh báo kèm giải thích tiếng Việt.
 */
export function parseLatexLog(rawLog: string, fallbackFile = 'main.tex'): ParsedLogIssue[] {
  if (!rawLog) return [];

  const lines = rawLog.split(/\r?\n/);
  const issues: ParsedLogIssue[] = [];
  const seen = new Set<string>();
  const fileStack: string[] = [fallbackFile];

  const getCurrentProjectFile = (): string => {
    for (let k = fileStack.length - 1; k >= 0; k--) {
      const f = fileStack[k];
      if (!f.startsWith('/texlive/') && !f.startsWith('/texmf/')) {
        return cleanTexFilePath(f);
      }
    }
    return fallbackFile;
  };

  const updateFileStack = (line: string) => {
    const openMatches = line.matchAll(/\(([^\s()]+?\.(?:tex|sty|cls|bib|aux))/gi);
    for (const m of openMatches) {
      fileStack.push(m[1]);
    }
    const closes = (line.match(/\)/g) || []).length;
    const opens = (line.match(/\(/g) || []).length;
    const netClose = Math.max(0, closes - opens);
    for (let c = 0; c < netClose && fileStack.length > 1; c++) {
      fileStack.pop();
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    updateFileStack(line);

    const currentFile = getCurrentProjectFile();

    // 1. Lỗi dạng "! ..."
    if (line.startsWith('! ')) {
      const errorHeader = line.slice(2).trim();
      let lineNumber: number | null = null;
      const contextLines: string[] = [line];

      for (let j = i + 1; j < Math.min(i + 10, lines.length); j++) {
        const next = lines[j];
        contextLines.push(next);
        const lineMatch = /^l\.(\d+)\s*(.*)$/.exec(next);
        if (lineMatch) {
          lineNumber = Number.parseInt(lineMatch[1], 10);
          if (j + 1 < lines.length && lines[j + 1].trim()) {
            contextLines.push(lines[j + 1]);
          }
          break;
        }
        const inputLineMatch = /on input line (\d+)/i.exec(next);
        if (inputLineMatch && lineNumber === null) {
          lineNumber = Number.parseInt(inputLineMatch[1], 10);
        }
        if (next.startsWith('! ')) break;
      }

      const {title, explanation} = explainErrorInVietnamese(errorHeader, contextLines);
      const dedupeKey = `err:${currentFile}:${lineNumber}:${title}`;
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey);
        issues.push({
          id: `issue-${issues.length + 1}`,
          severity: 'error',
          file: currentFile,
          line: lineNumber,
          title,
          explanation,
          raw: contextLines.join('\n'),
        });
      }
      continue;
    }

    // 2. Cảnh báo dạng "LaTeX Warning:" hoặc "Package xxx Warning:"
    const warnMatch = /^(LaTeX|Package\s+[^\s]+|Class\s+[^\s]+)\s+Warning:\s*(.+)$/.exec(line);
    if (warnMatch) {
      const source = warnMatch[1];
      let body = warnMatch[2].trim();
      if (i + 1 < lines.length && /^\s{2,}/.test(lines[i + 1])) {
        body += ' ' + lines[i + 1].trim();
      }
      const lineNumMatch = /input line (\d+)/i.exec(body);
      const lineNumber = lineNumMatch ? Number.parseInt(lineNumMatch[1], 10) : null;

      let title = `Cảnh báo (${source})`;
      let explanation = body;
      if (/Reference .* undefined/i.test(body)) {
        title = 'Tham chiếu chéo chưa xác định';
        explanation =
          'Lệnh \\ref hoặc \\eqref trỏ tới nhãn chưa tồn tại. Hãy kiểm tra lại tên nhãn \\label{...}.';
      } else if (/Citation .* undefined/i.test(body)) {
        title = 'Trích dẫn tài liệu chưa xác định';
        explanation = 'Lệnh \\cite không tìm thấy mục tương ứng trong tệp tài liệu tham khảo .bib.';
      } else if (/Label\(s\) may have changed/i.test(body)) {
        title = 'Nhãn tham chiếu vừa thay đổi';
        explanation = 'Nhãn tham chiếu vừa cập nhật, hãy biên dịch lại để đồng bộ số thứ tự.';
      } else if (/Unused global option/i.test(body)) {
        title = 'Tuỳ chọn lớp tài liệu chưa được dùng';
        explanation = body;
      }

      const dedupeKey = `warn:${currentFile}:${lineNumber}:${body.slice(0, 60)}`;
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey);
        issues.push({
          id: `issue-${issues.length + 1}`,
          severity: 'warning',
          file: currentFile,
          line: lineNumber,
          title,
          explanation,
          raw: body,
        });
      }
    }
  }

  return issues;
}
