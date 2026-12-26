import {
  COLOR_THEMES,
  createDefaultAppearanceConfig,
  type DocumentAppearanceConfig,
  type DocumentTypeId,
} from './ndhtexCatalog';

export const MARKER_GIAODIEN_START = '% >>> NDH-GIAODIEN';
export const MARKER_GIAODIEN_END = '% <<< NDH-GIAODIEN';

export const MARKER_DAUDE_START = '% >>> NDH-DAUDE';
export const MARKER_DAUDE_END = '% <<< NDH-DAUDE';

export const MARKER_KHUNGDIEM_START = '% >>> NDH-KHUNGDIEM';
export const MARKER_KHUNGDIEM_END = '% <<< NDH-KHUNGDIEM';

export const MARKER_BANGDAPAN_START = '% >>> NDH-BANGDAPAN';
export const MARKER_BANGDAPAN_END = '% <<< NDH-BANGDAPAN';

export const MARKER_DONGCHAM_START = '% >>> NDH-DONGCHAM';
export const MARKER_DONGCHAM_END = '% <<< NDH-DONGCHAM';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractMarkedBlock(tex: string, startMarker: string, endMarker: string): string | null {
  const re = new RegExp(
    `${escapeRegExp(startMarker)}[\\t ]*\\r?\\n([\\s\\S]*?)${escapeRegExp(endMarker)}`,
    'm'
  );
  const match = tex.match(re);
  return match ? match[1] : null;
}

function replaceMarkedBlock(
  tex: string,
  startMarker: string,
  endMarker: string,
  innerLines: string[]
): {text: string; replaced: boolean} {
  const re = new RegExp(
    `${escapeRegExp(startMarker)}[\\t ]*\\r?\\n[\\s\\S]*?${escapeRegExp(endMarker)}`,
    'm'
  );
  const body =
    innerLines.length > 0
      ? `${startMarker}\n${innerLines.join('\n')}\n${endMarker}`
      : `${startMarker}\n${endMarker}`;
  if (re.test(tex)) {
    return {text: tex.replace(re, () => body), replaced: true};
  }
  return {text: tex, replaced: false};
}

/**
 * Đếm số câu trắc nghiệm (môi trường \begin{ex}) trong Phần I (hoặc toàn tệp nếu chưa chia phần)
 * để tự động gợi ý số câu cho bảng điền đáp án nhanh.
 */
export function detectQuickAnswerQuestionCount(tex: string): number {
  const part1Match = tex.match(/\\ndhphan\{I\}[\s\S]*?(?=\\ndhphan\{II\}|\\ndhhet|\\end\{document\}|$)/);
  const scope = part1Match ? part1Match[0] : tex;
  const exMatches = scope.match(/\\begin\{ex\}/g);
  if (exMatches && exMatches.length > 0) {
    return Math.min(50, Math.max(1, exMatches.length));
  }
  return 12;
}

/**
 * Nhận diện loại tài liệu từ mã nguồn main.tex.
 */
export function detectDocumentType(tex: string): DocumentTypeId {
  const marker = tex.match(/%\s*NDH-LOAI:\s*(dethi|phieucanhan|decuong|phieuhoctap|sach)\b/);
  if (marker) {
    return marker[1] as DocumentTypeId;
  }
  if (/\\documentclass(?:\[[^\]]*\])?\{(?:report|book)\}/.test(tex) || /\\ndhbiakieu|\\ndhbia\{/.test(tex)) {
    return 'sach';
  }
  if (/\\ndhdauthi|\\ndhkhaibao|\\ndhphan/.test(tex)) {
    return 'dethi';
  }
  if (/\\begin\{ndhdinhnghia\}|\\begin\{ndhphuongphap\}|\\begin\{ndhlythuyet\}/.test(tex)) {
    return 'decuong';
  }
  if (/\\ndhtrong/.test(tex)) {
    return 'phieuhoctap';
  }
  if (/\\ndhkhungdiem/.test(tex) && /\\ndhdong/.test(tex)) {
    return 'phieucanhan';
  }
  return 'dethi';
}

/**
 * Đọc toàn bộ cấu hình giao diện hiện hành từ mã nguồn `main.tex`.
 */
export function parseAppearanceFromTex(tex: string): DocumentAppearanceConfig {
  const docType = detectDocumentType(tex);
  const config = createDefaultAppearanceConfig(docType);
  // Đặt sạch các trường tuỳ chọn để phản ánh đúng trạng thái thực trong mã nguồn
  config.dauthi = '';
  config.khungDiem = false;
  config.dongCham = 0;
  config.bangDapAnNhanh = false;
  config.kieuChuong = '';
  config.soCauBangDapAn = detectQuickAnswerQuestionCount(tex);

  // 1. Chế độ ex_test [dethi] hay [loigiai]
  const exTestMatch = tex.match(/\\usepackage\[([^\]]*)\]\{ex_test\}/);
  if (exTestMatch && /\bloigiai\b/.test(exTestMatch[1])) {
    config.exTestMode = 'loigiai';
  } else {
    config.exTestMode = 'dethi';
  }

  // 2. Màu chủ đề từ \usepackage[mau]{ndhtex}
  const ndhtexPkg = tex.match(/\\usepackage(?:\[([^\]]*)\])?\{ndhtex\}/);
  if (ndhtexPkg && ndhtexPkg[1]) {
    const opt = ndhtexPkg[1].trim();
    if (COLOR_THEMES.some((c) => c.id === opt)) {
      config.colorPreset = opt;
    }
  }

  // 3. Đọc khối % >>> NDH-GIAODIEN (hoặc phần preamble nếu tệp chưa gắn dấu khối)
  const docStartIdx = tex.indexOf('\\begin{document}');
  const preamble = docStartIdx >= 0 ? tex.slice(0, docStartIdx) : tex;
  const gdBlock = extractMarkedBlock(tex, MARKER_GIAODIEN_START, MARKER_GIAODIEN_END) ?? preamble;

  const customHexMatch = gdBlock.match(/\\ndhmaurieng\{#?([0-9a-fA-F]{6})\}/);
  if (customHexMatch) {
    config.colorPreset = 'custom';
    config.customHex = customHexMatch[1].toUpperCase();
  }

  const khungNoiMatch = gdBlock.match(/\\ndhkhungnoi(?:\[ex\])?\{([a-z0-9]+)\}/);
  const khungCauMatch = gdBlock.match(/\\ndhkhungcau(?:\[ex\])?\{([a-z0-9]+)\}/);
  if (khungNoiMatch) {
    config.khungCau = `noi:${khungNoiMatch[1]}`;
  } else if (khungCauMatch) {
    config.khungCau = `cau:${khungCauMatch[1]}`;
  }

  const kieuPhanMatch = gdBlock.match(/\\ndhkieuphan\{([a-z0-9]+)\}/);
  if (kieuPhanMatch) config.kieuPhan = kieuPhanMatch[1];

  const nhanCauMatch = gdBlock.match(/\\ndhnhancau\{([a-z0-9-]+)\}/);
  if (nhanCauMatch) config.nhanCau = nhanCauMatch[1];

  const nhanPaMatch = gdBlock.match(/\\ndhnhanpa\{([a-z0-9-]+)\}/);
  if (nhanPaMatch) config.nhanPa = nhanPaMatch[1];

  const kieuDsMatch = gdBlock.match(/\\ndhkieuds\{([a-z0-9]+)\}/);
  if (kieuDsMatch) config.kieuDs = kieuDsMatch[1];

  const kieuTlnMatch = gdBlock.match(/\\ndhkieutln\{([a-z0-9.]+)\}/);
  if (kieuTlnMatch) config.kieuTln = kieuTlnMatch[1];

  const kieuLoiGiaiMatch = gdBlock.match(/\\ndhkieuloigiai\{([a-z0-9]+)\}/);
  if (kieuLoiGiaiMatch) config.kieuLoiGiai = kieuLoiGiaiMatch[1];

  const kieuChuongMatch = gdBlock.match(/\\ndhchuong\{([a-z0-9]+)\}/);
  if (kieuChuongMatch) config.kieuChuong = kieuChuongMatch[1];

  // 4. Các khối trong thân tài liệu
  const body = docStartIdx >= 0 ? tex.slice(docStartIdx) : '';

  const daudeBlock = extractMarkedBlock(body, MARKER_DAUDE_START, MARKER_DAUDE_END) ?? body;
  const dauthiMatch = daudeBlock.match(/\\ndhdauthi\{([a-z0-9]+)\}/);
  config.dauthi = dauthiMatch ? dauthiMatch[1] : '';

  const khungDiemBlock = extractMarkedBlock(body, MARKER_KHUNGDIEM_START, MARKER_KHUNGDIEM_END);
  if (khungDiemBlock !== null) {
    config.khungDiem = /\\ndhkhungdiem\b/.test(khungDiemBlock);
  } else {
    config.khungDiem = /\\ndhkhungdiem\b/.test(body);
  }

  const bangDapAnBlock = extractMarkedBlock(body, MARKER_BANGDAPAN_START, MARKER_BANGDAPAN_END);
  if (bangDapAnBlock !== null) {
    config.bangDapAnNhanh = /\\begin\{tabular\}/.test(bangDapAnBlock);
    const countComment = bangDapAnBlock.match(/so-cau=(\d+)/);
    if (countComment) {
      config.soCauBangDapAn = Math.max(1, Math.min(50, Number(countComment[1])));
    }
  }

  const dongChamBlock = extractMarkedBlock(body, MARKER_DONGCHAM_START, MARKER_DONGCHAM_END);
  const dongMatch = (dongChamBlock ?? body).match(/\\ndhdong\{(\d+)\}/);
  if (dongMatch) {
    config.dongCham = Math.max(0, Math.min(30, Number(dongMatch[1])));
  }

  const biaMatch = body.match(/\\ndhbiakieu\{([a-z0-9]+)\}/);
  if (biaMatch) {
    config.kieuBia = biaMatch[1];
  }

  return config;
}

/**
 * Sinh bảng điền đáp án nhanh đầu trang bằng môi trường tabular chuẩn (tự chia hàng nếu > 12 câu
 * để không bao giờ tràn chiều rộng khổ giấy A4).
 */
export function buildQuickAnswerTableLatex(questionCount: number): string[] {
  const total = Math.max(1, Math.min(50, Math.round(questionCount)));
  const maxPerRow = total <= 12 ? total : 10;
  const lines: string[] = [
    `% Bảng điền đáp án nhanh đầu trang (so-cau=${total})`,
    '\\par\\smallskip\\noindent\\begin{center}',
    '\\renewcommand{\\arraystretch}{1.35}',
  ];

  for (let start = 1; start <= total; start += maxPerRow) {
    const end = Math.min(total, start + maxPerRow - 1);
    const cols = end - start + 1;
    const colSpec = `|>{\\bfseries}c|${'c|'.repeat(cols)}`;
    const headerCells = Array.from({length: cols}, (_, i) => `\\makebox[0.75cm][c]{\\textbf{${start + i}}}`);
    const blankCells = Array.from({length: cols}, () => '');

    lines.push(`\\begin{tabular}{${colSpec}}`);
    lines.push('\\hline');
    lines.push(`Câu & ${headerCells.join(' & ')} \\\\`);
    lines.push('\\hline');
    lines.push(`Đáp án & ${blankCells.join(' & ')} \\\\`);
    lines.push('\\hline');
    lines.push('\\end{tabular}');
    if (end < total) {
      lines.push('\\par\\smallskip');
    }
  }

  lines.push('\\end{center}\\par\\smallskip');
  return lines;
}

/**
 * Sinh các dòng lệnh đặt bên trong khối `% >>> NDH-GIAODIEN` ... `% <<< NDH-GIAODIEN`.
 * Mọi giá trị mặc định / gốc / chuẩn / không đều KHÔNG được ghi ra.
 */
export function buildPreambleAppearanceLines(config: DocumentAppearanceConfig): string[] {
  const lines: string[] = [];

  if (config.colorPreset === 'custom') {
    const cleanHex = config.customHex.replace(/^#/, '').trim().toUpperCase();
    if (/^[0-9A-F]{6}$/.test(cleanHex)) {
      lines.push(`\\ndhmaurieng{${cleanHex}}`);
    }
  }

  if (config.khungCau.startsWith('cau:')) {
    const style = config.khungCau.slice(4);
    if (style) lines.push(`\\ndhkhungcau{${style}}`);
  } else if (config.khungCau.startsWith('noi:')) {
    const style = config.khungCau.slice(4);
    if (style) lines.push(`\\ndhkhungnoi{${style}}`);
  }

  if (config.kieuPhan) {
    lines.push(`\\ndhkieuphan{${config.kieuPhan}}`);
  }

  if (config.nhanCau) {
    lines.push(`\\ndhnhancau{${config.nhanCau}}`);
  }

  if (config.nhanPa) {
    lines.push(`\\ndhnhanpa{${config.nhanPa}}`);
  }

  if (config.kieuDs) {
    lines.push(`\\ndhkieuds{${config.kieuDs}}`);
  }

  if (config.kieuTln) {
    lines.push(`\\ndhkieutln{${config.kieuTln}}`);
  }

  if (config.kieuLoiGiai) {
    lines.push(`\\ndhkieuloigiai{${config.kieuLoiGiai}}`);
  }

  if (config.docType === 'sach' && config.kieuChuong) {
    lines.push(`\\ndhchuong{${config.kieuChuong}}`);
  }

  return lines;
}

/**
 * Cập nhật DUY NHẤT các khối giao diện và tuỳ chọn màu gói `ndhtex` trong `main.tex`.
 * Tuyệt đối không đụng vào nội dung câu hỏi, văn bản hay các gói khác của người dùng.
 */
export function applyAppearanceToTex(
  originalTex: string,
  config: DocumentAppearanceConfig
): string {
  let tex = originalTex;

  // 1. Cập nhật tuỳ chọn màu của \usepackage[...]{ndhtex}
  // Mặc định ('xanh') hoặc 'custom' -> không ghi tuỳ chọn màu trong ngoặc vuông
  const pkgDirective =
    config.colorPreset && config.colorPreset !== 'xanh' && config.colorPreset !== 'custom'
      ? `\\usepackage[${config.colorPreset}]{ndhtex}`
      : '\\usepackage{ndhtex}';

  if (/\\usepackage(?:\[[^\]]*\])?\{ndhtex\}/.test(tex)) {
    tex = tex.replace(/\\usepackage(?:\[[^\]]*\])?\{ndhtex\}/, pkgDirective);
  } else if (/\\begin\{document\}/.test(tex)) {
    tex = tex.replace(/\\begin\{document\}/, `${pkgDirective}\n\\begin{document}`);
  }

  // 2. Cập nhật [dethi] / [loigiai] của ex_test nếu tệp có dùng ex_test (đồng thời đảm bảo có fontawesome5 cho TeX Live 2026)
  if (/\\usepackage(?:\[[^\]]*\])?\{ex_test\}/.test(tex)) {
    const hasFontAwesome5 = /\\usepackage(?:\[[^\]]*\])?\{[^}]*\bfontawesome5\b[^}]*\}/.test(tex);
    tex = tex.replace(/\\usepackage(?:\[[^\]]*\])?\{ex_test\}/, (full) => {
      const m = full.match(/\\usepackage\[([^\]]*)\]\{ex_test\}/);
      let replaced: string;
      if (!m) {
        replaced = `\\usepackage[${config.exTestMode}]{ex_test}`;
      } else {
        const tokens = m[1]
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t && t !== 'dethi' && t !== 'loigiai');
        tokens.unshift(config.exTestMode);
        replaced = `\\usepackage[${tokens.join(',')}]{ex_test}`;
      }
      return hasFontAwesome5 ? replaced : `\\usepackage{fontawesome5}\n${replaced}`;
    });
  }

  // 3. Cập nhật khối % >>> NDH-GIAODIEN ... % <<< NDH-GIAODIEN trước \begin{document}
  const gdLines = buildPreambleAppearanceLines(config);
  const gdResult = replaceMarkedBlock(tex, MARKER_GIAODIEN_START, MARKER_GIAODIEN_END, gdLines);
  if (gdResult.replaced) {
    tex = gdResult.text;
  } else if (/\\begin\{document\}/.test(tex)) {
    const block =
      gdLines.length > 0
        ? `${MARKER_GIAODIEN_START}\n${gdLines.join('\n')}\n${MARKER_GIAODIEN_END}`
        : `${MARKER_GIAODIEN_START}\n${MARKER_GIAODIEN_END}`;
    tex = tex.replace(/\\begin\{document\}/, `${block}\n\\begin{document}`);
  }

  // 4. Khối đầu đề % >>> NDH-DAUDE ... % <<< NDH-DAUDE
  const daudeLines = config.dauthi ? [`\\ndhdauthi{${config.dauthi}}`] : [];
  const daudeResult = replaceMarkedBlock(tex, MARKER_DAUDE_START, MARKER_DAUDE_END, daudeLines);
  if (daudeResult.replaced) {
    tex = daudeResult.text;
  } else if (config.dauthi && /\\ndhdauthi\{[^}]*\}/.test(tex)) {
    tex = tex.replace(/\\ndhdauthi\{[^}]*\}/, `\\ndhdauthi{${config.dauthi}}`);
  }

  // 5. Khối khung điểm & lời phê % >>> NDH-KHUNGDIEM ... % <<< NDH-KHUNGDIEM
  const khungDiemLines = config.khungDiem ? ['\\ndhkhungdiem'] : [];
  const khungDiemResult = replaceMarkedBlock(
    tex,
    MARKER_KHUNGDIEM_START,
    MARKER_KHUNGDIEM_END,
    khungDiemLines
  );
  if (khungDiemResult.replaced) {
    tex = khungDiemResult.text;
  } else if (config.khungDiem) {
    const block = `${MARKER_KHUNGDIEM_START}\n\\ndhkhungdiem\n${MARKER_KHUNGDIEM_END}`;
    if (tex.includes(MARKER_DAUDE_END)) {
      tex = tex.replace(MARKER_DAUDE_END, `${MARKER_DAUDE_END}\n${block}`);
    } else if (/\\begin\{document\}/.test(tex)) {
      tex = tex.replace(/\\begin\{document\}/, `\\begin{document}\n${block}`);
    }
  }

  // 6. Khối bảng điền đáp án nhanh đầu trang % >>> NDH-BANGDAPAN ... % <<< NDH-BANGDAPAN
  const bangDapAnLines = config.bangDapAnNhanh
    ? buildQuickAnswerTableLatex(config.soCauBangDapAn)
    : [];
  const bangDapAnResult = replaceMarkedBlock(
    tex,
    MARKER_BANGDAPAN_START,
    MARKER_BANGDAPAN_END,
    bangDapAnLines
  );
  if (bangDapAnResult.replaced) {
    tex = bangDapAnResult.text;
  } else if (config.bangDapAnNhanh) {
    const block = `${MARKER_BANGDAPAN_START}\n${bangDapAnLines.join('\n')}\n${MARKER_BANGDAPAN_END}`;
    if (tex.includes(MARKER_KHUNGDIEM_END)) {
      tex = tex.replace(MARKER_KHUNGDIEM_END, `${MARKER_KHUNGDIEM_END}\n${block}`);
    } else if (tex.includes(MARKER_DAUDE_END)) {
      tex = tex.replace(MARKER_DAUDE_END, `${MARKER_DAUDE_END}\n${block}`);
    } else if (/\\begin\{document\}/.test(tex)) {
      tex = tex.replace(/\\begin\{document\}/, `\\begin{document}\n${block}`);
    }
  }

  // 7. Khối dòng chấm % >>> NDH-DONGCHAM ... % <<< NDH-DONGCHAM
  const dongLines = config.dongCham > 0 ? [`\\ndhdong{${config.dongCham}}`] : [];
  const dongResult = replaceMarkedBlock(tex, MARKER_DONGCHAM_START, MARKER_DONGCHAM_END, dongLines);
  if (dongResult.replaced) {
    tex = dongResult.text;
  } else if (config.dongCham > 0 && /\\end\{document\}/.test(tex)) {
    const block = `${MARKER_DONGCHAM_START}\n\\ndhdong{${config.dongCham}}\n${MARKER_DONGCHAM_END}`;
    if (/\\ndhhet\b/.test(tex)) {
      tex = tex.replace(/\\ndhhet\b/, `${block}\n\\ndhhet`);
    } else {
      tex = tex.replace(/\\end\{document\}/, `${block}\n\\end{document}`);
    }
  }

  // 8. Riêng loại Sách: cập nhật kiểu bìa \ndhbiakieu{...} nếu có
  if (config.docType === 'sach' && config.kieuBia && /\\ndhbiakieu\{[^}]*\}/.test(tex)) {
    tex = tex.replace(/\\ndhbiakieu\{[^}]*\}/, `\\ndhbiakieu{${config.kieuBia}}`);
  }

  return tex;
}
