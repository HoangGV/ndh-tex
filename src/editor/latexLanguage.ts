import {
  HighlightStyle,
  StreamLanguage,
  foldService,
  syntaxHighlighting,
  type StringStream,
} from '@codemirror/language';
import type {Extension} from '@codemirror/state';
import {tags} from '@lezer/highlight';

interface LatexStreamState {
  inMath: null | '$' | '$$' | '\\)' | '\\]';
  expectEnvName: boolean;
}

const SECTION_COMMANDS = new Set([
  'documentclass',
  'usepackage',
  'RequirePackage',
  'part',
  'chapter',
  'section',
  'subsection',
  'subsubsection',
  'paragraph',
  'subparagraph',
  'input',
  'include',
  'includegraphics',
  'bibliography',
  'addbibresource',
]);

const EXTEST_COMMANDS = new Set([
  'True',
  'choice',
  'choiceTF',
  'choiceTFt',
  'shortans',
  'shortansfix',
  'loigiai',
  'immini',
  'imminiL',
  'Opensolutionfile',
  'Closesolutionfile',
  'inputansbox',
  'dapso',
]);

export const latexStreamLanguage = StreamLanguage.define<LatexStreamState>({
  name: 'latex',
  startState: () => ({inMath: null, expectEnvName: false}),
  copyState: (state) => ({...state}),
  token(stream: StringStream, state: LatexStreamState): string | null {
    if (stream.eatSpace()) return null;

    // Chú thích %
    if (stream.peek() === '%') {
      stream.skipToEnd();
      return 'comment';
    }

    // Đọc tên môi trường sau \begin{ hoặc \end{
    if (state.expectEnvName) {
      if (stream.eat('{')) return 'bracket';
      const envMatch = stream.match(/^[a-zA-Z0-9*._-]+/);
      if (envMatch) {
        state.expectEnvName = false;
        return 'typeName';
      }
      state.expectEnvName = false;
    }

    // Bắt đầu / kết thúc công thức toán $$ hoặc $
    if (stream.match('$$')) {
      state.inMath = state.inMath === '$$' ? null : '$$';
      return 'operator';
    }
    if (stream.eat('$')) {
      state.inMath = state.inMath === '$' ? null : '$';
      return 'operator';
    }

    // Lệnh LaTeX bắt đầu bằng \
    if (stream.eat('\\')) {
      if (stream.eat('[')) {
        state.inMath = '\\]';
        return 'operator';
      }
      if (stream.eat(']')) {
        if (state.inMath === '\\]') state.inMath = null;
        return 'operator';
      }
      if (stream.eat('(')) {
        state.inMath = '\\)';
        return 'operator';
      }
      if (stream.eat(')')) {
        if (state.inMath === '\\)') state.inMath = null;
        return 'operator';
      }

      const cmdMatch = stream.match(/^[a-zA-Z@]+\*?/);
      if (cmdMatch) {
        const raw = typeof cmdMatch === 'boolean' ? '' : cmdMatch[0];
        const cmd = raw.replace(/\*$/, '');
        if (cmd === 'begin' || cmd === 'end') {
          state.expectEnvName = true;
          return 'keyword';
        }
        if (EXTEST_COMMANDS.has(cmd)) {
          return 'meta';
        }
        if (SECTION_COMMANDS.has(cmd)) {
          return 'keyword';
        }
        return state.inMath ? 'atom' : 'variableName';
      }

      // Lệnh 1 kí tự như \\, \%, \_, \,
      stream.next();
      return 'escape';
    }

    // Ngoặc nhọn và ngoặc vuông
    if (stream.eat('{') || stream.eat('}') || stream.eat('[') || stream.eat(']')) {
      return 'bracket';
    }

    // Số trong toán hoặc tuỳ chọn
    if (stream.match(/^\d+(?:[.,]\d+)?/)) {
      return state.inMath ? 'number' : null;
    }

    // Toán tử trong chế độ toán
    if (state.inMath) {
      if (stream.eat(/^[_^=+\-*/&<>|]/)) return 'operator';
      stream.next();
      return 'string';
    }

    // Văn bản tiếng Việt thông thường
    stream.match(/^[^%\\${}[\]]+/);
    return null;
  },
  languageData: {
    commentTokens: {line: '%'},
    closeBrackets: {brackets: ['{', '[', '(', '$']},
  },
});

/**
 * Dịch vụ gập khối cho LaTeX: hỗ trợ \begin{env}...\end{env}, \loigiai{...} nhiều dòng
 * và các đề mục \section / \subsection / \subsubsection.
 */
export const latexFoldService = foldService.of((state, lineStart, lineEnd) => {
  const lineText = state.doc.sliceString(lineStart, lineEnd);

  // 1. Gập môi trường \begin{name} ... \end{name}
  const beginMatch = /\\begin\{([^}]+)\}/.exec(lineText);
  if (beginMatch) {
    const envName = beginMatch[1];
    // Nếu \end{envName} nằm trên cùng dòng thì không gập
    if (lineText.includes(`\\end{${envName}}`)) return null;

    let depth = 1;
    const startLineNum = state.doc.lineAt(lineStart).number;
    for (let ln = startLineNum + 1; ln <= state.doc.lines; ln++) {
      const l = state.doc.line(ln);
      const t = l.text.replace(/(^|[^\\])%.*$/, '$1');
      if (t.includes(`\\begin{${envName}}`)) depth++;
      if (t.includes(`\\end{${envName}}`)) {
        depth--;
        if (depth === 0) {
          return {from: lineEnd, to: l.to};
        }
      }
    }
    return null;
  }

  // 2. Gập khối \loigiai{ ... } nhiều dòng
  if (/\\loigiai\s*\{/.test(lineText)) {
    let braceBalance = 0;
    const startIdx = lineText.indexOf('{', lineText.indexOf('\\loigiai'));
    if (startIdx !== -1) {
      for (let i = startIdx; i < lineText.length; i++) {
        if (lineText[i] === '{') braceBalance++;
        else if (lineText[i] === '}') braceBalance--;
      }
      if (braceBalance > 0) {
        const startLineNum = state.doc.lineAt(lineStart).number;
        for (let ln = startLineNum + 1; ln <= state.doc.lines; ln++) {
          const l = state.doc.line(ln);
          for (let i = 0; i < l.text.length; i++) {
            const ch = l.text[i];
            if (ch === '\\') {
              i++;
              continue;
            }
            if (ch === '{') braceBalance++;
            else if (ch === '}') braceBalance--;
            if (braceBalance === 0) {
              return {from: lineEnd, to: l.from + i + 1};
            }
          }
        }
      }
    }
  }

  // 3. Gập đề mục \part, \chapter, \section, \subsection, \subsubsection
  const secMatch = /^\s*\\(part|chapter|section|subsection|subsubsection)\*?\{/.exec(lineText);
  if (secMatch) {
    const order = ['part', 'chapter', 'section', 'subsection', 'subsubsection'];
    const level = order.indexOf(secMatch[1]);
    const startLineNum = state.doc.lineAt(lineStart).number;
    let foldEndPos = state.doc.length;
    for (let ln = startLineNum + 1; ln <= state.doc.lines; ln++) {
      const l = state.doc.line(ln);
      if (/^\s*\\end\{document\}/.test(l.text)) {
        foldEndPos = state.doc.line(ln - 1).to;
        break;
      }
      const nextSec = /^\s*\\(part|chapter|section|subsection|subsubsection)\*?\{/.exec(l.text);
      if (nextSec && order.indexOf(nextSec[1]) <= level) {
        foldEndPos = state.doc.line(ln - 1).to;
        break;
      }
    }
    if (foldEndPos > lineEnd) {
      return {from: lineEnd, to: foldEndPos};
    }
  }

  return null;
});

const lightHighlightStyle = HighlightStyle.define([
  {tag: tags.comment, color: '#71717a', fontStyle: 'italic'},
  {tag: tags.keyword, color: '#4168e1', fontWeight: '600'},
  {tag: tags.meta, color: '#b45309', fontWeight: '600'},
  {tag: tags.typeName, color: '#0f766e', fontWeight: '600'},
  {tag: tags.variableName, color: '#1d4ed8'},
  {tag: tags.string, color: '#15803d'},
  {tag: tags.atom, color: '#047857'},
  {tag: tags.operator, color: '#9333ea'},
  {tag: tags.number, color: '#c2410c'},
  {tag: tags.bracket, color: '#52525b'},
  {tag: tags.escape, color: '#6366f1'},
]);

const darkHighlightStyle = HighlightStyle.define([
  {tag: tags.comment, color: '#71717a', fontStyle: 'italic'},
  {tag: tags.keyword, color: '#7aa2f7', fontWeight: '600'},
  {tag: tags.meta, color: '#fbbf24', fontWeight: '600'},
  {tag: tags.typeName, color: '#2dd4bf', fontWeight: '600'},
  {tag: tags.variableName, color: '#93c5fd'},
  {tag: tags.string, color: '#86efac'},
  {tag: tags.atom, color: '#34d399'},
  {tag: tags.operator, color: '#c084fc'},
  {tag: tags.number, color: '#fb923c'},
  {tag: tags.bracket, color: '#a1a1aa'},
  {tag: tags.escape, color: '#a5b4fc'},
]);

export function getLatexHighlightExtension(darkMode: boolean): Extension {
  return syntaxHighlighting(darkMode ? darkHighlightStyle : lightHighlightStyle);
}
