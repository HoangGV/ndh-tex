import {EditorSelection, EditorState} from '@codemirror/state';
import {keymap, type EditorView} from '@codemirror/view';

function wrapSelection(
  view: EditorView,
  before: string,
  after: string,
  placeholder = ''
): boolean {
  const changes = view.state.changeByRange((range) => {
    const selected = view.state.sliceDoc(range.from, range.to);
    const inner = selected || placeholder;
    const insert = `${before}${inner}${after}`;
    const anchor = range.from + before.length;
    const head = anchor + inner.length;
    return {
      changes: {from: range.from, to: range.to, insert},
      range: EditorSelection.range(anchor, head),
    };
  });

  view.dispatch(
    view.state.update(changes, {
      scrollIntoView: true,
      userEvent: 'input',
    })
  );
  return true;
}

/**
 * Bật/tắt dấu chú thích % cho dòng hiện tại hoặc tất cả các dòng trong vùng chọn (Ctrl+/).
 */
export function toggleLatexComment(view: EditorView): boolean {
  const {state} = view;
  const lineNumbers = new Set<number>();

  for (const range of state.selection.ranges) {
    const startLine = state.doc.lineAt(range.from).number;
    const endPos = range.to > range.from ? range.to - 1 : range.to;
    const endLine = state.doc.lineAt(endPos).number;
    for (let ln = startLine; ln <= endLine; ln++) {
      lineNumbers.add(ln);
    }
  }

  const lines = Array.from(lineNumbers)
    .sort((a, b) => a - b)
    .map((ln) => state.doc.line(ln));

  const nonEmptyLines = lines.filter((l) => l.text.trim().length > 0);
  const allCommented =
    nonEmptyLines.length > 0 && nonEmptyLines.every((l) => /^\s*%/.test(l.text));

  const changes = lines.map((line) => {
    if (allCommented) {
      const m = /^(\s*)%\s?/.exec(line.text);
      if (m) {
        return {
          from: line.from + m[1].length,
          to: line.from + m[0].length,
          insert: '',
        };
      }
      return {from: line.from, to: line.from, insert: ''};
    }
    return {from: line.from, to: line.from, insert: '% '};
  });

  view.dispatch({
    changes,
    userEvent: 'input.comment',
  });
  return true;
}

export function createLatexEditingKeymap() {
  return keymap.of([
    {
      key: 'Mod-b',
      run: (view) => wrapSelection(view, '\\textbf{', '}'),
    },
    {
      key: 'Mod-i',
      run: (view) => wrapSelection(view, '\\textit{', '}'),
    },
    {
      key: 'Mod-u',
      run: (view) => wrapSelection(view, '\\underline{', '}'),
    },
    {
      key: 'Mod-m',
      run: (view) => wrapSelection(view, '$', '$'),
    },
    {
      key: 'Mod-Shift-m',
      run: (view) => wrapSelection(view, '\\[\n  ', '\n\\]'),
    },
    {
      key: 'Mod-/',
      run: (view) => toggleLatexComment(view),
    },
  ]);
}

/**
 * Bản dịch tiếng Việt cho hộp tìm kiếm & thay thế nội tệp của CodeMirror (@codemirror/search).
 */
export const vietnameseEditorPhrases = EditorState.phrases.of({
  Find: 'Tìm trong tệp',
  Replace: 'Thay thế',
  next: 'Tiếp',
  previous: 'Trước',
  all: 'Tất cả',
  'match case': 'Hoa/thường',
  'by word': 'Trọn từ',
  regexp: 'Regex',
  replace: 'Thay',
  'replace all': 'Thay tất cả',
  close: 'Đóng',
  'Go to line': 'Nhảy tới dòng',
  go: 'Đi tới',
  'current match': 'kết quả hiện tại',
  'replaced $ matches': 'Đã thay thế $ kết quả',
  'replaced match on line $': 'Đã thay thế kết quả ở dòng $',
  'on line': 'ở dòng',
});
