import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CopyPlus,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  FolderPlus,
  Grid,
  Magnet,
  MousePointer2,
  PencilRuler,
  Redo2,
  RotateCcw,
  RotateCw,
  Shapes,
  Tag,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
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
  type TikzLabelPos,
  type TikzLineWidth,
  type TikzStrokeColor,
  type TikzTemplateItem,
  type TikzToolId,
  type TikzWrapMode,
} from '../data/tikzCatalog';

interface DrawStudioPageProps {
  onBackToEditor: () => void;
  onInsertAndReturn: (latexCode: string) => void;
  onSaveSvgToProject?: (fileName: string, svgContent: string) => Promise<void> | void;
  activeProjectName?: string;
}

const CANVAS_W_CM = 16;
const CANVAS_H_CM = 10;
const PX_PER_CM = 56;
const CANVAS_W_PX = CANVAS_W_CM * PX_PER_CM;
const CANVAS_H_PX = CANVAS_H_CM * PX_PER_CM;
const STORAGE_KEY = 'ndh-tex-draw-studio-v1';

type StudioTab = 'canvas' | 'templates';
type SubjectFilter = 'all' | 'vatli' | 'congnghiep' | 'nongnghiep';

type DragState =
  | {mode: 'none'}
  | {mode: 'draw'; startX: number; startY: number; curX: number; curY: number}
  | {
      mode: 'move';
      id: string;
      startX: number;
      startY: number;
      orig: TikzElement;
      moved: boolean;
    }
  | {
      mode: 'handle';
      id: string;
      which: 'p1' | 'p2';
      orig: TikzElement;
      moved: boolean;
    }
  | {
      mode: 'label';
      id: string;
      anchorX: number;
      anchorY: number;
      orig: TikzElement;
      moved: boolean;
    };

interface ContextMenuState {
  elementId: string;
  x: number;
  y: number;
}

interface InlineRenameState {
  elementId: string;
  value: string;
  x: number;
  y: number;
}

const QUICK_TAG_CHIPS = [
  '$R_1$',
  '$R_2$',
  '$C$',
  '$L$',
  '$U$',
  '$\\mathscr{E}, r$',
  '$A$',
  '$B$',
  '$Y$',
  '$\\overline{A}$',
  '$\\vec{F}$',
  '$G_1$',
];

const GROUP_SECTIONS: Array<{
  key: 'control' | 'circuit' | 'logic' | 'physics';
  label: string;
}> = [
  {key: 'control', label: 'Cơ bản'},
  {key: 'circuit', label: 'Mạch điện (IEC / TCVN)'},
  {key: 'logic', label: 'Cổng logic số'},
  {key: 'physics', label: 'Vật lí & Kỹ thuật'},
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function snapCoord(v: number, step: number, enabled: boolean): number {
  if (!enabled) return Number(v.toFixed(2));
  return Number((Math.round(v / step) * step).toFixed(2));
}

function toPxX(cm: number): number {
  return cm * PX_PER_CM;
}

function toPxY(cm: number): number {
  return (CANVAS_H_CM - cm) * PX_PER_CM;
}

function prettyLabel(raw: string): string {
  return raw
    .replace(/^\$|\$$/g, '')
    .replace(/\\vec\{([^}]+)\}/g, '$1⃗')
    .replace(/\\overline\{([^}]+)\}/g, '$1̄')
    .replace(/\\mathscr\{E\}/g, 'E')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\Omega/g, 'Ω')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\varphi/g, 'φ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\,/g, ' ');
}

function getElementAnchorCm(el: TikzElement): {x: number; y: number} {
  if (el.kind === 'node-dot' || el.kind === 'label' || el.kind === 'circle' || el.kind === 'axes') {
    return {x: el.x1, y: el.y1};
  }
  if (el.kind === 'ground') {
    return {x: el.x1, y: el.y1 + (el.flipY ? 0.45 : -0.55)};
  }
  return {x: (el.x1 + el.x2) / 2, y: (el.y1 + el.y2) / 2};
}

function getLabelPixelCoords(
  el: TikzElement,
  defaultDistPx = 22
): {lx: number; ly: number; anchor: 'start' | 'middle' | 'end'} {
  const anchorCm = getElementAnchorCm(el);
  const cx = toPxX(anchorCm.x);
  const cy = toPxY(anchorCm.y);

  if (typeof el.labelOffsetX === 'number' && typeof el.labelOffsetY === 'number') {
    return {
      lx: cx + el.labelOffsetX * PX_PER_CM,
      ly: cy - el.labelOffsetY * PX_PER_CM,
      anchor: 'middle',
    };
  }

  if (el.kind === 'block') {
    return {lx: cx, ly: cy + 4, anchor: 'middle'};
  }

  switch (el.labelPos) {
    case 'above':
      return {lx: cx, ly: cy - defaultDistPx, anchor: 'middle'};
    case 'below':
      return {lx: cx, ly: cy + defaultDistPx + 8, anchor: 'middle'};
    case 'left':
      return {lx: cx - defaultDistPx, ly: cy + 4, anchor: 'end'};
    case 'right':
      return {lx: cx + defaultDistPx, ly: cy + 4, anchor: 'start'};
  }
}

function loadSavedElements(): TikzElement[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as TikzElement[];
    return [];
  } catch {
    return [];
  }
}

export const DrawStudioPage: React.FC<DrawStudioPageProps> = ({
  onBackToEditor,
  onInsertAndReturn,
  onSaveSvgToProject,
  activeProjectName,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('canvas');

  // Canvas & History state
  const [elements, setElements] = useState<TikzElement[]>(() => loadSavedElements());
  const [undoStack, setUndoStack] = useState<TikzElement[][]>([]);
  const [redoStack, setRedoStack] = useState<TikzElement[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Active drawing tool & default styles
  const [tool, setTool] = useState<TikzToolId>('resistor');
  const [activeColor, setActiveColor] = useState<TikzStrokeColor>('ndhdam');
  const [activeLineWidth, setActiveLineWidth] = useState<TikzLineWidth>('thick');

  // View & grid options
  const [showGrid, setShowGrid] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [snapStep, setSnapStep] = useState<0.5 | 0.25>(0.5);
  const [zoom, setZoom] = useState(1);

  // TikZ export options
  const [wrapMode, setWrapMode] = useState<TikzWrapMode>('center');
  const [scale, setScale] = useState(0.85);
  const [figCaption, setFigCaption] = useState('Sơ đồ mạch điện');
  const [figLabel, setFigLabel] = useState('fig:so-do');

  // Interactions
  const [drag, setDrag] = useState<DragState>({mode: 'none'});
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [inlineRename, setInlineRename] = useState<InlineRenameState | null>(null);

  // Templates tab state
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(TIKZ_TEMPLATES[0].id);

  // Feedback
  const [copiedCode, setCopiedCode] = useState(false);
  const [svgNotice, setSvgNotice] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const tagInputRef = useRef<HTMLInputElement | null>(null);
  const inlineInputRef = useRef<HTMLInputElement | null>(null);

  // Persist elements to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(elements));
    } catch {
      // ignore quota error
    }
  }, [elements]);

  useEffect(() => {
    if (inlineRename) {
      requestAnimationFrame(() => {
        inlineInputRef.current?.focus();
        inlineInputRef.current?.select();
      });
    }
  }, [inlineRename]);

  // Dismiss context menu on click-away
  useEffect(() => {
    if (!contextMenu) return;
    const onDown = () => setContextMenu(null);
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [contextMenu]);

  const selectedElement = useMemo(
    () => elements.find((e) => e.id === selectedId) ?? null,
    [elements, selectedId]
  );

  const commitElements = useCallback((next: TikzElement[], prevOverride?: TikzElement[]) => {
    setElements((prev) => {
      const snapshot = prevOverride ?? prev;
      setUndoStack((u) => [...u.slice(-49), snapshot]);
      setRedoStack([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setElements((curr) => {
        setRedoStack((r) => [...r.slice(-49), curr]);
        return previous;
      });
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setElements((curr) => {
        setUndoStack((u) => [...u.slice(-49), curr]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  const updateElementById = useCallback(
    (id: string, patch: Partial<TikzElement>, recordHistory = true) => {
      if (recordHistory) {
        setElements((prev) => {
          setUndoStack((u) => [...u.slice(-49), prev]);
          setRedoStack([]);
          return prev.map((el) => (el.id === id ? {...el, ...patch} : el));
        });
      } else {
        setElements((prev) => prev.map((el) => (el.id === id ? {...el, ...patch} : el)));
      }
    },
    []
  );

  const deleteElementById = useCallback(
    (id: string) => {
      setElements((prev) => {
        if (!prev.some((e) => e.id === id)) return prev;
        setUndoStack((u) => [...u.slice(-49), prev]);
        setRedoStack([]);
        return prev.filter((e) => e.id !== id);
      });
      setSelectedId((cur) => (cur === id ? null : cur));
      setContextMenu(null);
    },
    []
  );

  const duplicateElementById = useCallback((id: string) => {
    setElements((prev) => {
      const found = prev.find((e) => e.id === id);
      if (!found) return prev;
      const clone: TikzElement = {
        ...found,
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x1: clamp(Number((found.x1 + 0.5).toFixed(2)), 0, CANVAS_W_CM),
        y1: clamp(Number((found.y1 - 0.5).toFixed(2)), 0, CANVAS_H_CM),
        x2: clamp(Number((found.x2 + 0.5).toFixed(2)), 0, CANVAS_W_CM),
        y2: clamp(Number((found.y2 - 0.5).toFixed(2)), 0, CANVAS_H_CM),
      };
      setUndoStack((u) => [...u.slice(-49), prev]);
      setRedoStack([]);
      setSelectedId(clone.id);
      return [...prev, clone];
    });
    setContextMenu(null);
  }, []);

  const rotateElementById = useCallback((id: string, deltaDeg: number) => {
    setElements((prev) => {
      const el = prev.find((e) => e.id === id);
      if (!el) return prev;
      const mx = (el.x1 + el.x2) / 2;
      const my = (el.y1 + el.y2) / 2;
      const rad = (deltaDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rx1 = mx + (el.x1 - mx) * cos - (el.y1 - my) * sin;
      const ry1 = my + (el.x1 - mx) * sin + (el.y1 - my) * cos;
      const rx2 = mx + (el.x2 - mx) * cos - (el.y2 - my) * sin;
      const ry2 = my + (el.x2 - mx) * sin + (el.y2 - my) * cos;
      setUndoStack((u) => [...u.slice(-49), prev]);
      setRedoStack([]);
      return prev.map((item) =>
        item.id === id
          ? {
              ...item,
              x1: clamp(Number(rx1.toFixed(2)), 0, CANVAS_W_CM),
              y1: clamp(Number(ry1.toFixed(2)), 0, CANVAS_H_CM),
              x2: clamp(Number(rx2.toFixed(2)), 0, CANVAS_W_CM),
              y2: clamp(Number(ry2.toFixed(2)), 0, CANVAS_H_CM),
            }
          : item
      );
    });
    setContextMenu(null);
  }, []);

  const flipElementVertical = useCallback((id: string) => {
    setElements((prev) => {
      if (!prev.some((e) => e.id === id)) return prev;
      setUndoStack((u) => [...u.slice(-49), prev]);
      setRedoStack([]);
      return prev.map((item) =>
        item.id === id ? {...item, flipY: !item.flipY} : item
      );
    });
    setContextMenu(null);
  }, []);

  const flipElementHorizontal = useCallback((id: string) => {
    setElements((prev) => {
      if (!prev.some((e) => e.id === id)) return prev;
      setUndoStack((u) => [...u.slice(-49), prev]);
      setRedoStack([]);
      return prev.map((item) =>
        item.id === id
          ? {
              ...item,
              x1: item.x2,
              y1: item.y2,
              x2: item.x1,
              y2: item.y1,
              flipY: !item.flipY,
            }
          : item
      );
    });
    setContextMenu(null);
  }, []);

  const resetLabelOffsetById = useCallback((id: string) => {
    updateElementById(id, {labelOffsetX: undefined, labelOffsetY: undefined});
    setContextMenu(null);
  }, [updateElementById]);

  const openInlineRenameFor = useCallback(
    (el: TikzElement, clientX?: number, clientY?: number) => {
      let x = clientX ?? window.innerWidth / 2;
      let y = clientY ?? window.innerHeight / 2;
      if (svgRef.current && (clientX === undefined || clientY === undefined)) {
        const rect = svgRef.current.getBoundingClientRect();
        const {lx, ly} = getLabelPixelCoords(el);
        x = rect.left + (lx / CANVAS_W_PX) * rect.width;
        y = rect.top + (ly / CANVAS_H_PX) * rect.height;
      }
      setInlineRename({
        elementId: el.id,
        value: el.label,
        x: clamp(x, 140, window.innerWidth - 160),
        y: clamp(y, 80, window.innerHeight - 90),
      });
      setContextMenu(null);
    },
    []
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        setContextMenu(null);
        setInlineRename(null);
        setDrag({mode: 'none'});
        if (!inInput) setTool('select');
        return;
      }

      if (inInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selectedId) {
        e.preventDefault();
        duplicateElementById(selectedId);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        deleteElementById(selectedId);
        return;
      }
      if (e.key.toLowerCase() === 'v' && !e.metaKey && !e.ctrlKey) {
        setTool('select');
      } else if (e.key.toLowerCase() === 'r' && selectedId && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        rotateElementById(selectedId, e.shiftKey ? -90 : 90);
      } else if (e.key.toLowerCase() === 'f' && selectedId && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        flipElementVertical(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedId,
    handleUndo,
    handleRedo,
    duplicateElementById,
    deleteElementById,
    rotateElementById,
    flipElementVertical,
  ]);

  // Convert pointer coordinates to cm (with optional grid snapping)
  const clientToCm = useCallback(
    (clientX: number, clientY: number, shouldSnap = true) => {
      const svg = svgRef.current;
      if (!svg) return {x: 0, y: 0};
      const rect = svg.getBoundingClientRect();
      const pxX = ((clientX - rect.left) / rect.width) * CANVAS_W_PX;
      const pxY = ((clientY - rect.top) / rect.height) * CANVAS_H_PX;
      const rawX = clamp(pxX / PX_PER_CM, 0, CANVAS_W_CM);
      const rawY = clamp(CANVAS_H_CM - pxY / PX_PER_CM, 0, CANVAS_H_CM);
      return {
        x: snapCoord(rawX, snapStep, shouldSnap && snapEnabled),
        y: snapCoord(rawY, snapStep, shouldSnap && snapEnabled),
      };
    },
    [snapEnabled, snapStep]
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    setContextMenu(null);
    setInlineRename(null);

    if (tool === 'select') {
      setSelectedId(null);
      return;
    }

    const pt = clientToCm(e.clientX, e.clientY, true);
    const toolDef = TIKZ_TOOLS.find((t) => t.id === tool);

    // 1-point tools: node-dot, label, ground
    if (toolDef?.singlePoint) {
      const newEl: TikzElement = {
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: tool,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        label: toolDef.defaultLabel,
        labelPos: tool === 'ground' ? 'below' : 'above',
        color: activeColor,
        lineWidth: activeLineWidth,
      };
      commitElements([...elements, newEl]);
      setSelectedId(newEl.id);
      return;
    }

    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDrag({
      mode: 'draw',
      startX: pt.x,
      startY: pt.y,
      curX: pt.x,
      curY: pt.y,
    });
  };

  const handleElementPointerDown = (
    e: React.PointerEvent,
    el: TikzElement
  ) => {
    if (e.button !== 0) return;
    setContextMenu(null);
    setInlineRename(null);
    if (tool !== 'select') return;
    e.stopPropagation();
    setSelectedId(el.id);
    const pt = clientToCm(e.clientX, e.clientY, true);
    svgRef.current?.setPointerCapture(e.pointerId);
    setDrag({
      mode: 'move',
      id: el.id,
      startX: pt.x,
      startY: pt.y,
      orig: el,
      moved: false,
    });
  };

  const handleEndpointPointerDown = (
    e: React.PointerEvent,
    el: TikzElement,
    which: 'p1' | 'p2'
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setContextMenu(null);
    setInlineRename(null);
    setSelectedId(el.id);
    svgRef.current?.setPointerCapture(e.pointerId);
    setDrag({
      mode: 'handle',
      id: el.id,
      which,
      orig: el,
      moved: false,
    });
  };

  const handleLabelPointerDown = (e: React.PointerEvent, el: TikzElement) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setContextMenu(null);
    setInlineRename(null);
    setSelectedId(el.id);
    const anchor = getElementAnchorCm(el);
    svgRef.current?.setPointerCapture(e.pointerId);
    setDrag({
      mode: 'label',
      id: el.id,
      anchorX: anchor.x,
      anchorY: anchor.y,
      orig: el,
      moved: false,
    });
  };

  const handleElementContextMenu = (e: React.MouseEvent, el: TikzElement) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(el.id);
    setInlineRename(null);
    const menuW = 228;
    const menuH = 355;
    setContextMenu({
      elementId: el.id,
      x: clamp(e.clientX, 8, window.innerWidth - menuW - 8),
      y: clamp(e.clientY, 8, window.innerHeight - menuH - 8),
    });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drag.mode === 'none') return;

    if (drag.mode === 'draw') {
      const pt = clientToCm(e.clientX, e.clientY, true);
      setDrag({...drag, curX: pt.x, curY: pt.y});
      return;
    }

    if (drag.mode === 'move') {
      const pt = clientToCm(e.clientX, e.clientY, true);
      const dx = Number((pt.x - drag.startX).toFixed(2));
      const dy = Number((pt.y - drag.startY).toFixed(2));
      if (dx === 0 && dy === 0 && !drag.moved) return;
      if (!drag.moved) {
        setUndoStack((u) => [...u.slice(-49), elements]);
        setRedoStack([]);
        setDrag({...drag, moved: true});
      }
      setElements((prev) =>
        prev.map((el) =>
          el.id === drag.id
            ? {
                ...el,
                x1: clamp(Number((drag.orig.x1 + dx).toFixed(2)), 0, CANVAS_W_CM),
                y1: clamp(Number((drag.orig.y1 + dy).toFixed(2)), 0, CANVAS_H_CM),
                x2: clamp(Number((drag.orig.x2 + dx).toFixed(2)), 0, CANVAS_W_CM),
                y2: clamp(Number((drag.orig.y2 + dy).toFixed(2)), 0, CANVAS_H_CM),
              }
            : el
        )
      );
      return;
    }

    if (drag.mode === 'handle') {
      const pt = clientToCm(e.clientX, e.clientY, true);
      if (!drag.moved) {
        setUndoStack((u) => [...u.slice(-49), elements]);
        setRedoStack([]);
        setDrag({...drag, moved: true});
      }
      setElements((prev) =>
        prev.map((el) =>
          el.id === drag.id
            ? drag.which === 'p1'
              ? {...el, x1: pt.x, y1: pt.y}
              : {...el, x2: pt.x, y2: pt.y}
            : el
        )
      );
      return;
    }

    if (drag.mode === 'label') {
      // Smooth free positioning for tag label (0.1 cm precision, Shift snaps to grid)
      const pt = clientToCm(e.clientX, e.clientY, e.shiftKey);
      const offX = Number((pt.x - drag.anchorX).toFixed(2));
      const offY = Number((pt.y - drag.anchorY).toFixed(2));
      if (!drag.moved) {
        setUndoStack((u) => [...u.slice(-49), elements]);
        setRedoStack([]);
        setDrag({...drag, moved: true});
      }
      setElements((prev) =>
        prev.map((el) =>
          el.id === drag.id
            ? {...el, labelOffsetX: offX, labelOffsetY: offY}
            : el
        )
      );
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drag.mode === 'draw') {
      const pt = clientToCm(e.clientX, e.clientY, true);
      const dist = Math.hypot(pt.x - drag.startX, pt.y - drag.startY);
      if (dist >= 0.25 && tool !== 'select') {
        const toolDef = TIKZ_TOOLS.find((t) => t.id === tool);
        const newEl: TikzElement = {
          id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: tool,
          x1: drag.startX,
          y1: drag.startY,
          x2: pt.x,
          y2: pt.y,
          label: toolDef?.defaultLabel ?? '',
          labelPos: 'above',
          color: activeColor,
          lineWidth: activeLineWidth,
        };
        commitElements([...elements, newEl]);
        setSelectedId(newEl.id);
      }
    }
    try {
      if ((e.currentTarget as Element).hasPointerCapture?.(e.pointerId)) {
        (e.currentTarget as Element).releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    setDrag({mode: 'none'});
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setZoom((z) => clamp(Number((z + (e.deltaY < 0 ? 0.1 : -0.1)).toFixed(2)), 0.6, 1.8));
  };

  // Generated TikZ code
  const activeTemplate = useMemo(
    () => TIKZ_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? TIKZ_TEMPLATES[0],
    [selectedTemplateId]
  );

  const filteredTemplates = useMemo(
    () =>
      subjectFilter === 'all'
        ? TIKZ_TEMPLATES
        : TIKZ_TEMPLATES.filter((t) => t.subject === subjectFilter),
    [subjectFilter]
  );

  const generatedCode = useMemo(() => {
    if (activeTab === 'canvas') {
      return generateTikzFromElements(elements, {
        scale,
        wrapMode,
        caption: figCaption,
        figLabel,
      });
    }
    return wrapTikzCode(activeTemplate.tikzCode, {
      wrapMode,
      caption: figCaption || activeTemplate.title,
      figLabel,
    });
  }, [activeTab, elements, scale, wrapMode, figCaption, figLabel, activeTemplate]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadSvg = () => {
    const svgText = exportElementsToPureSvg(elements, CANVAS_W_CM, CANVAS_H_CM, PX_PER_CM);
    const blob = new Blob([svgText], {type: 'image/svg+xml;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hinh-ve-${Date.now().toString().slice(-4)}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setSvgNotice('Đã tải tệp SVG vector xuống máy.');
    setTimeout(() => setSvgNotice(null), 2600);
  };

  const handleSaveSvgProject = async () => {
    if (!onSaveSvgToProject) return;
    const svgText = exportElementsToPureSvg(elements, CANVAS_W_CM, CANVAS_H_CM, PX_PER_CM);
    const fileName = `hinh-ve-${Date.now().toString().slice(-4)}.svg`;
    await onSaveSvgToProject(fileName, svgText);
    setSvgNotice(`Đã lưu images/${fileName} vào dự án.`);
    setTimeout(() => setSvgNotice(null), 2600);
  };

  const handleLoadTemplateToCanvas = (tpl: TikzTemplateItem) => {
    if (!tpl.canvasElements) return;
    const cloned = tpl.canvasElements.map((item, idx) => ({
      ...item,
      id: `tpl-${Date.now()}-${idx}`,
    }));
    commitElements(cloned);
    setSelectedId(null);
    setActiveTab('canvas');
    setTool('select');
  };

  // Render single element on SVG canvas
  const renderCanvasElement = (el: TikzElement, isDraft = false) => {
    const x1 = toPxX(el.x1);
    const y1 = toPxY(el.y1);
    const x2 = toPxX(el.x2);
    const y2 = toPxY(el.y2);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const stroke = colorIdToHex(el.color);
    const sw = lineWidthToPx(el.lineWidth);
    const isSelected = !isDraft && el.id === selectedId;
    const lblText = prettyLabel(el.label.trim());

    const pointerProps = isDraft
      ? {style: {pointerEvents: 'none' as const}}
      : {
          onPointerDown: (e: React.PointerEvent) => handleElementPointerDown(e, el),
          onContextMenu: (e: React.MouseEvent) => handleElementContextMenu(e, el),
          onDoubleClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            openInlineRenameFor(el, e.clientX, e.clientY);
          },
          className: tool === 'select' ? 'cursor-move' : 'cursor-crosshair',
        };

    const renderDraggableTag = (defaultDist = 22) => {
      if (!lblText || isDraft) return null;
      const {lx, ly, anchor} = getLabelPixelCoords(el, defaultDist);
      const isCustom =
        typeof el.labelOffsetX === 'number' && typeof el.labelOffsetY === 'number';
      return (
        <g
          onPointerDown={(e) => handleLabelPointerDown(e, el)}
          onContextMenu={(e) => handleElementContextMenu(e, el)}
          onDoubleClick={(e) => {
            e.stopPropagation();
            openInlineRenameFor(el, e.clientX, e.clientY);
          }}
          className="cursor-grab active:cursor-grabbing group"
        >
          <title>Nhấn giữ và kéo để di chuyển nhãn · Nhấp đúp để đổi tên</title>
          {/* Subtle hit box so small single-letter tags are effortless to grab */}
          <rect
            x={
              anchor === 'middle'
                ? lx - Math.max(18, lblText.length * 4.5 + 8)
                : anchor === 'end'
                  ? lx - Math.max(32, lblText.length * 8 + 12)
                  : lx - 6
            }
            y={ly - 14}
            width={Math.max(36, lblText.length * 9 + 16)}
            height={22}
            rx={4}
            fill={isSelected ? 'rgba(37, 99, 235, 0.08)' : 'transparent'}
            stroke={isSelected ? (isCustom ? '#2563eb' : 'rgba(37, 99, 235, 0.45)') : 'transparent'}
            strokeDasharray={isSelected && !isCustom ? '3,2' : undefined}
            strokeWidth={1}
          />
          <text
            x={lx}
            y={ly}
            fill={stroke}
            fontSize={13.5}
            fontFamily="Georgia, serif"
            fontStyle="italic"
            textAnchor={anchor}
            className="select-none"
          >
            {lblText}
          </text>
        </g>
      );
    };

    const selectionRing = isSelected ? (
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="#2563eb"
        strokeOpacity={0.22}
        strokeWidth={14}
        strokeLinecap="round"
        style={{pointerEvents: 'none'}}
      />
    ) : null;

    let bodyNode: React.ReactNode = null;

    if (el.kind === 'wire' || el.kind === 'dashed') {
      bodyNode = (
        <g {...pointerProps}>
          {selectionRing}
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
        </g>
      );
    } else if (el.kind === 'node-dot') {
      bodyNode = (
        <g {...pointerProps}>
          <circle cx={x1} cy={y1} r={12} fill="transparent" />
          {isSelected && (
            <circle cx={x1} cy={y1} r={9} fill="#2563eb" fillOpacity={0.18} stroke="#2563eb" strokeWidth={1} />
          )}
          <circle cx={x1} cy={y1} r={3.8} fill={stroke} />
        </g>
      );
    } else if (el.kind === 'ground') {
      const flipStr = el.flipY ? ' scale(1 -1)' : '';
      bodyNode = (
        <g {...pointerProps}>
          <g transform={`translate(${x1} ${y1})${flipStr}`}>
            <rect x={-16} y={-4} width={32} height={36} fill="transparent" />
            {isSelected && (
              <rect
                x={-16}
                y={-2}
                width={32}
                height={34}
                rx={4}
                fill="#2563eb"
                fillOpacity={0.1}
                stroke="#2563eb"
                strokeDasharray="3,2"
              />
            )}
            <line x1={0} y1={0} x2={0} y2={16} stroke={stroke} strokeWidth={sw} />
            <line x1={-13} y1={16} x2={13} y2={16} stroke={stroke} strokeWidth={sw} />
            <line x1={-8} y1={22} x2={8} y2={22} stroke={stroke} strokeWidth={sw} />
            <line x1={-3.5} y1={28} x2={3.5} y2={28} stroke={stroke} strokeWidth={sw} />
          </g>
        </g>
      );
    } else if (el.kind === 'label') {
      bodyNode = (
        <g {...pointerProps}>
          <rect
            x={x1 - 24}
            y={y1 - 16}
            width={48}
            height={26}
            rx={4}
            fill={isSelected ? 'rgba(37,99,235,0.12)' : 'transparent'}
            stroke={isSelected ? '#2563eb' : 'transparent'}
            strokeDasharray="3,2"
          />
          <text
            x={x1}
            y={y1 + 2}
            fill={stroke}
            fontSize={14.5}
            fontFamily="Georgia, serif"
            fontStyle="italic"
            textAnchor="middle"
            className="select-none"
          >
            {lblText || 'O'}
          </text>
        </g>
      );
    } else if (el.kind === 'vector') {
      bodyNode = (
        <g {...pointerProps}>
          {selectionRing}
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={stroke}
            strokeWidth={sw}
            markerEnd="url(#studio-arrow)"
          />
        </g>
      );
    } else if (el.kind === 'block') {
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.max(12, Math.abs(x2 - x1));
      const rh = Math.max(12, Math.abs(y2 - y1));
      bodyNode = (
        <g {...pointerProps}>
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            rx={3}
            fill="#EAF4FD"
            stroke={isSelected ? '#2563eb' : stroke}
            strokeWidth={isSelected ? sw + 0.6 : sw}
          />
        </g>
      );
    } else if (el.kind === 'circle') {
      const r = Math.max(12, len);
      bodyNode = (
        <g {...pointerProps}>
          <circle cx={x1} cy={y1} r={r} fill="transparent" stroke="transparent" strokeWidth={12} />
          <circle
            cx={x1}
            cy={y1}
            r={r}
            fill="none"
            stroke={isSelected ? '#2563eb' : stroke}
            strokeWidth={sw}
          />
        </g>
      );
    } else if (el.kind === 'axes') {
      const xEnd = Math.max(x1 + 65, x2);
      const yEnd = Math.min(y1 - 65, y2);
      bodyNode = (
        <g {...pointerProps}>
          <line x1={x1 - 24} y1={y1} x2={xEnd} y2={y1} stroke="transparent" strokeWidth={14} />
          <line x1={x1} y1={y1 + 24} x2={x1} y2={yEnd} stroke="transparent" strokeWidth={14} />
          <line
            x1={x1 - 24}
            y1={y1}
            x2={xEnd}
            y2={y1}
            stroke={isSelected ? '#2563eb' : stroke}
            strokeWidth={sw}
            markerEnd="url(#studio-arrow)"
          />
          <line
            x1={x1}
            y1={y1 + 24}
            x2={x1}
            y2={yEnd}
            stroke={isSelected ? '#2563eb' : stroke}
            strokeWidth={sw}
            markerEnd="url(#studio-arrow)"
          />
          <text x={xEnd + 8} y={y1 + 4} fill={stroke} fontSize={13} fontFamily="Georgia, serif" fontStyle="italic" className="select-none">
            x
          </text>
          <text x={x1 - 4} y={yEnd - 8} fill={stroke} fontSize={13} fontFamily="Georgia, serif" fontStyle="italic" className="select-none">
            y
          </text>
          <text x={x1 - 14} y={y1 + 16} fill={stroke} fontSize={13} fontFamily="Georgia, serif" className="select-none">
            {lblText || 'O'}
          </text>
        </g>
      );
    } else if (el.kind === 'lens-convex' || el.kind === 'lens-concave') {
      bodyNode = (
        <g {...pointerProps}>
          {selectionRing}
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={16} />
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={stroke}
            strokeWidth={sw}
            markerStart={el.kind === 'lens-convex' ? 'url(#studio-arrow)' : undefined}
            markerEnd={el.kind === 'lens-convex' ? 'url(#studio-arrow)' : undefined}
          />
          {el.kind === 'lens-concave' && (
            <g transform={`translate(${x1} ${y1}) rotate(${deg.toFixed(2)})`}>
              <polyline points={`8,-7 0,0 8,7`} fill="none" stroke={stroke} strokeWidth={sw} />
              <polyline points={`${len - 8},-7 ${len},0 ${len - 8},7`} fill="none" stroke={stroke} strokeWidth={sw} />
            </g>
          )}
        </g>
      );
    } else {
      // Two-terminal rotated components (circuit + logic gates + spring)
      const mid = len / 2;
      const flipStr = el.flipY ? ' scale(1 -1)' : '';
      let inner: React.ReactNode = null;

      if (el.kind === 'resistor' || el.kind === 'potentiometer') {
        const bw = Math.min(54, Math.max(24, len * 0.44));
        const a = mid - bw / 2;
        const b = mid + bw / 2;
        inner = (
          <>
            <line x1={0} y1={0} x2={a} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={b} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <rect x={a} y={-10} width={bw} height={20} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
            {el.kind === 'potentiometer' && (
              <line
                x1={a - 6}
                y1={16}
                x2={b + 6}
                y2={-17}
                stroke={stroke}
                strokeWidth={sw}
                markerEnd="url(#studio-arrow)"
              />
            )}
          </>
        );
      } else if (el.kind === 'capacitor') {
        const gap = 8;
        inner = (
          <>
            <line x1={0} y1={0} x2={mid - gap / 2} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + gap / 2} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid - gap / 2} y1={-16} x2={mid - gap / 2} y2={16} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + gap / 2} y1={-16} x2={mid + gap / 2} y2={16} stroke={stroke} strokeWidth={sw} />
          </>
        );
      } else if (el.kind === 'battery') {
        const gap = 9;
        inner = (
          <>
            <line x1={0} y1={0} x2={mid - gap / 2} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + gap / 2} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid - gap / 2} y1={-10} x2={mid - gap / 2} y2={10} stroke={stroke} strokeWidth={sw + 1.5} />
            <line x1={mid + gap / 2} y1={-20} x2={mid + gap / 2} y2={20} stroke={stroke} strokeWidth={sw} />
          </>
        );
      } else if (el.kind === 'inductor' || el.kind === 'spring') {
        const bw =
          el.kind === 'spring'
            ? Math.max(24, len * 0.72)
            : Math.min(58, Math.max(26, len * 0.48));
        const a = mid - bw / 2;
        const b = mid + bw / 2;
        const loops = 5;
        const step = bw / loops;
        const amp = el.kind === 'spring' ? 11 : 9;
        const dPath = Array.from({length: loops}, (_, idx) => {
          const sx = a + idx * step;
          return `Q ${(sx + step * 0.5).toFixed(1)} ${idx % 2 === 0 ? -amp : amp} ${(sx + step).toFixed(1)} 0`;
        }).join(' ');
        inner = (
          <>
            <line x1={0} y1={0} x2={a} y2={0} stroke={stroke} strokeWidth={sw} />
            <path d={`M ${a} 0 ${dPath}`} fill="none" stroke={stroke} strokeWidth={sw} />
            <line x1={b} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
          </>
        );
      } else if (el.kind === 'switch') {
        const bw = Math.min(42, len * 0.45);
        const a = mid - bw / 2;
        const b = mid + bw / 2;
        inner = (
          <>
            <line x1={0} y1={0} x2={a} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={b} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={a} y1={0} x2={b - 2} y2={-17} stroke={stroke} strokeWidth={sw} />
            <circle cx={a} cy={0} r={2.8} fill={stroke} />
            <circle cx={b} cy={0} r={2.8} fill={stroke} />
          </>
        );
      } else if (
        el.kind === 'ac-source' ||
        el.kind === 'ammeter' ||
        el.kind === 'voltmeter' ||
        el.kind === 'lamp'
      ) {
        const r = 18;
        inner = (
          <>
            <line x1={0} y1={0} x2={mid - r} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + r} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <circle cx={mid} cy={0} r={r} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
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
        );
      } else if (el.kind === 'diode') {
        const h = 13;
        inner = (
          <>
            <line x1={0} y1={0} x2={mid - h} y2={0} stroke={stroke} strokeWidth={sw} />
            <line x1={mid + h} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
            <polygon
              points={`${mid - h},-12 ${mid - h},12 ${mid + h},0`}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth={sw}
            />
            <line x1={mid + h} y1={-13} x2={mid + h} y2={13} stroke={stroke} strokeWidth={sw} />
          </>
        );
      } else if (el.kind === 'gate-and' || el.kind === 'gate-nand') {
        const h = 22;
        const bw = Math.min(56, Math.max(36, len * 0.42));
        const leftX = mid - bw * 0.5;
        const arcX = leftX + bw * 0.52;
        const rightX = arcX + h;
        const outStart = el.kind === 'gate-nand' ? rightX + 9 : rightX;
        inner = (
          <>
            <line x1={0} y1={-11} x2={leftX} y2={-11} stroke={stroke} strokeWidth={sw} />
            <line x1={0} y1={11} x2={leftX} y2={11} stroke={stroke} strokeWidth={sw} />
            <path
              d={`M ${leftX} -${h} L ${arcX} -${h} A ${h} ${h} 0 0 1 ${arcX} ${h} L ${leftX} ${h} Z`}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth={sw}
            />
            {el.kind === 'gate-nand' && (
              <circle cx={rightX + 4.5} cy={0} r={4.5} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
            )}
            <line x1={outStart} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
          </>
        );
      } else if (
        el.kind === 'gate-or' ||
        el.kind === 'gate-nor' ||
        el.kind === 'gate-xor' ||
        el.kind === 'gate-xnor'
      ) {
        const h = 22;
        const bw = Math.min(62, Math.max(40, len * 0.45));
        const leftX = mid - bw * 0.52;
        const rightX = leftX + bw;
        const isXor = el.kind === 'gate-xor' || el.kind === 'gate-xnor';
        const isInv = el.kind === 'gate-nor' || el.kind === 'gate-xnor';
        const inEnd = isXor ? leftX - 2 : leftX + 6;
        const outStart = isInv ? rightX + 9 : rightX;
        inner = (
          <>
            <line x1={0} y1={-11} x2={inEnd} y2={-11} stroke={stroke} strokeWidth={sw} />
            <line x1={0} y1={11} x2={inEnd} y2={11} stroke={stroke} strokeWidth={sw} />
            {isXor && (
              <path
                d={`M ${leftX - 7} -${h} Q ${leftX + 3} 0 ${leftX - 7} ${h}`}
                fill="none"
                stroke={stroke}
                strokeWidth={sw}
              />
            )}
            <path
              d={`M ${leftX} -${h} Q ${leftX + 10} 0 ${leftX} ${h} C ${mid + bw * 0.16} ${h} ${rightX - 6} 10 ${rightX} 0 C ${rightX - 6} -10 ${mid + bw * 0.16} -${h} ${leftX} -${h} Z`}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth={sw}
            />
            {isInv && (
              <circle cx={rightX + 4.5} cy={0} r={4.5} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
            )}
            <line x1={outStart} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
          </>
        );
      } else if (el.kind === 'gate-not') {
        const half = 18;
        const h = 18;
        const rightX = mid + half;
        inner = (
          <>
            <line x1={0} y1={0} x2={mid - half} y2={0} stroke={stroke} strokeWidth={sw} />
            <polygon
              points={`${mid - half},-${h} ${mid - half},${h} ${rightX},0`}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth={sw}
            />
            <circle cx={rightX + 4.5} cy={0} r={4.5} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
            <line x1={rightX + 9} y1={0} x2={len} y2={0} stroke={stroke} strokeWidth={sw} />
          </>
        );
      }

      bodyNode = (
        <g {...pointerProps}>
          {selectionRing}
          <g transform={`translate(${x1} ${y1}) rotate(${deg.toFixed(2)})${flipStr}`}>
            <rect x={0} y={-24} width={Math.max(24, len)} height={48} fill="transparent" />
            {inner}
          </g>
          {(el.kind === 'ammeter' || el.kind === 'voltmeter') && (
            <text
              x={mx}
              y={my + 5}
              fill={stroke}
              fontSize={13.5}
              fontFamily="sans-serif"
              fontWeight={700}
              textAnchor="middle"
              className="select-none pointer-events-none"
            >
              {el.kind === 'ammeter' ? 'A' : 'V'}
            </text>
          )}
        </g>
      );
    }

    const showTag =
      el.kind !== 'label' &&
      el.kind !== 'axes' &&
      el.kind !== 'ammeter' &&
      el.kind !== 'voltmeter';

    const showEndpoints =
      isSelected &&
      el.kind !== 'node-dot' &&
      el.kind !== 'label' &&
      el.kind !== 'ground';

    return (
      <g key={el.id} opacity={isDraft ? 0.65 : 1}>
        {bodyNode}
        {showTag && renderDraggableTag(el.kind === 'wire' || el.kind === 'dashed' ? 12 : 26)}
        {showEndpoints && (
          <>
            <circle
              cx={x1}
              cy={y1}
              r={5.5}
              fill="#ffffff"
              stroke="#2563eb"
              strokeWidth={2}
              className="cursor-pointer"
              onPointerDown={(e) => handleEndpointPointerDown(e, el, 'p1')}
            />
            <circle
              cx={x2}
              cy={y2}
              r={5.5}
              fill="#ffffff"
              stroke="#2563eb"
              strokeWidth={2}
              className="cursor-pointer"
              onPointerDown={(e) => handleEndpointPointerDown(e, el, 'p2')}
            />
          </>
        )}
      </g>
    );
  };

  // Draft element preview during pointer drag
  const draftElement: TikzElement | null = useMemo(() => {
    if (drag.mode !== 'draw' || tool === 'select') return null;
    if (Math.hypot(drag.curX - drag.startX, drag.curY - drag.startY) < 0.15) return null;
    const def = TIKZ_TOOLS.find((t) => t.id === tool);
    return {
      id: '__draft__',
      kind: tool,
      x1: drag.startX,
      y1: drag.startY,
      x2: drag.curX,
      y2: drag.curY,
      label: def?.defaultLabel ?? '',
      labelPos: 'above',
      color: activeColor,
      lineWidth: activeLineWidth,
    };
  }, [drag, tool, activeColor, activeLineWidth]);

  const contextElement = useMemo(
    () => (contextMenu ? elements.find((e) => e.id === contextMenu.elementId) ?? null : null),
    [contextMenu, elements]
  );

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Studio Header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToEditor}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại soạn thảo</span>
          </button>

          <div className="hidden h-4 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

          <div className="flex min-w-0 items-center gap-2">
            <PencilRuler className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span className="truncate text-sm font-semibold tracking-tight">
              Xưởng vẽ hình TikZ
            </span>
            <span className="hidden text-xs text-zinc-400 md:inline">/ve</span>
            {activeProjectName && (
              <span className="hidden max-w-[180px] truncate text-xs text-zinc-500 lg:inline dark:text-zinc-400">
                · {activeProjectName}
              </span>
            )}
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
          <button
            type="button"
            onClick={() => setActiveTab('canvas')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition ${
              activeTab === 'canvas'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <PencilRuler className="h-3.5 w-3.5" />
            <span>Bảng vẽ ({elements.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition ${
              activeTab === 'templates'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Shapes className="h-3.5 w-3.5" />
            <span>Thư viện mẫu</span>
          </button>
        </div>

        {/* Right Primary Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          {activeTab === 'canvas' && (
            <>
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Hoàn tác (Ctrl+Z)"
                className="rounded-md p-1.5 text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-35 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Làm lại (Ctrl+Y)"
                className="rounded-md p-1.5 text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-35 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Redo2 className="h-4 w-4" />
              </button>
              <div className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />
            </>
          )}

          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            {copiedCode ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sao chép TikZ</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onInsertAndReturn(generatedCode)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Chèn vào đề thi</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      {activeTab === 'canvas' ? (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Component Palette */}
          <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {GROUP_SECTIONS.map((section) => {
                const items = TIKZ_TOOLS.filter((t) => t.group === section.key);
                return (
                  <div key={section.key} className="mb-4 last:mb-0">
                    <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                      {section.label}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {items.map((item) => {
                        const isActive = tool === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setTool(item.id)}
                            title={item.hint}
                            className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-left text-xs transition ${
                              isActive
                                ? 'border-blue-500 bg-blue-50 font-semibold text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                                : 'border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {item.id === 'select' && (
                              <MousePointer2 className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span className="truncate">{item.shortName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Default Color & Width for New Elements */}
            <div className="shrink-0 border-t border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                <span>Màu nét mới</span>
                <span className="text-zinc-700 dark:text-zinc-300">
                  {TIKZ_COLORS.find((c) => c.id === activeColor)?.label}
                </span>
              </div>
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {TIKZ_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    onClick={() => {
                      setActiveColor(c.id);
                      if (selectedElement && tool === 'select') {
                        updateElementById(selectedElement.id, {color: c.id});
                      }
                    }}
                    className={`h-5 w-5 rounded-full border transition ${
                      activeColor === c.id
                        ? 'scale-110 ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-zinc-900'
                        : 'border-zinc-300 hover:scale-105 dark:border-zinc-700'
                    }`}
                    style={{backgroundColor: c.hex}}
                  />
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['thin', 'semithick', 'thick', 'very thick'] as TikzLineWidth[]).map((lw) => (
                  <button
                    key={lw}
                    type="button"
                    onClick={() => {
                      setActiveLineWidth(lw);
                      if (selectedElement && tool === 'select') {
                        updateElementById(selectedElement.id, {lineWidth: lw});
                      }
                    }}
                    className={`rounded border py-1 text-[10px] font-medium transition ${
                      activeLineWidth === lw
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                    }`}
                  >
                    {lw === 'thin'
                      ? 'Mảnh'
                      : lw === 'semithick'
                        ? 'Vừa'
                        : lw === 'thick'
                          ? 'Đậm'
                          : 'Rất đậm'}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Center Large Interactive Canvas */}
          <section className="flex min-w-0 flex-1 flex-col bg-zinc-100 dark:bg-zinc-950">
            {/* Canvas Sub-Toolbar */}
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-white/90 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/90">
              <div className="flex min-w-0 items-center gap-2 text-zinc-600 dark:text-zinc-400">
                <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                  {TIKZ_TOOLS.find((t) => t.id === tool)?.name}
                </span>
                <span className="hidden truncate text-[11px] text-zinc-500 xl:inline">
                  · Chuột phải lên linh kiện để xoay, lật, đổi màu, sửa nhãn · Kéo trực tiếp vào nhãn để đổi vị trí
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGrid((g) => !g)}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-1 text-[11px] transition ${
                    showGrid
                      ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400'
                  }`}
                >
                  <Grid className="h-3 w-3" />
                  <span>Lưới</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSnapEnabled((s) => !s)}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-1 text-[11px] transition ${
                    snapEnabled
                      ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400'
                  }`}
                >
                  <Magnet className="h-3 w-3" />
                  <span>Bắt lưới</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSnapStep((s) => (s === 0.5 ? 0.25 : 0.5))}
                  title="Đổi bước bắt lưới (0.5cm / 0.25cm)"
                  className="whitespace-nowrap rounded border border-zinc-200 px-2 py-1 font-mono text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {snapStep} cm
                </button>

                <div className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />

                <button
                  type="button"
                  onClick={() => setZoom((z) => clamp(Number((z - 0.15).toFixed(2)), 0.6, 1.8))}
                  title="Thu nhỏ"
                  className="rounded p-1 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="w-11 text-center font-mono text-[11px] text-zinc-600 hover:text-zinc-900 dark:text-zinc-300"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => clamp(Number((z + 0.15).toFixed(2)), 0.6, 1.8))}
                  title="Phóng to"
                  className="rounded p-1 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>

                {elements.length > 0 && (
                  <>
                    <div className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />
                    <button
                      type="button"
                      onClick={() => {
                        commitElements([]);
                        setSelectedId(null);
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Xoá bảng</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Scrollable Canvas Viewport */}
            <div
              onWheel={handleWheelZoom}
              className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6"
            >
              <div
                className="shrink-0 rounded-lg border border-zinc-300 bg-white shadow-sm dark:border-zinc-700"
                style={{
                  width: Math.round(CANVAS_W_PX * zoom),
                  height: Math.round(CANVAS_H_PX * zoom),
                }}
              >
                <svg
                  ref={svgRef}
                  width="100%"
                  height="100%"
                  viewBox={`0 0 ${CANVAS_W_PX} ${CANVAS_H_PX}`}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setContextMenu(null);
                  }}
                  className={`block touch-none rounded-lg ${
                    tool === 'select' ? 'cursor-default' : 'cursor-crosshair'
                  }`}
                >
                  <defs>
                    <marker
                      id="studio-arrow"
                      viewBox="0 0 10 10"
                      refX="8.5"
                      refY="5"
                      markerWidth="6.5"
                      markerHeight="6.5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="context-stroke" />
                    </marker>
                    <pattern
                      id="grid-minor"
                      width={PX_PER_CM / 2}
                      height={PX_PER_CM / 2}
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d={`M ${PX_PER_CM / 2} 0 L 0 0 0 ${PX_PER_CM / 2}`}
                        fill="none"
                        stroke="#f1f5f9"
                        strokeWidth={1}
                      />
                    </pattern>
                    <pattern
                      id="grid-major"
                      width={PX_PER_CM}
                      height={PX_PER_CM}
                      patternUnits="userSpaceOnUse"
                    >
                      <rect width={PX_PER_CM} height={PX_PER_CM} fill="url(#grid-minor)" />
                      <path
                        d={`M ${PX_PER_CM} 0 L 0 0 0 ${PX_PER_CM}`}
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth={1}
                      />
                    </pattern>
                  </defs>

                  <rect
                    width={CANVAS_W_PX}
                    height={CANVAS_H_PX}
                    fill={showGrid ? 'url(#grid-major)' : '#ffffff'}
                  />

                  {/* Subtle coordinate ruler marks */}
                  {showGrid && (
                    <g fill="#94a3b8" fontSize={10} fontFamily="monospace" className="select-none pointer-events-none">
                      {Array.from({length: CANVAS_W_CM - 1}, (_, i) => i + 1).map((cm) => (
                        <text key={`rx-${cm}`} x={cm * PX_PER_CM + 3} y={CANVAS_H_PX - 5}>
                          {cm}
                        </text>
                      ))}
                      {Array.from({length: CANVAS_H_CM - 1}, (_, i) => i + 1).map((cm) => (
                        <text key={`ry-${cm}`} x={5} y={(CANVAS_H_CM - cm) * PX_PER_CM - 3}>
                          {cm}
                        </text>
                      ))}
                    </g>
                  )}

                  {elements.map((el) => renderCanvasElement(el, false))}
                  {draftElement && renderCanvasElement(draftElement, true)}
                </svg>
              </div>
            </div>
          </section>

          {/* Right Inspector & Live Code Panel */}
          <aside className="flex w-[340px] shrink-0 flex-col border-l border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            {/* Element Properties Inspector */}
            <div className="border-b border-zinc-200 p-3.5 dark:border-zinc-800">
              {selectedElement ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {TIKZ_TOOLS.find((t) => t.id === selectedElement.kind)?.name ??
                          selectedElement.kind}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        ({selectedElement.x1}, {selectedElement.y1}) → ({selectedElement.x2},{' '}
                        {selectedElement.y2}) cm
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => rotateElementById(selectedElement.id, -90)}
                        title="Xoay ngược chiều 90°"
                        className="rounded border border-zinc-200 p-1 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => rotateElementById(selectedElement.id, 90)}
                        title="Xoay thuận chiều 90° (R)"
                        className="rounded border border-zinc-200 p-1 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => flipElementVertical(selectedElement.id)}
                        title="Lật dọc (F)"
                        className="rounded border border-zinc-200 p-1 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <FlipVertical2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateElementById(selectedElement.id)}
                        title="Nhân đôi (Ctrl+D)"
                        className="rounded border border-zinc-200 p-1 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <CopyPlus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteElementById(selectedElement.id)}
                        title="Xoá linh kiện (Del)"
                        className="rounded border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Tag / Label Input */}
                  <div>
                    <label className="mb-1 flex items-center justify-between text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                      <span>Nhãn (Tag) linh kiện (hỗ trợ LaTeX)</span>
                      {typeof selectedElement.labelOffsetX === 'number' && (
                        <button
                          type="button"
                          onClick={() => resetLabelOffsetById(selectedElement.id)}
                          className="text-[11px] text-blue-600 hover:underline dark:text-blue-400"
                        >
                          Đặt lại vị trí kéo
                        </button>
                      )}
                    </label>
                    <input
                      ref={tagInputRef}
                      type="text"
                      value={selectedElement.label}
                      onChange={(e) =>
                        updateElementById(selectedElement.id, {label: e.target.value}, false)
                      }
                      placeholder="VD: $R_1$, $G_1$, $\vec{F}$..."
                      className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-xs text-zinc-900 outline-none focus:border-blue-500 focus:bg-white dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {QUICK_TAG_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => updateElementById(selectedElement.id, {label: chip})}
                          className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 hover:border-blue-400 hover:bg-blue-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        >
                          {prettyLabel(chip)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Label Anchor Positions */}
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        ['above', 'Trên'],
                        ['below', 'Dưới'],
                        ['left', 'Trái'],
                        ['right', 'Phải'],
                      ] as Array<[TikzLabelPos, string]>
                    ).map(([pos, label]) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() =>
                          updateElementById(selectedElement.id, {
                            labelPos: pos,
                            labelOffsetX: undefined,
                            labelOffsetY: undefined,
                          })
                        }
                        className={`rounded border py-1 text-[11px] font-medium transition ${
                          selectedElement.labelPos === pos &&
                          selectedElement.labelOffsetX === undefined
                            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                            : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Selected Element Color & Width */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {TIKZ_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          title={c.label}
                          onClick={() => updateElementById(selectedElement.id, {color: c.id})}
                          className={`h-5 w-5 rounded-full border transition ${
                            selectedElement.color === c.id
                              ? 'scale-110 ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-zinc-900'
                              : 'border-zinc-300 hover:scale-105 dark:border-zinc-700'
                          }`}
                          style={{backgroundColor: c.hex}}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  <div className="mb-1 font-medium text-zinc-700 dark:text-zinc-200">
                    Chưa chọn linh kiện nào
                  </div>
                  Chọn công cụ bên trái rồi kéo trên bảng để vẽ. Chuyển sang{' '}
                  <strong className="font-medium text-zinc-700 dark:text-zinc-300">Chọn (V)</strong>{' '}
                  để kéo thân linh kiện, kéo 2 đầu mút, nhấn giữ kéo nhãn hoặc chuột phải mở menu chỉnh sửa nhanh.
                </div>
              )}
            </div>

            {/* Output Options & Live TikZ Preview */}
            <div className="flex min-h-0 flex-1 flex-col p-3.5">
              <div className="mb-2.5 grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Kiểu bọc mã
                  </label>
                  <select
                    value={wrapMode}
                    onChange={(e) => setWrapMode(e.target.value as TikzWrapMode)}
                    className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs text-zinc-800 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                  >
                    <option value="raw">TikZ thuần</option>
                    <option value="center">Căn giữa (center)</option>
                    <option value="figure">Khung hình (figure)</option>
                    <option value="immini">Cạnh câu hỏi (\immini)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 flex items-center justify-between text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    <span>Tỉ lệ scale</span>
                    <span className="font-mono">{scale.toFixed(2)}</span>
                  </label>
                  <input
                    type="range"
                    min={0.45}
                    max={1.4}
                    step={0.05}
                    value={scale}
                    onChange={(e) => setScale(Number(e.target.value))}
                    className="mt-1.5 w-full accent-blue-600"
                  />
                </div>
              </div>

              {wrapMode === 'figure' && (
                <div className="mb-2.5 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={figCaption}
                    onChange={(e) => setFigCaption(e.target.value)}
                    placeholder="Chú thích hình..."
                    className="rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <input
                    type="text"
                    value={figLabel}
                    onChange={(e) => setFigLabel(e.target.value)}
                    placeholder="fig:hinh1"
                    className="rounded border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
              )}

              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                <span>Mã TikZ tự sinh (tương thích BusyTeX)</span>
                <span>{elements.length} phần tử</span>
              </div>

              <pre className="min-h-0 flex-1 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-2.5 font-mono text-[11px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                {generatedCode}
              </pre>

              {svgNotice && (
                <div className="mt-2 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {svgNotice}
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  disabled={elements.length === 0}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải SVG</span>
                </button>
                {onSaveSvgToProject && (
                  <button
                    type="button"
                    onClick={handleSaveSvgProject}
                    disabled={elements.length === 0}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>Lưu images/</span>
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* Templates Library Tab */
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex w-[420px] shrink-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-1.5 border-b border-zinc-200 p-3 dark:border-zinc-800">
              {(
                [
                  ['all', 'Tất cả'],
                  ['vatli', 'Vật lí'],
                  ['congnghiep', 'Công nghệ CN'],
                  ['nongnghiep', 'Công nghệ NN'],
                ] as Array<[SubjectFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSubjectFilter(key)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    subjectFilter === key
                      ? 'bg-blue-600 text-white'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
              {filteredTemplates.map((tpl) => {
                const active = tpl.id === activeTemplate.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={`w-full rounded-lg border p-3 text-left transition ${
                      active
                        ? 'border-blue-500 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {tpl.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-zinc-500">
                        {tpl.subjectLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {tpl.description}
                    </p>
                    {tpl.canvasElements && (
                      <div className="mt-1.5 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                        Có thể nạp lên bảng vẽ để chỉnh sửa trực tiếp
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col bg-zinc-50 p-5 dark:bg-zinc-950">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {activeTemplate.title}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {activeTemplate.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeTemplate.canvasElements && (
                  <button
                    type="button"
                    onClick={() => handleLoadTemplateToCanvas(activeTemplate)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300"
                  >
                    <PencilRuler className="h-3.5 w-3.5" />
                    <span>Nạp lên bảng vẽ để sửa</span>
                  </button>
                )}
              </div>
            </div>
            <pre className="min-h-0 flex-1 overflow-auto rounded-lg border border-zinc-200 bg-white p-4 font-mono text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
              {generatedCode}
            </pre>
          </div>
        </div>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && contextElement && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{left: contextMenu.x, top: contextMenu.y}}
          className="fixed z-50 w-56 rounded-lg border border-zinc-200 bg-white py-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
        >
          <div className="border-b border-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            {TIKZ_TOOLS.find((t) => t.id === contextElement.kind)?.name ?? contextElement.kind}
          </div>

          <button
            type="button"
            onClick={() => openInlineRenameFor(contextElement, contextMenu.x, contextMenu.y)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Tag className="h-3.5 w-3.5 text-zinc-500" />
            <span>Đổi tên nhãn (Tag)...</span>
          </button>

          {typeof contextElement.labelOffsetX === 'number' && (
            <button
              type="button"
              onClick={() => resetLabelOffsetById(contextElement.id)}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5 text-zinc-500" />
              <span>Đặt lại vị trí nhãn</span>
            </button>
          )}

          <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

          <button
            type="button"
            onClick={() => rotateElementById(contextElement.id, 90)}
            className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span className="flex items-center gap-2">
              <RotateCw className="h-3.5 w-3.5 text-zinc-500" />
              Xoay +90°
            </span>
            <span className="font-mono text-[10px] text-zinc-400">R</span>
          </button>
          <button
            type="button"
            onClick={() => rotateElementById(contextElement.id, -90)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5 text-zinc-500" />
            <span>Xoay -90°</span>
          </button>
          <button
            type="button"
            onClick={() => rotateElementById(contextElement.id, 45)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <RotateCw className="h-3.5 w-3.5 text-zinc-500" />
            <span>Xoay +45°</span>
          </button>
          <button
            type="button"
            onClick={() => flipElementVertical(contextElement.id)}
            className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span className="flex items-center gap-2">
              <FlipVertical2 className="h-3.5 w-3.5 text-zinc-500" />
              Lật dọc (trên ↔ dưới)
            </span>
            <span className="font-mono text-[10px] text-zinc-400">F</span>
          </button>
          <button
            type="button"
            onClick={() => flipElementHorizontal(contextElement.id)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5 text-zinc-500" />
            <span>Đảo đầu linh kiện (180°)</span>
          </button>

          <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

          <div className="px-3 py-1.5">
            <div className="mb-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">Đổi màu nhanh</div>
            <div className="flex flex-wrap gap-1.5">
              {TIKZ_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    updateElementById(contextElement.id, {color: c.id});
                    setContextMenu(null);
                  }}
                  className={`h-5 w-5 rounded-full border transition ${
                    contextElement.color === c.id
                      ? 'scale-110 ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-zinc-900'
                      : 'border-zinc-300 hover:scale-110 dark:border-zinc-700'
                  }`}
                  style={{backgroundColor: c.hex}}
                />
              ))}
            </div>
          </div>

          <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

          <button
            type="button"
            onClick={() => duplicateElementById(contextElement.id)}
            className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span className="flex items-center gap-2">
              <CopyPlus className="h-3.5 w-3.5 text-zinc-500" />
              Nhân đôi
            </span>
            <span className="font-mono text-[10px] text-zinc-400">Ctrl+D</span>
          </button>
          <button
            type="button"
            onClick={() => deleteElementById(contextElement.id)}
            className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="h-3.5 w-3.5" />
              Xoá linh kiện
            </span>
            <span className="font-mono text-[10px]">Del</span>
          </button>
        </div>
      )}

      {/* Inline Quick Tag Rename Popover */}
      {inlineRename && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateElementById(inlineRename.elementId, {label: inlineRename.value});
            setInlineRename(null);
          }}
          style={{left: inlineRename.x - 110, top: inlineRename.y - 24}}
          className="fixed z-50 flex w-60 items-center gap-1.5 rounded-lg border border-blue-400 bg-white p-1.5 shadow-xl dark:border-blue-600 dark:bg-zinc-900"
        >
          <input
            ref={inlineInputRef}
            type="text"
            value={inlineRename.value}
            onChange={(e) => setInlineRename({...inlineRename, value: e.target.value})}
            placeholder="$R_1$, $G_1$..."
            className="min-w-0 flex-1 rounded border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-xs text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <button
            type="submit"
            className="shrink-0 rounded bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            Lưu
          </button>
        </form>
      )}
    </div>
  );
};
