import type {ParsedLogIssue} from './types';

function explainErrorInVietnamese(rawMessage: string): {title: string; explanation: string} {
  const msg = rawMessage.trim();

  const missingFile = /File [`']([^`']+)[`'] not found/i.exec(msg);
  if (missingFile) {
    const filename = missingFile[1];
    if (filename.includes('ex_test')) {
      return {
        title: `Thiếu gói ${filename}`,
        explanation:
          'Không tìm thấy tệp ex_test.sty trong public/texmf/. Hãy chép tệp ex_test.sty vào thư mục public/texmf/ hoặc nạp trực tiếp trên giao diện.',
      };
    }
    if (filename === 'vietnam.sty' || filename === 'vntex.sty') {
      return {
        title: `Gói ${filename} chưa có trong gói mặc định BusyTeX`,
        explanation:
          'Bộ gói tĩnh TeX Live của BusyTeX không đóng gói sẵn vntex cho pdfLaTeX. Hãy chuyển sang trình biên dịch XeLaTeX (dùng fontspec + texgyretermes có sẵn tiếng Việt đầy đủ) hoặc cấu hình VITE_TEX_REMOTE_URL.',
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
      title: `Không tìm thấy tệp ${filename}`,
      explanation: `Hệ thống không tìm thấy tệp "${filename}". Kiểm tra lại tên gói, tên tệp hình ảnh hoặc đường dẫn trong dự án.`,
    };
  }

  if (/Undefined control sequence/i.test(msg)) {
    return {
      title: 'Lệnh LaTeX chưa được định nghĩa',
      explanation:
        'Có lệnh viết sai chính tả hoặc thiếu gói lệnh (\\usepackage{...}) tương ứng ở phần đầu tài liệu.',
    };
  }

  if (/Missing \$ inserted/i.test(msg)) {
    return {
      title: 'Thiếu dấu $ cho công thức toán',
      explanation:
        'Kí hiệu toán học (như _, ^, \\frac, \\alpha...) đang nằm ngoài môi trường toán. Hãy bọc trong $...$ hoặc \\[...\\].',
    };
  }

  if (/Environment ([^\s]+) undefined/i.test(msg)) {
    const envName = /Environment ([^\s]+) undefined/i.exec(msg)?.[1] ?? '';
    return {
      title: `Môi trường "${envName}" chưa được khai báo`,
      explanation: `Môi trường \\begin{${envName}} không tồn tại hoặc thiếu gói lệnh chứa nó.`,
    };
  }

  if (/ended by \\end\{([^}]+)\}/i.test(msg)) {
    const envName = /ended by \\end\{([^}]+)\}/i.exec(msg)?.[1] ?? '';
    return {
      title: `Đóng sai môi trường \\end{${envName}}`,
      explanation:
        'Tên môi trường ở \\begin{...} và \\end{...} không khớp nhau, hoặc thiếu một cặp đóng/mở môi trường.',
    };
  }

  if (/Extra \}|Missing \} inserted|Runaway argument/i.test(msg)) {
    return {
      title: 'Thiếu hoặc thừa dấu ngoặc nhọn { }',
      explanation:
        'Kiểm tra lại các cặp dấu ngoặc nhọn { và } quanh dòng báo lỗi, có thể một lệnh chưa được đóng ngoặc.',
    };
  }

  if (/Emergency stop|Fatal error occurred/i.test(msg)) {
    return {
      title: 'Biên dịch dừng khẩn cấp',
      explanation:
        'Quá trình biên dịch gặp lỗi nghiêm trọng phía trước nên không thể tạo tệp PDF. Hãy sửa lỗi đầu tiên trong danh sách.',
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

/**
 * Phân tích log của pdfLaTeX / XeLaTeX thành danh sách lỗi và cảnh báo kèm giải thích tiếng Việt.
 */
export function parseLatexLog(rawLog: string, fallbackFile = 'main.tex'): ParsedLogIssue[] {
  if (!rawLog) return [];

  const lines = rawLog.split(/\r?\n/);
  const issues: ParsedLogIssue[] = [];
  const seen = new Set<string>();
  const fileStack: string[] = [fallbackFile];

  const updateFileStack = (line: string) => {
    // Theo dõi đơn giản đường dẫn tệp mở trong log TeX: (./file.tex ... )
    const openMatches = line.matchAll(/\((?:\.\/)?([^\s()]+?\.(?:tex|sty|cls|bib|aux))/gi);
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

    const currentFile = fileStack[fileStack.length - 1] || fallbackFile;

    // 1. Lỗi dạng "! ..."
    if (line.startsWith('! ')) {
      const errorHeader = line.slice(2).trim();
      let lineNumber: number | null = null;
      const contextLines: string[] = [line];

      for (let j = i + 1; j < Math.min(i + 8, lines.length); j++) {
        const next = lines[j];
        contextLines.push(next);
        const lineMatch = /^l\.(\d+)\s*(.*)$/.exec(next);
        if (lineMatch) {
          lineNumber = Number.parseInt(lineMatch[1], 10);
          break;
        }
        if (next.startsWith('! ')) break;
      }

      const {title, explanation} = explainErrorInVietnamese(errorHeader);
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

      let explanation = body;
      if (/Reference .* undefined/i.test(body)) {
        explanation = 'Tham chiếu chéo (\\ref / \\eqref) chưa xác định. Hãy kiểm tra lại tên nhãn \\label{...}.';
      } else if (/Citation .* undefined/i.test(body)) {
        explanation = 'Trích dẫn (\\cite) không có trong tệp tài liệu tham khảo .bib.';
      } else if (/Label\(s\) may have changed/i.test(body)) {
        explanation = 'Nhãn tham chiếu vừa thay đổi, cần biên dịch lại thêm một lượt để đồng bộ số thứ tự.';
      }

      const dedupeKey = `warn:${currentFile}:${lineNumber}:${body.slice(0, 60)}`;
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey);
        issues.push({
          id: `issue-${issues.length + 1}`,
          severity: 'warning',
          file: currentFile,
          line: lineNumber,
          title: `Cảnh báo (${source})`,
          explanation,
          raw: body,
        });
      }
    }
  }

  return issues;
}
