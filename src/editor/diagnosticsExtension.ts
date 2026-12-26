import {RangeSet, RangeSetBuilder, StateEffect, StateField} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  GutterMarker,
  gutter,
  type DecorationSet,
} from '@codemirror/view';

export interface EditorLineDiagnostic {
  line: number;
  severity: 'error' | 'warning';
  title: string;
  explanation: string;
}

export const setDiagnosticsEffect = StateEffect.define<EditorLineDiagnostic[]>();
export const setFlashLineEffect = StateEffect.define<number | null>();

class DiagnosticGutterMarker extends GutterMarker {
  readonly severity: 'error' | 'warning';
  readonly tooltip: string;

  constructor(severity: 'error' | 'warning', tooltip: string) {
    super();
    this.severity = severity;
    this.tooltip = tooltip;
  }

  eq(other: DiagnosticGutterMarker): boolean {
    return other.severity === this.severity && other.tooltip === this.tooltip;
  }

  toDOM(): HTMLElement {
    const el = document.createElement('span');
    el.className =
      this.severity === 'error'
        ? 'cm-diag-marker cm-diag-marker-error'
        : 'cm-diag-marker cm-diag-marker-warning';
    el.title = this.tooltip;
    el.textContent = this.severity === 'error' ? '!' : '▲';
    el.setAttribute('aria-label', this.tooltip);
    return el;
  }
}

const errorLineDeco = Decoration.line({attributes: {class: 'cm-diag-line-error'}});
const warningLineDeco = Decoration.line({attributes: {class: 'cm-diag-line-warning'}});
const flashLineDeco = Decoration.line({attributes: {class: 'cm-synctex-line-flash'}});

function buildDecorations(
  doc: EditorView['state']['doc'],
  items: EditorLineDiagnostic[]
): {decorations: DecorationSet; markers: RangeSet<GutterMarker>} {
  // Gom theo từng dòng; nếu cùng một dòng vừa có lỗi vừa có cảnh báo thì ưu tiên lỗi
  const byLine = new Map<
    number,
    {severity: 'error' | 'warning'; messages: string[]}
  >();

  for (const item of items) {
    if (!Number.isFinite(item.line) || item.line < 1 || item.line > doc.lines) continue;
    const prev = byLine.get(item.line);
    const label = `${item.title}: ${item.explanation}`;
    if (!prev) {
      byLine.set(item.line, {severity: item.severity, messages: [label]});
    } else {
      if (item.severity === 'error') prev.severity = 'error';
      if (!prev.messages.includes(label)) prev.messages.push(label);
    }
  }

  const sortedLines = Array.from(byLine.keys()).sort((a, b) => a - b);
  const decoBuilder = new RangeSetBuilder<Decoration>();
  const markerBuilder = new RangeSetBuilder<GutterMarker>();

  for (const lineNum of sortedLines) {
    const info = byLine.get(lineNum)!;
    const line = doc.line(lineNum);
    decoBuilder.add(
      line.from,
      line.from,
      info.severity === 'error' ? errorLineDeco : warningLineDeco
    );
    markerBuilder.add(
      line.from,
      line.from,
      new DiagnosticGutterMarker(info.severity, info.messages.join('\n'))
    );
  }

  return {
    decorations: decoBuilder.finish(),
    markers: markerBuilder.finish(),
  };
}

interface DiagnosticsState {
  items: EditorLineDiagnostic[];
  decorations: DecorationSet;
  markers: RangeSet<GutterMarker>;
}

const diagnosticsField = StateField.define<DiagnosticsState>({
  create() {
    return {
      items: [],
      decorations: Decoration.none,
      markers: RangeSet.empty,
    };
  },
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setDiagnosticsEffect)) {
        const built = buildDecorations(tr.state.doc, effect.value);
        return {
          items: effect.value,
          decorations: built.decorations,
          markers: built.markers,
        };
      }
    }
    if (tr.docChanged && value.items.length > 0) {
      return {
        items: value.items,
        decorations: value.decorations.map(tr.changes),
        markers: value.markers.map(tr.changes),
      };
    }
    return value;
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.decorations),
});

const flashLineField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setFlashLineEffect)) {
        if (effect.value === null || effect.value < 1 || effect.value > tr.state.doc.lines) {
          return Decoration.none;
        }
        const line = tr.state.doc.line(effect.value);
        return Decoration.set([flashLineDeco.range(line.from)]);
      }
    }
    if (tr.docChanged) {
      return value.map(tr.changes);
    }
    return value;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const diagnosticsGutter = gutter({
  class: 'cm-diag-gutter',
  markers: (view) => view.state.field(diagnosticsField).markers,
  initialSpacer: () => new DiagnosticGutterMarker('error', ''),
});

const diagnosticsBaseTheme = EditorView.baseTheme({
  '.cm-diag-gutter': {
    width: '16px',
    textAlign: 'center',
  },
  '.cm-diag-marker': {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '13px',
    height: '13px',
    borderRadius: '2px',
    fontSize: '9px',
    fontWeight: '700',
    lineHeight: '1',
    cursor: 'help',
    verticalAlign: 'middle',
  },
  '.cm-diag-marker-error': {
    backgroundColor: '#dc2626',
    color: '#ffffff',
  },
  '.cm-diag-marker-warning': {
    backgroundColor: '#d97706',
    color: '#ffffff',
  },
  '.cm-diag-line-error': {
    backgroundColor: 'rgba(220, 38, 38, 0.10)',
  },
  '&dark .cm-diag-line-error': {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
  },
  '.cm-diag-line-warning': {
    backgroundColor: 'rgba(217, 119, 6, 0.10)',
  },
  '&dark .cm-diag-line-warning': {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  '.cm-synctex-line-flash': {
    backgroundColor: 'rgba(65, 104, 225, 0.22)',
    transition: 'background-color 0.35s ease',
  },
  '&dark .cm-synctex-line-flash': {
    backgroundColor: 'rgba(96, 165, 250, 0.26)',
  },
});

export function createLatexDiagnosticsExtension() {
  return [diagnosticsField, flashLineField, diagnosticsGutter, diagnosticsBaseTheme];
}
