import {
  buildPreambleAppearanceLines,
  buildQuickAnswerTableLatex,
  MARKER_BANGDAPAN_END,
  MARKER_BANGDAPAN_START,
  MARKER_DAUDE_END,
  MARKER_DAUDE_START,
  MARKER_DONGCHAM_END,
  MARKER_DONGCHAM_START,
  MARKER_GIAODIEN_END,
  MARKER_GIAODIEN_START,
  MARKER_KHUNGDIEM_END,
  MARKER_KHUNGDIEM_START,
} from './appearanceEngine';
import type {DocumentAppearanceConfig, DocumentTypeId, SubjectId} from './ndhtexCatalog';
import {
  COMPACT_EXAM_BODY_BY_SUBJECT,
  getNonExamSubjectPayload,
  loadSubjectExamBody,
  SUBJECT_EXAM_META,
} from './subjectContents';

const VIETNAMESE_FONT_PREAMBLE = String.raw`\usepackage{iftex}
\ifPDFTeX
  \usepackage[utf8]{vietnam}
\else
  \usepackage{fontspec}
  \setmainfont{texgyretermes}[
    Extension = .otf,
    UprightFont = *-regular,
    BoldFont = *-bold,
    ItalicFont = *-italic,
    BoldItalicFont = *-bolditalic
  ]
  \setsansfont{texgyreheros}[
    Extension = .otf,
    UprightFont = *-regular,
    BoldFont = *-bold,
    ItalicFont = *-italic,
    BoldItalicFont = *-bolditalic
  ]
\fi`;

function wrapMarkerBlock(start: string, end: string, lines: string[]): string {
  return lines.length > 0 ? `${start}\n${lines.join('\n')}\n${end}` : `${start}\n${end}`;
}

function buildNdhtexPackageLine(config: DocumentAppearanceConfig): string {
  if (config.colorPreset && config.colorPreset !== 'xanh' && config.colorPreset !== 'custom') {
    return `\\usepackage[${config.colorPreset}]{ndhtex}`;
  }
  return '\\usepackage{ndhtex}';
}

function buildExamDocument(
  subject: SubjectId,
  config: DocumentAppearanceConfig,
  questionsBody: string
): string {
  const meta = SUBJECT_EXAM_META[subject];
  const gdBlock = wrapMarkerBlock(
    MARKER_GIAODIEN_START,
    MARKER_GIAODIEN_END,
    buildPreambleAppearanceLines(config)
  );
  const daudeBlock = wrapMarkerBlock(
    MARKER_DAUDE_START,
    MARKER_DAUDE_END,
    config.dauthi ? [`\\ndhdauthi{${config.dauthi}}`] : []
  );
  const khungDiemBlock = wrapMarkerBlock(
    MARKER_KHUNGDIEM_START,
    MARKER_KHUNGDIEM_END,
    config.khungDiem ? ['\\ndhkhungdiem'] : []
  );
  const bangDapAnBlock = wrapMarkerBlock(
    MARKER_BANGDAPAN_START,
    MARKER_BANGDAPAN_END,
    config.bangDapAnNhanh ? buildQuickAnswerTableLatex(config.soCauBangDapAn) : []
  );
  const dongChamBlock = wrapMarkerBlock(
    MARKER_DONGCHAM_START,
    MARKER_DONGCHAM_END,
    config.dongCham > 0 ? [`\\ndhdong{${config.dongCham}}`] : []
  );

  return `% NDH-LOAI: dethi
\\documentclass[12pt,a4paper]{article}
${VIETNAMESE_FONT_PREAMBLE}
\\usepackage{amsmath,amssymb,tikz,multicol}
\\usepackage[top=1.4cm,bottom=1.7cm,left=1.7cm,right=1.5cm]{geometry}
\\usepackage{fontawesome5}
\\usepackage[${config.exTestMode}]{ex_test}   % đổi [dethi] ↔ [loigiai] để ẩn/hiện lời giải
${buildNdhtexPackageLine(config)}
\\newtheorem{vd}{Ví dụ}
\\newtheorem{bt}{Bài}
\\hidedapso
${gdBlock}
\\begin{document}
% ---------- Khai báo thông tin đề ----------
\\ndhkhaibao{${meta.so}}{${meta.truong}}{${meta.kyThi}}{${meta.mon}}{${meta.thoiGian}}{${meta.maDe}}
\\ndhviettat{${meta.vietTat}}
\\ndhchantrang{${meta.maDe}}
${daudeBlock}
${khungDiemBlock}
${bangDapAnBlock}

${questionsBody}

${dongChamBlock}
\\ndhhet
% Bảng đáp án cho giáo viên: đổi [dethi] thành [loigiai] rồi bỏ dấu % ở các dòng dưới.
% \\newpage
% \\noindent\\textbf{Phần I.}\\par \\inputansbox[1]{6}{ans-de-mc}\\par\\medskip
% \\noindent\\textbf{Phần II.}\\par \\inputansbox[2]{2}{ans-de-tf}\\par\\medskip
\\end{document}
`;
}

function buildPhieuCaNhanDocument(subject: SubjectId, config: DocumentAppearanceConfig): string {
  const payload = getNonExamSubjectPayload('phieucanhan', subject);
  const gdBlock = wrapMarkerBlock(
    MARKER_GIAODIEN_START,
    MARKER_GIAODIEN_END,
    buildPreambleAppearanceLines(config)
  );
  const khungDiemBlock = wrapMarkerBlock(
    MARKER_KHUNGDIEM_START,
    MARKER_KHUNGDIEM_END,
    config.khungDiem ? ['\\ndhkhungdiem'] : []
  );
  const bangDapAnBlock = wrapMarkerBlock(
    MARKER_BANGDAPAN_START,
    MARKER_BANGDAPAN_END,
    config.bangDapAnNhanh ? buildQuickAnswerTableLatex(config.soCauBangDapAn) : []
  );
  const dongChamBlock = wrapMarkerBlock(
    MARKER_DONGCHAM_START,
    MARKER_DONGCHAM_END,
    config.dongCham > 0 ? [`\\ndhdong{${config.dongCham}}`] : []
  );

  return `% NDH-LOAI: phieucanhan
\\documentclass[12pt,a4paper]{article}
${VIETNAMESE_FONT_PREAMBLE}
\\usepackage{amsmath,amssymb,tikz,multicol}
\\usepackage[top=1.6cm,bottom=1.8cm,left=1.7cm,right=1.6cm]{geometry}
\\usepackage{fontawesome5}
\\usepackage[${config.exTestMode}]{ex_test}
${buildNdhtexPackageLine(config)}
\\newtheorem{vd}{Ví dụ}
\\newtheorem{bt}{Bài}
\\hidedapso
${gdBlock}
\\begin{document}
\\ndhdautrang{${payload.headerLeft}}{${payload.headerRight}}
\\ndhtieude{${payload.topLabel}}{${payload.title}}

\\noindent Họ và tên học sinh: \\dotfill\\ Lớp: \\makebox[2.4cm]{\\dotfill}\\ Ngày: \\makebox[2.8cm]{\\dotfill}\\par\\medskip
${khungDiemBlock}
${bangDapAnBlock}

${payload.body}

${dongChamBlock}
\\end{document}
`;
}

function buildDeCuongDocument(subject: SubjectId, config: DocumentAppearanceConfig): string {
  const payload = getNonExamSubjectPayload('decuong', subject);
  const gdBlock = wrapMarkerBlock(
    MARKER_GIAODIEN_START,
    MARKER_GIAODIEN_END,
    buildPreambleAppearanceLines(config)
  );
  const khungDiemBlock = wrapMarkerBlock(
    MARKER_KHUNGDIEM_START,
    MARKER_KHUNGDIEM_END,
    config.khungDiem ? ['\\ndhkhungdiem'] : []
  );
  const bangDapAnBlock = wrapMarkerBlock(
    MARKER_BANGDAPAN_START,
    MARKER_BANGDAPAN_END,
    config.bangDapAnNhanh ? buildQuickAnswerTableLatex(config.soCauBangDapAn) : []
  );
  const dongChamBlock = wrapMarkerBlock(
    MARKER_DONGCHAM_START,
    MARKER_DONGCHAM_END,
    config.dongCham > 0 ? [`\\ndhdong{${config.dongCham}}`] : []
  );

  return `% NDH-LOAI: decuong
\\documentclass[12pt,a4paper]{article}
${VIETNAMESE_FONT_PREAMBLE}
\\usepackage{amsmath,amssymb,tikz,multicol}
\\usepackage[top=1.8cm,bottom=1.8cm,left=1.8cm,right=1.8cm]{geometry}
\\usepackage{fontawesome5}
\\usepackage[${config.exTestMode}]{ex_test}
${buildNdhtexPackageLine(config)}
\\newtheorem{vd}{Ví dụ}
\\newtheorem{bt}{Bài}
\\hidedapso
${gdBlock}
\\begin{document}
\\ndhdautrang{${payload.headerLeft}}{${payload.headerRight}}
\\ndhtieude{${payload.topLabel}}{${payload.title}}
${khungDiemBlock}
${bangDapAnBlock}

${payload.body}

${dongChamBlock}
\\end{document}
`;
}

function buildPhieuHocTapDocument(subject: SubjectId, config: DocumentAppearanceConfig): string {
  const payload = getNonExamSubjectPayload('phieuhoctap', subject);
  const gdBlock = wrapMarkerBlock(
    MARKER_GIAODIEN_START,
    MARKER_GIAODIEN_END,
    buildPreambleAppearanceLines(config)
  );
  const khungDiemBlock = wrapMarkerBlock(
    MARKER_KHUNGDIEM_START,
    MARKER_KHUNGDIEM_END,
    config.khungDiem ? ['\\ndhkhungdiem'] : []
  );
  const bangDapAnBlock = wrapMarkerBlock(
    MARKER_BANGDAPAN_START,
    MARKER_BANGDAPAN_END,
    config.bangDapAnNhanh ? buildQuickAnswerTableLatex(config.soCauBangDapAn) : []
  );
  const dongChamBlock = wrapMarkerBlock(
    MARKER_DONGCHAM_START,
    MARKER_DONGCHAM_END,
    config.dongCham > 0 ? [`\\ndhdong{${config.dongCham}}`] : []
  );

  return `% NDH-LOAI: phieuhoctap
\\documentclass[12pt,a4paper]{article}
${VIETNAMESE_FONT_PREAMBLE}
\\usepackage{amsmath,amssymb,tikz,multicol}
\\usepackage[top=1.6cm,bottom=1.8cm,left=1.7cm,right=1.6cm]{geometry}
\\usepackage{fontawesome5}
\\usepackage[${config.exTestMode}]{ex_test}
${buildNdhtexPackageLine(config)}
\\newtheorem{vd}{Ví dụ}
\\newtheorem{bt}{Bài}
\\hidedapso
${gdBlock}
\\begin{document}
\\ndhdautrang{${payload.headerLeft}}{${payload.headerRight}}
\\ndhtieude{${payload.topLabel}}{${payload.title}}

\\noindent Nhóm: \\makebox[2.5cm]{\\dotfill}\\ Lớp: \\makebox[2.2cm]{\\dotfill}\\ Thành viên: \\dotfill\\par\\medskip
${khungDiemBlock}
${bangDapAnBlock}

${payload.body}

${dongChamBlock}
\\end{document}
`;
}

function buildSachDocument(subject: SubjectId, config: DocumentAppearanceConfig): string {
  const payload = getNonExamSubjectPayload('sach', subject);
  const gdBlock = wrapMarkerBlock(
    MARKER_GIAODIEN_START,
    MARKER_GIAODIEN_END,
    buildPreambleAppearanceLines(config)
  );
  const biaStyle = config.kieuBia || 'mang';

  return `% NDH-LOAI: sach
\\documentclass[12pt,a4paper]{report}
${VIETNAMESE_FONT_PREAMBLE}
\\usepackage{amsmath,amssymb,tikz,multicol,titlesec}
\\usepackage[top=2cm,bottom=2cm,left=2.2cm,right=1.8cm]{geometry}
\\usepackage{fontawesome5}
\\usepackage[${config.exTestMode}]{ex_test}
${buildNdhtexPackageLine(config)}
\\newtheorem{vd}{Ví dụ}
\\newtheorem{bt}{Bài}
\\hidedapso
${gdBlock}
\\begin{document}
\\ndhbiakieu{${biaStyle}}{${payload.topLabel}}{${payload.title}}{${payload.subtitle}}{${payload.author}}{${payload.orgYear}}
\\ndhdautrang{${payload.headerLeft}}{${payload.headerRight}}
\\tableofcontents
\\clearpage

${payload.body}

\\end{document}
`;
}

/**
 * Dựng hoàn chỉnh tệp `main.tex` theo bộ khung Loại tài liệu + Nội dung mẫu theo môn + Cấu hình giao diện.
 */
export async function buildDocumentMainTex(options: {
  docType: DocumentTypeId;
  subject: SubjectId;
  config: DocumentAppearanceConfig;
  compactExam?: boolean;
}): Promise<string> {
  const {docType, subject, config, compactExam = false} = options;
  switch (docType) {
    case 'dethi': {
      const body = compactExam
        ? COMPACT_EXAM_BODY_BY_SUBJECT[subject]
        : await loadSubjectExamBody(subject);
      return buildExamDocument(subject, config, body);
    }
    case 'phieucanhan':
      return buildPhieuCaNhanDocument(subject, config);
    case 'decuong':
      return buildDeCuongDocument(subject, config);
    case 'phieuhoctap':
      return buildPhieuHocTapDocument(subject, config);
    case 'sach':
      return buildSachDocument(subject, config);
  }
}

/**
 * Dựng nhanh đề thi rút gọn (đồng bộ, không cần fetch mạng) để dùng cho trình kiểm thử giao diện.
 */
export function buildCompactTestExamTex(
  subject: SubjectId,
  config: DocumentAppearanceConfig
): string {
  return buildExamDocument(subject, config, COMPACT_EXAM_BODY_BY_SUBJECT[subject]);
}
