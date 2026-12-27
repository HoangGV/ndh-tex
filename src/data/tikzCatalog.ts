export type TikzToolId =
  | 'select'
  | 'wire'
  | 'dashed'
  | 'node-dot'
  | 'resistor'
  | 'potentiometer'
  | 'capacitor'
  | 'inductor'
  | 'battery'
  | 'ac-source'
  | 'switch'
  | 'ammeter'
  | 'voltmeter'
  | 'lamp'
  | 'diode'
  | 'ground'
  | 'gate-and'
  | 'gate-or'
  | 'gate-not'
  | 'gate-nand'
  | 'gate-nor'
  | 'gate-xor'
  | 'gate-xnor'
  | 'vector'
  | 'spring'
  | 'block'
  | 'circle'
  | 'lens-convex'
  | 'lens-concave'
  | 'axes'
  | 'label';

export type TikzElementKind = Exclude<TikzToolId, 'select'>;

export type TikzStrokeColor =
  | 'black'
  | 'ndhdam'
  | 'ndhvua'
  | 'red!75!black'
  | 'blue!75!black'
  | 'teal!75!black'
  | 'orange!85!black'
  | 'violet!75!black'
  | 'green!55!black';

export type TikzLineWidth = 'thin' | 'semithick' | 'thick' | 'very thick';
export type TikzLabelPos = 'above' | 'below' | 'left' | 'right';

export interface TikzElement {
  id: string;
  kind: TikzElementKind;
  x1: number; // cm (trục Ox sang phải)
  y1: number; // cm (trục Oy hướng lên trên — đúng hệ trục TikZ)
  x2: number; // cm
  y2: number; // cm
  label: string;
  labelPos: TikzLabelPos;
  /** Độ lệch vị trí nhãn do người dùng kéo thả trực tiếp (cm, tính từ tâm linh kiện) */
  labelOffsetX?: number;
  labelOffsetY?: number;
  /** Lật đối xứng theo trục vuông góc với linh kiện (hữu ích cho khoá K, biến trở, điốt, cổng logic) */
  flipY?: boolean;
  color: TikzStrokeColor;
  lineWidth: TikzLineWidth;
}

export interface TikzToolDefinition {
  id: TikzToolId;
  name: string;
  shortName: string;
  group: 'control' | 'circuit' | 'logic' | 'physics';
  singlePoint?: boolean;
  defaultLabel: string;
  hint: string;
}

export const TIKZ_COLORS: Array<{
  id: TikzStrokeColor;
  label: string;
  hex: string;
}> = [
  {id: 'black', label: 'Đen chuẩn', hex: '#18181b'},
  {id: 'ndhdam', label: 'Đậm chủ đề', hex: '#0B4F8A'},
  {id: 'ndhvua', label: 'Chính chủ đề', hex: '#1E7FD0'},
  {id: 'red!75!black', label: 'Đỏ lực/dòng', hex: '#b91c1c'},
  {id: 'blue!75!black', label: 'Xanh dương', hex: '#1d4ed8'},
  {id: 'teal!75!black', label: 'Xanh ngọc', hex: '#0f766e'},
  {id: 'green!55!black', label: 'Xanh lá', hex: '#15803d'},
  {id: 'orange!85!black', label: 'Cam nhấn', hex: '#c2410c'},
  {id: 'violet!75!black', label: 'Tím logic', hex: '#6d28d9'},
];

export const TIKZ_TOOLS: TikzToolDefinition[] = [
  {
    id: 'select',
    name: 'Chọn, di chuyển & sửa',
    shortName: 'Chọn / Kéo',
    group: 'control',
    defaultLabel: '',
    hint: 'Kéo linh kiện để di chuyển, kéo đầu mút để xoay/kéo dài, kéo nhãn tên để đổi vị trí, hoặc chuột phải để mở menu nhanh',
  },
  {
    id: 'wire',
    name: 'Đoạn thẳng / Dây dẫn',
    shortName: 'Dây dẫn',
    group: 'control',
    defaultLabel: '',
    hint: 'Kéo từ điểm đầu tới điểm cuối để vẽ đoạn dây dẫn hoặc nét liền',
  },
  {
    id: 'dashed',
    name: 'Đường nét đứt / Giống',
    shortName: 'Nét đứt',
    group: 'control',
    defaultLabel: '',
    hint: 'Kéo để vẽ đường gióng hình chiếu hoặc trục đối xứng nét đứt',
  },
  {
    id: 'node-dot',
    name: 'Nút nối mạch / Điểm',
    shortName: 'Nút điểm',
    group: 'control',
    singlePoint: true,
    defaultLabel: '$A$',
    hint: 'Nhấp vào vị trí trên lưới để đặt chấm nút nối dây hoặc điểm hình học',
  },
  {
    id: 'label',
    name: 'Chú thích văn bản / Toán',
    shortName: 'Nhãn chữ',
    group: 'control',
    singlePoint: true,
    defaultLabel: '$O$',
    hint: 'Nhấp để đặt nhãn LaTeX bất kì lên bản vẽ',
  },
  {
    id: 'resistor',
    name: 'Điện trở (IEC)',
    shortName: 'Điện trở',
    group: 'circuit',
    defaultLabel: '$R$',
    hint: 'Kéo giữa hai đầu để vẽ điện trở chuẩn hình chữ nhật IEC/TCVN',
  },
  {
    id: 'potentiometer',
    name: 'Biến trở (con chạy)',
    shortName: 'Biến trở',
    group: 'circuit',
    defaultLabel: '$R_b$',
    hint: 'Kéo giữa hai đầu để vẽ biến trở có mũi tên con chạy',
  },
  {
    id: 'capacitor',
    name: 'Tụ điện',
    shortName: 'Tụ điện',
    group: 'circuit',
    defaultLabel: '$C$',
    hint: 'Kéo giữa hai đầu để vẽ tụ điện hai bản song song',
  },
  {
    id: 'inductor',
    name: 'Cuộn cảm',
    shortName: 'Cuộn cảm',
    group: 'circuit',
    defaultLabel: '$L$',
    hint: 'Kéo giữa hai đầu để vẽ cuộn cảm dây quấn',
  },
  {
    id: 'battery',
    name: 'Nguồn điện một chiều',
    shortName: 'Nguồn DC',
    group: 'circuit',
    defaultLabel: '$\\mathscr{E}, r$',
    hint: 'Kéo theo chiều từ cực âm sang cực dương (vạch dài ở phía điểm cuối)',
  },
  {
    id: 'ac-source',
    name: 'Nguồn điện xoay chiều',
    shortName: 'Nguồn AC',
    group: 'circuit',
    defaultLabel: '$u$',
    hint: 'Kéo giữa hai đầu để đặt nguồn xoay chiều hình sin',
  },
  {
    id: 'switch',
    name: 'Khoá K (công tắc)',
    shortName: 'Khoá K',
    group: 'circuit',
    defaultLabel: '$K$',
    hint: 'Kéo giữa hai đầu để đặt công tắc điện mở',
  },
  {
    id: 'ammeter',
    name: 'Ampe kế (A)',
    shortName: 'Ampe kế',
    group: 'circuit',
    defaultLabel: '$A$',
    hint: 'Kéo giữa hai đầu để chèn Ampe kế nối tiếp mạch',
  },
  {
    id: 'voltmeter',
    name: 'Vôn kế (V)',
    shortName: 'Vôn kế',
    group: 'circuit',
    defaultLabel: '$V$',
    hint: 'Kéo giữa hai đầu để chèn Vôn kế mắc song song',
  },
  {
    id: 'lamp',
    name: 'Bóng đèn sợi đốt',
    shortName: 'Bóng đèn',
    group: 'circuit',
    defaultLabel: '$Đ$',
    hint: 'Kéo giữa hai đầu để đặt kí hiệu bóng đèn chuẩn TCVN',
  },
  {
    id: 'diode',
    name: 'Điốt bán dẫn',
    shortName: 'Điốt',
    group: 'circuit',
    defaultLabel: '$D$',
    hint: 'Kéo từ Anôt sang Catôt để vẽ điốt bán dẫn',
  },
  {
    id: 'ground',
    name: 'Nối đất (GND)',
    shortName: 'Nối đất',
    group: 'circuit',
    defaultLabel: '',
    hint: 'Kéo từ điểm nối dây hướng xuống phía nối đất',
  },
  // Cổng logic số (Công nghệ Công nghiệp / Điện tử số)
  {
    id: 'gate-and',
    name: 'Cổng logic AND',
    shortName: 'Cổng AND',
    group: 'logic',
    defaultLabel: 'AND',
    hint: 'Kéo theo chiều từ 2 ngõ vào sang ngõ ra để đặt cổng AND',
  },
  {
    id: 'gate-or',
    name: 'Cổng logic OR',
    shortName: 'Cổng OR',
    group: 'logic',
    defaultLabel: 'OR',
    hint: 'Kéo theo chiều từ 2 ngõ vào sang ngõ ra để đặt cổng OR',
  },
  {
    id: 'gate-not',
    name: 'Cổng logic NOT (đảo)',
    shortName: 'Cổng NOT',
    group: 'logic',
    defaultLabel: 'NOT',
    hint: 'Kéo theo chiều từ ngõ vào sang ngõ ra để đặt cổng NOT có chấm đảo',
  },
  {
    id: 'gate-nand',
    name: 'Cổng logic NAND',
    shortName: 'Cổng NAND',
    group: 'logic',
    defaultLabel: 'NAND',
    hint: 'Kéo từ ngõ vào sang ngõ ra để đặt cổng NAND',
  },
  {
    id: 'gate-nor',
    name: 'Cổng logic NOR',
    shortName: 'Cổng NOR',
    group: 'logic',
    defaultLabel: 'NOR',
    hint: 'Kéo từ ngõ vào sang ngõ ra để đặt cổng NOR',
  },
  {
    id: 'gate-xor',
    name: 'Cổng logic XOR',
    shortName: 'Cổng XOR',
    group: 'logic',
    defaultLabel: 'XOR',
    hint: 'Kéo từ ngõ vào sang ngõ ra để đặt cổng XOR',
  },
  {
    id: 'gate-xnor',
    name: 'Cổng logic XNOR',
    shortName: 'Cổng XNOR',
    group: 'logic',
    defaultLabel: 'XNOR',
    hint: 'Kéo từ ngõ vào sang ngõ ra để đặt cổng XNOR',
  },
  {
    id: 'vector',
    name: 'Vectơ lực / Vận tốc',
    shortName: 'Vectơ',
    group: 'physics',
    defaultLabel: '$\\vec{F}$',
    hint: 'Kéo từ gốc tới ngọn mũi tên để vẽ vectơ lực, vận tốc, gia tốc',
  },
  {
    id: 'spring',
    name: 'Lò xo cơ học',
    shortName: 'Lò xo',
    group: 'physics',
    defaultLabel: '$k$',
    hint: 'Kéo giữa hai đầu để vẽ lò xo xoắn',
  },
  {
    id: 'block',
    name: 'Khối vật / Hộp khối',
    shortName: 'Khối vật',
    group: 'physics',
    defaultLabel: '$m$',
    hint: 'Kéo từ góc này sang góc đối diện để vẽ hình chữ nhật khối vật hoặc sơ đồ khối',
  },
  {
    id: 'circle',
    name: 'Hình tròn / Ròng rọc',
    shortName: 'Hình tròn',
    group: 'physics',
    defaultLabel: '',
    hint: 'Kéo từ tâm ra bán kính để vẽ hình tròn, ròng rọc hoặc quỹ đạo',
  },
  {
    id: 'lens-convex',
    name: 'Thấu kính hội tụ',
    shortName: 'TK hội tụ',
    group: 'physics',
    defaultLabel: '$O$',
    hint: 'Kéo dọc trục thấu kính từ dưới lên trên (mũi tên 2 đầu hướng ra ngoài)',
  },
  {
    id: 'lens-concave',
    name: 'Thấu kính phân kì',
    shortName: 'TK phân kì',
    group: 'physics',
    defaultLabel: '$O$',
    hint: 'Kéo dọc trục thấu kính từ dưới lên trên (mũi tên hướng vào trong)',
  },
  {
    id: 'axes',
    name: 'Hệ trục toạ độ Oxy',
    shortName: 'Trục Oxy',
    group: 'physics',
    defaultLabel: '$O$',
    hint: 'Kéo từ gốc O sang góc trên-phải để tạo hệ trục Ox, Oy có mũi tên',
  },
];

export function isLogicGateKind(kind: TikzElementKind): boolean {
  return (
    kind === 'gate-and' ||
    kind === 'gate-or' ||
    kind === 'gate-not' ||
    kind === 'gate-nand' ||
    kind === 'gate-nor' ||
    kind === 'gate-xor' ||
    kind === 'gate-xnor'
  );
}

export function colorIdToHex(color: TikzStrokeColor): string {
  return TIKZ_COLORS.find((c) => c.id === color)?.hex ?? '#18181b';
}

export function lineWidthToPx(lw: TikzLineWidth): number {
  switch (lw) {
    case 'thin':
      return 1.1;
    case 'semithick':
      return 1.6;
    case 'thick':
      return 2.1;
    case 'very thick':
      return 2.8;
  }
}

function fmtNum(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function pt(x: number, y: number): string {
  return `(${fmtNum(x)},${fmtNum(y)})`;
}

function styleOpts(el: TikzElement, extra: string[] = []): string {
  const parts: string[] = [];
  if (el.color !== 'black') parts.push(el.color);
  parts.push(el.lineWidth);
  parts.push(...extra);
  return parts.join(', ');
}

function hasCustomLabelOffset(el: TikzElement): boolean {
  return (
    typeof el.labelOffsetX === 'number' &&
    typeof el.labelOffsetY === 'number' &&
    (Math.abs(el.labelOffsetX) > 0.01 || Math.abs(el.labelOffsetY) > 0.01)
  );
}

function emitLabelLine(el: TikzElement, anchorX: number, anchorY: number, distPt = 5): string[] {
  const trimmed = el.label.trim();
  if (!trimmed) return [];
  const colorOpt = el.color !== 'black' ? `${el.color}, ` : '';
  if (hasCustomLabelOffset(el)) {
    const lx = anchorX + (el.labelOffsetX ?? 0);
    const ly = anchorY + (el.labelOffsetY ?? 0);
    return [`  \\node[${colorOpt}font=\\small] at ${pt(lx, ly)} {${trimmed}};`];
  }
  return [`  \\node[${colorOpt}${el.labelPos}=${distPt}pt, font=\\small] at ${pt(anchorX, anchorY)} {${trimmed}};`];
}

function scopeTransform(el: TikzElement, angleDeg: number): string {
  const flip = el.flipY ? ', yscale=-1' : '';
  return `shift={${pt(el.x1, el.y1)}}, rotate=${fmtNum(angleDeg)}${flip}`;
}

/**
 * Sinh mã TikZ thuần (chỉ dùng gói tikz + calc + decorations.pathmorphing đã có sẵn trong ndhtex.sty)
 * đảm bảo biên dịch thành công 100% trên BusyTeX WebAssembly (pdfLaTeX & XeLaTeX).
 */
function elementToTikzLines(el: TikzElement): string[] {
  const dx = el.x2 - el.x1;
  const dy = el.y2 - el.y1;
  const len = Math.hypot(dx, dy);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const mx = (el.x1 + el.x2) / 2;
  const my = (el.y1 + el.y2) / 2;
  const opts = styleOpts(el);

  switch (el.kind) {
    case 'wire':
      return [
        `  \\draw[${opts}] ${pt(el.x1, el.y1)} -- ${pt(el.x2, el.y2)};`,
        ...emitLabelLine(el, mx, my, 3),
      ];

    case 'dashed':
      return [
        `  \\draw[${styleOpts(el, ['dashed'])}] ${pt(el.x1, el.y1)} -- ${pt(el.x2, el.y2)};`,
        ...emitLabelLine(el, mx, my, 3),
      ];

    case 'node-dot':
      return [
        `  \\fill[${el.color}] ${pt(el.x1, el.y1)} circle (1.8pt);`,
        ...emitLabelLine(el, el.x1, el.y1, 2.5),
      ];

    case 'label': {
      const lx = el.x1 + (el.labelOffsetX ?? 0);
      const ly = el.y1 + (el.labelOffsetY ?? 0);
      const colorOpt = el.color !== 'black' ? `${el.color}, ` : '';
      return [`  \\node[${colorOpt}font=\\small] at ${pt(lx, ly)} {${el.label.trim() || '$O$'}};`];
    }

    case 'vector':
      return [
        `  \\draw[${styleOpts(el, ['-latex'])}] ${pt(el.x1, el.y1)} -- ${pt(el.x2, el.y2)};`,
        ...emitLabelLine(el, mx, my, 4),
      ];

    case 'block': {
      const minX = Math.min(el.x1, el.x2);
      const maxX = Math.max(el.x1, el.x2);
      const minY = Math.min(el.y1, el.y2);
      const maxY = Math.max(el.y1, el.y2);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const lines = [
        `  \\draw[${styleOpts(el, ['fill=ndhnhat!60', 'rounded corners=1.5pt'])}] ${pt(minX, minY)} rectangle ${pt(maxX, maxY)};`,
      ];
      if (el.label.trim()) {
        const lx = cx + (el.labelOffsetX ?? 0);
        const ly = cy + (el.labelOffsetY ?? 0);
        const colorOpt = el.color !== 'black' ? `${el.color}, ` : '';
        lines.push(`  \\node[${colorOpt}font=\\small] at ${pt(lx, ly)} {${el.label.trim()}};`);
      }
      return lines;
    }

    case 'circle': {
      const r = Math.max(0.25, len);
      return [
        `  \\draw[${opts}] ${pt(el.x1, el.y1)} circle (${fmtNum(r)});`,
        ...emitLabelLine(el, el.x1, el.y1, 3),
      ];
    }

    case 'axes': {
      const xEnd = Math.max(el.x1 + 1.5, el.x2);
      const yEnd = Math.max(el.y1 + 1.5, el.y2);
      const xStart = el.x1 - 0.5;
      const yStart = el.y1 - 0.5;
      const lx = el.x1 + (el.labelOffsetX ?? 0);
      const ly = el.y1 + (el.labelOffsetY ?? 0);
      return [
        `  \\draw[${styleOpts(el, ['-latex'])}] ${pt(xStart, el.y1)} -- ${pt(xEnd, el.y1)} node[right, font=\\small] {$x$};`,
        `  \\draw[${styleOpts(el, ['-latex'])}] ${pt(el.x1, yStart)} -- ${pt(el.x1, yEnd)} node[above, font=\\small] {$y$};`,
        hasCustomLabelOffset(el)
          ? `  \\node[font=\\small] at ${pt(lx, ly)} {${el.label.trim() || '$O$'}};`
          : `  \\node[below left, font=\\small] at ${pt(el.x1, el.y1)} {${el.label.trim() || '$O$'}};`,
      ];
    }

    case 'lens-convex':
    case 'lens-concave': {
      const arrowSpec = el.kind === 'lens-convex' ? 'latex-latex' : '>-<';
      return [
        `  \\draw[${styleOpts(el, [arrowSpec])}] ${pt(el.x1, el.y1)} -- ${pt(el.x2, el.y2)};`,
        ...emitLabelLine(el, mx, my, 4),
      ];
    }

    case 'spring': {
      if (len < 0.2) return [];
      const lead = Math.min(0.35, len * 0.2);
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(lead)},0);`,
        `    \\draw[${opts}, decorate, decoration={coil, aspect=0.45, segment length=2.4mm, amplitude=1.8mm}] (${fmtNum(lead)},0) -- (${fmtNum(len - lead)},0);`,
        `    \\draw[${opts}] (${fmtNum(len - lead)},0) -- (${fmtNum(len)},0);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 6),
      ];
    }

    case 'resistor': {
      if (len < 0.2) return [];
      const bodyLen = Math.min(1.0, Math.max(0.5, len * 0.45));
      const a = (len - bodyLen) / 2;
      const b = a + bodyLen;
      const h = 0.2;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(a)},0) (${fmtNum(b)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}, fill=white] (${fmtNum(a)},-${h}) rectangle (${fmtNum(b)},${h});`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 6),
      ];
    }

    case 'potentiometer': {
      if (len < 0.2) return [];
      const bodyLen = Math.min(1.0, Math.max(0.5, len * 0.45));
      const a = (len - bodyLen) / 2;
      const b = a + bodyLen;
      const h = 0.2;
      const mid = len / 2;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(a)},0) (${fmtNum(b)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}, fill=white] (${fmtNum(a)},-${h}) rectangle (${fmtNum(b)},${h});`,
        `    \\draw[${styleOpts(el, ['-latex'])}] (${fmtNum(mid - 0.35)},-0.42) -- (${fmtNum(mid + 0.38)},0.44);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 9),
      ];
    }

    case 'capacitor': {
      if (len < 0.2) return [];
      const gap = 0.16;
      const mid = len / 2;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(mid - gap / 2)},0) (${fmtNum(mid + gap / 2)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}] (${fmtNum(mid - gap / 2)},-0.32) -- (${fmtNum(mid - gap / 2)},0.32);`,
        `    \\draw[${opts}] (${fmtNum(mid + gap / 2)},-0.32) -- (${fmtNum(mid + gap / 2)},0.32);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 9),
      ];
    }

    case 'inductor': {
      if (len < 0.2) return [];
      const bodyLen = Math.min(1.1, Math.max(0.55, len * 0.5));
      const a = (len - bodyLen) / 2;
      const b = a + bodyLen;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(a)},0) (${fmtNum(b)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}, decorate, decoration={coil, aspect=0.55, segment length=2.2mm, amplitude=1.6mm}] (${fmtNum(a)},0) -- (${fmtNum(b)},0);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 7),
      ];
    }

    case 'battery': {
      if (len < 0.2) return [];
      const gap = 0.18;
      const mid = len / 2;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(mid - gap / 2)},0) (${fmtNum(mid + gap / 2)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${styleOpts(el, ['very thick'])}] (${fmtNum(mid - gap / 2)},-0.2) -- (${fmtNum(mid - gap / 2)},0.2);`,
        `    \\draw[${opts}] (${fmtNum(mid + gap / 2)},-0.38) -- (${fmtNum(mid + gap / 2)},0.38);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 10),
      ];
    }

    case 'ac-source': {
      if (len < 0.2) return [];
      const r = 0.34;
      const mid = len / 2;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(mid - r)},0) (${fmtNum(mid + r)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}, fill=white] (${fmtNum(mid)},0) circle (${r});`,
        `    \\draw[${opts}] (${fmtNum(mid - 0.18)},0) .. controls (${fmtNum(mid - 0.08)},0.18) and (${fmtNum(mid + 0.08)},-0.18) .. (${fmtNum(mid + 0.18)},0);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 11),
      ];
    }

    case 'switch': {
      if (len < 0.2) return [];
      const bodyLen = Math.min(0.8, len * 0.45);
      const a = (len - bodyLen) / 2;
      const b = a + bodyLen;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(a)},0) (${fmtNum(b)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}] (${fmtNum(a)},0) -- (${fmtNum(b - 0.05)},0.32);`,
        `    \\fill[${el.color}] (${fmtNum(a)},0) circle (1.5pt) (${fmtNum(b)},0) circle (1.5pt);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 9),
      ];
    }

    case 'ammeter':
    case 'voltmeter': {
      if (len < 0.2) return [];
      const r = 0.34;
      const mid = len / 2;
      const glyph = el.kind === 'ammeter' ? 'A' : 'V';
      const lines = [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(mid - r)},0) (${fmtNum(mid + r)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}, fill=white] (${fmtNum(mid)},0) circle (${r});`,
        `  \\end{scope}`,
        `  \\node[font=\\small\\bfseries] at ${pt(mx, my)} {${glyph}};`,
      ];
      if (el.label.trim() && el.label.trim() !== `$${glyph}$` && el.label.trim() !== glyph) {
        lines.push(...emitLabelLine(el, mx, my, 11));
      }
      return lines;
    }

    case 'lamp': {
      if (len < 0.2) return [];
      const r = 0.32;
      const mid = len / 2;
      const d = 0.22;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(mid - r)},0) (${fmtNum(mid + r)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}, fill=white] (${fmtNum(mid)},0) circle (${r});`,
        `    \\draw[${opts}] (${fmtNum(mid - d)},-${d}) -- (${fmtNum(mid + d)},${d}) (${fmtNum(mid - d)},${d}) -- (${fmtNum(mid + d)},-${d});`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 11),
      ];
    }

    case 'diode': {
      if (len < 0.2) return [];
      const mid = len / 2;
      const half = 0.24;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(mid - half)},0) (${fmtNum(mid + half)},0) -- (${fmtNum(len)},0);`,
        `    \\draw[${opts}, fill=white] (${fmtNum(mid - half)},-0.22) -- (${fmtNum(mid - half)},0.22) -- (${fmtNum(mid + half)},0) -- cycle;`,
        `    \\draw[${opts}] (${fmtNum(mid + half)},-0.24) -- (${fmtNum(mid + half)},0.24);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 8),
      ];
    }

    case 'ground': {
      if (len < 0.2) return [];
      const stemEnd = Math.max(0.2, len - 0.28);
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(stemEnd)},0);`,
        `    \\draw[${opts}] (${fmtNum(stemEnd)},-0.32) -- (${fmtNum(stemEnd)},0.32);`,
        `    \\draw[${opts}] (${fmtNum(stemEnd + 0.14)},-0.21) -- (${fmtNum(stemEnd + 0.14)},0.21);`,
        `    \\draw[${opts}] (${fmtNum(stemEnd + 0.28)},-0.1) -- (${fmtNum(stemEnd + 0.28)},0.1);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 9),
      ];
    }

    case 'gate-and':
    case 'gate-nand': {
      if (len < 0.4) return [];
      const mid = len / 2;
      const bw = Math.min(1.1, Math.max(0.75, len * 0.48));
      const h = 0.42;
      const leftX = mid - bw / 2;
      const arcStartX = mid + bw / 2 - h;
      const rightX = mid + bw / 2;
      const isInverted = el.kind === 'gate-nand';
      const outStart = isInverted ? rightX + 0.18 : rightX;
      const lines = [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0.22) -- (${fmtNum(leftX)},0.22) (0,-0.22) -- (${fmtNum(leftX)},-0.22);`,
        `    \\draw[${opts}, fill=white] (${fmtNum(leftX)},-${h}) -- (${fmtNum(arcStartX)},-${h}) arc (-90:90:${h}) -- (${fmtNum(leftX)},${h}) -- cycle;`,
        ...(isInverted
          ? [`    \\draw[${opts}, fill=white] (${fmtNum(rightX + 0.09)},0) circle (0.09);`]
          : []),
        `    \\draw[${opts}] (${fmtNum(outStart)},0) -- (${fmtNum(len)},0);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 13),
      ];
      return lines;
    }

    case 'gate-or':
    case 'gate-nor':
    case 'gate-xor':
    case 'gate-xnor': {
      if (len < 0.4) return [];
      const mid = len / 2;
      const bw = Math.min(1.15, Math.max(0.8, len * 0.5));
      const h = 0.42;
      const leftX = mid - bw / 2;
      const rightX = mid + bw / 2;
      const isXor = el.kind === 'gate-xor' || el.kind === 'gate-xnor';
      const isInverted = el.kind === 'gate-nor' || el.kind === 'gate-xnor';
      const outStart = isInverted ? rightX + 0.18 : rightX;
      const inEnd = isXor ? leftX - 0.04 : leftX + 0.1;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0.22) -- (${fmtNum(inEnd)},0.22) (0,-0.22) -- (${fmtNum(inEnd)},-0.22);`,
        ...(isXor
          ? [
              `    \\draw[${opts}] (${fmtNum(leftX - 0.14)},-${h}) .. controls (${fmtNum(leftX + 0.04)},-0.16) and (${fmtNum(leftX + 0.04)},0.16) .. (${fmtNum(leftX - 0.14)},${h});`,
            ]
          : []),
        `    \\draw[${opts}, fill=white] (${fmtNum(leftX)},-${h}) .. controls (${fmtNum(leftX + 0.18)},-0.16) and (${fmtNum(leftX + 0.18)},0.16) .. (${fmtNum(leftX)},${h}) .. controls (${fmtNum(mid + bw * 0.18)},${h}) and (${fmtNum(rightX - 0.12)},0.2) .. (${fmtNum(rightX)},0) .. controls (${fmtNum(rightX - 0.12)},-0.2) and (${fmtNum(mid + bw * 0.18)},-${h}) .. (${fmtNum(leftX)},-${h}) -- cycle;`,
        ...(isInverted
          ? [`    \\draw[${opts}, fill=white] (${fmtNum(rightX + 0.09)},0) circle (0.09);`]
          : []),
        `    \\draw[${opts}] (${fmtNum(outStart)},0) -- (${fmtNum(len)},0);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 13),
      ];
    }

    case 'gate-not': {
      if (len < 0.4) return [];
      const mid = len / 2;
      const half = 0.36;
      const h = 0.34;
      const rightX = mid + half;
      return [
        `  \\begin{scope}[${scopeTransform(el, angleDeg)}]`,
        `    \\draw[${opts}] (0,0) -- (${fmtNum(mid - half)},0);`,
        `    \\draw[${opts}, fill=white] (${fmtNum(mid - half)},-${h}) -- (${fmtNum(mid - half)},${h}) -- (${fmtNum(rightX)},0) -- cycle;`,
        `    \\draw[${opts}, fill=white] (${fmtNum(rightX + 0.09)},0) circle (0.09);`,
        `    \\draw[${opts}] (${fmtNum(rightX + 0.18)},0) -- (${fmtNum(len)},0);`,
        `  \\end{scope}`,
        ...emitLabelLine(el, mx, my, 12),
      ];
    }
  }
}

export type TikzWrapMode = 'raw' | 'center' | 'figure' | 'immini';

export interface GenerateTikzOptions {
  scale: number;
  wrapMode: TikzWrapMode;
  caption?: string;
  figLabel?: string;
}

export function generateTikzFromElements(
  elements: TikzElement[],
  options: GenerateTikzOptions
): string {
  const scaleOpt =
    Math.abs(options.scale - 1) > 0.01 ? `[scale=${fmtNum(options.scale)}, >=latex]` : '[>=latex]';
  const bodyLines = elements.flatMap(elementToTikzLines);
  const tikzBlock = [
    `\\begin{tikzpicture}${scaleOpt}`,
    ...(bodyLines.length > 0 ? bodyLines : ['  % Chưa có phần tử nào trên bảng vẽ']),
    '\\end{tikzpicture}',
  ].join('\n');

  return wrapTikzCode(tikzBlock, options);
}

export function wrapTikzCode(tikzBlock: string, options: Omit<GenerateTikzOptions, 'scale'>): string {
  if (options.wrapMode === 'raw') {
    return `${tikzBlock}\n`;
  }
  if (options.wrapMode === 'center') {
    return `\\begin{center}\n${tikzBlock}\n\\end{center}\n`;
  }
  if (options.wrapMode === 'figure') {
    const cap = options.caption?.trim() || 'Hình vẽ kỹ thuật';
    const lbl = options.figLabel?.trim();
    return [
      '\\begin{figure}[H]',
      '  \\centering',
      ...tikzBlock.split('\n').map((l) => `  ${l}`),
      `  \\caption{${cap}}`,
      ...(lbl ? [`  \\label{${lbl}}`] : []),
      '\\end{figure}',
      '',
    ].join('\n');
  }
  // immini (ex_test.sty)
  return [
    '\\immini{',
    '  Nội dung câu hỏi đặt bên trái hình vẽ...',
    '}{',
    ...tikzBlock.split('\n').map((l) => `  ${l}`),
    '}',
    '',
  ].join('\n');
}

/**
 * Chuyển đổi trực tiếp các phần tử trên bảng vẽ thành tệp SVG vector thuần (100% vector, mở sửa bằng Inkscape/Word/PowerPoint).
 */
export function exportElementsToPureSvg(
  elements: TikzElement[],
  widthCm: number,
  heightCm: number,
  pxPerCm = 52
): string {
  const widthPx = Math.round(widthCm * pxPerCm);
  const heightPx = Math.round(heightCm * pxPerCm);
  const toSvgX = (x: number) => Number((x * pxPerCm).toFixed(2));
  const toSvgY = (y: number) => Number(((heightCm - y) * pxPerCm).toFixed(2));

  const cleanLabel = (raw: string) =>
    raw
      .replace(/^\$|\$$/g, '')
      .replace(/\\vec\{([^}]+)\}/g, '$1⃗')
      .replace(/\\mathscr\{E\}/g, 'E')
      .replace(/\\text\{([^}]+)\}/g, '$1')
      .replace(/\\alpha/g, 'α')
      .replace(/\\omega/g, 'ω')
      .replace(/\\varphi/g, 'φ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\,/g, ' ')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const labelOffset = (pos: TikzLabelPos, dist: number): [number, number, string] => {
    switch (pos) {
      case 'above':
        return [0, -dist, 'middle'];
      case 'below':
        return [0, dist + 10, 'middle'];
      case 'left':
        return [-dist, 4, 'end'];
      case 'right':
        return [dist, 4, 'start'];
    }
  };

  const parts: string[] = [];

  for (const el of elements) {
    const x1 = toSvgX(el.x1);
    const y1 = toSvgY(el.y1);
    const x2 = toSvgX(el.x2);
    const y2 = toSvgY(el.y2);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const stroke = colorIdToHex(el.color);
    const sw = lineWidthToPx(el.lineWidth);
    const lbl = cleanLabel(el.label.trim());

    const pushLabel = (cx: number, cy: number, dist = 14) => {
      if (!lbl) return;
      if (
        typeof el.labelOffsetX === 'number' &&
        typeof el.labelOffsetY === 'number'
      ) {
        const lx = cx + el.labelOffsetX * pxPerCm;
        const ly = cy - el.labelOffsetY * pxPerCm;
        parts.push(
          `  <text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" fill="${stroke}" font-size="13" font-family="serif" font-style="italic" text-anchor="middle">${lbl}</text>`
        );
        return;
      }
      const [ox, oy, anchor] = labelOffset(el.labelPos, dist);
      parts.push(
        `  <text x="${(cx + ox).toFixed(1)}" y="${(cy + oy).toFixed(1)}" fill="${stroke}" font-size="13" font-family="serif" font-style="italic" text-anchor="${anchor}">${lbl}</text>`
      );
    };

    if (el.kind === 'wire' || el.kind === 'dashed') {
      const dash = el.kind === 'dashed' ? ' stroke-dasharray="6,4"' : '';
      parts.push(
        `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}"${dash} stroke-linecap="round" />`
      );
      pushLabel(mx, my, 10);
    } else if (el.kind === 'node-dot') {
      parts.push(`  <circle cx="${x1}" cy="${y1}" r="3.2" fill="${stroke}" />`);
      pushLabel(x1, y1, 10);
    } else if (el.kind === 'ground') {
      const flipStr = el.flipY ? ' scale(1 -1)' : '';
      parts.push(
        `  <g transform="translate(${x1} ${y1})${flipStr}">` +
          `<line x1="0" y1="0" x2="0" y2="16" stroke="${stroke}" stroke-width="${sw}" />` +
          `<line x1="-13" y1="16" x2="13" y2="16" stroke="${stroke}" stroke-width="${sw}" />` +
          `<line x1="-8" y1="22" x2="8" y2="22" stroke="${stroke}" stroke-width="${sw}" />` +
          `<line x1="-3.5" y1="28" x2="3.5" y2="28" stroke="${stroke}" stroke-width="${sw}" />` +
          `</g>`
      );
      pushLabel(x1, y1 + (el.flipY ? -26 : 30), 10);
    } else if (el.kind === 'label') {
      parts.push(
        `  <text x="${x1}" y="${y1}" fill="${stroke}" font-size="14" font-family="serif" text-anchor="middle">${lbl || 'O'}</text>`
      );
    } else if (el.kind === 'vector') {
      parts.push(
        `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" marker-end="url(#ndh-arrow)" />`
      );
      pushLabel(mx, my, 12);
    } else if (el.kind === 'block') {
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.abs(y2 - y1);
      parts.push(
        `  <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="3" fill="#EAF4FD" stroke="${stroke}" stroke-width="${sw}" />`
      );
      if (lbl) {
        if (
          typeof el.labelOffsetX === 'number' &&
          typeof el.labelOffsetY === 'number'
        ) {
          pushLabel(rx + rw / 2, ry + rh / 2, 0);
        } else {
          parts.push(
            `  <text x="${(rx + rw / 2).toFixed(1)}" y="${(ry + rh / 2 + 5).toFixed(1)}" fill="${stroke}" font-size="14" font-family="serif" text-anchor="middle">${lbl}</text>`
          );
        }
      }
    } else if (el.kind === 'circle') {
      const r = Math.max(10, len);
      parts.push(
        `  <circle cx="${x1}" cy="${y1}" r="${r.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}" />`
      );
      pushLabel(x1, y1, 12);
    } else if (el.kind === 'axes') {
      const xEnd = Math.max(x1 + 60, x2);
      const yEnd = Math.min(y1 - 60, y2);
      parts.push(
        `  <line x1="${x1 - 22}" y1="${y1}" x2="${xEnd}" y2="${y1}" stroke="${stroke}" stroke-width="${sw}" marker-end="url(#ndh-arrow)" />`,
        `  <line x1="${x1}" y1="${y1 + 22}" x2="${x1}" y2="${yEnd}" stroke="${stroke}" stroke-width="${sw}" marker-end="url(#ndh-arrow)" />`,
        `  <text x="${xEnd + 8}" y="${y1 + 4}" fill="${stroke}" font-size="13" font-family="serif" font-style="italic">x</text>`,
        `  <text x="${x1 - 4}" y="${yEnd - 8}" fill="${stroke}" font-size="13" font-family="serif" font-style="italic">y</text>`,
        `  <text x="${x1 - 12}" y="${y1 + 15}" fill="${stroke}" font-size="13" font-family="serif">${lbl || 'O'}</text>`
      );
    } else if (el.kind === 'lens-convex' || el.kind === 'lens-concave') {
      parts.push(
        `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" marker-start="url(#ndh-arrow)" marker-end="url(#ndh-arrow)" />`
      );
      pushLabel(mx, my, 12);
    } else {
      // Các linh kiện 2 đầu xoay theo đoạn (x1,y1)->(x2,y2)
      const mid = len / 2;
      const inner: string[] = [];
      if (el.kind === 'resistor' || el.kind === 'potentiometer') {
        const bw = Math.min(52, Math.max(24, len * 0.45));
        const a = mid - bw / 2;
        const b = mid + bw / 2;
        inner.push(
          `<line x1="0" y1="0" x2="${a}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${b}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<rect x="${a}" y="-10" width="${bw}" height="20" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`
        );
        if (el.kind === 'potentiometer') {
          inner.push(
            `<line x1="${(a - 6).toFixed(1)}" y1="16" x2="${(b + 6).toFixed(1)}" y2="-17" stroke="${stroke}" stroke-width="${sw}" marker-end="url(#ndh-arrow)" />`
          );
        }
      } else if (el.kind === 'capacitor') {
        const gap = 8;
        inner.push(
          `<line x1="0" y1="0" x2="${mid - gap / 2}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${mid + gap / 2}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${mid - gap / 2}" y1="-16" x2="${mid - gap / 2}" y2="16" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${mid + gap / 2}" y1="-16" x2="${mid + gap / 2}" y2="16" stroke="${stroke}" stroke-width="${sw}" />`
        );
      } else if (el.kind === 'battery') {
        const gap = 9;
        inner.push(
          `<line x1="0" y1="0" x2="${mid - gap / 2}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${mid + gap / 2}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${mid - gap / 2}" y1="-10" x2="${mid - gap / 2}" y2="10" stroke="${stroke}" stroke-width="${sw + 1.4}" />`,
          `<line x1="${mid + gap / 2}" y1="-19" x2="${mid + gap / 2}" y2="19" stroke="${stroke}" stroke-width="${sw}" />`
        );
      } else if (el.kind === 'inductor' || el.kind === 'spring') {
        const bw = el.kind === 'spring' ? Math.max(24, len * 0.7) : Math.min(56, Math.max(26, len * 0.5));
        const a = mid - bw / 2;
        const b = mid + bw / 2;
        const loops = 5;
        const step = bw / loops;
        const dPath = Array.from({length: loops}, (_, idx) => {
          const sx = a + idx * step;
          const amp = el.kind === 'spring' ? 10 : 8;
          return `Q ${(sx + step * 0.5).toFixed(1)} ${idx % 2 === 0 ? -amp : amp} ${(sx + step).toFixed(1)} 0`;
        }).join(' ');
        inner.push(
          `<line x1="0" y1="0" x2="${a}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<path d="M ${a} 0 ${dPath}" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${b}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`
        );
      } else if (el.kind === 'switch') {
        const bw = Math.min(40, len * 0.45);
        const a = mid - bw / 2;
        const b = mid + bw / 2;
        inner.push(
          `<line x1="0" y1="0" x2="${a}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${b}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${a}" y1="0" x2="${b - 2}" y2="-16" stroke="${stroke}" stroke-width="${sw}" />`,
          `<circle cx="${a}" cy="0" r="2.5" fill="${stroke}" />`,
          `<circle cx="${b}" cy="0" r="2.5" fill="${stroke}" />`
        );
      } else if (el.kind === 'ac-source' || el.kind === 'ammeter' || el.kind === 'voltmeter' || el.kind === 'lamp') {
        const r = 17;
        inner.push(
          `<line x1="0" y1="0" x2="${mid - r}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${mid + r}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<circle cx="${mid}" cy="0" r="${r}" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`
        );
        if (el.kind === 'lamp') {
          inner.push(
            `<line x1="${mid - 11}" y1="-11" x2="${mid + 11}" y2="11" stroke="${stroke}" stroke-width="${sw}" />`,
            `<line x1="${mid - 11}" y1="11" x2="${mid + 11}" y2="-11" stroke="${stroke}" stroke-width="${sw}" />`
          );
        } else if (el.kind === 'ac-source') {
          inner.push(
            `<path d="M ${mid - 9} 0 Q ${mid - 4.5} -9 ${mid} 0 T ${mid + 9} 0" fill="none" stroke="${stroke}" stroke-width="${sw}" />`
          );
        }
      } else if (el.kind === 'diode') {
        const h = 12;
        inner.push(
          `<line x1="0" y1="0" x2="${mid - h}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${mid + h}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<polygon points="${mid - h},-11 ${mid - h},11 ${mid + h},0" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${mid + h}" y1="-12" x2="${mid + h}" y2="12" stroke="${stroke}" stroke-width="${sw}" />`
        );
      } else if (el.kind === 'gate-and' || el.kind === 'gate-nand') {
        const h = 22;
        const bw = Math.min(54, Math.max(36, len * 0.42));
        const leftX = mid - bw * 0.5;
        const arcX = leftX + bw * 0.52;
        const rightX = arcX + h;
        const outStart = el.kind === 'gate-nand' ? rightX + 9 : rightX;
        inner.push(
          `<line x1="0" y1="-11" x2="${leftX}" y2="-11" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="0" y1="11" x2="${leftX}" y2="11" stroke="${stroke}" stroke-width="${sw}" />`,
          `<path d="M ${leftX} -${h} L ${arcX} -${h} A ${h} ${h} 0 0 1 ${arcX} ${h} L ${leftX} ${h} Z" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`,
          ...(el.kind === 'gate-nand'
            ? [`<circle cx="${rightX + 4.5}" cy="0" r="4.5" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`]
            : []),
          `<line x1="${outStart}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`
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
        inner.push(
          `<line x1="0" y1="-11" x2="${inEnd}" y2="-11" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="0" y1="11" x2="${inEnd}" y2="11" stroke="${stroke}" stroke-width="${sw}" />`,
          ...(isXor
            ? [
                `<path d="M ${leftX - 7} -${h} Q ${leftX + 3} 0 ${leftX - 7} ${h}" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
              ]
            : []),
          `<path d="M ${leftX} -${h} Q ${leftX + 10} 0 ${leftX} ${h} C ${mid + bw * 0.16} ${h} ${rightX - 6} 10 ${rightX} 0 C ${rightX - 6} -10 ${mid + bw * 0.16} -${h} ${leftX} -${h} Z" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`,
          ...(isInv
            ? [`<circle cx="${rightX + 4.5}" cy="0" r="4.5" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`]
            : []),
          `<line x1="${outStart}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`
        );
      } else if (el.kind === 'gate-not') {
        const half = 18;
        const h = 18;
        const rightX = mid + half;
        inner.push(
          `<line x1="0" y1="0" x2="${mid - half}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`,
          `<polygon points="${mid - half},-${h} ${mid - half},${h} ${rightX},0" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`,
          `<circle cx="${rightX + 4.5}" cy="0" r="4.5" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" />`,
          `<line x1="${rightX + 9}" y1="0" x2="${len}" y2="0" stroke="${stroke}" stroke-width="${sw}" />`
        );
      }
      const flipStr = el.flipY ? ' scale(1 -1)' : '';
      parts.push(
        `  <g transform="translate(${x1} ${y1}) rotate(${deg.toFixed(2)})${flipStr}">${inner.join('')}</g>`
      );
      if (el.kind === 'ammeter' || el.kind === 'voltmeter') {
        parts.push(
          `  <text x="${mx.toFixed(1)}" y="${(my + 5).toFixed(1)}" fill="${stroke}" font-size="13" font-family="sans-serif" font-weight="bold" text-anchor="middle">${el.kind === 'ammeter' ? 'A' : 'V'}</text>`
        );
      }
      if (el.kind !== 'ammeter' && el.kind !== 'voltmeter') {
        pushLabel(mx, my, 24);
      }
    }
  }

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">`,
    `  <defs>`,
    `    <marker id="ndh-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">`,
    `      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#18181b" />`,
    `    </marker>`,
    `  </defs>`,
    `  <rect width="100%" height="100%" fill="#ffffff" />`,
    ...parts,
    `</svg>`,
    '',
  ].join('\n');
}

export interface TikzTemplateItem {
  id: string;
  title: string;
  subject: 'vatli' | 'congnghiep' | 'nongnghiep';
  subjectLabel: string;
  description: string;
  /** Nếu có elements, người dùng có thể nạp thẳng lên bảng vẽ trực quan để kéo thả sửa tiếp */
  canvasElements?: TikzElement[];
  /** Mã TikZ thuần biên dịch ngay trên BusyTeX */
  tikzCode: string;
}

const SERIES_CIRCUIT_ELEMENTS: TikzElement[] = [
  {id: 'sc-1', kind: 'battery', x1: 2.0, y1: 2.5, x2: 5.5, y2: 2.5, label: '$\\mathscr{E}, r$', labelPos: 'below', color: 'black', lineWidth: 'thick'},
  {id: 'sc-2', kind: 'switch', x1: 5.5, y1: 2.5, x2: 9.0, y2: 2.5, label: '$K$', labelPos: 'below', color: 'black', lineWidth: 'thick'},
  {id: 'sc-3', kind: 'wire', x1: 9.0, y1: 2.5, x2: 10.5, y2: 2.5, label: '', labelPos: 'above', color: 'black', lineWidth: 'thick'},
  {id: 'sc-4', kind: 'wire', x1: 10.5, y1: 2.5, x2: 10.5, y2: 6.5, label: '', labelPos: 'right', color: 'black', lineWidth: 'thick'},
  {id: 'sc-5', kind: 'resistor', x1: 10.5, y1: 6.5, x2: 7.0, y2: 6.5, label: '$R_2$', labelPos: 'above', color: 'ndhdam', lineWidth: 'thick'},
  {id: 'sc-6', kind: 'resistor', x1: 7.0, y1: 6.5, x2: 3.5, y2: 6.5, label: '$R_1$', labelPos: 'above', color: 'ndhdam', lineWidth: 'thick'},
  {id: 'sc-7', kind: 'ammeter', x1: 2.0, y1: 6.5, x2: 2.0, y2: 2.5, label: '$A$', labelPos: 'left', color: 'black', lineWidth: 'thick'},
  {id: 'sc-8', kind: 'wire', x1: 3.5, y1: 6.5, x2: 2.0, y2: 6.5, label: '', labelPos: 'above', color: 'black', lineWidth: 'thick'},
  {id: 'sc-9', kind: 'node-dot', x1: 3.5, y1: 6.5, x2: 3.5, y2: 6.5, label: '$M$', labelPos: 'above', color: 'black', lineWidth: 'thick'},
  {id: 'sc-10', kind: 'node-dot', x1: 7.0, y1: 6.5, x2: 7.0, y2: 6.5, label: '$N$', labelPos: 'above', color: 'black', lineWidth: 'thick'},
  {id: 'sc-11', kind: 'wire', x1: 3.5, y1: 6.5, x2: 3.5, y2: 4.5, label: '', labelPos: 'left', color: 'blue!75!black', lineWidth: 'semithick'},
  {id: 'sc-12', kind: 'voltmeter', x1: 3.5, y1: 4.5, x2: 7.0, y2: 4.5, label: '$V$', labelPos: 'below', color: 'blue!75!black', lineWidth: 'semithick'},
  {id: 'sc-13', kind: 'wire', x1: 7.0, y1: 4.5, x2: 7.0, y2: 6.5, label: '', labelPos: 'right', color: 'blue!75!black', lineWidth: 'semithick'},
];

const PARALLEL_RLC_ELEMENTS: TikzElement[] = [
  {id: 'rlc-1', kind: 'ac-source', x1: 2.0, y1: 2.5, x2: 2.0, y2: 6.5, label: '$u$', labelPos: 'left', color: 'black', lineWidth: 'thick'},
  {id: 'rlc-2', kind: 'resistor', x1: 2.0, y1: 6.5, x2: 5.5, y2: 6.5, label: '$R$', labelPos: 'above', color: 'ndhdam', lineWidth: 'thick'},
  {id: 'rlc-3', kind: 'inductor', x1: 5.5, y1: 6.5, x2: 8.5, y2: 6.5, label: '$L$', labelPos: 'above', color: 'ndhdam', lineWidth: 'thick'},
  {id: 'rlc-4', kind: 'capacitor', x1: 8.5, y1: 6.5, x2: 11.5, y2: 6.5, label: '$C$', labelPos: 'above', color: 'ndhdam', lineWidth: 'thick'},
  {id: 'rlc-5', kind: 'wire', x1: 11.5, y1: 6.5, x2: 11.5, y2: 2.5, label: '', labelPos: 'right', color: 'black', lineWidth: 'thick'},
  {id: 'rlc-6', kind: 'wire', x1: 11.5, y1: 2.5, x2: 2.0, y2: 2.5, label: '', labelPos: 'below', color: 'black', lineWidth: 'thick'},
  {id: 'rlc-7', kind: 'node-dot', x1: 2.0, y1: 6.5, x2: 2.0, y2: 6.5, label: '$A$', labelPos: 'above', color: 'black', lineWidth: 'thick'},
  {id: 'rlc-8', kind: 'node-dot', x1: 5.5, y1: 6.5, x2: 5.5, y2: 6.5, label: '$M$', labelPos: 'above', color: 'black', lineWidth: 'thick'},
  {id: 'rlc-9', kind: 'node-dot', x1: 8.5, y1: 6.5, x2: 8.5, y2: 6.5, label: '$N$', labelPos: 'above', color: 'black', lineWidth: 'thick'},
  {id: 'rlc-10', kind: 'node-dot', x1: 11.5, y1: 6.5, x2: 11.5, y2: 6.5, label: '$B$', labelPos: 'above', color: 'black', lineWidth: 'thick'},
];

const SPRING_OSCILLATOR_ELEMENTS: TikzElement[] = [
  {id: 'sp-1', kind: 'wire', x1: 1.5, y1: 2.5, x2: 11.5, y2: 2.5, label: '', labelPos: 'below', color: 'black', lineWidth: 'thick'},
  {id: 'sp-2', kind: 'wire', x1: 2.0, y1: 2.5, x2: 2.0, y2: 5.5, label: '', labelPos: 'left', color: 'black', lineWidth: 'very thick'},
  {id: 'sp-3', kind: 'spring', x1: 2.0, y1: 3.5, x2: 5.5, y2: 3.5, label: '$k$', labelPos: 'above', color: 'ndhdam', lineWidth: 'thick'},
  {id: 'sp-4', kind: 'block', x1: 5.5, y1: 2.5, x2: 7.5, y2: 4.5, label: '$m$', labelPos: 'above', color: 'ndhdam', lineWidth: 'thick'},
  {id: 'sp-5', kind: 'vector', x1: 6.5, y1: 3.5, x2: 9.5, y2: 3.5, label: '$\\vec{F}_{\\text{kéo}}$', labelPos: 'above', color: 'red!75!black', lineWidth: 'thick'},
  {id: 'sp-6', kind: 'vector', x1: 6.5, y1: 3.5, x2: 6.5, y2: 6.0, label: '$\\vec{N}$', labelPos: 'right', color: 'blue!75!black', lineWidth: 'thick'},
  {id: 'sp-7', kind: 'vector', x1: 6.5, y1: 3.5, x2: 6.5, y2: 1.0, label: '$\\vec{P}$', labelPos: 'right', color: 'teal!75!black', lineWidth: 'thick'},
];

const LOGIC_CIRCUIT_ELEMENTS: TikzElement[] = [
  {id: 'lg-1', kind: 'gate-and', x1: 2.5, y1: 6.5, x2: 5.5, y2: 6.5, label: '$G_1$', labelPos: 'above', color: 'ndhdam', lineWidth: 'thick'},
  {id: 'lg-2', kind: 'gate-not', x1: 2.5, y1: 3.5, x2: 5.5, y2: 3.5, label: '$G_2$', labelPos: 'below', color: 'teal!75!black', lineWidth: 'thick'},
  {id: 'lg-3', kind: 'wire', x1: 5.5, y1: 6.5, x2: 7.0, y2: 6.5, label: '', labelPos: 'above', color: 'black', lineWidth: 'thick'},
  {id: 'lg-4', kind: 'wire', x1: 7.0, y1: 6.5, x2: 7.0, y2: 5.2, label: '', labelPos: 'right', color: 'black', lineWidth: 'thick'},
  {id: 'lg-5', kind: 'wire', x1: 5.5, y1: 3.5, x2: 7.0, y2: 3.5, label: '', labelPos: 'below', color: 'black', lineWidth: 'thick'},
  {id: 'lg-6', kind: 'wire', x1: 7.0, y1: 3.5, x2: 7.0, y2: 4.8, label: '', labelPos: 'right', color: 'black', lineWidth: 'thick'},
  {id: 'lg-7', kind: 'gate-xor', x1: 7.0, y1: 5.0, x2: 10.5, y2: 5.0, label: '$G_3$', labelPos: 'above', color: 'violet!75!black', lineWidth: 'thick'},
  {id: 'lg-8', kind: 'label', x1: 2.0, y1: 6.75, x2: 2.0, y2: 6.75, label: '$A$', labelPos: 'left', color: 'black', lineWidth: 'thick'},
  {id: 'lg-9', kind: 'label', x1: 2.0, y1: 6.25, x2: 2.0, y2: 6.25, label: '$B$', labelPos: 'left', color: 'black', lineWidth: 'thick'},
  {id: 'lg-10', kind: 'label', x1: 2.0, y1: 3.5, x2: 2.0, y2: 3.5, label: '$C$', labelPos: 'left', color: 'black', lineWidth: 'thick'},
  {id: 'lg-11', kind: 'label', x1: 11.4, y1: 5.0, x2: 11.4, y2: 5.0, label: '$Y$', labelPos: 'right', color: 'red!75!black', lineWidth: 'thick'},
];

export const TIKZ_TEMPLATES: TikzTemplateItem[] = [
  {
    id: 'vl-mach-noi-tiep',
    title: 'Mạch điện một chiều nối tiếp (Ampe kế & Vôn kế)',
    subject: 'vatli',
    subjectLabel: 'Vật lí',
    description: 'Nguồn điện, khoá K, hai điện trở R1, R2 nối tiếp, Ampe kế và Vôn kế đo hai đầu R1.',
    canvasElements: SERIES_CIRCUIT_ELEMENTS,
    tikzCode: generateTikzFromElements(SERIES_CIRCUIT_ELEMENTS, {scale: 0.85, wrapMode: 'raw'}).trim(),
  },
  {
    id: 'vl-mach-rlc',
    title: 'Mạch điện xoay chiều RLC không phân nhánh',
    subject: 'vatli',
    subjectLabel: 'Vật lí',
    description: 'Nguồn xoay chiều u mắc nối tiếp điện trở R, cuộn cảm thuần L và tụ điện C kèm các nút A, M, N, B.',
    canvasElements: PARALLEL_RLC_ELEMENTS,
    tikzCode: generateTikzFromElements(PARALLEL_RLC_ELEMENTS, {scale: 0.85, wrapMode: 'raw'}).trim(),
  },
  {
    id: 'cn-mach-logic-to-hop',
    title: 'Mạch logic tổ hợp (AND + NOT + XOR — sửa trực tiếp)',
    subject: 'congnghiep',
    subjectLabel: 'Công nghệ CN',
    description: 'Sơ đồ mạch logic kết hợp cổng AND, NOT và XOR có thể nạp thẳng lên bảng vẽ để kéo nhãn, xoay và đổi màu.',
    canvasElements: LOGIC_CIRCUIT_ELEMENTS,
    tikzCode: generateTikzFromElements(LOGIC_CIRCUIT_ELEMENTS, {scale: 0.9, wrapMode: 'raw'}).trim(),
  },
  {
    id: 'vl-con-lac-lo-xo',
    title: 'Con lắc lò xo nằm ngang & phân tích lực',
    subject: 'vatli',
    subjectLabel: 'Vật lí',
    description: 'Vật khối lượng m gắn lò xo độ cứng k trên mặt ngang cùng các vectơ lực P, N, F kéo.',
    canvasElements: SPRING_OSCILLATOR_ELEMENTS,
    tikzCode: generateTikzFromElements(SPRING_OSCILLATOR_ELEMENTS, {scale: 0.85, wrapMode: 'raw'}).trim(),
  },
  {
    id: 'vl-mat-phang-nghieng',
    title: 'Vật trượt trên mặt phẳng nghiêng góc α',
    subject: 'vatli',
    subjectLabel: 'Vật lí',
    description: 'Phân tích trọng lực P, phản lực N, lực ma sát Fms và góc nghiêng α chuẩn đề thi Vật lí 10.',
    tikzCode: `\\begin{tikzpicture}[scale=0.95, >=latex]
  % Mặt phẳng nghiêng
  \\draw[thick] (0,0) -- (6.2,0) -- (6.2,3.1) -- cycle;
  \\draw[semithick] (1.1,0) arc (0:26.56:1.1) node[midway, right=2pt, font=\\small] {$\\alpha$};
  % Vật trên mặt phẳng nghiêng
  \\begin{scope}[shift={(3.2,1.6)}, rotate=26.56]
    \\draw[thick, fill=ndhnhat!70, rounded corners=1pt] (-0.65,0) rectangle (0.65,0.85);
    \\node[font=\\small] at (0,0.42) {$m$};
    % Phản lực N & lực ma sát
    \\draw[thick, blue!75!black, -latex] (0,0.42) -- (0,2.1) node[above, font=\\small] {$\\vec{N}$};
    \\draw[thick, orange!85!black, -latex] (0,0.42) -- (1.8,0.42) node[above right, font=\\small] {$\\vec{F}_{\\text{ms}}$};
  \\end{scope}
  % Trọng lực P thẳng đứng xuống dưới
  \\draw[thick, red!75!black, -latex] (3.0,1.98) -- (3.0,0.15) node[right, font=\\small] {$\\vec{P}$};
\\end{tikzpicture}`,
  },
  {
    id: 'vl-thau-kinh-hoi-tu',
    title: 'Quang hình học — Thấu kính hội tụ tạo ảnh thật',
    subject: 'vatli',
    subjectLabel: 'Vật lí',
    description: 'Trục chính, quang tâm O, tiêu điểm F, F′, vật sáng AB và đường truyền hai tia đặc biệt tạo ảnh A′B′.',
    tikzCode: `\\begin{tikzpicture}[scale=0.9, >=latex]
  % Trục chính
  \\draw[thin] (-4.5,0) -- (4.8,0) node[right, font=\\small] {$\\Delta$};
  % Thấu kính hội tụ
  \\draw[very thick, ndhdam, latex-latex] (0,-2.0) -- (0,2.0);
  \\node[below left, font=\\small] at (0,0) {$O$};
  % Tiêu điểm F, F'
  \\fill (-1.6,0) circle (1.6pt) node[below, font=\\small] {$F$};
  \\fill (1.6,0) circle (1.6pt) node[below, font=\\small] {$F'$};
  % Vật sáng AB
  \\draw[thick, blue!75!black, -latex] (-3.2,0) -- (-3.2,1.2) node[above, font=\\small] {$B$};
  \\node[below, font=\\small] at (-3.2,0) {$A$};
  % Ảnh thật A'B'
  \\draw[thick, red!75!black, -latex] (3.2,0) -- (3.2,-1.2) node[below, font=\\small] {$B'$};
  \\node[above, font=\\small] at (3.2,0) {$A'$};
  % Tia sáng đặc biệt
  \\draw[semithick, orange!85!black, -latex] (-3.2,1.2) -- (0,1.2);
  \\draw[semithick, orange!85!black, -latex] (0,1.2) -- (3.2,-1.2);
  \\draw[semithick, teal!75!black, -latex] (-3.2,1.2) -- (3.2,-1.2);
\\end{tikzpicture}`,
  },
  {
    id: 'vl-do-thi-dao-dong',
    title: 'Đồ thị dao động điều hoà x(t) = A cos(ωt)',
    subject: 'vatli',
    subjectLabel: 'Vật lí',
    description: 'Hệ trục toạ độ (t, x) với đường cong hình sin, biên độ +A / −A và chu kì T.',
    tikzCode: `\\begin{tikzpicture}[scale=0.9, >=latex]
  \\draw[thin, gray!35, dashed] (0,-1.5) grid[xstep=1, ystep=0.75] (6.5,1.5);
  \\draw[thick, -latex] (-0.4,0) -- (6.8,0) node[right, font=\\small] {$t\\ (\\text{s})$};
  \\draw[thick, -latex] (0,-2.0) -- (0,2.1) node[above, font=\\small] {$x\\ (\\text{cm})$};
  \\draw[very thick, ndhvua, domain=0:6.28, samples=100] plot (\\x, {1.5*cos(deg(\\x))});
  \\node[left, font=\\small] at (0,1.5) {$+A$};
  \\node[left, font=\\small] at (0,-1.5) {$-A$};
  \\node[below left, font=\\small] at (0,0) {$O$};
  \\draw[dashed, gray] (6.28,0) node[below, black, font=\\small] {$T$} -- (6.28,1.5);
  \\node[below, font=\\small] at (3.14,-0.08) {$T/2$};
\\end{tikzpicture}`,
  },
  {
    id: 'cn-ba-hinh-chieu',
    title: 'Bản vẽ 3 hình chiếu vuông góc (TCVN)',
    subject: 'congnghiep',
    subjectLabel: 'Công nghệ CN',
    description: 'Bố trí hình chiếu đứng, hình chiếu bằng và hình chiếu cạnh kèm đường gióng góc 45° chuẩn Công nghệ 10.',
    tikzCode: `\\begin{tikzpicture}[scale=0.85, >=latex]
  % Hệ trục phân chia 3 hình chiếu
  \\draw[thin, gray] (-3.6,0) -- (3.6,0);
  \\draw[thin, gray] (0,-3.2) -- (0,3.2);
  \\draw[thin, dashed, gray] (0,0) -- (3.0,-3.0);
  % Hình chiếu đứng (góc trên trái)
  \\draw[thick, fill=ndhnhat!40] (-3.0,0.6) -- (-0.6,0.6) -- (-0.6,1.6) -- (-1.6,1.6) -- (-1.6,2.5) -- (-3.0,2.5) -- cycle;
  \\node[font=\\scriptsize, ndhdam] at (-1.8,2.9) {Hình chiếu đứng};
  % Hình chiếu bằng (góc dưới trái)
  \\draw[thick, fill=ndhnhat!40] (-3.0,-0.6) rectangle (-0.6,-2.2);
  \\draw[thick] (-1.6,-0.6) -- (-1.6,-2.2);
  \\node[font=\\scriptsize, ndhdam] at (-1.8,-2.6) {Hình chiếu bằng};
  % Hình chiếu cạnh (góc trên phải)
  \\draw[thick, fill=ndhnhat!40] (0.6,0.6) rectangle (2.2,2.5);
  \\draw[thick, dashed] (0.6,1.6) -- (2.2,1.6);
  \\node[font=\\scriptsize, ndhdam] at (1.4,2.9) {Hình chiếu cạnh};
  % Đường gióng nét mảnh
  \\draw[very thin, dotted, blue!70!black] (-3.0,0.6) -- (-3.0,-0.6) (-0.6,0.6) -- (-0.6,-0.6) (-1.6,1.6) -- (-1.6,-0.6);
  \\draw[very thin, dotted, blue!70!black] (-0.6,2.5) -- (0.6,2.5) (-0.6,1.6) -- (0.6,1.6) (-0.6,0.6) -- (0.6,0.6);
  \\draw[very thin, dotted, blue!70!black] (-0.6,-0.6) -- (0.6,-0.6) -- (0.6,0.6);
  \\draw[very thin, dotted, blue!70!black] (-0.6,-2.2) -- (2.2,-2.2) -- (2.2,0.6);
\\end{tikzpicture}`,
  },
  {
    id: 'cn-dieu-khien-vong-kin',
    title: 'Sơ đồ khối hệ thống điều khiển tự động vòng kín',
    subject: 'congnghiep',
    subjectLabel: 'Công nghệ CN',
    description: 'Khối đặt, bộ so sánh, bộ điều khiển, đối tượng điều khiển và nhánh hồi tiếp cảm biến (Công nghệ 12).',
    tikzCode: `\\begin{tikzpicture}[scale=0.92, >=latex,
  khoi/.style={draw=ndhdam, thick, rounded corners=2pt, fill=ndhnhat!65, minimum width=2.1cm, minimum height=0.95cm, align=center, font=\\small}]
  \\node[circle, draw=ndhdam, thick, inner sep=2pt, font=\\small] (sum) at (0,0) {$\\Sigma$};
  \\node[khoi] (ctrl) at (2.7,0) {Bộ điều\\\\khiển};
  \\node[khoi] (plant) at (6.0,0) {Đối tượng\\\\điều khiển};
  \\node[khoi, fill=white] (sens) at (4.35,-1.9) {Cảm biến đo};

  \\draw[thick, -latex] (-1.8,0) node[above right, font=\\small] {Tín hiệu đặt} -- (sum) node[pos=0.85, above, font=\\scriptsize] {$+$};
  \\draw[thick, -latex] (sum) -- (ctrl) node[midway, above, font=\\scriptsize] {$e(t)$};
  \\draw[thick, -latex] (ctrl) -- (plant) node[midway, above, font=\\scriptsize] {$u(t)$};
  \\draw[thick, -latex] (plant.east) -- (8.3,0) node[above left, font=\\small] {Đầu ra $y(t)$};
  \\draw[thick, -latex] (7.5,0) |- (sens.east);
  \\draw[thick, -latex] (sens.west) -| (sum.south) node[pos=0.9, right, font=\\scriptsize] {$-$};
\\end{tikzpicture}`,
  },
  {
    id: 'cn-cong-logic',
    title: 'Kí hiệu 3 cổng logic cơ bản (AND, OR, NOT)',
    subject: 'congnghiep',
    subjectLabel: 'Công nghệ CN',
    description: 'Ba cổng logic cơ bản kèm chân vào A, B và đầu ra Y cho đề thi Kỹ thuật điện tử Công nghệ 12.',
    tikzCode: `\\begin{tikzpicture}[scale=0.95, >=latex]
  % Cổng AND
  \\begin{scope}[shift={(0,0)}]
    \\draw[thick, fill=ndhnhat!40] (0,0) -- (0.8,0) arc (-90:90:0.55) -- (0,1.1) -- cycle;
    \\draw[thick] (-0.6,0.8) node[left, font=\\small] {$A$} -- (0,0.8);
    \\draw[thick] (-0.6,0.3) node[left, font=\\small] {$B$} -- (0,0.3);
    \\draw[thick] (1.35,0.55) -- (2.0,0.55) node[right, font=\\small] {$Y=A\\cdot B$};
    \\node[font=\\scriptsize\\bfseries, ndhdam] at (0.6,0.55) {AND};
  \\end{scope}
  % Cổng OR
  \\begin{scope}[shift={(4.4,0)}]
    \\draw[thick, fill=ndhnhat!40] (0,0) .. controls (0.3,0.4) and (0.3,0.7) .. (0,1.1) .. controls (0.8,1.1) and (1.2,0.8) .. (1.45,0.55) .. controls (1.2,0.3) and (0.8,0) .. (0,0) -- cycle;
    \\draw[thick] (-0.6,0.8) node[left, font=\\small] {$A$} -- (0.18,0.8);
    \\draw[thick] (-0.6,0.3) node[left, font=\\small] {$B$} -- (0.18,0.3);
    \\draw[thick] (1.45,0.55) -- (2.05,0.55) node[right, font=\\small] {$Y=A+B$};
    \\node[font=\\scriptsize\\bfseries, ndhdam] at (0.72,0.55) {OR};
  \\end{scope}
  % Cổng NOT
  \\begin{scope}[shift={(9.0,0)}]
    \\draw[thick, fill=ndhnhat!40] (0,0.05) -- (0,1.05) -- (1.05,0.55) -- cycle;
    \\draw[thick, fill=white] (1.17,0.55) circle (0.12);
    \\draw[thick] (-0.6,0.55) node[left, font=\\small] {$A$} -- (0,0.55);
    \\draw[thick] (1.29,0.55) -- (1.9,0.55) node[right, font=\\small] {$Y=\\overline{A}$};
    \\node[font=\\scriptsize\\bfseries, ndhdam] at (0.38,0.55) {1};
  \\end{scope}
\\end{tikzpicture}`,
  },
  {
    id: 'nn-tuoi-nho-giot',
    title: 'Sơ đồ hệ thống tưới nhỏ giọt tự động',
    subject: 'nongnghiep',
    subjectLabel: 'Công nghệ NN',
    description: 'Bể chứa, máy bơm, bộ lọc, bộ châm phân, van điện từ, cảm biến độ ẩm đất và ống tưới nhỏ giọt.',
    tikzCode: `\\begin{tikzpicture}[scale=0.88, >=latex,
  box/.style={draw=teal!75!black, thick, rounded corners=2pt, fill=teal!8, minimum width=1.85cm, minimum height=0.85cm, align=center, font=\\footnotesize}]
  \\node[box] (be) at (0,0) {Nguồn nước\\\\/ Bể chứa};
  \\node[box] (bom) at (2.7,0) {Máy bơm\\\\tăng áp};
  \\node[box] (loc) at (5.4,0) {Bộ lọc &\\\\châm phân};
  \\node[box] (van) at (8.1,0) {Van điện từ};
  \\node[box, draw=ndhdam, fill=ndhnhat!65, minimum width=2.4cm] (ctrl) at (8.1,1.9) {Bộ điều khiển\\\\tự động};
  \\node[box, draw=orange!85!black, fill=orange!10] (cb) at (4.5,1.9) {Cảm biến\\\\độ ẩm đất};

  \\draw[thick, teal!75!black, -latex] (be) -- (bom);
  \\draw[thick, teal!75!black, -latex] (bom) -- (loc);
  \\draw[thick, teal!75!black, -latex] (loc) -- (van);
  \\draw[thick, ndhdam, -latex] (cb) -- (ctrl);
  \\draw[thick, ndhdam, -latex] (ctrl) -- (van);
  % Ống tưới nhỏ giọt ra luống cây
  \\draw[thick, blue!75!black] (8.1,-0.45) -- (8.1,-1.5) -- (1.2,-1.5);
  \\foreach \\x in {2.0, 3.6, 5.2, 6.8} {
    \\draw[semithick, blue!75!black, -latex] (\\x,-1.5) -- (\\x,-2.05);
    \\node[font=\\scriptsize, teal!75!black] at (\\x,-2.28) {Gốc cây};
  }
\\end{tikzpicture}`,
  },
  {
    id: 'nn-thuy-canh-tuan-hoan',
    title: 'Sơ đồ hệ thống thủy canh tuần hoàn (NFT)',
    subject: 'nongnghiep',
    subjectLabel: 'Công nghệ NN',
    description: 'Bồn dung dịch dinh dưỡng, bơm tuần hoàn, máng trồng nghiêng và ống hồi lưu về bể.',
    tikzCode: `\\begin{tikzpicture}[scale=0.9, >=latex]
  % Bồn dinh dưỡng
  \\draw[thick, fill=cyan!12, rounded corners=2pt] (0,0) rectangle (2.6,1.25);
  \\node[align=center, font=\\footnotesize] at (1.3,0.62) {Bồn dung dịch\\\\dinh dưỡng};
  % Bơm
  \\draw[thick, fill=white] (3.4,0.62) circle (0.36) node[font=\\scriptsize\\bfseries] {Bơm};
  \\draw[thick, blue!75!black, -latex] (2.6,0.62) -- (3.04,0.62);
  % Máng trồng thủy canh hơi nghiêng
  \\draw[thick, fill=teal!10] (3.2,2.6) -- (8.4,2.2) -- (8.4,1.75) -- (3.2,2.15) -- cycle;
  \\node[font=\\footnotesize, teal!75!black] at (5.8,2.78) {Máng trồng rau thủy canh (độ dốc 1--2\\%)};
  \\foreach \\x/\\y in {4.1/2.53, 5.4/2.43, 6.7/2.33, 7.8/2.25} {
    \\draw[thick, teal!75!black] (\\x,\\y) -- (\\x,\\y+0.42);
    \\fill[teal!60!black] (\\x-0.16,\\y+0.35) ellipse (0.18 and 0.08);
    \\fill[teal!60!black] (\\x+0.16,\\y+0.35) ellipse (0.18 and 0.08);
  }
  % Ống cấp lên và ống hồi lưu
  \\draw[thick, blue!75!black, -latex] (3.4,0.98) |- (3.2,2.35);
  \\draw[thick, orange!85!black, -latex] (8.4,1.95) -- (8.9,1.95) -- (8.9,0.25) -| (1.3,0) node[pos=0.25, below, font=\\scriptsize] {Ống hồi lưu};
\\end{tikzpicture}`,
  },
  {
    id: 'nn-bieu-do-nang-suat',
    title: 'Biểu đồ cột so sánh năng suất cây trồng',
    subject: 'nongnghiep',
    subjectLabel: 'Công nghệ NN',
    description: 'Biểu đồ cột chuẩn trình bày số liệu thí nghiệm giống / phân bón trong đề Công nghệ nông nghiệp.',
    tikzCode: `\\begin{tikzpicture}[scale=0.9, >=latex]
  % Trục
  \\draw[thick, -latex] (0,0) -- (7.4,0) node[right, font=\\small] {Công thức};
  \\draw[thick, -latex] (0,0) -- (0,3.8) node[above, font=\\small] {Năng suất (tấn/ha)};
  % Vạch chia Oy
  \\foreach \\y/\\lbl in {0.8/2, 1.6/4, 2.4/6, 3.2/8} {
    \\draw[thin, dashed, gray!40] (0,\\y) -- (7.0,\\y);
    \\draw (0,\\y) -- (-0.1,\\y) node[left, font=\\scriptsize] {\\lbl};
  }
  % Các cột số liệu
  \\filldraw[fill=ndhvua!75, draw=ndhdam] (0.7,0) rectangle (1.6,1.92) node[midway, above=1.05cm, black, font=\\scriptsize\\bfseries] {4,8};
  \\filldraw[fill=teal!65, draw=teal!80!black] (2.3,0) rectangle (3.2,2.48) node[midway, above=1.33cm, black, font=\\scriptsize\\bfseries] {6,2};
  \\filldraw[fill=orange!70, draw=orange!85!black] (3.9,0) rectangle (4.8,2.96) node[midway, above=1.57cm, black, font=\\scriptsize\\bfseries] {7,4};
  \\filldraw[fill=ndhdam!80, draw=ndhdam] (5.5,0) rectangle (6.4,2.64) node[midway, above=1.41cm, black, font=\\scriptsize\\bfseries] {6,6};
  % Nhãn cột
  \\node[below, font=\\scriptsize] at (1.15,0) {Đối chứng};
  \\node[below, font=\\scriptsize] at (2.75,0) {CT1};
  \\node[below, font=\\scriptsize] at (4.35,0) {CT2};
  \\node[below, font=\\scriptsize] at (5.95,0) {CT3};
\\end{tikzpicture}`,
  },
];
