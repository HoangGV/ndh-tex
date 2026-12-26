export type DocumentTypeId = 'dethi' | 'phieucanhan' | 'decuong' | 'phieuhoctap' | 'sach';

export type SubjectId = 'vatli' | 'cncn' | 'cnnn';

export interface DocumentTypeMeta {
  id: DocumentTypeId;
  label: string;
  shortDesc: string;
  documentClass: 'article' | 'report';
}

export interface SubjectMeta {
  id: SubjectId;
  label: string;
  shortLabel: string;
  examSubjectTitle: string;
  templateFile: string;
}

export interface ColorThemeOption {
  id: string;
  label: string;
  dam: string;
  vua: string;
  nhat: string;
  phu: string;
}

export interface StyleOption {
  value: string;
  label: string;
  group?: 'normal' | 'floating';
}

export interface DocumentAppearanceConfig {
  /** Loại tài liệu đang hiển thị */
  docType: DocumentTypeId;
  /** Tên màu gói (xanh, tim, ...) hoặc 'custom' */
  colorPreset: string;
  /** Mã màu HEX 6 chữ số không kèm # khi colorPreset === 'custom' */
  customHex: string;
  /** \ndhdauthi{...} — '' nghĩa là không ghi lệnh */
  dauthi: string;
  /** Khung câu hỏi (chọn một): '' | 'cau:<kiểu>' | 'noi:<kiểu>' */
  khungCau: string;
  /** \ndhkieuphan{...} — '' nghĩa là mặc định */
  kieuPhan: string;
  /** \ndhnhancau{...} — '' nghĩa là mặc định */
  nhanCau: string;
  /** \ndhnhanpa{...} — '' nghĩa là mặc định */
  nhanPa: string;
  /** \ndhkieuds{...} — '' nghĩa là mặc định */
  kieuDs: string;
  /** \ndhkieutln{...} — '' nghĩa là mặc định */
  kieuTln: string;
  /** \ndhkieuloigiai{...} — '' nghĩa là mặc định */
  kieuLoiGiai: string;
  /** Bật/tắt \ndhkhungdiem */
  khungDiem: boolean;
  /** Số dòng chấm \ndhdong{n}, 0 nghĩa là không ghi */
  dongCham: number;
  /** Bảng điền đáp án nhanh đầu trang (sinh bằng tabular) */
  bangDapAnNhanh: boolean;
  /** Số câu cho bảng điền đáp án nhanh */
  soCauBangDapAn: number;
  /** Chế độ ẩn/hiện lời giải trên gói ex_test: 'dethi' | 'loigiai' */
  exTestMode: 'dethi' | 'loigiai';
  /** Riêng loại Sách: kiểu bìa \ndhbiakieu */
  kieuBia: string;
  /** Riêng loại Sách: kiểu mở chương \ndhchuong */
  kieuChuong: string;
}

export const DOCUMENT_TYPES: DocumentTypeMeta[] = [
  {
    id: 'dethi',
    label: 'Đề thi',
    shortDesc: 'Đầu đề thi, phân phần I–II–III, trắc nghiệm, đúng/sai, trả lời ngắn và đáp án.',
    documentClass: 'article',
  },
  {
    id: 'phieucanhan',
    label: 'Phiếu cá nhân',
    shortDesc: 'Phiếu luyện tập cá nhân có ô họ tên, khung điểm, lời phê và dòng chấm tự luận.',
    documentClass: 'article',
  },
  {
    id: 'decuong',
    label: 'Đề cương',
    shortDesc: 'Đề cương ôn tập có mục lớn, hộp định nghĩa, ghi nhớ, phương pháp giải và bài tập.',
    documentClass: 'article',
  },
  {
    id: 'phieuhoctap',
    label: 'Phiếu học tập',
    shortDesc: 'Phiếu hoạt động trên lớp theo nhóm/cá nhân kèm ô điền khuyết, dòng viết và câu hỏi.',
    documentClass: 'article',
  },
  {
    id: 'sach',
    label: 'Sách',
    shortDesc: 'Tài liệu/chuyên đề dạng sách (lớp report) có trang bìa, mục lục, mở chương và bài tập.',
    documentClass: 'report',
  },
];

export const SUBJECTS: SubjectMeta[] = [
  {
    id: 'vatli',
    label: 'Vật lí',
    shortLabel: 'Vật lí',
    examSubjectTitle: 'VẬT LÍ',
    templateFile: '/templates/main-3.tex',
  },
  {
    id: 'cncn',
    label: 'Công nghệ công nghiệp',
    shortLabel: 'CN Công nghiệp',
    examSubjectTitle: 'CÔNG NGHỆ CÔNG NGHIỆP',
    templateFile: '/templates/main-1.tex',
  },
  {
    id: 'cnnn',
    label: 'Công nghệ nông nghiệp',
    shortLabel: 'CN Nông nghiệp',
    examSubjectTitle: 'CÔNG NGHỆ NÔNG NGHIỆP',
    templateFile: '/templates/main-2.tex',
  },
];

export const COLOR_THEMES: ColorThemeOption[] = [
  {id: 'xanh', label: 'Xanh dương (Mặc định)', dam: '#0B4F8A', vua: '#1E7FD0', nhat: '#EAF4FD', phu: '#06B6D4'},
  {id: 'tim', label: 'Tím', dam: '#4C1D95', vua: '#7C3AED', nhat: '#F3EEFE', phu: '#EC4899'},
  {id: 'ngoc', label: 'Xanh ngọc', dam: '#0F5E59', vua: '#0D9488', nhat: '#E8F7F5', phu: '#84CC16'},
  {id: 'do', label: 'Đỏ thẫm', dam: '#8B1E2D', vua: '#D3374E', nhat: '#FDEDEF', phu: '#F59E0B'},
  {id: 'cam', label: 'Cam đất', dam: '#9A3412', vua: '#EA7317', nhat: '#FFF3E6', phu: '#F43F5E'},
  {id: 'den', label: 'Đen xám', dam: '#111111', vua: '#555555', nhat: '#F2F2F2', phu: '#9CA3AF'},
  {id: 'hong', label: 'Hồng đậm', dam: '#9D174D', vua: '#DB2777', nhat: '#FDF0F7', phu: '#F97316'},
  {id: 'hophach', label: 'Hổ phách', dam: '#7C4A03', vua: '#D97706', nhat: '#FEF6E7', phu: '#EF4444'},
  {id: 'than', label: 'Xám than', dam: '#1F2937', vua: '#4B5563', nhat: '#F3F4F6', phu: '#38BDF8'},
  {id: 'cham', label: 'Xanh chàm', dam: '#312E81', vua: '#4F46E5', nhat: '#EEF0FE', phu: '#A855F7'},
  {id: 'bien', label: 'Biển sáng', dam: '#075985', vua: '#0284C7', nhat: '#E0F2FE', phu: '#2DD4BF'},
  {id: 'hoanghon', label: 'Hoàng hôn', dam: '#9F1239', vua: '#E11D48', nhat: '#FFF1F2', phu: '#FB923C'},
  {id: 'rung', label: 'Xanh rừng', dam: '#14532D', vua: '#15803D', nhat: '#ECFDF5', phu: '#EAB308'},
  {id: 'hoanggia', label: 'Hoàng gia', dam: '#1E1B4B', vua: '#4338CA', nhat: '#EEF2FF', phu: '#F59E0B'},
  {id: 'sanho', label: 'San hô', dam: '#BE123C', vua: '#F43F5E', nhat: '#FFF1F2', phu: '#FBBF24'},
  {id: 'nho', label: 'Tím nho', dam: '#581C87', vua: '#9333EA', nhat: '#FAF5FF', phu: '#22D3EE'},
];

export const DAUTHI_OPTIONS: StyleOption[] = [
  {value: '', label: 'Không'},
  {value: 'chuan', label: 'Chuẩn'},
  {value: 'khung', label: 'Khung bảng'},
  {value: 'dai', label: 'Dải màu'},
  {value: 'logo', label: 'Logo tròn'},
  {value: 'bang', label: 'Bảng 3 cột'},
  {value: 'gon', label: 'Gọn nhẹ'},
  {value: 'hoavan', label: 'Hoa văn'},
  {value: 'diem', label: 'Kèm khung điểm'},
  {value: 'song', label: 'Sóng chuyển sắc'},
  {value: 'kimcuong', label: 'Kim cương'},
  {value: 'the', label: 'Thẻ 3 khối'},
  {value: 'ruybang', label: 'Ruy-băng'},
  {value: 'hoanggia', label: 'Hoàng gia'},
  {value: 'dem', label: 'Nền đêm'},
  {value: 'vong', label: 'Vòng huy hiệu'},
];

export const KHUNGCAU_OPTIONS: StyleOption[] = [
  {value: '', label: 'Không'},
  {value: 'cau:vien', label: 'Viền bo góc', group: 'normal'},
  {value: 'cau:trai', label: 'Vạch trái', group: 'normal'},
  {value: 'cau:nen', label: 'Nền nhạt', group: 'normal'},
  {value: 'cau:bong', label: 'Đổ bóng nhẹ', group: 'normal'},
  {value: 'cau:gach', label: 'Gạch đáy đứt', group: 'normal'},
  {value: 'noi:huyhieu', label: 'Nổi · Huy hiệu', group: 'floating'},
  {value: 'noi:thenoi', label: 'Nổi · Thẻ tiêu đề', group: 'floating'},
  {value: 'noi:tab', label: 'Nổi · Thẻ tab', group: 'floating'},
  {value: 'noi:neon', label: 'Nổi · Vạch màu phụ', group: 'floating'},
];

export const KIEUPHAN_OPTIONS: StyleOption[] = [
  {value: '', label: 'Mặc định'},
  {value: 'vien', label: 'Viên thuốc + vạch'},
  {value: 'dai', label: 'Dải chuyển sắc'},
  {value: 'the', label: 'Thẻ nền + vạch trái'},
];

export const NHANCAU_OPTIONS: StyleOption[] = [
  {value: '', label: 'Mặc định'},
  {value: 'mau', label: 'Chữ theo màu'},
  {value: 'den', label: 'Chữ đen đậm'},
  {value: 'vien', label: 'Viên viền màu'},
  {value: 'viendac', label: 'Viên đặc'},
  {value: 'huyhieu', label: 'Huy hiệu vạch trái'},
  {value: 'gachchan', label: 'Gạch chân màu'},
  {value: 'ruybang', label: 'Ruy-băng mũi tên'},
  {value: 'co', label: 'Cờ đuôi nheo'},
  {value: 'saovang', label: 'Sao vàng'},
];

export const NHANPA_OPTIONS: StyleOption[] = [
  {value: '', label: 'Mặc định'},
  {value: 'thuong', label: 'Thường (A.)'},
  {value: 'theomau', label: 'Theo màu'},
  {value: 'tron', label: 'Tròn viền'},
  {value: 'trondac', label: 'Tròn đặc'},
  {value: 'trondoi', label: 'Tròn viền đôi'},
  {value: 'vuong', label: 'Vuông viền'},
  {value: 'vuongbo', label: 'Vuông bo góc'},
  {value: 'vuongdac', label: 'Vuông đặc'},
  {value: 'vien', label: 'Viên ngang'},
  {value: 'thoi', label: 'Hình thoi viền'},
  {value: 'thoidac', label: 'Hình thoi đặc'},
  {value: 'lucgiac', label: 'Lục giác viền'},
  {value: 'lucgiacdac', label: 'Lục giác đặc'},
  {value: 'ngugiac', label: 'Ngũ giác viền'},
  {value: 'tamgiac', label: 'Tam giác viền'},
  {value: 'saovang', label: 'Vuông sao vàng'},
];

export const KIEUDS_OPTIONS: StyleOption[] = [
  {value: '', label: 'Mặc định'},
  {value: 'bang', label: 'Bảng gốc ex_test'},
  {value: 'bangoroi', label: 'Bảng ô rời'},
  {value: 'bangoroimau', label: 'Ô rời đa sắc'},
  {value: 'bangoroixanhdo', label: 'Ô rời xanh đỏ'},
  {value: 'bangoroidam', label: 'Ô rời tiêu đề đậm'},
  {value: 'otach', label: 'Ô tách khung'},
  {value: 'xanhdo', label: 'Nút xanh / đỏ'},
  {value: 'vongtron', label: 'Vòng tròn Đ / S'},
  {value: 'danhsach', label: 'Danh sách đơn'},
  {value: 'phieuomr', label: 'Phiếu OMR'},
  {value: 'khungdoi', label: 'Khung viền đôi'},
  {value: 'lucgiac', label: 'Lục giác Đ / S'},
  {value: 'ruybang', label: 'Ruy-băng ý'},
  {value: 'huyhieu', label: 'Huy hiệu Đ / S'},
  {value: 'vien', label: 'Viên tròn'},
  {value: 'hiendai', label: 'Thẻ xen kẽ'},
  {value: 'toigian', label: 'Tối giản Đ / S'},
  {value: 'danhdau', label: 'Dấu trang trái'},
  {value: 'thumuc', label: 'Thư mục có nhãn'},
  {value: 'thoi', label: 'Hình thoi Đ / S'},
  {value: 'chuyensac', label: 'Bảng chuyển sắc'},
  {value: 'tich', label: 'Ô đánh dấu tích'},
];

export const KIEUTLN_OPTIONS: StyleOption[] = [
  {value: '', label: 'Mặc định'},
  {value: 'o4chuan', label: '4 ô chuẩn'},
  {value: 'o4tach', label: '4 ô tách bo góc'},
  {value: 'o4omr', label: '4 ô phiếu OMR'},
  {value: 'o4vien', label: '4 ô chung viền'},
  {value: 'khungbo', label: 'Khung bo góc'},
  {value: 'khungnen', label: 'Khung nền nhạt'},
  {value: 'vien', label: 'Viên thuốc KQ'},
  {value: 'ruybang', label: 'Ruy-băng đáp số'},
  {value: 'khungdoi', label: 'Khung viền đôi'},
  {value: 'thephan', label: 'Thẻ kèm ô điểm'},
  {value: 'phieutron', label: '4 ô tròn'},
  {value: 'dongcham', label: 'Dòng chấm'},
  {value: 'gachchan', label: 'Gạch chân KQ'},
  {value: 'an', label: 'Ẩn ô trả lời'},
];

export const KIEULOIGIAI_OPTIONS: StyleOption[] = [
  {value: '', label: 'Mặc định'},
  {value: 'giua', label: 'Căn giữa'},
  {value: 'trai', label: 'Căn trái gạch chân'},
  {value: 'nhan', label: 'Nhãn màu nổi'},
  {value: 'vach', label: 'Hai vạch ngang'},
];

export const KIEUBIA_OPTIONS: StyleOption[] = [
  {value: 'mang', label: 'Mảng hình học'},
  {value: 'khung', label: 'Khung bo đôi'},
  {value: 'soc', label: 'Sọc mờ ngang'},
  {value: 'tron', label: 'Hình tròn'},
  {value: 'luoi', label: 'Lưới đồ thị'},
  {value: 'cheo', label: 'Dải chéo'},
  {value: 'vien', label: 'Viền gáy trái'},
  {value: 'toigian', label: 'Tối giản'},
  {value: 'kimcuong', label: 'Kim cương đa giác'},
  {value: 'songlon', label: 'Sóng lớn'},
  {value: 'luc', label: 'Lục giác'},
  {value: 'neon', label: 'Nền tối công thức'},
  {value: 'hoanghon', label: 'Hoàng hôn núi'},
];

export const KIEUCHUONG_OPTIONS: StyleOption[] = [
  {value: '', label: 'Mặc định'},
  {value: 'dai', label: 'Dải màu ngang'},
  {value: 'solon', label: 'Số chương lớn'},
  {value: 'ruybang', label: 'Ruy-băng giữa'},
  {value: 'khoi', label: 'Khối vuông'},
  {value: 'vien', label: 'Khung bo tròn'},
  {value: 'toigian', label: 'Tối giản'},
  {value: 'song', label: 'Sóng chuyển sắc'},
  {value: 'the', label: 'Lục giác giữa'},
];

export function createDefaultAppearanceConfig(docType: DocumentTypeId = 'dethi'): DocumentAppearanceConfig {
  return {
    docType,
    colorPreset: 'xanh',
    customHex: '2563EB',
    dauthi: docType === 'dethi' ? 'chuan' : '',
    khungCau: '',
    kieuPhan: '',
    nhanCau: '',
    nhanPa: '',
    kieuDs: '',
    kieuTln: '',
    kieuLoiGiai: '',
    khungDiem: docType === 'phieucanhan',
    dongCham: docType === 'phieucanhan' ? 4 : 0,
    bangDapAnNhanh: false,
    soCauBangDapAn: 12,
    exTestMode: 'dethi',
    kieuBia: 'mang',
    kieuChuong: docType === 'sach' ? 'dai' : '',
  };
}

export function resolveActivePalette(config: Pick<DocumentAppearanceConfig, 'colorPreset' | 'customHex'>): {
  dam: string;
  vua: string;
  nhat: string;
  phu: string;
} {
  if (config.colorPreset === 'custom') {
    const clean = config.customHex.replace(/^#/, '').trim();
    const hex = /^[0-9a-fA-F]{6}$/.test(clean) ? `#${clean}` : '#1E7FD0';
    return {
      dam: darkenHex(hex, 0.28),
      vua: hex,
      nhat: lightenHex(hex, 0.9),
      phu: '#06B6D4',
    };
  }
  const found = COLOR_THEMES.find((c) => c.id === config.colorPreset) ?? COLOR_THEMES[0];
  return {dam: found.dam, vua: found.vua, nhat: found.nhat, phu: found.phu};
}

function darkenHex(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.round(((n >> 16) & 255) * (1 - amount)));
  const g = Math.max(0, Math.round(((n >> 8) & 255) * (1 - amount)));
  const b = Math.max(0, Math.round((n & 255) * (1 - amount)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function lightenHex(hex: string, ratio: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) + (255 - ((n >> 16) & 255)) * ratio));
  const g = Math.min(255, Math.round(((n >> 8) & 255) + (255 - ((n >> 8) & 255)) * ratio));
  const b = Math.min(255, Math.round((n & 255) + (255 - (n & 255)) * ratio));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
