import {Check, Clipboard, Image as ImageIcon, ImagePlus, Upload, X} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {getBaseName} from '../storage/fileTreeUtils';
import type {ProjectFileRecord} from '../storage/types';

type ImageLayoutMode = 'figure' | 'center' | 'immini';

interface ImageInsertModalProps {
  open: boolean;
  files: ProjectFileRecord[];
  onClose: () => void;
  onAddImageFile: (targetDir: string, filename: string, bytes: Uint8Array) => Promise<string | null>;
  onInsertLatex: (latex: string) => void;
}

const SUPPORTED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.pdf', '.svg', '.webp']);

function sanitizeImageFilename(rawName: string): string {
  const normalized = rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return normalized || `hinh-${Date.now()}.png`;
}

async function normalizeImageForLatex(file: File): Promise<{filename: string; bytes: Uint8Array}> {
  const lower = file.name.toLowerCase();
  const isWebp = lower.endsWith('.webp') || file.type === 'image/webp';

  if (isWebp) {
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const base = sanitizeImageFilename(file.name.replace(/\.webp$/i, ''));
          return {
            filename: base.endsWith('.png') ? base : `${base}.png`,
            bytes: new Uint8Array(await blob.arrayBuffer()),
          };
        }
      }
    } catch {
      // Nếu trình duyệt không giải mã được webp thì giữ nguyên tệp gốc
    }
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const defaultName =
    file.name && file.name !== 'image.png'
      ? file.name
      : `hinh-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.png`;
  return {
    filename: sanitizeImageFilename(defaultName),
    bytes: rawBytes,
  };
}

function guessMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return 'application/octet-stream';
}

export function ImageInsertModal({
  open,
  files,
  onClose,
  onAddImageFile,
  onInsertLatex,
}: ImageInsertModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [layoutMode, setLayoutMode] = useState<ImageLayoutMode>('figure');
  const [widthPercent, setWidthPercent] = useState<number>(65);
  const [caption, setCaption] = useState<string>('Hình minh hoạ');
  const [label, setLabel] = useState<string>('hinh-1');
  const [imminiText, setImminiText] = useState<string>(
    'Cho sơ đồ như hình vẽ bên. Xác định giá trị đại lượng cần tìm.'
  );
  const [uploading, setUploading] = useState<boolean>(false);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const imageFiles = useMemo(
    () =>
      files.filter((f) => {
        if (f.kind !== 'file') return false;
        const dot = f.path.lastIndexOf('.');
        if (dot === -1) return false;
        return SUPPORTED_IMAGE_EXTS.has(f.path.slice(dot).toLowerCase());
      }),
    [files]
  );

  // Tạo Blob URL xem trước cho các tệp ảnh nhị phân trong dự án
  const previewUrls = useMemo(() => {
    const map = new Map<string, string>();
    if (!open) return map;
    for (const f of imageFiles) {
      if (!f.binary || f.path.toLowerCase().endsWith('.pdf')) continue;
      const copy = new Uint8Array(f.binary.byteLength);
      copy.set(f.binary);
      const blob = new Blob([copy], {type: guessMime(f.path)});
      map.set(f.path, URL.createObjectURL(blob));
    }
    return map;
  }, [open, imageFiles]);

  useEffect(() => {
    return () => {
      for (const url of previewUrls.values()) {
        URL.revokeObjectURL(url);
      }
    };
  }, [previewUrls]);

  // Tự chọn ảnh đầu tiên nếu chưa chọn ảnh nào
  useEffect(() => {
    if (!open) return;
    if (selectedPath && imageFiles.some((f) => f.path === selectedPath)) return;
    setSelectedPath(imageFiles[0]?.path ?? '');
  }, [open, imageFiles, selectedPath]);

  const handleIngestFile = async (file: File) => {
    setUploadError(null);
    setUploading(true);
    try {
      const {filename, bytes} = await normalizeImageForLatex(file);
      const savedPath = await onAddImageFile('images', filename, bytes);
      if (savedPath) {
        setSelectedPath(savedPath);
        const cleanStem = getBaseName(savedPath).replace(/\.[^.]+$/, '');
        setLabel(cleanStem);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Không thể lưu tệp ảnh vào dự án.');
    } finally {
      setUploading(false);
    }
  };

  // Cho phép dán ảnh trực tiếp bằng Ctrl+V khi hộp thoại đang mở
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleIngestFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const effectivePath = selectedPath || 'images/hinh-minh-hoa.png';
  const widthFactor = (widthPercent / 100).toFixed(2).replace(/0$/, '');

  const previewLatex = useMemo(() => {
    if (layoutMode === 'immini') {
      const text = imminiText.trim() || 'Nội dung câu hỏi bên trái hình vẽ.';
      return [
        '\\immini{',
        `  ${text}`,
        '}{',
        `  \\includegraphics[width=${widthFactor}\\linewidth]{${effectivePath}}`,
        '}',
      ].join('\n');
    }

    if (layoutMode === 'center') {
      return [
        '\\begin{center}',
        `  \\includegraphics[width=${widthFactor}\\textwidth]{${effectivePath}}`,
        '\\end{center}\n',
      ].join('\n');
    }

    const lines = [
      '\\begin{figure}[htbp]',
      '  \\centering',
      `  \\includegraphics[width=${widthFactor}\\textwidth]{${effectivePath}}`,
    ];
    if (caption.trim()) {
      lines.push(`  \\caption{${caption.trim()}}`);
    }
    if (label.trim()) {
      lines.push(`  \\label{fig:${label.trim().replace(/^fig:/, '')}}`);
    }
    lines.push('\\end{figure}\n');
    return lines.join('\n');
  }, [layoutMode, effectivePath, widthFactor, caption, label, imminiText]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Chèn hình ảnh vào tài liệu LaTeX"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        {/* Đầu hộp thoại */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <ImagePlus className="h-4 w-4 text-[#4168e1] dark:text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Chèn hình ảnh vào tài liệu
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Chọn ảnh trong dự án, tải tệp ảnh từ máy hoặc nhấn Ctrl+V để dán trực tiếp ảnh chụp màn hình vào thư mục images/.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nội dung 2 cột */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-200 overflow-auto text-xs lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-zinc-800">
          {/* Cột trái: Kho ảnh dự án & tải/dán ảnh mới */}
          <div className="space-y-3 p-5 lg:col-span-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleIngestFile(f);
              }}
              className={`rounded-lg border-2 border-dashed p-4 text-center transition-colors ${
                dragOver
                  ? 'border-[#4168e1] bg-[#4168e1]/10'
                  : 'border-zinc-300 bg-zinc-50/70 dark:border-zinc-700 dark:bg-zinc-900/50'
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                <Upload className="h-5 w-5 text-[#4168e1] dark:text-blue-400" />
                <div className="space-y-0.5">
                  <p className="font-medium text-zinc-800 dark:text-zinc-200">
                    {uploading
                      ? 'Đang lưu ảnh vào thư mục images/…'
                      : 'Kéo thả ảnh vào đây hoặc chọn từ máy tính'}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Hỗ trợ PNG, JPG, PDF (ảnh WebP tự chuyển sang PNG để LaTeX biên dịch chuẩn).
                  </p>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#4168e1] px-3 text-[11px] font-medium text-white hover:bg-[#3557c4] disabled:opacity-50"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Chọn tệp ảnh</span>
                  </button>
                  <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <Clipboard className="h-3 w-3" />
                    hoặc bấm <kbd className="rounded border border-zinc-300 px-1 font-mono text-[10px] dark:border-zinc-700">Ctrl+V</kbd>
                  </span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleIngestFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>

            {uploadError && (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                {uploadError}
              </p>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  Ảnh trong dự án ({imageFiles.length})
                </span>
                {selectedPath && (
                  <span className="truncate font-mono text-[10px] text-[#4168e1] dark:text-blue-400">
                    {selectedPath}
                  </span>
                )}
              </div>

              {imageFiles.length === 0 ? (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50/60 px-4 py-6 text-center text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
                  Chưa có tệp ảnh nào trong dự án. Hãy tải ảnh lên hoặc dán ảnh bằng Ctrl+V; bạn vẫn có thể chèn khung đường dẫn mẫu bên phải.
                </div>
              ) : (
                <div className="grid max-h-[240px] grid-cols-2 gap-2 overflow-auto pr-0.5 sm:grid-cols-3">
                  {imageFiles.map((f) => {
                    const active = selectedPath === f.path;
                    const thumbUrl = previewUrls.get(f.path);
                    return (
                      <button
                        key={f.path}
                        type="button"
                        onClick={() => {
                          setSelectedPath(f.path);
                          setLabel(getBaseName(f.path).replace(/\.[^.]+$/, ''));
                        }}
                        className={`group relative flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                          active
                            ? 'border-[#4168e1] ring-1 ring-[#4168e1]'
                            : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex h-20 w-full items-center justify-center bg-zinc-100 p-1 dark:bg-zinc-900">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={getBaseName(f.path)}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <ImageIcon className="h-6 w-6 text-zinc-400" />
                          )}
                        </div>
                        <div className="truncate bg-white px-2 py-1 font-mono text-[10px] text-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                          {getBaseName(f.path)}
                        </div>
                        {active && (
                          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#4168e1] text-white">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Cột phải: Cấu hình bố cục & xem trước mã LaTeX */}
          <div className="space-y-4 p-5 lg:col-span-6">
            <div className="space-y-1.5">
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200">
                Kiểu chèn hình
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {id: 'figure', label: 'Khung figure'},
                    {id: 'center', label: 'Căn giữa gọn'},
                    {id: 'immini', label: 'Cạnh câu hỏi'},
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setLayoutMode(mode.id)}
                    className={`h-8 rounded-md border text-[11px] font-medium transition-colors ${
                      layoutMode === mode.id
                        ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-zinc-800 dark:text-zinc-200">
                  Độ rộng hình ({layoutMode === 'immini' ? 'theo cột hình' : 'theo khổ giấy'})
                </label>
                <span className="font-mono text-zinc-600 tabular-nums dark:text-zinc-400">
                  {widthPercent}%
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={widthPercent}
                onChange={(e) => setWidthPercent(Number(e.target.value))}
                className="w-full accent-[#4168e1]"
              />
            </div>

            {layoutMode === 'figure' && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Chú thích (\caption)
                  </label>
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Ví dụ: Sơ đồ mạch điện kín"
                    className="h-8 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Nhãn (\label{'{fig:...}'})
                  </label>
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="hinh-1"
                    className="h-8 w-full rounded-md border border-zinc-300 bg-white px-2.5 font-mono text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            )}

            {layoutMode === 'immini' && (
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Đoạn chữ bên trái hình (\immini của ex_test)
                </label>
                <textarea
                  rows={3}
                  value={imminiText}
                  onChange={(e) => setImminiText(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white p-2 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            )}

            <div className="space-y-1">
              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                Xem trước mã LaTeX sẽ chèn
              </span>
              <pre className="max-h-40 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 font-mono text-[11px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                {previewLatex}
              </pre>
            </div>
          </div>
        </div>

        {/* Chân hộp thoại */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-md border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={() => {
              onInsertLatex(previewLatex);
              onClose();
            }}
            className="h-8 rounded-md bg-[#4168e1] px-4 text-xs font-medium text-white hover:bg-[#3557c4]"
          >
            Chèn hình vào mã
          </button>
        </div>
      </div>
    </div>
  );
}
