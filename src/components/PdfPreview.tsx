import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {Maximize2, Minus, Plus} from 'lucide-react';
import {forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState} from 'react';
import type {SyncTexRect} from '../compiler/types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfPreviewHandle {
  scrollToPosition: (page: number, yPt: number, behavior?: ScrollBehavior) => void;
}

interface PdfPreviewProps {
  pdfBytes: Uint8Array | null;
  isCompiling: boolean;
  syncHighlight: SyncTexRect | null;
  syncHighlightKey: number;
  onInverseSync?: (page: number, xPt: number, yPt: number) => void;
  onVisiblePositionChange?: (page: number, yPt: number) => void;
}

interface PageMeta {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
}

const MIN_SCALE = 0.5;
const MAX_SCALE = 3.0;

export const PdfPreview = forwardRef<PdfPreviewHandle, PdfPreviewProps>(function PdfPreview(
  {
    pdfBytes,
    isCompiling,
    syncHighlight,
    syncHighlightKey,
    onInverseSync,
    onVisiblePositionChange,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMapRef = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const pageWrapMapRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const loadingTaskRef = useRef<pdfjsLib.PDFDocumentLoadingTask | null>(null);
  const renderTaskMapRef = useRef<Map<number, pdfjsLib.RenderTask>>(new Map());
  const suppressScrollEmitUntilRef = useRef<number>(0);

  const [pages, setPages] = useState<PageMeta[]>([]);
  const [scale, setScale] = useState<number>(1.0);
  const [fitWidthMode, setFitWidthMode] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<string | null>(null);

  const scaleRef = useRef<number>(scale);
  scaleRef.current = scale;

  const pagesRef = useRef<PageMeta[]>(pages);
  pagesRef.current = pages;

  const onVisiblePosRef = useRef(onVisiblePositionChange);
  onVisiblePosRef.current = onVisiblePositionChange;

  useImperativeHandle(ref, () => ({
    scrollToPosition(page: number, yPt: number, behavior: ScrollBehavior = 'auto') {
      const container = containerRef.current;
      const pageWrap = pageWrapMapRef.current.get(page);
      if (!container || !pageWrap) return;

      suppressScrollEmitUntilRef.current = performance.now() + 350;
      const targetTop = pageWrap.offsetTop + yPt * scaleRef.current - container.clientHeight * 0.2;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior,
      });
    },
  }));

  const computeFitScale = useCallback((firstPageWidthPt: number) => {
    const container = containerRef.current;
    if (!container || firstPageWidthPt <= 0) return 1.0;
    const available = Math.max(240, container.clientWidth - 48);
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, available / firstPageWidthPt));
  }, []);

  // Nạp tài liệu PDF mới nhưng giữ nguyên vị trí cuộn của người dùng
  useEffect(() => {
    if (!pdfBytes || pdfBytes.byteLength === 0) {
      return;
    }

    let cancelled = false;
    const savedScrollTop = containerRef.current?.scrollTop ?? 0;

    const loadPdf = async () => {
      setRenderError(null);
      try {
        const copy = new Uint8Array(pdfBytes.byteLength);
        copy.set(pdfBytes);

        const loadingTask = pdfjsLib.getDocument({data: copy});
        const doc = await loadingTask.promise;

        if (cancelled) {
          await loadingTask.destroy();
          return;
        }

        const previousTask = loadingTaskRef.current;
        loadingTaskRef.current = loadingTask;
        pdfDocRef.current = doc;
        if (previousTask) {
          previousTask.destroy().catch(() => {});
        }

        const metas: PageMeta[] = [];
        for (let p = 1; p <= doc.numPages; p++) {
          const page = await doc.getPage(p);
          const vp = page.getViewport({scale: 1});
          metas.push({
            pageNumber: p,
            widthPt: vp.width,
            heightPt: vp.height,
          });
        }

        if (cancelled) return;
        setPages(metas);

        if (fitWidthMode && metas.length > 0) {
          setScale(computeFitScale(metas[0].widthPt));
        }

        suppressScrollEmitUntilRef.current = performance.now() + 300;
        requestAnimationFrame(() => {
          if (containerRef.current) {
            containerRef.current.scrollTop = savedScrollTop;
          }
        });
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error ? err.message : 'Không thể hiển thị tệp PDF vừa biên dịch.'
          );
        }
      }
    };

    loadPdf();

    return () => {
      cancelled = true;
    };
  }, [pdfBytes, fitWidthMode, computeFitScale]);

  // Vẽ các trang PDF lên canvas với độ phân giải HiDPI
  useEffect(() => {
    const doc = pdfDocRef.current;
    if (!doc || pages.length === 0) return;

    let cancelled = false;

    const renderAll = async () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      for (const meta of pages) {
        if (cancelled) return;
        const canvas = canvasMapRef.current.get(meta.pageNumber);
        if (!canvas) continue;

        const existingTask = renderTaskMapRef.current.get(meta.pageNumber);
        if (existingTask) {
          try {
            existingTask.cancel();
          } catch {
            // Bỏ qua
          }
        }

        try {
          const page = await doc.getPage(meta.pageNumber);
          if (cancelled) return;

          const viewport = page.getViewport({scale});
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${viewport.width}px`;
          canvas.style.height = `${viewport.height}px`;

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const renderTask = page.render({
            canvasContext: ctx,
            canvas,
            viewport,
          });
          renderTaskMapRef.current.set(meta.pageNumber, renderTask);
          await renderTask.promise;
        } catch (err) {
          if (err instanceof Error && err.name === 'RenderingCancelledException') {
            continue;
          }
        }
      }
    };

    renderAll();

    return () => {
      cancelled = true;
      for (const task of renderTaskMapRef.current.values()) {
        try {
          task.cancel();
        } catch {
          // Bỏ qua
        }
      }
      renderTaskMapRef.current.clear();
    };
  }, [pages, scale, pdfBytes]);

  // Tự điều chỉnh vừa chiều rộng khi thay đổi kích thước khung xem
  useEffect(() => {
    if (!fitWidthMode || pages.length === 0) return;
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      setScale(computeFitScale(pages[0].widthPt));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [fitWidthMode, pages, computeFitScale]);

  // Ctrl + lăn chuột zoom riêng khung PDF (không zoom cả trang trình duyệt)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setFitWidthMode(false);
      setScale((prev) => {
        const delta = e.deltaY < 0 ? 0.12 : -0.12;
        return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number((prev + delta).toFixed(2))));
      });
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Phát tín hiệu vị trí đang xem khi người dùng cuộn PDF (phục vụ đồng bộ cuộn PDF -> Mã)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let rafId: number | null = null;

    const onScroll = () => {
      if (!onVisiblePosRef.current) return;
      if (performance.now() < suppressScrollEmitUntilRef.current) return;
      if (rafId !== null) return;

      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!onVisiblePosRef.current) return;
        if (performance.now() < suppressScrollEmitUntilRef.current) return;

        const probeY = el.scrollTop + el.clientHeight * 0.2;
        const currentPages = pagesRef.current;
        for (let i = 0; i < currentPages.length; i++) {
          const meta = currentPages[i];
          const wrap = pageWrapMapRef.current.get(meta.pageNumber);
          if (!wrap) continue;
          const top = wrap.offsetTop;
          const bottom = top + wrap.offsetHeight;
          if (probeY <= bottom || i === currentPages.length - 1) {
            const offsetPx = Math.max(0, Math.min(wrap.offsetHeight, probeY - top));
            const yPt = offsetPx / scaleRef.current;
            onVisiblePosRef.current(meta.pageNumber, yPt);
            break;
          }
        }
      });
    };

    el.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Cuộn tới vị trí SyncTeX khi bấm "Ngắm đích"
  useEffect(() => {
    if (!syncHighlight || !containerRef.current) return;
    const pageWrap = pageWrapMapRef.current.get(syncHighlight.page);
    if (!pageWrap) return;

    suppressScrollEmitUntilRef.current = performance.now() + 500;
    const targetTop =
      pageWrap.offsetTop + syncHighlight.y * scale - containerRef.current.clientHeight * 0.35;
    containerRef.current.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, [syncHighlight, syncHighlightKey, scale]);

  const handlePageDoubleClick = (
    event: React.MouseEvent<HTMLDivElement>,
    pageNumber: number
  ) => {
    if (!onInverseSync) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const xPt = (event.clientX - rect.left) / scale;
    const yPt = (event.clientY - rect.top) / scale;
    onInverseSync(pageNumber, xPt, yPt);
  };

  const handleZoomIn = () => {
    setFitWidthMode(false);
    setScale((s) => Math.min(MAX_SCALE, Number((s + 0.15).toFixed(2))));
  };

  const handleZoomOut = () => {
    setFitWidthMode(false);
    setScale((s) => Math.max(MIN_SCALE, Number((s - 0.15).toFixed(2))));
  };

  const handleFitWidth = () => {
    setFitWidthMode(true);
    if (pages.length > 0) {
      setScale(computeFitScale(pages[0].widthPt));
    }
  };

  return (
    <div className="relative flex h-full flex-col bg-zinc-100/80 dark:bg-zinc-900/70">
      <div ref={containerRef} className="flex-1 overflow-auto px-6 py-6">
        {renderError && (
          <div className="mx-auto max-w-lg rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            Lỗi hiển thị PDF: {renderError}
          </div>
        )}

        {!pdfBytes && !renderError && (
          <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Chưa có bản xem trước PDF
            </p>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Nhấn nút <span className="font-medium text-zinc-700 dark:text-zinc-200">Biên dịch</span>{' '}
              (hoặc{' '}
              <kbd className="rounded border border-zinc-300 px-1 py-0.5 text-[11px] dark:border-zinc-700">
                Ctrl+Enter
              </kbd>
              ) hoặc bắt đầu chỉnh sửa để tự động biên dịch bằng BusyTeX WebAssembly.
            </p>
          </div>
        )}

        {pdfBytes && pages.length > 0 && (
          <div className="flex flex-col items-center gap-5 pb-14">
            {pages.map((meta) => {
              const widthPx = meta.widthPt * scale;
              const heightPx = meta.heightPt * scale;
              const showHighlight = syncHighlight && syncHighlight.page === meta.pageNumber;

              return (
                <div
                  key={meta.pageNumber}
                  ref={(el) => {
                    if (el) pageWrapMapRef.current.set(meta.pageNumber, el);
                    else pageWrapMapRef.current.delete(meta.pageNumber);
                  }}
                  onDoubleClick={(e) => handlePageDoubleClick(e, meta.pageNumber)}
                  title="Nhấp đúp vào văn bản PDF để nhảy tới dòng mã LaTeX tương ứng (SyncTeX)"
                  style={{width: widthPx, height: heightPx}}
                  className="relative cursor-text select-none bg-white shadow-sm ring-1 ring-zinc-300/80 dark:ring-zinc-700"
                >
                  <canvas
                    ref={(el) => {
                      if (el) canvasMapRef.current.set(meta.pageNumber, el);
                      else canvasMapRef.current.delete(meta.pageNumber);
                    }}
                    className="block"
                  />

                  {showHighlight && syncHighlight && (
                    <div
                      key={syncHighlightKey}
                      style={{
                        left: Math.max(0, syncHighlight.x * scale),
                        top: Math.max(0, syncHighlight.y * scale),
                        width: Math.min(widthPx, Math.max(36, syncHighlight.width * scale)),
                        height: Math.max(16, syncHighlight.height * scale),
                      }}
                      className="synctex-highlight-flash pointer-events-none absolute rounded-xs border border-[#4168e1] bg-[#4168e1]/20"
                    />
                  )}

                  <span className="pointer-events-none absolute right-2 bottom-1.5 text-[11px] text-zinc-400 tabular-nums">
                    {meta.pageNumber} / {pages.length}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Thanh điều khiển thu phóng ở góc dưới bên phải */}
      {pdfBytes && pages.length > 0 && (
        <div className="absolute right-4 bottom-4 flex items-center gap-1 rounded-md border border-zinc-200 bg-white/95 p-1 shadow-xs backdrop-blur-xs dark:border-zinc-700 dark:bg-zinc-900/95">
          {isCompiling && (
            <span className="px-2 text-xs text-zinc-500 dark:text-zinc-400">
              Đang cập nhật…
            </span>
          )}
          <button
            type="button"
            onClick={handleZoomOut}
            title="Thu nhỏ PDF (Ctrl + lăn chuột xuống)"
            className="flex h-7 w-7 items-center justify-center rounded text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[3.2rem] text-center text-xs font-medium text-zinc-700 tabular-nums dark:text-zinc-200">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            title="Phóng to PDF (Ctrl + lăn chuột lên)"
            className="flex h-7 w-7 items-center justify-center rounded text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <div className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-700" />
          <button
            type="button"
            onClick={handleFitWidth}
            title="Vừa chiều rộng khung xem trước"
            className={`flex h-7 items-center gap-1 rounded px-2 text-xs font-medium whitespace-nowrap transition-colors ${
              fitWidthMode
                ? 'bg-[#4168e1]/12 text-[#4168e1] dark:bg-[#4168e1]/20 dark:text-blue-300'
                : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Vừa rộng</span>
          </button>
        </div>
      )}
    </div>
  );
});
