export type SymbolCategoryId =
  | 'greek'
  | 'math'
  | 'physics'
  | 'tech'
  | 'extest';

export interface LatexSymbolItem {
  id: string;
  category: SymbolCategoryId;
  /** Hiển thị trực quan trên ô nút */
  glyph: string;
  /** Mã LaTeX sẽ chèn vào con trỏ */
  insert: string;
  /** Số kí tự lùi con trỏ sau khi chèn (ví dụ vào giữa {}) */
  cursorBack?: number;
  /** Tên tiếng Việt dễ tìm kiếm */
  label: string;
  /** Từ khoá bổ sung để tìm kiếm bằng tiếng Việt không dấu hoặc kí hiệu */
  keywords?: string;
}

export const SYMBOL_CATEGORIES: Array<{id: SymbolCategoryId; label: string}> = [
  {id: 'greek', label: 'Hi Lạp'},
  {id: 'math', label: 'Toán học'},
  {id: 'physics', label: 'Vật lí'},
  {id: 'tech', label: 'Công nghệ'},
  {id: 'extest', label: 'ex_test'},
];

export const LATEX_SYMBOLS: LatexSymbolItem[] = [
  // 1. Hi Lạp
  {id: 'gr-alpha', category: 'greek', glyph: 'α', insert: '\\alpha', label: 'Alpha (gia tốc góc / tia alpha)', keywords: 'alpha'},
  {id: 'gr-beta', category: 'greek', glyph: 'β', insert: '\\beta', label: 'Beta (tia beta)', keywords: 'beta'},
  {id: 'gr-gamma', category: 'greek', glyph: 'γ', insert: '\\gamma', label: 'Gamma (tia gamma)', keywords: 'gamma'},
  {id: 'gr-delta-u', category: 'greek', glyph: 'Δ', insert: '\\Delta', label: 'Delta hoa (độ biến thiên)', keywords: 'delta bien thien'},
  {id: 'gr-delta-l', category: 'greek', glyph: 'δ', insert: '\\delta', label: 'Delta thường', keywords: 'delta'},
  {id: 'gr-eps', category: 'greek', glyph: 'ε', insert: '\\varepsilon', label: 'Epsilon (hằng số điện môi)', keywords: 'epsilon dien moi'},
  {id: 'gr-eta', category: 'greek', glyph: 'η', insert: '\\eta', label: 'Eta (hiệu suất)', keywords: 'eta hieu suat'},
  {id: 'gr-theta', category: 'greek', glyph: 'θ', insert: '\\theta', label: 'Theta (góc)', keywords: 'theta goc'},
  {id: 'gr-lambda', category: 'greek', glyph: 'λ', insert: '\\lambda', label: 'Lambda (bước sóng)', keywords: 'lambda buoc song'},
  {id: 'gr-mu', category: 'greek', glyph: 'μ', insert: '\\mu', label: 'Muy (ma sát / micro)', keywords: 'mu muy ma sat micro'},
  {id: 'gr-pi', category: 'greek', glyph: 'π', insert: '\\pi', label: 'Số Pi', keywords: 'pi'},
  {id: 'gr-rho', category: 'greek', glyph: 'ρ', insert: '\\rho', label: 'Rô (khối lượng riêng / điện trở suất)', keywords: 'rho ro dien tro suat'},
  {id: 'gr-sigma', category: 'greek', glyph: 'σ', insert: '\\sigma', label: 'Sigma thường (ứng suất)', keywords: 'sigma ung suat'},
  {id: 'gr-tau', category: 'greek', glyph: 'τ', insert: '\\tau', label: 'Tau (mômen lực / hằng số thời gian)', keywords: 'tau momen'},
  {id: 'gr-phi-l', category: 'greek', glyph: 'φ', insert: '\\varphi', label: 'Phi thường (pha ban đầu)', keywords: 'phi pha ban dau'},
  {id: 'gr-phi-u', category: 'greek', glyph: 'Φ', insert: '\\Phi', label: 'Phi hoa (từ thông)', keywords: 'phi tu thong'},
  {id: 'gr-omega-l', category: 'greek', glyph: 'ω', insert: '\\omega', label: 'Omega thường (tần số góc)', keywords: 'omega tan so goc'},
  {id: 'gr-omega-u', category: 'greek', glyph: 'Ω', insert: '\\Omega', label: 'Omega hoa (đơn vị điện trở Ôm)', keywords: 'omega om dien tro'},

  // 2. Toán học
  {id: 'm-frac', category: 'math', glyph: 'a/b', insert: '\\frac{}{}', cursorBack: 3, label: 'Phân số', keywords: 'phan so frac'},
  {id: 'm-sqrt', category: 'math', glyph: '√x', insert: '\\sqrt{}', cursorBack: 1, label: 'Căn bậc hai', keywords: 'can bac hai sqrt'},
  {id: 'm-pm', category: 'math', glyph: '±', insert: '\\pm', label: 'Cộng trừ (sai số đo)', keywords: 'cong tru sai so pm'},
  {id: 'm-times', category: 'math', glyph: '×', insert: '\\times', label: 'Dấu nhân chéo', keywords: 'nhan cheo times'},
  {id: 'm-cdot', category: 'math', glyph: '·', insert: '\\cdot', label: 'Dấu nhân chấm', keywords: 'nhan cham cdot'},
  {id: 'm-approx', category: 'math', glyph: '≈', insert: '\\approx', label: 'Xấp xỉ bằng', keywords: 'xap xi approx'},
  {id: 'm-neq', category: 'math', glyph: '≠', insert: '\\neq', label: 'Khác', keywords: 'khac neq'},
  {id: 'm-le', category: 'math', glyph: '≤', insert: '\\le', label: 'Nhỏ hơn hoặc bằng', keywords: 'nho hon bang le'},
  {id: 'm-ge', category: 'math', glyph: '≥', insert: '\\ge', label: 'Lớn hơn hoặc bằng', keywords: 'lon hon bang ge'},
  {id: 'm-propto', category: 'math', glyph: '∝', insert: '\\propto', label: 'Tỉ lệ thuận với', keywords: 'ti le thuan propto'},
  {id: 'm-infty', category: 'math', glyph: '∞', insert: '\\infty', label: 'Vô cực', keywords: 'vo cuc infty'},
  {id: 'm-sum', category: 'math', glyph: '∑', insert: '\\sum_{i=1}^{n} ', label: 'Tổng sigma', keywords: 'tong sum'},
  {id: 'm-int', category: 'math', glyph: '∫', insert: '\\int_{a}^{b} ', label: 'Tích phân', keywords: 'tich phan int'},
  {id: 'm-partial', category: 'math', glyph: '∂', insert: '\\partial', label: 'Đạo hàm riêng', keywords: 'dao ham rieng partial'},
  {id: 'm-ra', category: 'math', glyph: '⇒', insert: '\\Rightarrow', label: 'Suy ra', keywords: 'suy ra mui ten'},
  {id: 'm-lra', category: 'math', glyph: '⇔', insert: '\\Leftrightarrow', label: 'Tương đương', keywords: 'tuong duong'},
  {id: 'm-to', category: 'math', glyph: '→', insert: '\\to', label: 'Mũi tên tiến tới', keywords: 'mui ten tien toi'},
  {id: 'm-vec', category: 'math', glyph: 'v⃗', insert: '\\vec{}', cursorBack: 1, label: 'Vectơ 1 chữ cái', keywords: 'vecto vec'},
  {id: 'm-overvec', category: 'math', glyph: 'AB⃗', insert: '\\overrightarrow{}', cursorBack: 1, label: 'Vectơ nhiều chữ cái', keywords: 'vecto overrightarrow'},
  {id: 'm-bar', category: 'math', glyph: 'x̄', insert: '\\overline{}', cursorBack: 1, label: 'Giá trị trung bình', keywords: 'trung binh overline'},

  // 3. Vật lí & Đơn vị
  {id: 'p-ms', category: 'physics', glyph: 'm/s', insert: '\\text{ m/s}', label: 'Mét trên giây (vận tốc)', keywords: 'van toc met giay'},
  {id: 'p-ms2', category: 'physics', glyph: 'm/s²', insert: '\\text{ m/s}^2', label: 'Mét trên giây bình (gia tốc)', keywords: 'gia toc'},
  {id: 'p-degc', category: 'physics', glyph: '°C', insert: '^\\circ\\text{C}', label: 'Độ C (nhiệt độ)', keywords: 'do c nhiet do celsius'},
  {id: 'p-kelvin', category: 'physics', glyph: 'K', insert: '\\text{ K}', label: 'Kelvin (nhiệt độ tuyệt đối)', keywords: 'kelvin nhiet do'},
  {id: 'p-newton', category: 'physics', glyph: 'N', insert: '\\text{ N}', label: 'Newton (lực)', keywords: 'newton luc'},
  {id: 'p-joule', category: 'physics', glyph: 'J', insert: '\\text{ J}', label: 'Jun (công / năng lượng)', keywords: 'joule jun cong nang luong'},
  {id: 'p-watt', category: 'physics', glyph: 'W', insert: '\\text{ W}', label: 'Oát (công suất)', keywords: 'watt oat cong suat'},
  {id: 'p-hz', category: 'physics', glyph: 'Hz', insert: '\\text{ Hz}', label: 'Héc (tần số)', keywords: 'hz hec tan so'},
  {id: 'p-volt', category: 'physics', glyph: 'V', insert: '\\text{ V}', label: 'Vôn (hiệu điện thế)', keywords: 'volt von dien ap'},
  {id: 'p-amp', category: 'physics', glyph: 'A', insert: '\\text{ A}', label: 'Ampe (cường độ dòng điện)', keywords: 'ampe dong dien'},
  {id: 'p-ohm', category: 'physics', glyph: 'Ω', insert: '\\,\\Omega', label: 'Ôm (điện trở)', keywords: 'ohm om dien tro'},
  {id: 'p-uf', category: 'physics', glyph: 'μF', insert: '\\,\\mu\\text{F}', label: 'Microfara (điện dung)', keywords: 'tu dien microfara'},
  {id: 'p-tesla', category: 'physics', glyph: 'T', insert: '\\text{ T}', label: 'Tesla (cảm ứng từ)', keywords: 'tesla cam ung tu'},
  {id: 'p-wb', category: 'physics', glyph: 'Wb', insert: '\\text{ Wb}', label: 'Vêbe (từ thông)', keywords: 'weber vebe tu thong'},
  {id: 'p-pa', category: 'physics', glyph: 'Pa', insert: '\\text{ Pa}', label: 'Pascal (áp suất)', keywords: 'pascal ap suat'},
  {id: 'p-ev', category: 'physics', glyph: 'eV', insert: '\\text{ eV}', label: 'Êlectron-vôn (vật lí hạt nhân)', keywords: 'ev hat nhan'},
  {id: 'p-kwh', category: 'physics', glyph: 'kWh', insert: '\\text{ kWh}', label: 'Kilôoát-giờ (điện năng)', keywords: 'kwh dien nang'},
  {id: 'p-iso', category: 'physics', glyph: 'ᴬZX', insert: '^{A}_{Z}\\text{X}', label: 'Kí hiệu hạt nhân', keywords: 'hat nhan dong vi'},

  // 4. Công nghệ (Công nghiệp & Nông nghiệp)
  {id: 't-diam', category: 'tech', glyph: '∅', insert: '\\varnothing', label: 'Đường kính (bản vẽ kĩ thuật)', keywords: 'duong kinh phi ban ve'},
  {id: 't-deg', category: 'tech', glyph: '°', insert: '^\\circ', label: 'Độ (góc kĩ thuật)', keywords: 'do goc'},
  {id: 't-perp', category: 'tech', glyph: '⊥', insert: '\\perp', label: 'Vuông góc', keywords: 'vuong goc perp'},
  {id: 't-para', category: 'tech', glyph: '∥', insert: '\\parallel', label: 'Song song', keywords: 'song song parallel'},
  {id: 't-angle', category: 'tech', glyph: '∠', insert: '\\angle', label: 'Kí hiệu góc', keywords: 'goc angle'},
  {id: 't-tri', category: 'tech', glyph: '△', insert: '\\triangle', label: 'Tam giác / đấu tam giác 3 pha', keywords: 'tam giac 3 pha'},
  {id: 't-ac', category: 'tech', glyph: '∼', insert: '\\sim', label: 'Điện xoay chiều (AC)', keywords: 'xoay chieu ac'},
  {id: 't-mm', category: 'tech', glyph: 'mm', insert: '\\text{ mm}', label: 'Milimét (cơ khí)', keywords: 'mm co khi'},
  {id: 't-rpm', category: 'tech', glyph: 'v/p', insert: '\\text{ vòng/phút}', label: 'Tốc độ quay động cơ', keywords: 'rpm vong phut dong co'},
  {id: 't-kw', category: 'tech', glyph: 'kW', insert: '\\text{ kW}', label: 'Kilôoát (công suất máy)', keywords: 'kw may dien'},
  {id: 't-mpa', category: 'tech', glyph: 'MPa', insert: '\\text{ MPa}', label: 'Mêgapascal (độ bền vật liệu)', keywords: 'mpa ben vat lieu'},
  {id: 't-ph', category: 'tech', glyph: 'pH', insert: '\\text{pH}', label: 'Độ pH đất / nước (nông nghiệp)', keywords: 'ph dat nuoc nong nghiep'},
  {id: 't-mgl', category: 'tech', glyph: 'mg/L', insert: '\\text{ mg/L}', label: 'Nồng độ dung dịch / thuỷ sản', keywords: 'mg/l thuy san nong nghiep'},
  {id: 't-kgha', category: 'tech', glyph: 'kg/ha', insert: '\\text{ kg/ha}', label: 'Liều lượng bón / năng suất cây trồng', keywords: 'kg/ha phan bon nang suat'},

  // 5. Gói ex_test
  {id: 'e-true', category: 'extest', glyph: '✓Đúng', insert: '\\True ', label: 'Đánh dấu đáp án đúng (\\True)', keywords: 'true dung dap an'},
  {id: 'e-choice', category: 'extest', glyph: 'ABCD', insert: '\\choice\n  {\\True }\n  {}\n  {}\n  {}', cursorBack: 20, label: 'Khối 4 phương án \\choice', keywords: 'choice trac nghiem'},
  {id: 'e-tf', category: 'extest', glyph: 'Đ/S', insert: '\\choiceTF[t]\n  {\\True }\n  {}\n  {}\n  {}', cursorBack: 20, label: 'Khối 4 ý Đúng/Sai \\choiceTF[t]', keywords: 'choicetf dung sai'},
  {id: 'e-short', category: 'extest', glyph: 'Đáp số', insert: '\\shortans{}', cursorBack: 1, label: 'Đáp án trả lời ngắn \\shortans', keywords: 'shortans tra loi ngan'},
  {id: 'e-sol', category: 'extest', glyph: 'Lời giải', insert: '\\loigiai{\n  \n}', cursorBack: 2, label: 'Khối lời giải \\loigiai', keywords: 'loigiai loi giai'},
  {id: 'e-heva', category: 'extest', glyph: '{Hệ', insert: '\\heva{ & \\\\  & }', cursorBack: 8, label: 'Hệ phương trình \\heva', keywords: 'heva he phuong trinh'},
  {id: 'e-hoac', category: 'extest', glyph: '[Hoặc', insert: '\\hoac{ \\\\ }', cursorBack: 5, label: 'Hoặc \\hoac', keywords: 'hoac'},
  {id: 'e-dot', category: 'extest', glyph: '⋯⋯', insert: '\\dotlineEX{4}', label: 'Chèn 4 dòng chấm tự luận', keywords: 'dotline dong cham'},
];
