import {
  Check,
  Copy,
  Download,
  FolderPlus,
  Grid3X3,
  Layers,
  PenTool,
  Redo2,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  TIKZ_COLORS,
  TIKZ_TEMPLATES,
  TIKZ_TOOLS,
  colorIdToHex,
  exportElementsToPureSvg,
  generateTikzFromElements,
  lineWidthToPx,
  wrapTikzCode,
  type TikzElement,
  type TikzElementKind,
  type TikzLabelPos,
  type TikzLineWidth,
  type TikzStrokeColor,
  type TikzTemplateItem,
  type TikzToolId,
  type TikzWrapMode,
} from '../data/tikzCatalog';

interface TikzStudioModalProps {
  open: boolean;
  onClose: () => void;
  onInsertTikz: (code: string) => void;
  onSaveSvgToProject?: (filename: string, svgBytes: Uint8Array) => Promise<string | null>;
}

const CANVAS_W_CM = 10;
const CANVAS_H_CM = 6;
const PX_PER_CM = 56;
const SNAP_STEP = 0.5;

function snap(val: number, max: number): number {
  const clamped = Math.max(0, Math.min(max, val));
  return Math.round(clamped / SNAP_STEP) * SNAP_STEP;
}

function cleanDisplayLabel(raw: string): string {
  return raw
    .replace(/^\$|\$$/g, '')
    .replace(/\\vec\{([^}]+)\}/g, '$1⃗')
    .replace(/\\mathscr\{E\}/g, 'E')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\alpha/g, 'α')
    .replace(/\\omega/g, 'ω')
    .replace(/\\varphi/g, 'φ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\,/g, ' ')
    .replace(/_\{([^}]+)\}/g, '_$1');
}

function labelOffsets(pos: TikzLabelPos, dist: number): [number, number, 'middle' | 'end' | 'start'] {
  switch (pos) {
    case 'above':
      return [0, -dist, 'middle'];
    case 'below':
      return [0, dist + 11, 'middle'];
    case 'left':
      return [-dist, 4, 'end'];
    case 'right':
      return [dist, 4, 'start'];
  }
}

function renderSvgElement(
  el: TikzElement,
  selected: boolean,
  onSelect: (id: string) => void,
  selectable: boolean
) {
  const x1 = el.x1 * PX_PER_CM;
  const y1 = (CANVAS_H_CM - el.y1) * PX_PER_CM;
  const x2 = el.x2 * PX_PER_CM;
  const y2 = (CANVAS_H_CM - el.y2) * PX_PER_CM;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const stroke = selected ? '#4168e1' : colorIdToHex(el.color);
  const sw = lineWidthToPx(el.lineWidth) + (selected ? 0.6 : 0);
  const lbl = cleanDisplayLabel(el.label.trim());

  const renderLabel = (cx: number, cy: number, dist = 14) => {
    if (!lbl) return null;
    const [ox, oy, anchor] = labelOffsets(el.labelPos, dist);
    return (
      <text
        x={cx + ox}
        y={cy + oy}
        fill={stroke}
        fontSize={13}
        fontFamily="serif"
        fontStyle="italic"
        textAnchor={anchor}
        className="pointer-events-none select-none"
      >
        {lbl}
      </text>
    );
  };

  const handleClick = (e: React.MouseEvent) => {
    if (!selectable) return;
    e.stopPropagation();
    onSelect(el.id);
  };

  const hitCursor = selectable ? 'cursor-pointer' : 'pointer-events-none';

  if (el.kind === 'wire' || el.kind === 'dashed') {
    return (
      <g key={el.id} onClick={handleClick} className={hitCursor}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={stroke}
          strokeWidth={sw}
          strokeDasharray={el.kind === 'dashed' ? '6,4' : undefined}
          strokeLinecap="round"
        />
        {renderLabel(mx, my, 10)}
      </g>
    );
  }

  if (el.kind === 'node-dot') {
    return (
      <g key={el.id} onClick={handleClick} className={hitCursor}>
        <circle cx={x1} cy={y1} r={10} fill="transparent" />
        <circle cx={x1} cy={y1} r={selected ? 4.5 : 3.5} fill={stroke} />
        {renderLabel(x1, y1, 10)}
      </g>
    );
  }

  if (el.kind === 'label') {
    return (
      <g key={el.id} onClick={handleClick} className={hitCursor}>
        <rect x={x1 - 20} y={y1 - 12} width={40} height={22} fill="transparent" />
        <text
          x={x1}
          y={y1 + 4}
          fill={stroke}
          fontSize={14}
          fontFamily="serif"
          textAnchor="middle"
          className="select-none"
        >
          {lbl || 'O'}
        </text>
      </g>
    );
  }

  if (el.kind === 'vector') {
    return (
      <g key={el.id} onClick={handleClick} className={hitCursor}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={stroke}
          strokeWidth={sw}
          markerEnd={selected ? 'url(#tikz-arrow-sel)' : 'url(#tikz-arrow)'}
        />
        {renderLabel(mx, my, 12)}
      </g>
    );
  }

  if (el.kind === 'block') {
    const rx = Math.min(x1, x2);
    const ry = Math.min(y1, y2);
    const rw = Math.max(8, Math.abs(x2 - x1));
    const rh = Math.max(8, Math.abs(y2 - y1));
    return (
      <g key={el.id} onClick={handleClick} className={hitCursor}>
        <rect
          x={rx}
          y={ry}
          width={rw}
          height={rh}
          rx={3}
          fill="#EAF4FD"
          fillOpacity={0.75}
          stroke={stroke}
          strokeWidth={sw}
        />
        {lbl && (
          <text
            x={rx + rw / 2}
            y={ry + rh / 2 + 5}
            fill={stroke}
            fontSize={14}
            fontFamily="serif"
            textAnchor="middle"
            className="pointer-events-none select-none"
          >
            {lbl}
          </text>
        )}
      </g>
    );
  }

  if (el.kind === 'circle') {
    const r = Math.max(12, len);
    return (
      <g key={el.id} onClick={handleClick} className={hitCursor}>
        <circle cx={x1} cy={y1} r={r} fill="none" stroke="transparent" strokeWidth={12} />
        <circle cx={x1} cy={y1} r={r} fill="none" stroke={stroke} strokeWidth={sw} />
        {renderLabel(x1, y1, 12)}
      </g>
    );
  }

  if (el.kind === 'axes') {
    const xEnd = Math.max(x1 + 60, x2);
    const yEnd = Math.min(y1 - 60, y2);
    return (
      <g key={el.id} onClick={handleClick} className={hitCursor}>
        <line
          x1={x1 - 24}
          y1={y1}
          x2={xEnd}
          y2={y1}
          stroke={stroke}
          strokeWidth={sw}
          markerEnd="url(#tikz-arrow)"
        />
        <line
          x1={x1}
          y1={y1 + 24}
          x2={x1}
          y2={yEnd}
          stroke={stroke}
          strokeWidth={sw}
          markerEnd="url(#tikz-arrow)"
        />
        <text x={xEnd + 8} y={y1 + 4} fill={stroke} fontSize={13} fontFamily="serif" fontStyle="italic">
          x
        </text>
        <text x={x1 - 4} y={yEnd - 8} fill={stroke} fontSize={13} fontFamily="serif" fontStyle="italic">
          y
        </text>
        <text x={x1 - 12} y={y1 + 15} fill={stroke} fontSize={13} fontFamily="serif">
          {lbl || 'O'}
        </text>
      </g>
    );
  }

  if (el.kind === 'lens-convex' || el.kind === 'lens-concave') {
    return (
      <g key={el.id} onClick={handleClick} className={hitCursor}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={stroke}
          strokeWidth={sw}
          markerStart="url(#tikz-arrow)"
          markerEnd="url(#tikz-arrow)"
        />
        {renderLabel(mx, my, 12)}
      </g>
    );
  }

  const mid = len / 2;

  return (
    <g key={el.id} onClick={handleClick} className={hitCursor}>
      <g transform={`translate(${x1} ${y1}) rotate(${deg})`}>
        <line x1={0} y1={0} x2={len} y2={0} stroke="transparent" strokeWidth={22} />

        {el.kind === 'resistor' && (() => {
          const bw = Math.min(54, Math.max(24, len * 0.45));
          const a = mid - bw / 2;
          const b = mid + bw / 2;
          return (
            <>
              <line x1={0} y1={0} x2={a} y2={0} stroke={stroke} strokeWidth={sw} />
              <line x1={b} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
              <rect x={a} y={-10} width={bw} height={20} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
            </>
          );
        })()}

        {el.kind === 'capacitor' && (
          <>
            <line x1={0} y1={0} x2={mid - 4} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + 4} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid - 4} y1={-16} x2={mid - 4} y2={16} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + 4} y1={-16} x2={mid + 4} y2={16} stroke={stroke} strokeWidth={sw} />
          </>
        )}

        {el.kind === 'battery' && (
          <>
            <line x1={0} y1={0} x2={mid - 5} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + 5} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid - 5} y1={-10} x2={mid - 5} y2={10} stroke={stroke} strokeWidth={sw + 1.5} />
            <line x1={mid + 5} y1={-19} x2={mid + 5} y2={19} stroke={stroke} strokeWidth={sw} />
          </>
        )}

        {(el.kind === 'inductor' || el.kind === 'spring') && (() => {
          const bw =
            el.kind === 'spring'
              ? Math.max(24, len * 0.72)
              : Math.min(56, Math.max(26, len * 0.5));
          const a = mid - bw / 2;
          const b = mid + bw / 2;
          const loops = el.kind === 'spring' ? 6 : 4;
          const step = bw / loops;
          const amp = el.kind === 'spring' ? 10 : 9;
          const path = Array.from({length: loops}, (_, idx) => {
            const sx = a + idx * step;
            return `Q ${(sx + step * 0.5).toFixed(1)} ${idx % 2 === 0 ? -amp : amp} ${(sx + step).toFixed(1)} 0`;
          }).join(' ');
          return (
            <>
              <line x1={0} y1={0} x2={a} y2={0} stroke={stroke} strokeWidth={sw} />
              <path d={`M ${a} 0 ${path}`} fill="none" stroke={stroke} strokeWidth={sw} />
              <line x1={b} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            </>
          );
        })()}

        {el.kind === 'switch' && (() => {
          const bw = Math.min(42, len * 0.45);
          const a = mid - bw / 2;
          const b = mid + bw / 2;
          return (
            <>
              <line x1={0} y1={0} x2={a} y2={0} stroke={stroke} strokeWidth={sw} />
              <line x1={b} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
              <line x1={a} y1={0} x2={b - 2} y2={-16} stroke={stroke} strokeWidth={sw} />
              <circle cx={a} cy={0} r={2.6} fill={stroke} />
              <circle cx={b} cy={0} r={2.6} fill={stroke} />
            </>
          );
        })()}

        {(el.kind === 'ac-source' ||
          el.kind === 'ammeter' ||
          el.kind === 'voltmeter' ||
          el.kind === 'lamp') && (
          <>
            <line x1={0} y1={0} x2={mid - 17} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + 17} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <circle cx={mid} cy={0} r={17} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
            {el.kind === 'lamp' && (
              <>
                <line x1={mid - 11} y1={-11} x2={mid + 11} y2={11} stroke={stroke} strokeWidth={sw} />
                <line x1={mid - 11} y1={11} x2={mid + 11} y2={-11} stroke={stroke} strokeWidth={sw} />
              </>
            )}
            {el.kind === 'ac-source' && (
              <path
                d={`M ${mid - 9} 0 Q ${mid - 4.5} -9 ${mid} 0 T ${mid + 9} 0`}
                fill="none"
                stroke={stroke}
                strokeWidth={sw}
              />
            )}
          </>
        )}

        {el.kind === 'diode' && (
          <>
            <line x1={0} y1={0} x2={mid - 12} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + 12} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <polygon
              points={`${mid - 12},-11 ${mid - 12},11 ${mid + 12},0`}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth={sw}
            />
            <line x1={mid + 12} y1={-12} x2={mid + 12} y2={12} stroke={stroke} strokeWidth={sw} />
          </>
        )}
      </g>

      {(el.kind === 'ammeter' || el.kind === 'voltmeter') && (
        <text
          x={mx}
          y={my + 5}
          fill={stroke}
          fontSize={13}
          fontFamily="sans-serif"
          fontWeight="bold"
          textAnchor="middle"
          className="pointer-events-none select-none"
        >
          {el.kind === 'ammeter' ? 'A' : 'V'}
        </text>
      )}

      {el.kind !== 'ammeter' && el.kind !== 'voltmeter' && renderLabel(mx, my, 20)}
    </g>
  );
}

export function TikzStudioModal({
  open,
  onClose,
  onInsertTikz,
  onSaveSvgToProject,
}: TikzStudioModalProps) {
  const [studioTab, setStudioTab] = useState<'canvas' | 'templates'>('canvas');
  const [elements, setElements] = useState<TikzElement[]>(
    () => TIKZ_TEMPLATES[0].canvasElements ?? []
  );
  const [historyPast, setHistoryPast] = useState<TikzElement[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<TikzElement[][]>([]);

  const [activeTool, setActiveTool] = useState<TikzToolId>('resistor');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftEl, setDraftEl] = useState<TikzElement | null>(null);
  const [defaultColor, setDefaultColor] = useState<TikzStrokeColor>('black');
  const [defaultWidth, setDefaultWidth] = useState<TikzLineWidth>('thick');
  const [scale, setScale] = useState<number>(0.9);
  const [wrapMode, setWrapMode] = useState<TikzWrapMode>('center');
  const [caption, setCaption] = useState<string>('Sơ đồ mạch điện');
  const [figLabel, setFigLabel] = useState<string>('fig:hinh-ky-thuat');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [svgSavedMsg, setSvgSavedMsg] = useState<string | null>(null);

  // Trạng thái Tab Thư viện mẫu
  const [subjectFilter, setSubjectFilter] = useState<'all' | 'vatli' | 'congnghiep' | 'nongnghiep'>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(TIKZ_TEMPLATES[0].id);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const commitElements = useCallback((next: TikzElement[]) => {
    setElements((prev) => {
      setHistoryPast((past) => [...past.slice(-29), prev]);
      setHistoryFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setElements((curr) => {
        setHistoryFuture((f) => [curr, ...f]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setElements((curr) => {
        setHistoryPast((p) => [...p, curr]);
        return next;
      });
      return future.slice(1);
    });
  }, []);

  const selectedElement = useMemo(
    () => elements.find((e) => e.id === selectedId) ?? null,
    [elements, selectedId]
  );

  // Phím Delete / Backspace xoá phần tử đang chọn
  useEffect(() => {
    if (!open || studioTab !== 'canvas' || !selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        commitElements(elements.filter((el) => el.id !== selectedId));
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, studioTab, selectedId, elements, commitElements]);

  const activeToolDef = useMemo(
    () => TIKZ_TOOLS.find((t) => t.id === activeTool) ?? TIKZ_TOOLS[0],
    [activeTool]
  );

  const generatedCanvasCode = useMemo(
    () =>
      generateTikzFromElements(elements, {
        scale,
        wrapMode,
        caption,
        figLabel,
      }),
    [elements, scale, wrapMode, caption, figLabel]
  );

  const filteredTemplates = useMemo(
    () =>
      subjectFilter === 'all'
        ? TIKZ_TEMPLATES
        : TIKZ_TEMPLATES.filter((t) => t.subject === subjectFilter),
    [subjectFilter]
  );

  const activeTemplate = useMemo<TikzTemplateItem>(
    () =>
      filteredTemplates.find((t) => t.id === selectedTemplateId) ??
      filteredTemplates[0] ??
      TIKZ_TEMPLATES[0],
    [filteredTemplates, selectedTemplateId]
  );

  const clientToCm = (e: React.PointerEvent<SVGSVGElement>): {x: number; y: number} => {
    const svg = svgRef.current;
    if (!svg) return {x: 0, y: 0};
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CANVAS_W_CM;
    const relY = CANVAS_H_CM - ((e.clientY - rect.top) / rect.height) * CANVAS_H_CM;
    return {
      x: snap(relX, CANVAS_W_CM),
      y: snap(relY, CANVAS_H_CM),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activeTool === 'select') {
      setSelectedId(null);
      return;
    }

    const pt = clientToCm(e);
    const id = `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const kind = activeTool as TikzElementKind;

    if (activeToolDef.singlePoint) {
      const nextEl: TikzElement = {
        id,
        kind,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        label: activeToolDef.defaultLabel,
        labelPos: 'above',
        color: defaultColor,
        lineWidth: defaultWidth,
      };
      commitElements([...elements, nextEl]);
      setSelectedId(id);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setDraftEl({
      id,
      kind,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
      label: activeToolDef.defaultLabel,
      labelPos: 'above',
      color: defaultColor,
      lineWidth: defaultWidth,
    });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draftEl) return;
    const pt = clientToCm(e);
    setDraftEl((prev) => (prev ? {...prev, x2: pt.x, y2: pt.y} : null));
  };

  const handleCanvasPointerUp = () => {
    if (!draftEl) return;
    const dist = Math.hypot(draftEl.x2 - draftEl.x1, draftEl.y2 - draftEl.y1);
    if (dist >= 0.45) {
      commitElements([...elements, draftEl]);
      setSelectedId(draftEl.id);
    }
    setDraftEl(null);
  };

  const updateSelected = (patch: Partial<TikzElement>) => {
    if (!selectedId) return;
    commitElements(elements.map((el) => (el.id === selectedId ? {...el, ...patch} : el)));
  };

  const handleReverseSelected = () => {
    if (!selectedElement) return;
    updateSelected({
      x1: selectedElement.x2,
      y1: selectedElement.y2,
      x2: selectedElement.x1,
      y2: selectedElement.y1,
    });
  };

  const handleDownloadSvg = () => {
    const svgText = exportElementsToPureSvg(elements, CANVAS_W_CM, CANVAS_H_CM);
    const blob = new Blob([svgText], {type: 'image/svg+xml;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hinh-ky-thuat-ndh.svg';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  };

  const handleSaveSvgIntoProject = async () => {
    if (!onSaveSvgToProject) return;
    const svgText = exportElementsToPureSvg(elements, CANVAS_W_CM, CANVAS_H_CM);
    const bytes = new TextEncoder().encode(svgText);
    const savedPath = await onSaveSvgToProject(`hinh-tikz-${Date.now().toString().slice(-4)}.svg`, bytes);
    if (savedPath) {
      setSvgSavedMsg(`Đã lưu vào ${savedPath}`);
      window.setTimeout(() => setSvgSavedMsg(null), 3500);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Bỏ qua nếu clipboard bị chặn
    }
  };

  const handleLoadTemplateToCanvas = (tpl: TikzTemplateItem) => {
    if (!tpl.canvasElements) return;
    commitElements(tpl.canvasElements.map((el) => ({...el})));
    setSelectedId(null);
    setCaption(tpl.title);
    setStudioTab('canvas');
  };

  if (!open) return null;

  const toolGroups: Array<{id: 'control' | 'circuit' | 'physics'; title: string}> = [
    {id: 'control', title: 'Cơ bản'},
    {id: 'circuit', title: 'Mạch điện (IEC/TCVN)'},
    {id: 'physics', title: 'Vật lí & Kỹ thuật'},
  ];

  const finalTemplateCode = wrapTikzCode(activeTemplate.tikzCode, {
    wrapMode,
    caption: activeTemplate.title,
    figLabel: `fig:${activeTemplate.id}`,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Công cụ vẽ hình kỹ thuật và mạch điện TikZ"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
      >
        {/* Thanh tiêu đề hộp thoại */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <PenTool className="h-4 w-4 text-[#4168e1] dark:text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold">Vẽ hình kỹ thuật, mạch điện & sơ đồ TikZ</h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Sinh mã TikZ thuần tương thích 100% gói ndhtex.sty hoặc xuất tệp đồ hoạ SVG vector
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-md border border-zinc-200 bg-zinc-100/80 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setStudioTab('canvas')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  studioTab === 'canvas'
                    ? 'bg-white text-[#4168e1] shadow-xs dark:bg-zinc-800 dark:text-blue-300'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>Bảng vẽ trực quan</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('templates')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  studioTab === 'templates'
                    ? 'bg-white text-[#4168e1] shadow-xs dark:bg-zinc-800 dark:text-blue-300'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Thư viện mẫu ({TIKZ_TEMPLATES.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              title="Đóng hộp thoại (Esc)"
              className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Nội dung Tab 1: Bảng vẽ trực quan */}
        {studioTab === 'canvas' ? (
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            {/* Cột trái: Bảng công cụ linh kiện */}
            <aside className="w-full shrink-0 overflow-auto border-b border-zinc-200 bg-zinc-50/60 p-3 lg:w-[228px] lg:border-r lg:border-b-0 dark:border-zinc-800 dark:bg-zinc-900/40">
              <div className="space-y-3">
                {toolGroups.map((grp) => (
                  <div key={grp.id}>
                    <div className="mb-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                      {grp.title}
                    </div>
                    <div className="grid grid-cols-3 gap-1 lg:grid-cols-2">
                      {TIKZ_TOOLS.filter((t) => t.group === grp.id).map((tool) => {
                        const active = activeTool === tool.id;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => setActiveTool(tool.id)}
                            title={tool.hint}
                            className={`rounded-md border px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                              active
                                ? 'border-[#4168e1] bg-[#4168e1]/12 text-[#4168e1] dark:border-blue-500 dark:bg-[#4168e1]/20 dark:text-blue-300'
                                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span className="block truncate">{tool.shortName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </aside>

            {/* Cột giữa: Lưới vẽ tương tác */}
            <div className="flex min-h-0 flex-1 flex-col bg-zinc-100/70 dark:bg-zinc-900/60">
              {/* Thanh trạng thái & tác vụ lưới */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                <span className="truncate text-[11px] text-zinc-600 dark:text-zinc-400">
                  {activeToolDef.hint}
                </span>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={historyPast.length === 0}
                    title="Hoàn tác nét vẽ"
                    className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={historyFuture.length === 0}
                    title="Làm lại nét vẽ"
                    className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGrid((g) => !g)}
                    title={showGrid ? 'Ẩn lưới toạ độ' : 'Hiện lưới toạ độ'}
                    className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                      showGrid
                        ? 'border-[#4168e1]/40 bg-[#4168e1]/10 text-[#4168e1] dark:text-blue-300'
                        : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Grid3X3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (elements.length > 0) {
                        commitElements([]);
                        setSelectedId(null);
                      }
                    }}
                    disabled={elements.length === 0}
                    title="Xoá trắng bảng vẽ"
                    className="flex h-7 items-center gap-1 rounded border border-zinc-200 px-2 text-[11px] text-zinc-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Xoá hết</span>
                  </button>
                </div>
              </div>

              {/* Khung SVG giấy vẽ kỹ thuật */}
              <div className="flex min-h-[280px] flex-1 items-center justify-center overflow-auto p-4">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${CANVAS_W_CM * PX_PER_CM} ${CANVAS_H_CM * PX_PER_CM}`}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  className={`w-full max-w-[640px] touch-none rounded-lg border border-zinc-300 bg-white shadow-sm dark:border-zinc-700 ${
                    activeTool === 'select' ? 'cursor-default' : 'cursor-crosshair'
                  }`}
                >
                  <defs>
                    <marker
                      id="tikz-arrow"
                      viewBox="0 0 10 10"
                      refX="8.5"
                      refY="5"
                      markerWidth="6.5"
                      markerHeight="6.5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#18181b" />
                    </marker>
                    <marker
                      id="tikz-arrow-sel"
                      viewBox="0 0 10 10"
                      refX="8.5"
                      refY="5"
                      markerWidth="6.5"
                      markerHeight="6.5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#4168e1" />
                    </marker>
                  </defs>

                  {/* Lưới 0.5cm và 1cm */}
                  {showGrid && (
                    <g className="pointer-events-none">
                      {Array.from({length: CANVAS_W_CM * 2 + 1}, (_, idx) => {
                        const x = idx * (PX_PER_CM / 2);
                        const major = idx % 2 === 0;
                        return (
                          <line
                            key={`vx-${idx}`}
                            x1={x}
                            y1={0}
                            x2={x}
                            y2={CANVAS_H_CM * PX_PER_CM}
                            stroke={major ? '#e4e4e7' : '#f4f4f5'}
                            strokeWidth={major ? 1 : 0.7}
                          />
                        );
                      })}
                      {Array.from({length: CANVAS_H_CM * 2 + 1}, (_, idx) => {
                        const y = idx * (PX_PER_CM / 2);
                        const major = idx % 2 === 0;
                        return (
                          <line
                            key={`hy-${idx}`}
                            x1={0}
                            y1={y}
                            x2={CANVAS_W_CM * PX_PER_CM}
                            y2={y}
                            stroke={major ? '#e4e4e7' : '#f4f4f5'}
                            strokeWidth={major ? 1 : 0.7}
                          />
                        );
                      })}
                    </g>
                  )}

                  {/* Các phần tử đã đặt */}
                  {elements.map((el) =>
                    renderSvgElement(el, el.id === selectedId, setSelectedId, activeTool === 'select')
                  )}

                  {/* Bóng xem trước khi đang kéo chuột vẽ */}
                  {draftEl && (
                    <g opacity={0.65}>
                      {renderSvgElement(draftEl, true, () => {}, false)}
                    </g>
                  )}
                </svg>
              </div>

              {/* Thanh màu mặc định & số phần tử */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-white px-3 py-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">Màu vẽ:</span>
                  {TIKZ_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setDefaultColor(c.id);
                        if (selectedElement) updateSelected({color: c.id});
                      }}
                      title={c.label}
                      className={`h-4 w-4 rounded-full border transition-transform ${
                        (selectedElement ? selectedElement.color : defaultColor) === c.id
                          ? 'scale-115 border-zinc-900 ring-2 ring-[#4168e1]/40 dark:border-white'
                          : 'border-zinc-300 dark:border-zinc-700'
                      }`}
                      style={{backgroundColor: c.hex}}
                    />
                  ))}
                </div>
                <span className="text-zinc-500 tabular-nums dark:text-zinc-400">
                  {elements.length} phần tử · Lưới {CANVAS_W_CM}×{CANVAS_H_CM} cm (bắt điểm 0,5 cm)
                </span>
              </div>
            </div>

            {/* Cột phải: Thuộc tính phần tử + Mã TikZ sinh tự động */}
            <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200 bg-white lg:w-[300px] lg:border-t-0 lg:border-l dark:border-zinc-800 dark:bg-zinc-950">
              <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
                {/* Chỉnh thuộc tính phần tử đang chọn */}
                {selectedElement ? (
                  <div className="space-y-2.5 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#4168e1] dark:text-blue-400">
                        Đang chọn: {TIKZ_TOOLS.find((t) => t.id === selectedElement.kind)?.shortName}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={handleReverseSelected}
                          title="Đảo chiều đầu – cuối (hữu ích cho nguồn DC, điốt, vectơ)"
                          className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            commitElements(elements.filter((e) => e.id !== selectedElement.id));
                            setSelectedId(null);
                          }}
                          title="Xoá phần tử này"
                          className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 text-red-600 hover:bg-red-50 dark:border-zinc-700 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                        Nhãn LaTeX (ví dụ: $R_1$, $\vec{'{F}'}$)
                      </label>
                      <input
                        type="text"
                        value={selectedElement.label}
                        onChange={(e) => updateSelected({label: e.target.value})}
                        className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 font-mono text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                          Vị trí nhãn
                        </label>
                        <select
                          value={selectedElement.labelPos}
                          onChange={(e) =>
                            updateSelected({labelPos: e.target.value as TikzLabelPos})
                          }
                          className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                        >
                          <option value="above">Phía trên</option>
                          <option value="below">Phía dưới</option>
                          <option value="left">Bên trái</option>
                          <option value="right">Bên phải</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                          Độ dày nét
                        </label>
                        <select
                          value={selectedElement.lineWidth}
                          onChange={(e) => {
                            const lw = e.target.value as TikzLineWidth;
                            setDefaultWidth(lw);
                            updateSelected({lineWidth: lw});
                          }}
                          className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                        >
                          <option value="thin">Mảnh (thin)</option>
                          <option value="semithick">Vừa (semithick)</option>
                          <option value="thick">Đậm chuẩn (thick)</option>
                          <option value="very thick">Rất đậm</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="border-b border-zinc-200 pb-2.5 text-[11px] leading-relaxed text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    Mẹo: Chọn công cụ <strong className="text-zinc-700 dark:text-zinc-200">Chọn</strong> rồi nhấp vào linh kiện bất kì để đổi nhãn LaTeX, xoay chiều hoặc xoá.
                  </p>
                )}

                {/* Tuỳ chọn đóng gói chèn vào tài liệu */}
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                        Tỉ lệ (scale)
                      </label>
                      <select
                        value={String(scale)}
                        onChange={(e) => setScale(Number(e.target.value))}
                        className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs tabular-nums focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        <option value="0.7">0.7×</option>
                        <option value="0.8">0.8×</option>
                        <option value="0.9">0.9×</option>
                        <option value="1">1.0×</option>
                        <option value="1.2">1.2×</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                        Kiểu chèn
                      </label>
                      <select
                        value={wrapMode}
                        onChange={(e) => setWrapMode(e.target.value as TikzWrapMode)}
                        className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        <option value="center">Căn giữa (center)</option>
                        <option value="figure">Hình có chú thích</option>
                        <option value="immini">Đặt cạnh đề (\immini)</option>
                        <option value="raw">Chỉ tikzpicture</option>
                      </select>
                    </div>
                  </div>

                  {wrapMode === 'figure' && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                        placeholder="Chú thích hình"
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                      />
                      <input
                        type="text"
                        value={figLabel}
                        onChange={(e) => setFigLabel(e.target.value)}
                        placeholder="fig:nhan"
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 font-mono text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                  )}
                </div>

                {/* Mã TikZ sinh trực tiếp */}
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                      Mã TikZ sinh tự động
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(generatedCanvasCode)}
                      className="flex items-center gap-1 text-[11px] text-[#4168e1] hover:underline dark:text-blue-400"
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
                    </button>
                  </div>
                  <pre className="max-h-44 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-2 font-mono text-[10.5px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                    {generatedCanvasCode}
                  </pre>
                </div>

                {svgSavedMsg && (
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {svgSavedMsg}
                  </p>
                )}
              </div>

              {/* Nút hành động */}
              <div className="shrink-0 space-y-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    disabled={elements.length === 0}
                    className="flex items-center justify-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Tải SVG</span>
                  </button>
                  {onSaveSvgToProject && (
                    <button
                      type="button"
                      onClick={handleSaveSvgIntoProject}
                      disabled={elements.length === 0}
                      className="flex items-center justify-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>Lưu vào images/</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onInsertTikz(generatedCanvasCode);
                    onClose();
                  }}
                  disabled={elements.length === 0}
                  className="w-full rounded-md bg-[#4168e1] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3557c4] disabled:opacity-50"
                >
                  Chèn mã TikZ vào tài liệu
                </button>
              </div>
            </aside>
          </div>
        ) : (
          /* Nội dung Tab 2: Thư viện 12 mẫu hình kỹ thuật Vật lí / Công nghệ */
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            {/* Danh sách mẫu bên trái */}
            <div className="flex min-h-0 flex-1 flex-col border-b border-zinc-200 lg:border-r lg:border-b-0 dark:border-zinc-800">
              <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
                {[
                  {id: 'all', label: 'Tất cả môn'},
                  {id: 'vatli', label: 'Vật lí'},
                  {id: 'congnghiep', label: 'Công nghệ công nghiệp'},
                  {id: 'nongnghiep', label: 'Công nghệ nông nghiệp'},
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setSubjectFilter(item.id as 'all' | 'vatli' | 'congnghiep' | 'nongnghiep')
                    }
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      subjectFilter === item.id
                        ? 'bg-[#4168e1] text-white'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-auto p-3 sm:grid-cols-2">
                {filteredTemplates.map((tpl) => {
                  const active = activeTemplate.id === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      className={`flex flex-col justify-between rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? 'border-[#4168e1] bg-[#4168e1]/8 dark:border-blue-500 dark:bg-[#4168e1]/15'
                          : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:bg-zinc-800/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span>{tpl.subjectLabel}</span>
                          {tpl.canvasElements && (
                            <span className="text-[#4168e1] dark:text-blue-400">
                              Sửa được trên bảng vẽ
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {tpl.title}
                        </h3>
                        <p className="mt-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                          {tpl.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chi tiết mẫu bên phải */}
            <aside className="flex w-full shrink-0 flex-col bg-zinc-50/50 p-4 lg:w-[390px] dark:bg-zinc-900/40">
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {activeTemplate.title}
              </div>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {activeTemplate.description}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2">
                <label className="text-[11px] text-zinc-600 dark:text-zinc-400">Kiểu chèn:</label>
                <select
                  value={wrapMode}
                  onChange={(e) => setWrapMode(e.target.value as TikzWrapMode)}
                  className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                >
                  <option value="center">Căn giữa (center)</option>
                  <option value="figure">Hình có chú thích (figure)</option>
                  <option value="immini">Đặt cạnh câu hỏi (\immini)</option>
                  <option value="raw">Chỉ khối tikzpicture</option>
                </select>
              </div>

              <pre className="mt-3 min-h-0 flex-1 overflow-auto rounded-md border border-zinc-200 bg-white p-2.5 font-mono text-[11px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                {finalTemplateCode}
              </pre>

              <div className="mt-3 flex flex-wrap gap-2">
                {activeTemplate.canvasElements && (
                  <button
                    type="button"
                    onClick={() => handleLoadTemplateToCanvas(activeTemplate)}
                    className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Mở trên bảng vẽ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onInsertTikz(finalTemplateCode);
                    onClose();
                  }}
                  className="flex-1 rounded-md bg-[#4168e1] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3557c4]"
                >
                  Chèn vào tài liệu
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
