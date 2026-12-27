import type {ProjectFileRecord} from '../storage/types';
import {readBalancedBraces, readBalancedBrackets, skipWhitespace} from './katexRenderer';

export type QuestionEnv = 'ex' | 'bt' | 'vd';
export type QuestionKind = 'mcq' | 'tf' | 'short' | 'essay';

export type NdhBoxKind =
  | 'ndhghinho'
  | 'ndhluuy'
  | 'ndhchuy'
  | 'ndhcongthuc'
  | 'ndhdinhnghia'
  | 'ndhdinhli'
  | 'ndhphuongphap'
  | 'ndhlythuyet'
  | 'ndhdang';

export interface QuestionChoiceItem {
  label: string;
  content: string;
  isCorrect: boolean;
}

export interface HeaderBlock {
  id: string;
  type: 'header';
  organization?: string;
  school?: string;
  examTitle: string;
  subject?: string;
  duration?: string;
  examCode?: string;
  sourceFile: string;
  startLine: number;
  endLine: number;
}

export interface SectionBlock {
  id: string;
  type: 'section';
  level: 1 | 2 | 3;
  title: string;
  subtitle?: string;
  sourceFile: string;
  startLine: number;
  endLine: number;
}

export interface QuestionBlock {
  id: string;
  type: 'question';
  env: QuestionEnv;
  index: number;
  labelPrefix: string;
  questionKind: QuestionKind;
  codeId?: string;
  stem: string;
  choices?: QuestionChoiceItem[];
  shortAnswer?: string;
  solution?: string;
  sourceFile: string;
  startLine: number;
  endLine: number;
}

export interface KnowledgeBoxBlock {
  id: string;
  type: 'box';
  boxKind: NdhBoxKind;
  title: string;
  body: string;
  sourceFile: string;
  startLine: number;
  endLine: number;
}

export interface FigureBlock {
  id: string;
  type: 'figure';
  kind: 'tikz' | 'circuitikz' | 'image';
  caption?: string;
  imagePath?: string;
  sourceFile: string;
  startLine: number;
  endLine: number;
}

export interface ProseBlock {
  id: string;
  type: 'prose';
  content: string;
  sourceFile: string;
  startLine: number;
  endLine: number;
}

export type QuickPreviewBlock =
  | HeaderBlock
  | SectionBlock
  | QuestionBlock
  | KnowledgeBoxBlock
  | FigureBlock
  | ProseBlock;

export interface QuickPreviewStats {
  totalQuestions: number;
  mcqCount: number;
  tfCount: number;
  shortCount: number;
  essayCount: number;
  boxCount: number;
  sectionCount: number;
}

export interface QuickPreviewDocument {
  blocks: QuickPreviewBlock[];
  stats: QuickPreviewStats;
  activeSourcePath: string;
}

const NDH_BOX_DEFAULT_TITLES: Record<NdhBoxKind, string> = {
  ndhghinho: 'Ghi nhớ',
  ndhluuy: 'Lưu ý',
  ndhchuy: 'Chú ý',
  ndhcongthuc: 'Công thức',
  ndhdinhnghia: 'Định nghĩa',
  ndhdinhli: 'Định lí',
  ndhphuongphap: 'Phương pháp giải',
  ndhlythuyet: 'Kiến thức trọng tâm',
  ndhdang: 'Dạng bài tập',
};

const SUPPORTED_BOX_ENVS = new Set<string>(Object.keys(NDH_BOX_DEFAULT_TITLES));
const SUPPORTED_QUESTION_ENVS = new Set<string>(['ex', 'bt', 'vd']);

function lineNumberAt(text: string, offset: number): number {
  let line = 1;
  const limit = Math.min(offset, text.length);
  for (let i = 0; i < limit; i++) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function findMatchingEnvEnd(
  source: string,
  envName: string,
  searchStart: number
): {bodyEnd: number; fullEnd: number} | null {
  const tokenRegex = new RegExp(`\\\\(begin|end)\\{${envName}\\}`, 'g');
  tokenRegex.lastIndex = searchStart;
  let depth = 1;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(source)) !== null) {
    // Bỏ qua nếu nằm trong dòng chú thích %
    const lineStart = source.lastIndexOf('\n', match.index) + 1;
    const beforeOnLine = source.slice(lineStart, match.index);
    if (hasUnescapedPercent(beforeOnLine)) continue;

    if (match[1] === 'begin') {
      depth += 1;
    } else {
      depth -= 1;
      if (depth === 0) {
        return {
          bodyEnd: match.index,
          fullEnd: match.index + match[0].length,
        };
      }
    }
  }
  return null;
}

function hasUnescapedPercent(segment: string): boolean {
  for (let i = 0; i < segment.length; i++) {
    if (segment[i] === '\\') {
      i += 1;
      continue;
    }
    if (segment[i] === '%') return true;
  }
  return false;
}

/**
 * Tìm vị trí lệnh không nằm trong comment và có thể tách riêng đối số ngoặc nhọn.
 */
function findCommandOutsideComment(source: string, cmdName: string, fromIndex = 0): number {
  const escaped = cmdName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`${escaped}(?![a-zA-Z])`, 'g');
  regex.lastIndex = fromIndex;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(source)) !== null) {
    const lineStart = source.lastIndexOf('\n', m.index) + 1;
    if (!hasUnescapedPercent(source.slice(lineStart, m.index))) {
      return m.index;
    }
  }
  return -1;
}

/**
 * Đọc n đối số `{...}` liên tiếp ngay sau một lệnh (bỏ qua tuỳ chọn `[...]` ở đầu nếu có).
 */
function readCommandArgs(
  source: string,
  cmdEnd: number,
  argCount: number
): {optional?: string; args: string[]; endIndex: number} | null {
  let cursor = skipWhitespace(source, cmdEnd);
  let optional: string | undefined;

  if (source[cursor] === '[') {
    const opt = readBalancedBrackets(source, cursor);
    if (opt) {
      optional = opt.content;
      cursor = skipWhitespace(source, opt.endIndex);
    }
  }

  const args: string[] = [];
  for (let i = 0; i < argCount; i++) {
    cursor = skipWhitespace(source, cursor);
    const braced = readBalancedBraces(source, cursor);
    if (!braced) return null;
    args.push(braced.content);
    cursor = braced.endIndex;
  }

  return {optional, args, endIndex: cursor};
}

/**
 * Trích xuất `\loigiai{...}` từ thân câu hỏi và trả về phần thân còn lại + nội dung lời giải.
 */
function extractSolution(rawBody: string): {withoutSolution: string; solution?: string} {
  const idx = findCommandOutsideComment(rawBody, '\\loigiai');
  if (idx === -1) return {withoutSolution: rawBody};

  const cursor = skipWhitespace(rawBody, idx + '\\loigiai'.length);
  const braced = readBalancedBraces(rawBody, cursor);
  if (!braced) return {withoutSolution: rawBody};

  const before = rawBody.slice(0, idx);
  const after = rawBody.slice(braced.endIndex);
  return {
    withoutSolution: (before + '\n' + after).trim(),
    solution: braced.content.trim(),
  };
}

/**
 * Trích xuất mã ID câu hỏi nếu giáo viên ghi dạng `%[12CN1N1-1]` hoặc `[12CN1N1-1]` ở đầu môi trường.
 */
function extractQuestionCodeId(rawBody: string): {codeId?: string; cleanedBody: string} {
  const trimmedStart = rawBody.replace(/^[ \t]*\r?\n/, '');
  // Dạng 1: %[12CN1N1-1] ở dòng đầu tiên
  const commentIdMatch = /^[ \t]*%\[([^\]\r\n]{2,32})\][ \t]*\r?\n?/.exec(trimmedStart);
  if (commentIdMatch) {
    return {
      codeId: commentIdMatch[1].trim(),
      cleanedBody: trimmedStart.slice(commentIdMatch[0].length),
    };
  }
  return {cleanedBody: rawBody};
}

function parseChoiceItems(
  rawOptions: string[],
  labels: string[]
): QuestionChoiceItem[] {
  return rawOptions.map((raw, idx) => {
    const isCorrect = /\\True\b/.test(raw);
    const content = raw.replace(/\\True\b\s*/g, '').trim();
    return {
      label: labels[idx] ?? String(idx + 1),
      content,
      isCorrect,
    };
  });
}

function parseQuestionBody(
  env: QuestionEnv,
  rawBody: string,
  optionalBracket?: string
): {
  questionKind: QuestionKind;
  codeId?: string;
  stem: string;
  choices?: QuestionChoiceItem[];
  shortAnswer?: string;
  solution?: string;
} {
  const {codeId: commentCodeId, cleanedBody} = extractQuestionCodeId(rawBody);
  const codeId = optionalBracket?.trim() || commentCodeId;

  const {withoutSolution, solution} = extractSolution(cleanedBody);

  // 1. Kiểm tra Trắc nghiệm Đúng/Sai: \choiceTF, \choiceTFt, \choiceTF[t]
  for (const tfCmd of ['\\choiceTFt', '\\choiceTF']) {
    const tfIdx = findCommandOutsideComment(withoutSolution, tfCmd);
    if (tfIdx !== -1) {
      const parsed = readCommandArgs(withoutSolution, tfIdx + tfCmd.length, 4);
      if (parsed) {
        const stem = (
          withoutSolution.slice(0, tfIdx) +
          '\n' +
          withoutSolution.slice(parsed.endIndex)
        ).trim();
        return {
          questionKind: 'tf',
          codeId,
          stem,
          choices: parseChoiceItems(parsed.args, ['a', 'b', 'c', 'd']),
          solution,
        };
      }
    }
  }

  // 2. Kiểm tra Trắc nghiệm nhiều lựa chọn: \choice, \choice[2], \choice[4]
  const choiceIdx = findCommandOutsideComment(withoutSolution, '\\choice');
  if (choiceIdx !== -1) {
    let cursor = skipWhitespace(withoutSolution, choiceIdx + '\\choice'.length);
    if (withoutSolution[cursor] === '[') {
      const opt = readBalancedBrackets(withoutSolution, cursor);
      if (opt) cursor = skipWhitespace(withoutSolution, opt.endIndex);
    }
    const rawOptions: string[] = [];
    let endCursor = cursor;
    for (let i = 0; i < 6; i++) {
      const nextPos = skipWhitespace(withoutSolution, endCursor);
      if (withoutSolution[nextPos] !== '{') break;
      const braced = readBalancedBraces(withoutSolution, nextPos);
      if (!braced) break;
      rawOptions.push(braced.content);
      endCursor = braced.endIndex;
    }
    if (rawOptions.length >= 2) {
      const stem = (
        withoutSolution.slice(0, choiceIdx) +
        '\n' +
        withoutSolution.slice(endCursor)
      ).trim();
      return {
        questionKind: 'mcq',
        codeId,
        stem,
        choices: parseChoiceItems(rawOptions, ['A', 'B', 'C', 'D', 'E', 'F']),
        solution,
      };
    }
  }

  // 3. Kiểm tra Trả lời ngắn: \shortans[...]{...}
  const shortIdx = findCommandOutsideComment(withoutSolution, '\\shortans');
  if (shortIdx !== -1) {
    const parsed = readCommandArgs(withoutSolution, shortIdx + '\\shortans'.length, 1);
    if (parsed) {
      const stem = (
        withoutSolution.slice(0, shortIdx) +
        '\n' +
        withoutSolution.slice(parsed.endIndex)
      ).trim();
      return {
        questionKind: 'short',
        codeId,
        stem,
        shortAnswer: parsed.args[0].trim(),
        solution,
      };
    }
  }

  // 4. Mặc định là Tự luận
  return {
    questionKind: 'essay',
    codeId,
    stem: withoutSolution.trim(),
    solution,
  };
}

/**
 * Đọc phần mở đầu preamble để lấy thông tin khai báo đề thi (`\ndhkhaibao{...}`).
 */
function parsePreambleHeader(
  source: string,
  bodyStartOffset: number,
  sourceFile: string
): HeaderBlock | null {
  const preamble = source.slice(0, bodyStartOffset);
  const idx = findCommandOutsideComment(preamble, '\\ndhkhaibao');
  if (idx !== -1) {
    const parsed = readCommandArgs(preamble, idx + '\\ndhkhaibao'.length, 6);
    if (parsed) {
      const [organization, school, examTitle, subject, duration, examCode] = parsed.args.map((a) =>
        a.trim()
      );
      return {
        id: `header-${sourceFile}-${idx}`,
        type: 'header',
        organization: organization || undefined,
        school: school || undefined,
        examTitle: examTitle || 'Đề kiểm tra',
        subject: subject || undefined,
        duration: duration || undefined,
        examCode: examCode || undefined,
        sourceFile,
        startLine: lineNumberAt(source, idx),
        endLine: lineNumberAt(source, parsed.endIndex),
      };
    }
  }
  return null;
}

/**
 * Kiểm tra xem một đoạn văn bản thuần giữa các khối có nội dung thực sự đáng hiển thị hay không
 * (loại bỏ các lệnh cấu hình/ngắt trang/đầu cuối của ndhtex & ex_test).
 */
function cleanStandaloneProse(rawChunk: string): string {
  const withoutComments = rawChunk
    .split(/\r?\n/)
    .map((line) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '\\') {
          i += 1;
          continue;
        }
        if (line[i] === '%') return line.slice(0, i);
      }
      return line;
    })
    .join('\n');

  // Gỡ các thẻ bọc căn lề/chia cột rỗng hoặc bị tách rời xung quanh hình vẽ/khối lệnh
  const withoutBareWrappers = withoutComments
    .replace(
      /\\begin\{(?:center|flushleft|flushright)\}|\\end\{(?:center|flushleft|flushright)\}/g,
      ''
    )
    .replace(
      /\\begin\{multicols\}\{[^{}]*\}|\\end\{multicols\}|\\begin\{minipage\}(?:\[[^\]]*\])*\{[^{}]*\}|\\end\{minipage\}/g,
      ''
    );

  const stripped = withoutBareWrappers
    .replace(
      /\\(?:ndhdauthi|ndhdautrang|ndhchantrang|ndhkhungdiem|ndhhet|ndhphan|ndhkhungcau|ndhkhungnoi|ndhnhancau|ndhnhanpa|ndhkieuds|ndhkieutln|ndhkieuphan|ndhkieuloigiai|ndhmaurieng|ndhchuong|ndhviettat|Opensolutionfile|Closesolutionfile|inputansbox|tableofcontents|maketitle|thispagestyle|pagestyle|newpage|clearpage|pagebreak|setcounter|addtocounter|renewcommand|newcommand|def|setlength|vspace|hspace|noindent|bigskip|medskip|smallskip|par|centering)(?:\[[^\]]*\])?(?:\{[^{}]*\})*(?:\{[^{}]*\})?/g,
      ''
    )
    .trim();

  if (!stripped || stripped.replace(/[\s{}[\]]/g, '').length === 0) {
    return '';
  }
  return withoutBareWrappers.trim();
}

function resolveProjectTexFile(
  rawRef: string,
  allFiles: ProjectFileRecord[]
): ProjectFileRecord | null {
  const normalized = rawRef.trim().replace(/^\.\//, '');
  const candidates = normalized.toLowerCase().endsWith('.tex')
    ? [normalized]
    : [normalized, `${normalized}.tex`];

  for (const candidate of candidates) {
    const exact = allFiles.find(
      (f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase() === candidate.toLowerCase()
    );
    if (exact) return exact;
  }
  return null;
}

interface ParseContext {
  blocks: QuickPreviewBlock[];
  counters: Record<QuestionEnv, number>;
  allFiles: ProjectFileRecord[];
  visitedFiles: Set<string>;
}

function parseSourceIntoBlocks(
  fullSource: string,
  sourceFile: string,
  ctx: ParseContext,
  isRootDocument: boolean
): void {
  const beginDocIdx = findCommandOutsideComment(fullSource, '\\begin{document}');
  let bodyStart = 0;
  let bodyEnd = fullSource.length;

  if (beginDocIdx !== -1) {
    if (isRootDocument) {
      const preambleHeader = parsePreambleHeader(fullSource, beginDocIdx, sourceFile);
      if (preambleHeader) {
        ctx.blocks.push(preambleHeader);
      }
    }
    bodyStart = beginDocIdx + '\\begin{document}'.length;
    const endDocIdx = findCommandOutsideComment(fullSource, '\\end{document}', bodyStart);
    if (endDocIdx !== -1) {
      bodyEnd = endDocIdx;
    }
  }

  const bodySlice = fullSource.slice(bodyStart, bodyEnd);

  // Regex quét tuần tự mọi cấu trúc cấp cao trong thân tài liệu
  const tokenRegex =
    /\\begin\{(ex|bt|vd|ndhghinho|ndhluuy|ndhchuy|ndhcongthuc|ndhdinhnghia|ndhdinhli|ndhphuongphap|ndhlythuyet|ndhdang|tikzpicture|circuitikz|figure)\}|\\(ndhphan|ndhmuc|ndhtieude|ndhdaude|ndhbia|ndhbiakieu|section\*?|subsection\*?|chapter\*?|input|include)\b/g;

  let cursor = 0;
  let match: RegExpExecArray | null;

  const flushProse = (fromOffset: number, toOffset: number) => {
    if (toOffset <= fromOffset) return;
    const rawChunk = bodySlice.slice(fromOffset, toOffset);
    const cleaned = cleanStandaloneProse(rawChunk);
    if (!cleaned) return;
    ctx.blocks.push({
      id: `prose-${sourceFile}-${bodyStart + fromOffset}`,
      type: 'prose',
      content: cleaned,
      sourceFile,
      startLine: lineNumberAt(fullSource, bodyStart + fromOffset),
      endLine: lineNumberAt(fullSource, bodyStart + toOffset),
    });
  };

  while ((match = tokenRegex.exec(bodySlice)) !== null) {
    if (match.index < cursor) continue;

    // Bỏ qua nếu nằm trong dòng comment
    const lineStart = bodySlice.lastIndexOf('\n', match.index) + 1;
    if (hasUnescapedPercent(bodySlice.slice(lineStart, match.index))) {
      continue;
    }

    const envName = match[1];
    const cmdName = match[2];

    if (envName) {
      const afterBegin = match.index + match[0].length;
      const envEnd = findMatchingEnvEnd(bodySlice, envName, afterBegin);
      if (!envEnd) {
        // Môi trường chưa đóng (người dùng đang gõ dở) -> vẫn render tạm phần đã gõ!
        const partialEnd = bodySlice.length;
        flushProse(cursor, match.index);
        if (SUPPORTED_QUESTION_ENVS.has(envName)) {
          const qEnv = envName as QuestionEnv;
          ctx.counters[qEnv] += 1;
          let contentStart = afterBegin;
          let optBracket: string | undefined;
          const ws = skipWhitespace(bodySlice, contentStart);
          if (bodySlice[ws] === '[') {
            const opt = readBalancedBrackets(bodySlice, ws);
            if (opt) {
              optBracket = opt.content;
              contentStart = opt.endIndex;
            }
          }
          const parsedQ = parseQuestionBody(qEnv, bodySlice.slice(contentStart, partialEnd), optBracket);
          ctx.blocks.push({
            id: `q-${sourceFile}-${bodyStart + match.index}`,
            type: 'question',
            env: qEnv,
            index: ctx.counters[qEnv],
            labelPrefix: qEnv === 'ex' ? 'Câu' : qEnv === 'bt' ? 'Bài' : 'Ví dụ',
            ...parsedQ,
            sourceFile,
            startLine: lineNumberAt(fullSource, bodyStart + match.index),
            endLine: lineNumberAt(fullSource, bodyStart + partialEnd),
          });
        }
        cursor = partialEnd;
        break;
      }

      flushProse(cursor, match.index);

      if (SUPPORTED_QUESTION_ENVS.has(envName)) {
        const qEnv = envName as QuestionEnv;
        ctx.counters[qEnv] += 1;
        let contentStart = afterBegin;
        let optBracket: string | undefined;
        const ws = skipWhitespace(bodySlice, contentStart);
        if (bodySlice[ws] === '[') {
          const opt = readBalancedBrackets(bodySlice, ws);
          if (opt && opt.endIndex <= envEnd.bodyEnd) {
            optBracket = opt.content;
            contentStart = opt.endIndex;
          }
        }
        const rawQuestionBody = bodySlice.slice(contentStart, envEnd.bodyEnd);
        const parsedQ = parseQuestionBody(qEnv, rawQuestionBody, optBracket);
        ctx.blocks.push({
          id: `q-${sourceFile}-${bodyStart + match.index}`,
          type: 'question',
          env: qEnv,
          index: ctx.counters[qEnv],
          labelPrefix: qEnv === 'ex' ? 'Câu' : qEnv === 'bt' ? 'Bài' : 'Ví dụ',
          ...parsedQ,
          sourceFile,
          startLine: lineNumberAt(fullSource, bodyStart + match.index),
          endLine: lineNumberAt(fullSource, bodyStart + envEnd.fullEnd),
        });
      } else if (SUPPORTED_BOX_ENVS.has(envName)) {
        const boxKind = envName as NdhBoxKind;
        let contentStart = afterBegin;
        let customTitle = '';
        const ws = skipWhitespace(bodySlice, contentStart);
        if (bodySlice[ws] === '[') {
          const opt = readBalancedBrackets(bodySlice, ws);
          if (opt && opt.endIndex <= envEnd.bodyEnd) {
            customTitle = opt.content.trim();
            contentStart = opt.endIndex;
          }
        }
        const defaultTitle = NDH_BOX_DEFAULT_TITLES[boxKind];
        const finalTitle =
          boxKind === 'ndhdinhnghia' || boxKind === 'ndhdinhli' || boxKind === 'ndhdang'
            ? customTitle
              ? `${defaultTitle}: ${customTitle}`
              : defaultTitle
            : customTitle || defaultTitle;

        ctx.blocks.push({
          id: `box-${sourceFile}-${bodyStart + match.index}`,
          type: 'box',
          boxKind,
          title: finalTitle,
          body: bodySlice.slice(contentStart, envEnd.bodyEnd).trim(),
          sourceFile,
          startLine: lineNumberAt(fullSource, bodyStart + match.index),
          endLine: lineNumberAt(fullSource, bodyStart + envEnd.fullEnd),
        });
      } else if (envName === 'tikzpicture' || envName === 'circuitikz') {
        ctx.blocks.push({
          id: `fig-${sourceFile}-${bodyStart + match.index}`,
          type: 'figure',
          kind: envName === 'circuitikz' ? 'circuitikz' : 'tikz',
          sourceFile,
          startLine: lineNumberAt(fullSource, bodyStart + match.index),
          endLine: lineNumberAt(fullSource, bodyStart + envEnd.fullEnd),
        });
      } else if (envName === 'figure') {
        const figBody = bodySlice.slice(afterBegin, envEnd.bodyEnd);
        const imgMatch = /\\includegraphics(?:\[[^\]]*\])?\{([^{}]+)\}/.exec(figBody);
        const capMatch = /\\caption\{([^{}]*)\}/.exec(figBody);
        const isCircuit = /\\begin\{circuitikz\}/.test(figBody);
        const isTikz = /\\begin\{tikzpicture\}/.test(figBody);
        ctx.blocks.push({
          id: `fig-${sourceFile}-${bodyStart + match.index}`,
          type: 'figure',
          kind: imgMatch ? 'image' : isCircuit ? 'circuitikz' : isTikz ? 'tikz' : 'image',
          imagePath: imgMatch ? imgMatch[1].trim() : undefined,
          caption: capMatch ? capMatch[1].trim() : undefined,
          sourceFile,
          startLine: lineNumberAt(fullSource, bodyStart + match.index),
          endLine: lineNumberAt(fullSource, bodyStart + envEnd.fullEnd),
        });
      }

      cursor = envEnd.fullEnd;
      tokenRegex.lastIndex = cursor;
      continue;
    }

    if (cmdName) {
      const cmdEnd = match.index + match[0].length;

      if (cmdName === 'input' || cmdName === 'include') {
        const parsed = readCommandArgs(bodySlice, cmdEnd, 1);
        if (parsed) {
          flushProse(cursor, match.index);
          const refFile = resolveProjectTexFile(parsed.args[0], ctx.allFiles);
          if (refFile && !ctx.visitedFiles.has(refFile.path)) {
            ctx.visitedFiles.add(refFile.path);
            parseSourceIntoBlocks(refFile.content ?? '', refFile.path, ctx, false);
          }
          cursor = parsed.endIndex;
          tokenRegex.lastIndex = cursor;
        }
        continue;
      }

      if (cmdName === 'ndhdaude') {
        const parsed = readCommandArgs(bodySlice, cmdEnd, 6);
        if (parsed) {
          flushProse(cursor, match.index);
          const [organization, school, examTitle, subject, duration, examCode] = parsed.args.map(
            (a) => a.trim()
          );
          ctx.blocks.push({
            id: `header-${sourceFile}-${bodyStart + match.index}`,
            type: 'header',
            organization: organization || undefined,
            school: school || undefined,
            examTitle: examTitle || 'Đề kiểm tra',
            subject: subject || undefined,
            duration: duration || undefined,
            examCode: examCode || undefined,
            sourceFile,
            startLine: lineNumberAt(fullSource, bodyStart + match.index),
            endLine: lineNumberAt(fullSource, bodyStart + parsed.endIndex),
          });
          cursor = parsed.endIndex;
          tokenRegex.lastIndex = cursor;
        }
        continue;
      }

      if (cmdName === 'ndhtieude') {
        const parsed = readCommandArgs(bodySlice, cmdEnd, 2);
        if (parsed) {
          flushProse(cursor, match.index);
          ctx.blocks.push({
            id: `header-${sourceFile}-${bodyStart + match.index}`,
            type: 'header',
            examTitle: parsed.args[0].trim() || 'Tài liệu',
            subject: parsed.args[1].trim() || undefined,
            sourceFile,
            startLine: lineNumberAt(fullSource, bodyStart + match.index),
            endLine: lineNumberAt(fullSource, bodyStart + parsed.endIndex),
          });
          cursor = parsed.endIndex;
          tokenRegex.lastIndex = cursor;
        }
        continue;
      }

      if (cmdName === 'ndhbia' || cmdName === 'ndhbiakieu') {
        const argCount = cmdName === 'ndhbiakieu' ? 6 : 5;
        const parsed = readCommandArgs(bodySlice, cmdEnd, argCount);
        if (parsed) {
          flushProse(cursor, match.index);
          const offset = cmdName === 'ndhbiakieu' ? 1 : 0;
          ctx.blocks.push({
            id: `header-${sourceFile}-${bodyStart + match.index}`,
            type: 'header',
            organization: parsed.args[offset]?.trim() || undefined,
            examTitle: parsed.args[offset + 1]?.trim() || 'Trang bìa',
            subject: parsed.args[offset + 2]?.trim() || undefined,
            school: parsed.args[offset + 3]?.trim() || undefined,
            duration: parsed.args[offset + 4]?.trim() || undefined,
            sourceFile,
            startLine: lineNumberAt(fullSource, bodyStart + match.index),
            endLine: lineNumberAt(fullSource, bodyStart + parsed.endIndex),
          });
          cursor = parsed.endIndex;
          tokenRegex.lastIndex = cursor;
        }
        continue;
      }

      if (
        cmdName === 'ndhphan' ||
        cmdName === 'ndhmuc' ||
        cmdName.startsWith('section') ||
        cmdName.startsWith('subsection') ||
        cmdName.startsWith('chapter')
      ) {
        const parsed = readCommandArgs(bodySlice, cmdEnd, 1);
        if (parsed) {
          flushProse(cursor, match.index);
          const level: 1 | 2 | 3 =
            cmdName.startsWith('chapter') || cmdName === 'ndhphan'
              ? 1
              : cmdName.startsWith('section') || cmdName === 'ndhmuc'
                ? 2
                : 3;
          ctx.blocks.push({
            id: `sec-${sourceFile}-${bodyStart + match.index}`,
            type: 'section',
            level,
            title: parsed.args[0].trim(),
            sourceFile,
            startLine: lineNumberAt(fullSource, bodyStart + match.index),
            endLine: lineNumberAt(fullSource, bodyStart + parsed.endIndex),
          });
          cursor = parsed.endIndex;
          tokenRegex.lastIndex = cursor;
        }
      }
    }
  }

  flushProse(cursor, bodySlice.length);
}

export function parseLatexForQuickPreview(
  activeFile: ProjectFileRecord | null,
  mainFile: ProjectFileRecord | null,
  allFiles: ProjectFileRecord[]
): QuickPreviewDocument {
  // Nếu đang mở một tệp .tex bất kì thì ưu tiên phân tích tệp đó; nếu đang mở ảnh/.sty thì phân tích tệp chính
  const targetFile =
    activeFile && !activeFile.isBinary && activeFile.path.toLowerCase().endsWith('.tex')
      ? activeFile
      : mainFile;

  if (!targetFile) {
    return {
      blocks: [],
      stats: {
        totalQuestions: 0,
        mcqCount: 0,
        tfCount: 0,
        shortCount: 0,
        essayCount: 0,
        boxCount: 0,
        sectionCount: 0,
      },
      activeSourcePath: '',
    };
  }

  const ctx: ParseContext = {
    blocks: [],
    counters: {ex: 0, bt: 0, vd: 0},
    allFiles,
    visitedFiles: new Set([targetFile.path]),
  };

  parseSourceIntoBlocks(targetFile.content ?? '', targetFile.path, ctx, true);

  let mcqCount = 0;
  let tfCount = 0;
  let shortCount = 0;
  let essayCount = 0;
  let boxCount = 0;
  let sectionCount = 0;

  for (const b of ctx.blocks) {
    if (b.type === 'question') {
      if (b.questionKind === 'mcq') mcqCount += 1;
      else if (b.questionKind === 'tf') tfCount += 1;
      else if (b.questionKind === 'short') shortCount += 1;
      else essayCount += 1;
    } else if (b.type === 'box') {
      boxCount += 1;
    } else if (b.type === 'section') {
      sectionCount += 1;
    }
  }

  return {
    blocks: ctx.blocks,
    stats: {
      totalQuestions: mcqCount + tfCount + shortCount + essayCount,
      mcqCount,
      tfCount,
      shortCount,
      essayCount,
      boxCount,
      sectionCount,
    },
    activeSourcePath: targetFile.path,
  };
}
