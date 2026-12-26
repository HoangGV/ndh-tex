import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderPlus,
  ImageDown,
  Loader2,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {
  exportDocumentArtifacts,
  inspectPdfDocument,
  parsePageRangeExpression,
  renderPreviewDataUrl,
  slugifyExportName,
  triggerArtifactDownload,
  type ExportDpi,
  type ExportFormat,
  type PdfDocumentInfo,
} from '../compiler/pdfExporter';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  pdfBytes: Uint8Array | null;
  projectName: string;
  onSaveToProjectImages?: (filename: string, bytes: Uint8Array) => Promise<string | null>;
}

const FORMAT_OPTIONS: Array<{
  id: ExportFormat;
  label: string;
  desc: string;
}> = [
  {id: 'pdf', label: 'PDF', desc: 'Tài liệu gốc in ấn'},
  {id: 'png', label: 'PNG', desc: 'Ảnh sắc nét, giữ trong suốt'},
  {id: 'jpg', label: 'JPG', desc: 'Ảnh nhẹ, gửi Zalo / LMS'},
  {id: 'svg', label: 'SVG', desc: 'Khung SVG chuẩn kích thước trang'},
];

export function ExportModal({
  open,
  onClose,
  pdfBytes,
  projectName,
  onSaveToProjectImages,
}: ExportModalProps) {
  const [docInfo, setDocInfo] = useState<PdfDocumentInfo | null>(null);
  const [format, setFormat] = useState<ExportFormat>('png');
  const [pageScope, setPageScope] = useState<'all' | 'current' | 'custom'>('current');
  const [customRange, setCustomRange] = useState<string>('1');
  const [previewPage, setPreviewPage] = useState<number>(1);
  const [dpi, setDpi] = useState<ExportDpi>(300);
  const [jpgQuality, setJpgQuality] = useState<number>(92);
  const [autoCrop, setAutoCrop] = useState<boolean>(false);
  const [transparentBackground, setTransparentBackground] = useState<boolean>(false);
  const [stitchVertical, setStitchVertical] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string>('');

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFileName(slugifyExportName(projectName));
    setStatusMessage(null);
    setErrorMessage(null);
  }, [open, projectName]);

  useEffect(() => {
    if (!open || !pdfBytes) {
      setDocInfo(null);
      return;
    }
    let cancelled = false;
    inspectPdfDocument(pdfBytes)
      .then((info) => {
        if (cancelled) return;
        setDocInfo(info);
        setPreviewPage((p) => Math.max(1, Math.min(info.numPages, p)));
        setCustomRange(info.numPages > 1 ? `1-${info.numPages}` : '1');
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(err instanceof Error ? err.message : 'Không đọc được tệp PDF.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, pdfBytes]);

  useEffect(() => {
    if (!open || !pdfBytes || !docInfo) return;
    let cancelled = false;
    setPreviewLoading(true);

    const timer = window.setTimeout(() => {
      renderPreviewDataUrl(pdfBytes, previewPage, {
        maxWidthPx: 460,
        autoCrop: format !== 'pdf' && autoCrop,
        transparentBackground:
          (format === 'png' || format === 'svg') && transparentBackground,
      })
        .then((res) => {
          if (!cancelled) {
            setPreviewUrl(res.dataUrl);
            setPreviewLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) setPreviewLoading(false);
        });
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, pdfBytes, docInfo, previewPage, format, autoCrop, transparentBackground]);

  const selectedPages = useMemo(() => {
    const total = docInfo?.numPages ?? 1;
    if (pageScope === 'all') {
      return Array.from({length: total}, (_, i) => i + 1);
    }
    if (pageScope === 'current') {
      return [Math.max(1, Math.min(total, previewPage))];
    }
    const parsed = parsePageRangeExpression(customRange, total);
    return parsed.length > 0 ? parsed : [1];
  }, [docInfo, pageScope, previewPage, customRange]);

  const currentPageMeta = useMemo(() => {
    if (!docInfo) return null;
    return docInfo.pages.find((p) => p.pageNumber === previewPage) ?? docInfo.pages[0] ?? null;
  }, [docInfo, previewPage]);

  const estimatedPixelSize = useMemo(() => {
    if (!currentPageMeta) return null;
    const w = Math.round((currentPageMeta.widthPt * dpi) / 72);
    const h = Math.round((currentPageMeta.heightPt * dpi) / 72);
    const wMm = Math.round((currentPageMeta.widthPt * 25.4) / 72);
    const hMm = Math.round((currentPageMeta.heightPt * 25.4) / 72);
    return {w, h, wMm, hMm};
  }, [currentPageMeta, dpi]);

  const runExport = async (destination: 'download' | 'project') => {
    if (!pdfBytes) return;
    setExporting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const artifacts = await exportDocumentArtifacts({
        pdfBytes,
        format,
        pageNumbers: selectedPages,
        dpi,
        jpgQuality: jpgQuality / 100,
        autoCrop,
        transparentBackground,
        stitchVertical,
        baseFileName: fileName || projectName,
      });

      if (destination === 'download') {
        for (const item of artifacts) {
          triggerArtifactDownload(item);
        }
        setStatusMessage(
          artifacts.length === 1
            ? `Đã tải xuống «${artifacts[0].fileName}».`
            : `Đã tải xuống ${artifacts.length} tệp (${format.toUpperCase()}).`
        );
      } else if (onSaveToProjectImages) {
        const savedPaths: string[] = [];
        for (const item of artifacts) {
          const saved = await onSaveToProjectImages(item.fileName, item.bytes);
          if (saved) savedPaths.push(saved);
        }
        setStatusMessage(
          savedPaths.length === 1
            ? `Đã lưu vào dự án tại «${savedPaths[0]}».`
            : `Đã lưu ${savedPaths.length} tệp ảnh vào thư mục images/.`
        );
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Xuất tệp thất bại.');
    } finally {
      setExporting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Xuất tài liệu và xuất ảnh PDF, SVG, PNG, JPG"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
      >
        {/* Tiêu đề */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <ImageDown className="h-4 w-4 text-[#4168e1] dark:text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold">Xuất tài liệu & xuất ảnh chất lượng cao</h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Xuất PDF, PNG, JPG hoặc SVG trực tiếp trên trình duyệt — dùng cho bài giảng PowerPoint, Word, đề thi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Đóng hộp thoại (Esc)"
            className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!pdfBytes ? (
          <div className="p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Chưa có bản PDF để xuất. Hãy bấm <strong>Biên dịch</strong> trước rồi mở lại mục Xuất tệp & ảnh.
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Cột trái: Xem trước trang */}
            <div className="flex min-h-[260px] flex-1 flex-col items-center justify-between border-b border-zinc-200 bg-zinc-100/80 p-4 md:border-r md:border-b-0 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="flex w-full items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                <span className="tabular-nums">
                  Xem trước trang {previewPage} / {docInfo?.numPages ?? 1}
                </span>
                {estimatedPixelSize && (
                  <span className="font-mono text-[11px] tabular-nums">
                    {format === 'pdf'
                      ? `${estimatedPixelSize.wMm} × ${estimatedPixelSize.hMm} mm`
                      : `${estimatedPixelSize.w} × ${estimatedPixelSize.h} px (${dpi} DPI)`}
                  </span>
                )}
              </div>

              <div className="my-3 flex min-h-0 flex-1 items-center justify-center overflow-auto">
                {previewLoading && !previewUrl ? (
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang dựng bản xem trước…</span>
                  </div>
                ) : previewUrl ? (
                  <div
                    className={`relative rounded border border-zinc-300 shadow-sm dark:border-zinc-700 ${
                      (format === 'png' || format === 'svg') && transparentBackground
                        ? 'bg-[repeating-conic-gradient(#e4e4e7_0%_25%,#ffffff_0%_50%)] bg-[length:14px_14px]'
                        : 'bg-white'
                    }`}
                  >
                    <img
                      src={previewUrl}
                      alt={`Xem trước trang ${previewPage}`}
                      className="max-h-[42vh] w-auto object-contain md:max-h-[54vh]"
                    />
                    {previewLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-zinc-950/60">
                        <Loader2 className="h-5 w-5 animate-spin text-[#4168e1]" />
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              {docInfo && docInfo.numPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={previewPage <= 1}
                    onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                    className="flex h-7 w-7 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="text-xs font-medium tabular-nums">
                    Trang {previewPage} / {docInfo.numPages}
                  </span>
                  <button
                    type="button"
                    disabled={previewPage >= docInfo.numPages}
                    onClick={() => setPreviewPage((p) => Math.min(docInfo.numPages, p + 1))}
                    className="flex h-7 w-7 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Cột phải: Cấu hình xuất */}
            <div className="flex w-full shrink-0 flex-col justify-between p-5 md:w-[360px]">
              <div className="space-y-4 overflow-auto pr-0.5">
                {/* Chọn định dạng */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Định dạng xuất
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FORMAT_OPTIONS.map((opt) => {
                      const active = format === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFormat(opt.id)}
                          className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:border-blue-500 dark:bg-[#4168e1]/20 dark:text-blue-300'
                              : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <div className="text-xs font-semibold">{opt.label}</div>
                          <div className="text-[10.5px] opacity-80">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tên tệp */}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Tên tệp xuất
                  </label>
                  <div className="flex items-center overflow-hidden rounded-md border border-zinc-300 bg-white focus-within:border-[#4168e1] dark:border-zinc-700 dark:bg-zinc-900">
                    <input
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 font-mono text-xs focus:outline-none"
                    />
                    <span className="border-l border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                      .{format}
                    </span>
                  </div>
                </div>

                {/* Phạm vi trang & Độ phân giải (chỉ khi xuất ảnh/SVG) */}
                {format !== 'pdf' && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        Phạm vi trang
                      </label>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          {id: 'current', label: `Trang ${previewPage}`},
                          {id: 'all', label: `Tất cả (${docInfo?.numPages ?? 1})`},
                          {id: 'custom', label: 'Tuỳ chọn'},
                        ].map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              setPageScope(item.id as 'current' | 'all' | 'custom')
                            }
                            className={`rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${
                              pageScope === item.id
                                ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:text-blue-300'
                                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                      {pageScope === 'custom' && (
                        <input
                          type="text"
                          value={customRange}
                          onChange={(e) => setCustomRange(e.target.value)}
                          placeholder="Ví dụ: 1, 3-5"
                          className="mt-2 w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      )}
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        Độ phân giải (DPI)
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([150, 300, 600] as ExportDpi[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDpi(d)}
                            className={`rounded-md border px-2 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                              dpi === d
                                ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:text-blue-300'
                                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {d} DPI
                          </button>
                        ))}
                      </div>
                    </div>

                    {format === 'jpg' && (
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                            Chất lượng ảnh JPG
                          </span>
                          <span className="font-mono tabular-nums text-zinc-500">
                            {jpgQuality}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={65}
                          max={100}
                          value={jpgQuality}
                          onChange={(e) => setJpgQuality(Number(e.target.value))}
                          className="w-full accent-[#4168e1]"
                        />
                      </div>
                    )}

                    {/* Tuỳ chọn xử lí ảnh */}
                    <div className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={autoCrop}
                          onChange={(e) => setAutoCrop(e.target.checked)}
                          className="rounded border-zinc-300 accent-[#4168e1]"
                        />
                        <span>Tự động cắt sát lề trắng xung quanh nội dung</span>
                      </label>

                      {(format === 'png' || format === 'svg') && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                          <input
                            type="checkbox"
                            checked={transparentBackground}
                            onChange={(e) => setTransparentBackground(e.target.checked)}
                            className="rounded border-zinc-300 accent-[#4168e1]"
                          />
                          <span>Nền trong suốt (dán lên slide màu tối/sáng)</span>
                        </label>
                      )}

                      {selectedPages.length > 1 && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                          <input
                            type="checkbox"
                            checked={stitchVertical}
                            onChange={(e) => setStitchVertical(e.target.checked)}
                            className="rounded border-zinc-300 accent-[#4168e1]"
                          />
                          <span>
                            Ghép {selectedPages.length} trang thành 1 ảnh dọc duy nhất
                          </span>
                        </label>
                      )}
                    </div>
                  </>
                )}

                {errorMessage && (
                  <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    {errorMessage}
                  </p>
                )}

                {statusMessage && (
                  <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{statusMessage}</span>
                  </div>
                )}
              </div>

              {/* Nút xuất */}
              <div className="mt-5 flex flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => runExport('download')}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#4168e1] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3557c4] disabled:opacity-60"
                >
                  {exporting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {exporting
                      ? 'Đang xử lí…'
                      : `Tải xuống ${format.toUpperCase()}${
                          format !== 'pdf' && selectedPages.length > 1 && !stitchVertical
                            ? ` (${selectedPages.length} tệp)`
                            : ''
                        }`}
                  </span>
                </button>

                {format !== 'pdf' && onSaveToProjectImages && (
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => runExport('project')}
                    className="flex w-full items-center justify-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>Lưu trực tiếp vào thư mục images/</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
