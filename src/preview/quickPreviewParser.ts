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

export interface EnvContentBlock {
  id: string;
  type: 'env';
  envName: string;
  label: string;
  content: string;
  sourceFile: string;
  startLine: number;
  endLine: number;
}

export type QuickPreviewBlock =
  | SectionBlock
  | QuestionBlock
  | KnowledgeBoxBlock
  | FigureBlock
  | EnvContentBlock;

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
const SUPPORTED_TABLE_ENVS = new Set<string>(['table', 'tabular', 'tabularx', 'longtable']);
const SUPPORTED_LIST_ENVS = new Set<string>(['itemize', 'enumerate', 'itemchoice']);
const SUPPORTED_MATH_ENVS = new Set<string>([
  'align',
  'align*',
  'equation',
  'equation*',
  'gather',
  'gather*',
  'multline',
  'multline*',
]);

const TF_CHOICE_COMMANDS = ['\\choiceTFfourT', '\\choiceTFfour', '\\choiceTFt', '\\choiceTF'];
const MCQ_CHOICE_COMMANDS = [
  '\\choicefive',
  '\\choiceFix',
  '\\choiceUn',
  '\\choiceN',
  '\\choice',
  '\\motcot',
  '\\haicot',
  '\\bacot',
  '\\boncot',
];
const SHORT_ANS_COMMANDS = ['\\shortansfix', '\\shortans', '\\SA'];

function lineNumberAt(text: string, offset: number): number {
  let line = 1;
  const limit = Math.min(offset, text.length);
  for (let i = 0; i < limit; i++) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMatchingEnvEnd(
  source: string,
  envName: string,
  searchStart: number
): {bodyEnd: number; fullEnd: number} | null {
  const tokenRegex = new RegExp(`\\\\(begin|end)\\{${escapeRegExp(envName)}\\}`, 'g');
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
  const escaped = escapeRegExp(cmdName);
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
 * Tìm lệnh xuất hiện sớm nhất trong danh sách ứng viên (ngoài comment).
 */
function findEarliestCommand(
  source: string,
  commands: string[]
): {cmd: string; index: number} | null {
  let best: {cmd: string; index: number} | null = null;
  for (const cmd of commands) {
    const idx = findCommandOutsideComment(source, cmd);
    if (idx !== -1 && (!best || idx < best.index)) {
      best = {cmd, index: idx};
    }
  }
  return best;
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

  const parsed = readCommandArgs(rawBody, idx + '\\loigiai'.length, 1);
  if (!parsed) return {withoutSolution: rawBody};

  const before = rawBody.slice(0, idx);
  const after = rawBody.slice(parsed.endIndex);
  return {
    withoutSolution: (before + '\n' + after).trim(),
    solution: parsed.args[0].trim(),
  };
}

/**
 * Trích xuất mã ID câu hỏi nếu giáo viên ghi dạng `%[12CN1N1-1]` ở dòng đầu môi trường.
 */
function extractQuestionCodeId(rawBody: string): {codeId?: string; cleanedBody: string} {
  const trimmedStart = rawBody.replace(/^[ \t]*\r?\n/, '');
  const commentIdMatch = /^[ \t]*%\[([^\]\r\n]{2,32})\][ \t]*\r?\n?/.exec(trimmedStart);
  if (commentIdMatch) {
    return {
      codeId: commentIdMatch[1].trim(),
      cleanedBody: trimmedStart.slice(commentIdMatch[0].length),
    };
  }
  return {cleanedBody: rawBody};
}

function parseChoiceItems(rawOptions: string[], labels: string[]): QuestionChoiceItem[] {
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
  _env: QuestionEnv,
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

  // 1. Kiểm tra Trắc nghiệm Đúng/Sai: \choiceTF, \choiceTFt, \choiceTF[t], \choiceTFfour...
  const tfHit = findEarliestCommand(withoutSolution, TF_CHOICE_COMMANDS);
  if (tfHit) {
    const parsed = readCommandArgs(withoutSolution, tfHit.index + tfHit.cmd.length, 4);
    if (parsed) {
      const stem = (
        withoutSolution.slice(0, tfHit.index) +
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

  // 2. Kiểm tra Trắc nghiệm nhiều lựa chọn: \choice, \haicot, \motcot, \boncot, \bacot, \choiceN, \choicefive...
  const mcqHit = findEarliestCommand(withoutSolution, MCQ_CHOICE_COMMANDS);
  if (mcqHit) {
    let cursor = skipWhitespace(withoutSolution, mcqHit.index + mcqHit.cmd.length);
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
        withoutSolution.slice(0, mcqHit.index) +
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

  // 3. Kiểm tra Trả lời ngắn: \shortans[...]{...}, \shortansfix{...}, \SA{...}
  const shortHit = findEarliestCommand(withoutSolution, SHORT_ANS_COMMANDS);
  if (shortHit) {
    const parsed = readCommandArgs(withoutSolution, shortHit.index + shortHit.cmd.length, 1);
    if (parsed) {
      const stem = (
        withoutSolution.slice(0, shortHit.index) +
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

function extractTcolorboxTitle(optBracket: string | undefined): string {
  if (!optBracket) return 'Hộp nội dung';
  const match = /\btitle\s*=\s*(?:\{([^{}]*)\}|([^,\]]+))/.exec(optBracket);
  const raw = (match?.[1] ?? match?.[2] ?? '').trim();
  return raw || 'Hộp nội dung';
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
  ctx: ParseContext
): void {
  const beginDocIdx = findCommandOutsideComment(fullSource, '\\begin{document}');
  let bodyStart = 0;
  let bodyEnd = fullSource.length;

  if (beginDocIdx !== -1) {
    bodyStart = beginDocIdx + '\\begin{document}'.length;
    const endDocIdx = findCommandOutsideComment(fullSource, '\\end{document}', bodyStart);
    if (endDocIdx !== -1) {
      bodyEnd = endDocIdx;
    }
  }

  const bodySlice = fullSource.slice(bodyStart, bodyEnd);

  // Quét tuần tự các khối \begin{...} thực thụ, mục phân phần (\ndhphan/\section...) và \setcounter/\input
  // (bỏ qua hoàn toàn các lệnh khai báo đầu đề \ndhkhaibao/\ndhtieude/\ndhdauthi và văn bản rời bên ngoài \begin)
  const tokenRegex =
    /\\begin\{(ex|bt|vd|ndhghinho|ndhluuy|ndhchuy|ndhcongthuc|ndhdinhnghia|ndhdinhli|ndhphuongphap|ndhlythuyet|ndhdang|tcolorbox|tikzpicture|circuitikz|figure|table|tabularx?|longtable|itemize|enumerate|itemchoice|align\*?|equation\*?|gather\*?|multline\*?)\}|\\(ndhphan|ndhmuc|section\*?|subsection\*?|chapter\*?|setcounter|input|include)\b/g;

  let cursor = 0;
  let match: RegExpExecArray | null;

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
        // Môi trường chưa đóng (người dùng đang gõ dở) -> vẫn render tạm phần đã gõ
        const partialEnd = bodySlice.length;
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
          const parsedQ = parseQuestionBody(
            qEnv,
            bodySlice.slice(contentStart, partialEnd),
            optBracket
          );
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
      } else if (envName === 'tcolorbox') {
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
        ctx.blocks.push({
          id: `box-${sourceFile}-${bodyStart + match.index}`,
          type: 'box',
          boxKind: 'ndhghinho',
          title: extractTcolorboxTitle(optBracket),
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
      } else if (
        SUPPORTED_TABLE_ENVS.has(envName) ||
        SUPPORTED_LIST_ENVS.has(envName) ||
        SUPPORTED_MATH_ENVS.has(envName)
      ) {
        const fullEnvSlice = bodySlice.slice(match.index, envEnd.fullEnd).trim();
        const label = SUPPORTED_TABLE_ENVS.has(envName)
          ? 'Bảng dữ liệu'
          : SUPPORTED_LIST_ENVS.has(envName)
            ? 'Danh sách'
            : 'Công thức';
        ctx.blocks.push({
          id: `env-${sourceFile}-${bodyStart + match.index}`,
          type: 'env',
          envName,
          label,
          content: fullEnvSlice,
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

      if (cmdName === 'setcounter') {
        const parsed = readCommandArgs(bodySlice, cmdEnd, 2);
        if (parsed) {
          const counterName = parsed.args[0].trim();
          const counterVal = Number.parseInt(parsed.args[1].trim(), 10);
          if (
            (counterName === 'ex' || counterName === 'bt' || counterName === 'vd') &&
            Number.isFinite(counterVal) &&
            counterVal >= 0
          ) {
            ctx.counters[counterName] = counterVal;
          }
          cursor = parsed.endIndex;
          tokenRegex.lastIndex = cursor;
        }
        continue;
      }

      if (cmdName === 'input' || cmdName === 'include') {
        const parsed = readCommandArgs(bodySlice, cmdEnd, 1);
        if (parsed) {
          const refFile = resolveProjectTexFile(parsed.args[0], ctx.allFiles);
          if (refFile && !ctx.visitedFiles.has(refFile.path)) {
            ctx.visitedFiles.add(refFile.path);
            parseSourceIntoBlocks(refFile.content ?? '', refFile.path, ctx);
          }
          cursor = parsed.endIndex;
          tokenRegex.lastIndex = cursor;
        }
        continue;
      }

      if (cmdName === 'ndhphan') {
        // \ndhphan{I}{Câu trắc nghiệm nhiều phương án lựa chọn.}{Hướng dẫn}
        const parsed3 = readCommandArgs(bodySlice, cmdEnd, 3);
        const parsed2 = parsed3 ? null : readCommandArgs(bodySlice, cmdEnd, 2);
        const parsed1 = parsed3 || parsed2 ? null : readCommandArgs(bodySlice, cmdEnd, 1);
        const parsed = parsed3 ?? parsed2 ?? parsed1;
        if (parsed) {
          const labelPart = parsed.args[0]?.trim() ?? '';
          const headingPart = parsed.args[1]?.trim() ?? '';
          const guidePart = parsed.args[2]?.trim() ?? '';
          const title = headingPart
            ? `PHẦN ${labelPart}. ${headingPart}`
            : labelPart.toUpperCase().startsWith('PHẦN')
              ? labelPart
              : `PHẦN ${labelPart}`;
          ctx.blocks.push({
            id: `sec-${sourceFile}-${bodyStart + match.index}`,
            type: 'section',
            level: 1,
            title,
            subtitle: guidePart || undefined,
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
        cmdName === 'ndhmuc' ||
        cmdName.startsWith('section') ||
        cmdName.startsWith('subsection') ||
        cmdName.startsWith('chapter')
      ) {
        const parsed = readCommandArgs(bodySlice, cmdEnd, 1);
        if (parsed) {
          const level: 1 | 2 | 3 = cmdName.startsWith('chapter')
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

  parseSourceIntoBlocks(targetFile.content ?? '', targetFile.path, ctx);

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
