import type {ProjectFileRecord} from '../storage/types';

export type OutlineItemKind =
  | 'part'
  | 'chapter'
  | 'section'
  | 'subsection'
  | 'subsubsection'
  | 'question'
  | 'figure'
  | 'table'
  | 'diagram'
  | 'input';

export interface OutlineItem {
  id: string;
  kind: OutlineItemKind;
  level: number;
  title: string;
  filePath: string;
  line: number;
}

function cleanLatexPreview(text: string): string {
  return text
    .replace(/%.*$/, '')
    .replace(/\\(?:textbf|textit|emph|underline|mathrm|text)\{([^}]*)\}/g, '$1')
    .replace(/\\[A-Za-z]+\*?(?:\[[^\]]*\])?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFirstQuestionSnippet(lines: string[], startIndex: number): string {
  for (let k = startIndex + 1; k < Math.min(lines.length, startIndex + 6); k++) {
    const raw = lines[k].trim();
    if (!raw || raw.startsWith('%')) continue;
    if (/^\\(?:end\{|choice|shortans|loigiai)/.test(raw)) break;
    const cleaned = cleanLatexPreview(raw);
    if (cleaned.length > 0) {
      return cleaned.length > 56 ? `${cleaned.slice(0, 56)}…` : cleaned;
    }
  }
  return '';
}

function extractEnvCaption(lines: string[], startIndex: number): string {
  for (let k = startIndex + 1; k < Math.min(lines.length, startIndex + 16); k++) {
    const line = lines[k];
    const capMatch = /\\caption(?:\[[^\]]*\])?\{([^}]+)\}/.exec(line);
    if (capMatch) {
      const cleaned = cleanLatexPreview(capMatch[1]);
      return cleaned.length > 48 ? `${cleaned.slice(0, 48)}…` : cleaned;
    }
    if (/\\end\{(?:figure|table)\}/.test(line)) break;
  }
  return '';
}

export function parseLatexOutlineForFile(
  filePath: string,
  content: string,
  counters: {ex: number; bt: number; vd: number; fig: number; tab: number; diag: number}
): OutlineItem[] {
  const items: OutlineItem[] = [];
  const lines = content.split(/\r?\n/);

  const headingRegex =
    /^\\(part|chapter|section|subsection|subsubsection)\*?(?:\[[^\]]*\])?\{(.+)\}/;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('%')) continue;

    const lineNum = i + 1;

    // 1. Tiêu đề phần / mục
    const hMatch = headingRegex.exec(trimmed);
    if (hMatch) {
      const cmd = hMatch[1] as 'part' | 'chapter' | 'section' | 'subsection' | 'subsubsection';
      const title = cleanLatexPreview(hMatch[2]) || '(Mục không tiêu đề)';
      const levelMap: Record<typeof cmd, number> = {
        part: 0,
        chapter: 0,
        section: 0,
        subsection: 1,
        subsubsection: 2,
      };
      items.push({
        id: `${filePath}:${lineNum}:${cmd}`,
        kind: cmd,
        level: levelMap[cmd],
        title,
        filePath,
        line: lineNum,
      });
      continue;
    }

    // 2. Câu hỏi / bài tập / ví dụ gói ex_test
    const qMatch = /^\\begin\{(ex|bt|vd)\}/.exec(trimmed);
    if (qMatch) {
      const env = qMatch[1] as 'ex' | 'bt' | 'vd';
      counters[env] += 1;
      const prefix =
        env === 'ex'
          ? `Câu ${counters.ex}`
          : env === 'bt'
          ? `Bài ${counters.bt}`
          : `Ví dụ ${counters.vd}`;
      const preview = extractFirstQuestionSnippet(lines, i);
      items.push({
        id: `${filePath}:${lineNum}:${env}`,
        kind: 'question',
        level: 2,
        title: preview ? `${prefix}: ${preview}` : prefix,
        filePath,
        line: lineNum,
      });
      continue;
    }

    // 3. Hình ảnh / Bảng / Hình vẽ TikZ & mạch điện
    const figMatch = /^\\begin\{(figure|table|tikzpicture|circuitikz)\}/.exec(trimmed);
    if (figMatch) {
      const env = figMatch[1];
      if (env === 'figure') {
        counters.fig += 1;
        const cap = extractEnvCaption(lines, i);
        items.push({
          id: `${filePath}:${lineNum}:fig`,
          kind: 'figure',
          level: 2,
          title: cap ? `Hình ${counters.fig}: ${cap}` : `Hình ${counters.fig}`,
          filePath,
          line: lineNum,
        });
      } else if (env === 'table') {
        counters.tab += 1;
        const cap = extractEnvCaption(lines, i);
        items.push({
          id: `${filePath}:${lineNum}:tab`,
          kind: 'table',
          level: 2,
          title: cap ? `Bảng ${counters.tab}: ${cap}` : `Bảng ${counters.tab}`,
          filePath,
          line: lineNum,
        });
      } else {
        counters.diag += 1;
        items.push({
          id: `${filePath}:${lineNum}:diag`,
          kind: 'diagram',
          level: 2,
          title:
            env === 'circuitikz'
              ? `Mạch điện #${counters.diag}`
              : `Hình vẽ TikZ #${counters.diag}`,
          filePath,
          line: lineNum,
        });
      }
      continue;
    }

    // 4. Lệnh nhúng tệp \input{...}
    const inputMatch = /^\\(?:input|include)\{([^}]+)\}/.exec(trimmed);
    if (inputMatch) {
      items.push({
        id: `${filePath}:${lineNum}:input`,
        kind: 'input',
        level: 1,
        title: `Nhúng: ${inputMatch[1].trim()}`,
        filePath,
        line: lineNum,
      });
    }
  }

  return items;
}

export function buildProjectOutline(
  files: ProjectFileRecord[],
  mainFile: string,
  scope: 'active' | 'project',
  activeFilePath: string | null
): OutlineItem[] {
  const counters = {ex: 0, bt: 0, vd: 0, fig: 0, tab: 0, diag: 0};

  if (scope === 'active') {
    if (!activeFilePath) return [];
    const active = files.find(
      (f) => f.kind === 'file' && !f.isBinary && f.path === activeFilePath
    );
    if (!active?.content) return [];
    return parseLatexOutlineForFile(active.path, active.content, counters);
  }

  // Toàn dự án: ưu tiên tệp chính trước, sau đó các tệp .tex khác theo thứ tự tên
  const texFiles = files
    .filter((f) => f.kind === 'file' && !f.isBinary && f.path.toLowerCase().endsWith('.tex'))
    .sort((a, b) => {
      if (a.path === mainFile) return -1;
      if (b.path === mainFile) return 1;
      return a.path.localeCompare(b.path, 'vi');
    });

  const all: OutlineItem[] = [];
  for (const file of texFiles) {
    if (!file.content) continue;
    all.push(...parseLatexOutlineForFile(file.path, file.content, counters));
  }
  return all;
}
