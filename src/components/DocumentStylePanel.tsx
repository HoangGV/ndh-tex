import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  FileBadge2,
  FlaskConical,
  RotateCcw,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  COLOR_THEMES,
  DAUTHI_OPTIONS,
  DOCUMENT_TYPES,
  KHUNGCAU_OPTIONS,
  KIEUBIA_OPTIONS,
  KIEUCHUONG_OPTIONS,
  KIEUDS_OPTIONS,
  KIEULOIGIAI_OPTIONS,
  KIEUPHAN_OPTIONS,
  KIEUTLN_OPTIONS,
  NHANCAU_OPTIONS,
  NHANPA_OPTIONS,
  resolveActivePalette,
  SUBJECTS,
  type DocumentAppearanceConfig,
  type DocumentTypeId,
  type StyleOption,
  type SubjectId,
} from '../templates/ndhtexCatalog';
import {StyleThumbnail, type ThumbnailCategory} from './StyleThumbnail';

interface DocumentStylePanelProps {
  config: DocumentAppearanceConfig;
  currentSubject: SubjectId;
  detectedQuestionCount: number;
  hasNdhtexSty: boolean;
  onUpdateConfig: (next: DocumentAppearanceConfig) => void;
  onResetDefaults: () => void;
  onSwitchDocumentTypeFrame: (docType: DocumentTypeId, subject: SubjectId) => Promise<void>;
  onOpenExamMetadata?: () => void;
  onOpenDevTestRunner?: () => void;
}

type SectionKey =
  | 'dauthi'
  | 'khungcau'
  | 'nhancau'
  | 'nhanpa'
  | 'kieuds'
  | 'kieutln'
  | 'kieuphan'
  | 'kieuloigiai'
  | 'kieubia'
  | 'kieuchuong';

export function DocumentStylePanel({
  config,
  currentSubject,
  detectedQuestionCount,
  hasNdhtexSty,
  onUpdateConfig,
  onResetDefaults,
  onSwitchDocumentTypeFrame,
  onOpenExamMetadata,
  onOpenDevTestRunner,
}: DocumentStylePanelProps) {
  const [openSection, setOpenSection] = useState<SectionKey | null>('dauthi');
  const [pendingDocType, setPendingDocType] = useState<DocumentTypeId | null>(null);
  const [pendingSubject, setPendingSubject] = useState<SubjectId>(currentSubject);
  const [switchingFrame, setSwitchingFrame] = useState(false);

  const palette = useMemo(
    () => resolveActivePalette({colorPreset: config.colorPreset, customHex: config.customHex}),
    [config.colorPreset, config.customHex]
  );

  // Cảnh báo nếu chọn đồng thời khung nổi (\ndhkhungnoi) và nhãn câu (\ndhnhancau)
  const floatingFrameLabelConflict =
    config.khungCau.startsWith('noi:') && Boolean(config.nhanCau);

  const toggleSection = (key: SectionKey) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const renderStyleAccordion = (params: {
    sectionKey: SectionKey;
    title: string;
    category: ThumbnailCategory;
    options: StyleOption[];
    value: string;
    onChange: (nextVal: string) => void;
    note?: string;
  }) => {
    const isOpen = openSection === params.sectionKey;
    const activeOption = params.options.find((o) => o.value === params.value);
    const activeLabel = activeOption?.label ?? 'Mặc định';

    return (
      <div className="border-b border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => toggleSection(params.sectionKey)}
          className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition-colors hover:text-zinc-950 dark:hover:text-white"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            )}
            <span className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
              {params.title}
            </span>
          </div>
          <span className="max-w-[110px] truncate text-[11px] text-[#4168e1] dark:text-blue-400">
            {activeLabel}
          </span>
        </button>

        {isOpen && (
          <div className="space-y-2 pb-3">
            {params.note && (
              <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {params.note}
              </p>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              {params.options.map((opt) => {
                const selected = params.value === opt.value;
                return (
                  <button
                    key={opt.value || '__default'}
                    type="button"
                    onClick={() => params.onChange(opt.value)}
                    className={`flex flex-col gap-1 rounded-md border p-1.5 text-left transition-colors ${
                      selected
                        ? 'border-[#4168e1] bg-[#4168e1]/8 ring-1 ring-[#4168e1]/30 dark:border-blue-500 dark:bg-[#4168e1]/15'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="overflow-hidden rounded border border-zinc-100 dark:border-zinc-800">
                      <StyleThumbnail
                        category={params.category}
                        value={opt.value}
                        palette={palette}
                      />
                    </div>
                    <span
                      className={`truncate text-[10px] font-medium ${
                        selected
                          ? 'text-[#4168e1] dark:text-blue-300'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                      title={opt.label}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Thanh tiêu đề + Nút Về mặc định */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">Giao diện tài liệu</h3>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {hasNdhtexSty ? 'Dùng chung ndhtex.sty' : 'Sẽ tự chép ndhtex.sty khi áp dụng'}
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          title="Xoá hết các lệnh tuỳ biến giao diện và đưa về mặc định"
          className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 whitespace-nowrap transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Về mặc định</span>
        </button>
      </div>

      {onOpenExamMetadata && (
        <button
          type="button"
          onClick={onOpenExamMetadata}
          className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-[#4168e1]/35 bg-[#4168e1]/8 px-3 text-[11px] font-medium text-[#4168e1] transition-colors hover:bg-[#4168e1]/15 dark:border-blue-500/40 dark:bg-[#4168e1]/15 dark:text-blue-300 dark:hover:bg-[#4168e1]/25"
        >
          <FileBadge2 className="h-3.5 w-3.5" />
          <span>Chỉnh tiêu ngữ &amp; thông tin đề</span>
        </button>
      )}

      {/* 1. Loại tài liệu */}
      <section className="space-y-2 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
        <span className="block font-semibold text-zinc-900 dark:text-zinc-100">Loại tài liệu</span>
        <div className="grid grid-cols-2 gap-1.5">
          {DOCUMENT_TYPES.map((dt) => {
            const active = config.docType === dt.id;
            return (
              <button
                key={dt.id}
                type="button"
                onClick={() => {
                  if (dt.id === config.docType) {
                    setPendingDocType(null);
                    return;
                  }
                  setPendingSubject(currentSubject);
                  setPendingDocType(dt.id);
                }}
                className={`h-7 rounded-md border px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#4168e1] bg-[#4168e1] text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                {dt.label}
              </button>
            );
          })}
        </div>

        {/* Xác nhận nội tuyến khi đổi loại tài liệu (vì thay đổi khung main.tex) */}
        {pendingDocType && (
          <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50/90 p-2.5 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="leading-relaxed">
              Chuyển khung <code className="font-mono">main.tex</code> sang loại{' '}
              <strong>{DOCUMENT_TYPES.find((d) => d.id === pendingDocType)?.label}</strong> sẽ nạp
              khung mẫu mới theo môn đã chọn:
            </p>
            <div className="flex flex-wrap gap-1">
              {SUBJECTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPendingSubject(s.id)}
                  className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                    pendingSubject === s.id
                      ? 'border-[#4168e1] bg-[#4168e1] text-white'
                      : 'border-amber-300 bg-white text-zinc-700 dark:border-amber-800 dark:bg-zinc-900 dark:text-zinc-300'
                  }`}
                >
                  {s.shortLabel}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-end gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setPendingDocType(null)}
                className="rounded border border-amber-300 px-2 py-1 text-[11px] hover:bg-amber-100 dark:border-amber-800 dark:hover:bg-amber-900/40"
              >
                Huỷ
              </button>
              <button
                type="button"
                disabled={switchingFrame}
                onClick={async () => {
                  setSwitchingFrame(true);
                  try {
                    await onSwitchDocumentTypeFrame(pendingDocType, pendingSubject);
                    setPendingDocType(null);
                  } finally {
                    setSwitchingFrame(false);
                  }
                }}
                className="rounded bg-[#4168e1] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#3557c4] disabled:opacity-60"
              >
                {switchingFrame ? 'Đang nạp…' : 'Áp dụng khung'}
              </button>
            </div>
          </div>
        )}

        {/* Ẩn/hiện lời giải (ex_test) */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => onUpdateConfig({...config, exTestMode: 'dethi'})}
            className={`h-7 rounded border text-[11px] font-medium transition-colors ${
              config.exTestMode === 'dethi'
                ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            Bản đề thi
          </button>
          <button
            type="button"
            onClick={() => onUpdateConfig({...config, exTestMode: 'loigiai'})}
            className={`h-7 rounded border text-[11px] font-medium transition-colors ${
              config.exTestMode === 'loigiai'
                ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            Hiện lời giải
          </button>
        </div>
      </section>

      {/* 2. Màu chủ đề (16 màu gói + màu tự chọn \ndhmaurieng) */}
      <section className="space-y-2 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">Màu chủ đề</span>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {config.colorPreset === 'custom'
              ? `#${config.customHex}`
              : COLOR_THEMES.find((c) => c.id === config.colorPreset)?.label ?? 'Xanh dương'}
          </span>
        </div>

        <div className="grid grid-cols-8 gap-1.5">
          {COLOR_THEMES.map((c) => {
            const active = config.colorPreset === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onUpdateConfig({...config, colorPreset: c.id})}
                title={c.label}
                className={`flex h-6 w-full items-center justify-center rounded border transition-transform ${
                  active
                    ? 'scale-105 border-zinc-900 ring-2 ring-[#4168e1]/40 dark:border-white'
                    : 'border-zinc-200 hover:scale-105 dark:border-zinc-700'
                }`}
                style={{backgroundColor: c.vua}}
              >
                {active && <Check className="h-3 w-3 text-white drop-shadow" />}
              </button>
            );
          })}
        </div>

        {/* Màu tự chọn (\ndhmaurieng{HEX}) */}
        <div className="flex items-center gap-2 pt-1">
          <input
            type="color"
            aria-label="Chọn màu tuỳ chỉnh"
            value={`#${/^[0-9a-fA-F]{6}$/.test(config.customHex) ? config.customHex : '2563EB'}`}
            onChange={(e) => {
              const hex = e.target.value.replace(/^#/, '').toUpperCase();
              onUpdateConfig({...config, colorPreset: 'custom', customHex: hex});
            }}
            className="h-7 w-8 cursor-pointer rounded border border-zinc-300 bg-transparent p-0.5 dark:border-zinc-700"
          />
          <div className="flex flex-1 items-center rounded-md border border-zinc-200 bg-white px-2 dark:border-zinc-700 dark:bg-zinc-900">
            <span className="font-mono text-[11px] text-zinc-400">#</span>
            <input
              type="text"
              maxLength={6}
              value={config.customHex}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9a-fA-F]/g, '').toUpperCase().slice(0, 6);
                onUpdateConfig({
                  ...config,
                  colorPreset: raw.length === 6 ? 'custom' : config.colorPreset,
                  customHex: raw,
                });
              }}
              placeholder="2563EB"
              className="h-7 w-full bg-transparent pl-1 font-mono text-[11px] text-zinc-900 focus:outline-none dark:text-zinc-100"
            />
          </div>
          <button
            type="button"
            onClick={() => onUpdateConfig({...config, colorPreset: 'custom'})}
            className={`h-7 rounded border px-2 text-[10px] font-medium whitespace-nowrap ${
              config.colorPreset === 'custom'
                ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:text-blue-300'
                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            Màu riêng
          </button>
        </div>
      </section>

      {/* Cảnh báo xung đột Khung nổi + Nhãn câu */}
      {floatingFrameLabelConflict && (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Khung nổi ghi đè Nhãn câu</p>
            <p className="mt-0.5">
              Khung nổi (<code className="font-mono">\ndhkhungnoi</code>) tự gắn nhãn «Câu n» lên
              viền khung, nên tuỳ chọn <strong>Nhãn câu</strong> sẽ không làm thay đổi hiển thị.
              Hãy chọn <strong>Khung câu thường</strong> hoặc <strong>Không</strong> nếu muốn thấy
              hiệu ứng Nhãn câu.
            </p>
          </div>
        </div>
      )}

      {/* 3. Các mục tuỳ chọn kiểu kèm ảnh thu nhỏ SVG */}
      <div>
        {config.docType === 'dethi' &&
          renderStyleAccordion({
            sectionKey: 'dauthi',
            title: 'Đầu đề thi',
            category: 'dauthi',
            options: DAUTHI_OPTIONS,
            value: config.dauthi,
            onChange: (v) => onUpdateConfig({...config, dauthi: v}),
          })}

        {config.docType === 'sach' && (
          <>
            {renderStyleAccordion({
              sectionKey: 'kieubia',
              title: 'Kiểu bìa sách',
              category: 'kieubia',
              options: KIEUBIA_OPTIONS,
              value: config.kieuBia,
              onChange: (v) => onUpdateConfig({...config, kieuBia: v}),
            })}
            {renderStyleAccordion({
              sectionKey: 'kieuchuong',
              title: 'Kiểu mở chương',
              category: 'kieuchuong',
              options: KIEUCHUONG_OPTIONS,
              value: config.kieuChuong,
              onChange: (v) => onUpdateConfig({...config, kieuChuong: v}),
            })}
          </>
        )}

        {renderStyleAccordion({
          sectionKey: 'khungcau',
          title: 'Khung câu hỏi',
          category: 'khungcau',
          options: KHUNGCAU_OPTIONS,
          value: config.khungCau,
          onChange: (v) => onUpdateConfig({...config, khungCau: v}),
          note: 'Chọn một kiểu: khung thường (\\ndhkhungcau) hoặc khung nổi gắn tiêu đề (\\ndhkhungnoi).',
        })}

        {renderStyleAccordion({
          sectionKey: 'nhancau',
          title: 'Nhãn câu hỏi',
          category: 'nhancau',
          options: NHANCAU_OPTIONS,
          value: config.nhanCau,
          onChange: (v) => onUpdateConfig({...config, nhanCau: v}),
        })}

        {renderStyleAccordion({
          sectionKey: 'nhanpa',
          title: 'Nhãn phương án A–D',
          category: 'nhanpa',
          options: NHANPA_OPTIONS,
          value: config.nhanPa,
          onChange: (v) => onUpdateConfig({...config, nhanPa: v}),
        })}

        {renderStyleAccordion({
          sectionKey: 'kieuds',
          title: 'Trắc nghiệm Đúng / Sai',
          category: 'kieuds',
          options: KIEUDS_OPTIONS,
          value: config.kieuDs,
          onChange: (v) => onUpdateConfig({...config, kieuDs: v}),
        })}

        {renderStyleAccordion({
          sectionKey: 'kieutln',
          title: 'Trả lời ngắn',
          category: 'kieutln',
          options: KIEUTLN_OPTIONS,
          value: config.kieuTln,
          onChange: (v) => onUpdateConfig({...config, kieuTln: v}),
        })}

        {config.docType === 'dethi' &&
          renderStyleAccordion({
            sectionKey: 'kieuphan',
            title: 'Tiêu đề phần (I, II, III)',
            category: 'kieuphan',
            options: KIEUPHAN_OPTIONS,
            value: config.kieuPhan,
            onChange: (v) => onUpdateConfig({...config, kieuPhan: v}),
          })}

        {renderStyleAccordion({
          sectionKey: 'kieuloigiai',
          title: 'Tiêu đề lời giải',
          category: 'kieuloigiai',
          options: KIEULOIGIAI_OPTIONS,
          value: config.kieuLoiGiai,
          onChange: (v) => onUpdateConfig({...config, kieuLoiGiai: v}),
        })}
      </div>

      {/* 4. Bổ sung trên trang: Khung điểm, Bảng điền đáp án nhanh, Dòng chấm */}
      {config.docType !== 'sach' && (
        <section className="space-y-3 pt-1">
          <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">Thành phần trên trang</h4>

          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="text-zinc-700 dark:text-zinc-300">Khung điểm và lời phê</span>
            <input
              type="checkbox"
              checked={config.khungDiem}
              onChange={(e) => onUpdateConfig({...config, khungDiem: e.target.checked})}
              className="h-4 w-4 accent-[#4168e1]"
            />
          </label>

          <div className="space-y-2">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-zinc-700 dark:text-zinc-300">
                Bảng điền đáp án nhanh đầu trang
              </span>
              <input
                type="checkbox"
                checked={config.bangDapAnNhanh}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    bangDapAnNhanh: e.target.checked,
                    soCauBangDapAn: config.soCauBangDapAn || detectedQuestionCount,
                  })
                }
                className="h-4 w-4 accent-[#4168e1]"
              />
            </label>

            {config.bangDapAnNhanh && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-zinc-200 bg-zinc-50/70 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/50">
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400">Số câu (tabular)</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={config.soCauBangDapAn}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                      onUpdateConfig({...config, soCauBangDapAn: val});
                    }}
                    className="h-6 w-14 rounded border border-zinc-300 bg-white px-1.5 text-center font-mono text-[11px] tabular-nums text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig({...config, soCauBangDapAn: detectedQuestionCount})
                    }
                    title={`Tự đếm từ tệp hiện tại (${detectedQuestionCount} câu)`}
                    className="text-[10px] font-medium text-[#4168e1] hover:underline dark:text-blue-400"
                  >
                    Tự đếm ({detectedQuestionCount})
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-700 dark:text-zinc-300">Dòng chấm viết tự luận</span>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                {config.dongCham > 0 ? `${config.dongCham} dòng` : 'Không'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[0, 2, 4, 6, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onUpdateConfig({...config, dongCham: n})}
                  className={`h-7 rounded border text-[11px] font-medium tabular-nums transition-colors ${
                    config.dongCham === n
                      ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  {n === 0 ? 'Không' : n}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Nút kiểm thử giao diện (CHỈ HIỂN THỊ Ở CHẾ ĐỘ PHÁT TRIỂN) */}
      {import.meta.env.DEV && onOpenDevTestRunner && (
        <section className="border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
          <button
            type="button"
            onClick={onOpenDevTestRunner}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-[#4168e1]/60 bg-[#4168e1]/5 px-3 text-[11px] font-medium text-[#4168e1] transition-colors hover:bg-[#4168e1]/12 dark:border-blue-500/50 dark:text-blue-300"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Kiểm thử lần lượt mọi giá trị (DEV)</span>
          </button>
        </section>
      )}
    </div>
  );
}
