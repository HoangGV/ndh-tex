import katex from 'katex';

export interface LatexMediaRef {
  kind: 'image' | 'tikz' | 'circuitikz';
  path?: string;
  caption?: string;
}

export interface RenderedLatexSegment {
  type: 'html' | 'media';
  html?: string;
  media?: LatexMediaRef;
}

const KATEX_MACROS: Record<string, string> = {
  '\\heva': '\\left\\{\\begin{aligned}#1\\end{aligned}\\right.',
  '\\hoac': '\\left[\\begin{aligned}#1\\end{aligned}\\right.',
  '\\vt': '\\overrightarrow{#1}',
  '\\vv': '\\overrightarrow{#1}',
  '\\R': '\\mathbb{R}',
  '\\N': '\\mathbb{N}',
  '\\Z': '\\mathbb{Z}',
  '\\Q': '\\mathbb{Q}',
  '\\C': '\\mathbb{C}',
  '\\degree': '^{\\circ}',
  '\\celsius': '^{\\circ}\\mathrm{C}',
  '\\ohm': '\\Omega',
  '\\micro': '\\mu',
  '\\arc': '\\widehat{#1}',
  '\\widehat': '\\widehat{#1}',
  '\\sen': '\\sin',
  '\\tg': '\\tan',
  '\\cotg': '\\cot',
  '\\arccot': '\\operatorname{arccot}',
  '\\im': '\\operatorname{Im}',
  '\\re': '\\operatorname{Re}',
};

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Đọc một cặp ngoặc nhọn cân bằng `{...}` bắt đầu tại vị trí `openIndex`.
 * Trả về nội dung bên trong và vị trí ngay sau dấu `}`.
 */
export function readBalancedBraces(
  input: string,
  openIndex: number
): {content: string; endIndex: number} | null {
  if (input[openIndex] !== '{') return null;
  let depth = 0;
  for (let i = openIndex; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return {
          content: input.slice(openIndex + 1, i),
          endIndex: i + 1,
        };
      }
    }
  }
  return null;
}

/**
 * Đọc một cặp ngoặc vuông tùy chọn `[...]` bắt đầu tại vị trí `openIndex`.
 */
export function readBalancedBrackets(
  input: string,
  openIndex: number
): {content: string; endIndex: number} | null {
  if (input[openIndex] !== '[') return null;
  let depth = 0;
  for (let i = openIndex; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (ch === '[') {
      depth += 1;
    } else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        return {
          content: input.slice(openIndex + 1, i),
          endIndex: i + 1,
        };
      }
    }
  }
  return null;
}

export function skipWhitespace(input: string, index: number): number {
  let i = index;
  while (i < input.length && /\s/.test(input[i])) i += 1;
  return i;
}

/**
 * Chuẩn hoá một số lệnh siunitx và macro quen thuộc sang cú pháp KaTeX trước khi render.
 */
function normalizeMathForKatex(rawMath: string): string {
  let expr = rawMath.trim();
  if (!expr) return '';

  // Chuẩn hoá \SI{val}{unit} và \qty{val}{unit}
  expr = expr.replace(
    /\\(?:SI|qty)(?:\[[^\]]*\])?\{([^{}]*)\}\{([^{}]*)\}/g,
    (_, val: string, unit: string) => `${val}\\,\\mathrm{${formatSiUnit(unit)}}`
  );
  // Chuẩn hoá \si{unit} và \unit{unit}
  expr = expr.replace(
    /\\(?:si|unit)(?:\[[^\]]*\])?\{([^{}]*)\}/g,
    (_, unit: string) => `\\mathrm{${formatSiUnit(unit)}}`
  );
  // Chuẩn hoá \num{val}
  expr = expr.replace(/\\num(?:\[[^\]]*\])?\{([^{}]*)\}/g, (_, val: string) =>
    val.replace(/[eE]([+-]?\d+)/, '\\times 10^{$1}')
  );
  // Chuẩn hoá \ensuremath{...}
  expr = expr.replace(/\\ensuremath\{([^{}]*)\}/g, '$1');
  // Chuẩn hoá các môi trường toán học đa dòng mà KaTeX hỗ trợ dưới dạng aligned/gathered
  expr = expr
    .replace(/\\begin\{align\*?\}/g, '\\begin{aligned}')
    .replace(/\\end\{align\*?\}/g, '\\end{aligned}')
    .replace(/\\begin\{eqnarray\*?\}/g, '\\begin{aligned}')
    .replace(/\\end\{eqnarray\*?\}/g, '\\end{aligned}')
    .replace(/\\begin\{gather\*?\}/g, '\\begin{gathered}')
    .replace(/\\end\{gather\*?\}/g, '\\end{gathered}')
    .replace(/\\begin\{equation\*?\}/g, '')
    .replace(/\\end\{equation\*?\}/g, '')
    .replace(/\\nonumber\b/g, '')
    .replace(/\\label\{[^{}]*\}/g, '');

  return expr;
}

function formatSiUnit(rawUnit: string): string {
  return rawUnit
    .replace(/\\per\b/g, '/')
    .replace(/\\squared\b/g, '^2')
    .replace(/\\cubed\b/g, '^3')
    .replace(/\\cdot\b/g, '\\cdot ')
    .replace(/\\ohm\b/g, '\\Omega')
    .replace(/\\micro\b/g, '\\mu ')
    .replace(/\\celsius\b/g, '^{\\circ}\\mathrm{C}')
    .replace(/\\degree\b/g, '^{\\circ}')
    .replace(/\\kilo\b/g, 'k')
    .replace(/\\milli\b/g, 'm')
    .replace(/\\centi\b/g, 'c')
    .replace(/\\nano\b/g, 'n')
    .replace(/\\mega\b/g, 'M')
    .replace(/\\giga\b/g, 'G')
    .replace(/\\metre\b|\\meter\b/g, 'm')
    .replace(/\\second\b/g, 's')
    .replace(/\\kilogram\b/g, 'kg')
    .replace(/\\gram\b/g, 'g')
    .replace(/\\ampere\b/g, 'A')
    .replace(/\\volt\b/g, 'V')
    .replace(/\\watt\b/g, 'W')
    .replace(/\\joule\b/g, 'J')
    .replace(/\\newton\b/g, 'N')
    .replace(/\\hertz\b/g, 'Hz')
    .replace(/\\pascal\b/g, 'Pa')
    .replace(/\\tesla\b/g, 'T')
    .replace(/\\weber\b/g, 'Wb')
    .replace(/\\farad\b/g, 'F')
    .replace(/\\henry\b/g, 'H')
    .replace(/\\coulomb\b/g, 'C')
    .replace(/\\kelvin\b/g, 'K')
    .replace(/\\mol\b/g, 'mol');
}

export function renderMathToHtml(rawMath: string, displayMode: boolean): string {
  const normalized = normalizeMathForKatex(rawMath);
  if (!normalized) return '';
  try {
    return katex.renderToString(normalized, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      macros: {...KATEX_MACROS},
    });
  } catch {
    return `<code class="font-mono text-xs text-red-600 dark:text-red-400">${escapeHtml(rawMath)}</code>`;
  }
}

/**
 * Gỡ chú thích LaTeX (`% ...`) nhưng giữ nguyên `\%`.
 */
export function stripLatexComments(source: string): string {
  return source
    .split(/\r?\n/)
    .map((line) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '\\') {
          i += 1;
          continue;
        }
        if (line[i] === '%') {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

interface PlaceholderStore {
  tokens: string[];
  add(html: string): string;
  restore(text: string): string;
}

function createPlaceholderStore(): PlaceholderStore {
  const tokens: string[] = [];
  return {
    tokens,
    add(html: string) {
      const idx = tokens.length;
      tokens.push(html);
      return `\u0000NDHTOK${idx}\u0000`;
    },
    restore(text: string) {
      let out = text;
      // Giải mã lặp để hỗ trợ token lồng nhau (ví dụ công thức trong \textbf hoặc danh sách)
      for (let pass = 0; pass < 6; pass++) {
        if (!out.includes('\u0000NDHTOK')) break;
        out = out.replace(/\u0000NDHTOK(\d+)\u0000/g, (_, idxStr: string) => {
          const idx = Number(idxStr);
          return tokens[idx] ?? '';
        });
      }
      return out;
    },
  };
}

function renderTabularBody(rawBody: string): string {
  const clean = rawBody
    .replace(/\\hline\b/g, '')
    .replace(/\\cline\{[^{}]*\}/g, '')
    .replace(/\\toprule\b|\\midrule\b|\\bottomrule\b/g, '')
    .replace(/\\rowcolor(?:\[[^\]]*\])?\{[^{}]*\}/g, '')
    .trim();

  const rows = clean
    .split(/\\\\(?:\[[^\]]*\])?/)
    .map((r) => r.trim())
    .filter(Boolean);

  if (rows.length === 0) return '';

  const htmlRows = rows
    .map((row, rowIdx) => {
      const cells = splitUnescaped(row, '&').map((cell) => {
        let content = cell.trim();
        let colspanAttr = '';
        const mcMatch = /^\\multicolumn\{(\d+)\}\{[^{}]*\}\{([\s\S]*)\}$/.exec(content);
        if (mcMatch) {
          colspanAttr = ` colspan="${Number(mcMatch[1]) || 1}"`;
          content = mcMatch[2];
        }
        const mrMatch = /^\\multirow\{[^}]*\}\{[^{}]*\}\{([\s\S]*)\}$/.exec(content);
        if (mrMatch) {
          content = mrMatch[1];
        }
        const tag = rowIdx === 0 ? 'th' : 'td';
        const cellClass =
          rowIdx === 0
            ? 'border border-zinc-200 bg-zinc-100/80 px-2.5 py-1.5 text-left text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-100'
            : 'border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-700 dark:border-zinc-700 dark:text-zinc-200';
        return `<${tag}${colspanAttr} class="${cellClass}">${renderLatexFragmentToHtml(content)}</${tag}>`;
      });
      return `<tr>${cells.join('')}</tr>`;
    })
    .join('');

  return `<div class="my-2 overflow-x-auto"><table class="w-full border-collapse text-left">${htmlRows}</table></div>`;
}

function splitUnescaped(text: string, delimiter: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let braceDepth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (ch === '{') braceDepth += 1;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === delimiter && braceDepth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function renderListEnv(rawBody: string, ordered: boolean): string {
  const items = rawBody
    .split(/\\item(?:\[[^\]]*\])?\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length === 0) return '';
  const tag = ordered ? 'ol' : 'ul';
  const cls = ordered
    ? 'my-1.5 list-decimal space-y-1 pl-5 text-sm'
    : 'my-1.5 list-disc space-y-1 pl-5 text-sm';
  return `<${tag} class="${cls}">${items
    .map((item) => `<li>${renderLatexFragmentToHtml(item)}</li>`)
    .join('')}</${tag}>`;
}

function renderItemChoiceEnv(rawBody: string): string {
  const items = rawBody
    .split(/\\itemch(?:\[[^\]]*\])?\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length === 0) return '';
  const labels = ['a)', 'b)', 'c)', 'd)', 'e)', 'f)'];
  return `<div class="my-1.5 space-y-1">${items
    .map(
      (item, idx) =>
        `<div class="flex items-baseline gap-1.5"><span class="shrink-0 font-semibold text-zinc-700 dark:text-zinc-300">${labels[idx] ?? `${idx + 1})`}</span><div class="min-w-0 flex-1">${renderLatexFragmentToHtml(item)}</div></div>`
    )
    .join('')}</div>`;
}

/**
 * Gỡ bỏ các lệnh cấu hình/biên dịch có đối số ngoặc nhọn cân bằng (như \renewcommand{\arraystretch}{1.25},
 * \setcounter{ex}{0}, \Opensolutionfile{ans}[ans-de-mc]) để không bao giờ rò lệnh thô ra Xem nhanh.
 */
function stripBalancedConfigCommands(source: string): string {
  const specs: Array<{cmd: string; optBefore?: number; braceCount: number; optAfter?: boolean}> = [
    {cmd: '\\renewcommand', optBefore: 2, braceCount: 2},
    {cmd: '\\newcommand', optBefore: 2, braceCount: 2},
    {cmd: '\\providecommand', optBefore: 2, braceCount: 2},
    {cmd: '\\setcounter', braceCount: 2},
    {cmd: '\\addtocounter', braceCount: 2},
    {cmd: '\\setlength', braceCount: 2},
    {cmd: '\\addtolength', braceCount: 2},
    {cmd: '\\Opensolutionfile', braceCount: 1, optAfter: true},
    {cmd: '\\Closesolutionfile', braceCount: 1},
    {cmd: '\\inputansbox', optBefore: 1, braceCount: 2},
    {cmd: '\\ndhkhaibao', braceCount: 6},
    {cmd: '\\ndhviettat', braceCount: 1},
    {cmd: '\\ndhchantrang', braceCount: 1},
    {cmd: '\\ndhdauthi', braceCount: 1},
    {cmd: '\\ndhdautrang', braceCount: 1},
    {cmd: '\\phantom', braceCount: 1},
    {cmd: '\\hphantom', braceCount: 1},
    {cmd: '\\vphantom', braceCount: 1},
  ];

  let out = source;
  for (const spec of specs) {
    let pos = out.indexOf(spec.cmd);
    let guard = 0;
    while (pos !== -1 && guard < 80) {
      guard += 1;
      const nextCh = out[pos + spec.cmd.length];
      if (nextCh && /[a-zA-Z]/.test(nextCh)) {
        pos = out.indexOf(spec.cmd, pos + spec.cmd.length);
        continue;
      }
      let cursor = pos + spec.cmd.length;
      if (out[cursor] === '*') cursor += 1;
      cursor = skipWhitespace(out, cursor);

      // Cho phép một số đối số tuỳ chọn [...]xen kẽ trước/giữa các đối số ngoặc nhọn (như \renewcommand{\x}[1][a]{b})
      let matchedAll = true;
      let bracesRead = 0;
      let optBudget = spec.optBefore ?? 0;

      while (bracesRead < spec.braceCount) {
        cursor = skipWhitespace(out, cursor);
        if (out[cursor] === '[' && optBudget > 0) {
          const opt = readBalancedBrackets(out, cursor);
          if (!opt) break;
          cursor = opt.endIndex;
          optBudget -= 1;
          continue;
        }
        if (out[cursor] === '{') {
          const braced = readBalancedBraces(out, cursor);
          if (!braced) {
            matchedAll = false;
            break;
          }
          cursor = braced.endIndex;
          bracesRead += 1;
          continue;
        }
        // Trường hợp \renewcommand\arraystretch{1.25} (không bọc ngoặc nhọn quanh tên lệnh đầu tiên)
        if (
          bracesRead === 0 &&
          (spec.cmd === '\\renewcommand' ||
            spec.cmd === '\\newcommand' ||
            spec.cmd === '\\providecommand' ||
            spec.cmd === '\\setlength' ||
            spec.cmd === '\\addtolength') &&
          out[cursor] === '\\'
        ) {
          const m = /^\\[a-zA-Z@]+/.exec(out.slice(cursor));
          if (m) {
            cursor += m[0].length;
            bracesRead += 1;
            continue;
          }
        }
        matchedAll = false;
        break;
      }

      if (!matchedAll) {
        pos = out.indexOf(spec.cmd, pos + spec.cmd.length);
        continue;
      }

      if (spec.optAfter) {
        const afterWs = skipWhitespace(out, cursor);
        if (out[afterWs] === '[') {
          const opt = readBalancedBrackets(out, afterWs);
          if (opt) cursor = opt.endIndex;
        }
      }

      out = out.slice(0, pos) + ' ' + out.slice(cursor);
      pos = out.indexOf(spec.cmd);
    }
  }
  return out;
}

/**
 * Giải nén các lệnh hộp trình bày có nội dung hiển thị như \makebox[2.5cm]{...}, \parbox[t]{4cm}{...},
 * \scalebox{0.9}{...}, \resizebox{\linewidth}{!}{...}, \raisebox{2pt}{...}.
 */
function unwrapBoxCommands(
  text: string,
  store: PlaceholderStore,
  mediaList: LatexMediaRef[]
): string {
  const boxSpecs: Array<{cmd: string; skipBracesBefore: number; maxOptBefore: number}> = [
    {cmd: '\\makebox', skipBracesBefore: 0, maxOptBefore: 2},
    {cmd: '\\framebox', skipBracesBefore: 0, maxOptBefore: 2},
    {cmd: '\\parbox', skipBracesBefore: 1, maxOptBefore: 3},
    {cmd: '\\raisebox', skipBracesBefore: 1, maxOptBefore: 2},
    {cmd: '\\scalebox', skipBracesBefore: 1, maxOptBefore: 1},
    {cmd: '\\resizebox', skipBracesBefore: 2, maxOptBefore: 0},
  ];

  let out = text;
  for (const spec of boxSpecs) {
    let pos = out.indexOf(spec.cmd);
    let guard = 0;
    while (pos !== -1 && guard < 60) {
      guard += 1;
      const nextCh = out[pos + spec.cmd.length];
      if (nextCh && /[a-zA-Z]/.test(nextCh)) {
        pos = out.indexOf(spec.cmd, pos + spec.cmd.length);
        continue;
      }
      let cursor = pos + spec.cmd.length;
      if (out[cursor] === '*') cursor += 1;

      let optLeft = spec.maxOptBefore;
      while (optLeft > 0) {
        cursor = skipWhitespace(out, cursor);
        if (out[cursor] === '[') {
          const opt = readBalancedBrackets(out, cursor);
          if (!opt) break;
          cursor = opt.endIndex;
          optLeft -= 1;
        } else {
          break;
        }
      }

      let ok = true;
      for (let i = 0; i < spec.skipBracesBefore; i++) {
        cursor = skipWhitespace(out, cursor);
        const skipped = readBalancedBraces(out, cursor);
        if (!skipped) {
          ok = false;
          break;
        }
        cursor = skipped.endIndex;
        while (optLeft > 0) {
          const ws = skipWhitespace(out, cursor);
          if (out[ws] === '[') {
            const opt = readBalancedBrackets(out, ws);
            if (!opt) break;
            cursor = opt.endIndex;
            optLeft -= 1;
          } else {
            break;
          }
        }
      }

      if (!ok) {
        pos = out.indexOf(spec.cmd, pos + spec.cmd.length);
        continue;
      }

      cursor = skipWhitespace(out, cursor);
      const contentArg = readBalancedBraces(out, cursor);
      if (!contentArg) {
        pos = out.indexOf(spec.cmd, pos + spec.cmd.length);
        continue;
      }

      const rendered = renderLatexWithMediaMarkers(contentArg.content, mediaList, store);
      const wrapped =
        spec.cmd === '\\framebox'
          ? `<span class="inline-block rounded border border-zinc-300 px-1.5 py-0.5 dark:border-zinc-600">${rendered}</span>`
          : rendered;
      out = out.slice(0, pos) + store.add(wrapped) + out.slice(contentArg.endIndex);
      pos = out.indexOf(spec.cmd);
    }
  }
  return out;
}

function renderLatexWithMediaMarkers(
  rawLatex: string,
  mediaList: LatexMediaRef[],
  sharedStore?: PlaceholderStore
): string {
  const isRootCall = !sharedStore;
  const store = sharedStore ?? createPlaceholderStore();
  let text = stripBalancedConfigCommands(stripLatexComments(rawLatex)).trim();
  if (!text) return '';

  // 1. \immini[...]{text}{media} -> xử lí trước khi thay TikZ/ảnh để không làm mất token media
  let imminiIdx = text.indexOf('\\immini');
  let imminiGuard = 0;
  while (imminiIdx !== -1 && imminiGuard < 20) {
    imminiGuard += 1;
    let cursor = imminiIdx + '\\immini'.length;
    cursor = skipWhitespace(text, cursor);
    if (text[cursor] === '[') {
      const opt = readBalancedBrackets(text, cursor);
      if (opt) cursor = skipWhitespace(text, opt.endIndex);
    }
    const arg1 = readBalancedBraces(text, cursor);
    if (!arg1) break;
    cursor = skipWhitespace(text, arg1.endIndex);
    const arg2 = readBalancedBraces(text, cursor);
    if (!arg2) break;

    const mediaBefore = mediaList.length;
    const leftHtml = renderLatexWithMediaMarkers(arg1.content, mediaList, store);
    const rightHtml = renderLatexWithMediaMarkers(arg2.content, mediaList, store);
    const hasMediaInImmini = mediaList.length > mediaBefore;

    // Nếu đối số chứa TikZ/CircuiTikZ/ảnh thì xuất liền mạch để tách segment media an toàn, không cắt đôi thẻ <div>
    const replacement = hasMediaInImmini
      ? store.add(`${leftHtml}${rightHtml}`)
      : store.add(
          `<div class="my-1.5 flex flex-col gap-3 sm:flex-row sm:items-start"><div class="min-w-0 flex-1">${leftHtml}</div><div class="shrink-0 sm:max-w-[42%]">${rightHtml}</div></div>`
        );
    text = text.slice(0, imminiIdx) + replacement + text.slice(arg2.endIndex);
    imminiIdx = text.indexOf('\\immini');
  }

  // 2. Khối hình vẽ TikZ / CircuiTikZ -> thẻ giữ chỗ gọn sạch
  text = text.replace(
    /\\begin\{(tikzpicture|circuitikz)\}(?:\[[^\]]*\])?[\s\S]*?\\end\{\1\}/g,
    (_, envName: string) => {
      const idx = mediaList.length;
      mediaList.push({
        kind: envName === 'circuitikz' ? 'circuitikz' : 'tikz',
      });
      return store.add(`<!--NDH_MEDIA:${idx}-->`);
    }
  );

  // 3. \includegraphics[...]{path} -> ảnh thật trong dự án
  text = text.replace(
    /\\includegraphics(?:\[[^\]]*\])?\{([^{}]+)\}/g,
    (_, imgPath: string) => {
      const idx = mediaList.length;
      mediaList.push({
        kind: 'image',
        path: imgPath.trim(),
      });
      return store.add(`<!--NDH_MEDIA:${idx}-->`);
    }
  );

  // 4. Môi trường toán hiển thị dạng \begin{align*}...\end{align*} / equation / gather
  text = text.replace(
    /\\begin\{(align\*?|equation\*?|gather\*?|multline\*?|eqnarray\*?)\}([\s\S]*?)\\end\{\1\}/g,
    (full) =>
      store.add(
        `<div class="my-2 overflow-x-auto py-0.5 text-center">${renderMathToHtml(full, true)}</div>`
      )
  );

  // 5. Toán hiển thị \[ ... \] và $$ ... $$
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, expr: string) =>
    store.add(
      `<div class="my-2 overflow-x-auto py-0.5 text-center">${renderMathToHtml(expr, true)}</div>`
    )
  );
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, expr: string) =>
    store.add(
      `<div class="my-2 overflow-x-auto py-0.5 text-center">${renderMathToHtml(expr, true)}</div>`
    )
  );

  // 6. Toán nội dòng \( ... \) và $ ... $
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, expr: string) =>
    store.add(renderMathToHtml(expr, false))
  );
  text = text.replace(/(^|[^\\])\$([^$\n]+?)\$/g, (_, prefix: string, expr: string) =>
    `${prefix}${store.add(renderMathToHtml(expr, false))}`
  );

  // 7. Các lệnh đơn vị ngoài toán học: \SI{...}{...}, \qty{...}{...}, \si{...}, \unit{...}, \num{...}
  text = text.replace(
    /\\(?:SI|qty)(?:\[[^\]]*\])?\{([^{}]*)\}\{([^{}]*)\}/g,
    (full) => store.add(renderMathToHtml(full, false))
  );
  text = text.replace(
    /\\(?:si|unit|num)(?:\[[^\]]*\])?\{([^{}]*)\}/g,
    (full) => store.add(renderMathToHtml(full, false))
  );

  // 8. Môi trường bảng tabular / tabularx / longtable
  text = text.replace(
    /\\begin\{(?:tabularx?|longtable)\}(?:\[[^\]]*\])?(?:\{[^{}]*\})?\{[^{}]*\}([\s\S]*?)\\end\{(?:tabularx?|longtable)\}/g,
    (_, body: string) => store.add(renderTabularBody(body))
  );

  // 9. Danh sách itemchoice (lời giải đúng/sai của ex_test), itemize, enumerate
  text = text.replace(
    /\\begin\{itemchoice\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{itemchoice\}/g,
    (_, body: string) => store.add(renderItemChoiceEnv(body))
  );
  text = text.replace(
    /\\begin\{itemize\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{itemize\}/g,
    (_, body: string) => store.add(renderListEnv(body, false))
  );
  text = text.replace(
    /\\begin\{enumerate\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{enumerate\}/g,
    (_, body: string) => store.add(renderListEnv(body, true))
  );

  // 10. Khối căn giữa / căn lề / multicols / table (và gỡ mọi thẻ đóng/mở mồ côi còn sót lại)
  text = text.replace(/\\begin\{center\}([\s\S]*?)\\end\{center\}/g, (_, body: string) => {
    if (!body.trim()) return '';
    const beforeCount = mediaList.length;
    const inner = renderLatexWithMediaMarkers(body, mediaList, store);
    if (mediaList.length > beforeCount) {
      return store.add(inner);
    }
    return store.add(`<div class="my-1.5 text-center">${inner}</div>`);
  });
  text = text.replace(
    /\\begin\{multicols\}\{\d+\}([\s\S]*?)\\end\{multicols\}/g,
    (_, body: string) =>
      body.trim() ? store.add(renderLatexWithMediaMarkers(body, mediaList, store)) : ''
  );
  text = text.replace(
    /\\(?:begin|end)\{(?:center|flushleft|flushright|multicols|minipage|table)\}(?:\[[^\]]*\])*(?:\{[^{}]*\})*/g,
    ''
  );

  // 11. Dòng chấm tự luận \ndhdong{n} và ô trống \ndhtrong
  text = text.replace(/\\ndhdong\{(\d+)\}/g, (_, nStr: string) => {
    const count = Math.min(12, Math.max(1, Number(nStr) || 1));
    const lines = Array.from({length: count})
      .map(() => '<div class="h-5 border-b border-dotted border-zinc-400 dark:border-zinc-600"></div>')
      .join('');
    return store.add(`<div class="my-2 space-y-1">${lines}</div>`);
  });
  text = text.replace(/\\ndhtrong(?:\[[^\]]*\])?/g, () =>
    store.add(
      '<span class="mx-1 inline-block h-5 w-16 rounded border border-dashed border-zinc-400 align-middle dark:border-zinc-500"></span>'
    )
  );

  // 12. Giải nén hộp \makebox, \parbox, \scalebox, \resizebox, \raisebox
  text = unwrapBoxCommands(text, store, mediaList);

  // 13. Định dạng văn bản có đối số cân bằng: \textbf, \textit, \emph, \underline, \texttt, \textcolor, \caption
  const formatCmds: Array<{cmd: string; wrap: (inner: string) => string; hasFirstOptArg?: boolean}> = [
    {cmd: '\\textbf', wrap: (s) => `<strong class="font-semibold text-zinc-900 dark:text-zinc-50">${s}</strong>`},
    {cmd: '\\textit', wrap: (s) => `<em class="italic">${s}</em>`},
    {cmd: '\\emph', wrap: (s) => `<em class="italic">${s}</em>`},
    {cmd: '\\underline', wrap: (s) => `<span class="underline decoration-zinc-400 underline-offset-2">${s}</span>`},
    {cmd: '\\texttt', wrap: (s) => `<code class="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[0.88em] dark:bg-zinc-800">${s}</code>`},
    {cmd: '\\textsc', wrap: (s) => `<span class="uppercase tracking-wide text-[0.92em]">${s}</span>`},
    {cmd: '\\mbox', wrap: (s) => `<span class="whitespace-nowrap">${s}</span>`},
    {cmd: '\\fbox', wrap: (s) => `<span class="inline-block rounded border border-zinc-300 px-1.5 py-0.5 dark:border-zinc-600">${s}</span>`},
    {cmd: '\\caption', wrap: (s) => `<div class="mt-1.5 text-center text-xs font-medium text-zinc-600 dark:text-zinc-400">${s}</div>`},
    {cmd: '\\ndhvuadong', wrap: (s) => s},
    {cmd: '\\textcolor', wrap: (s) => s, hasFirstOptArg: true},
  ];

  for (const def of formatCmds) {
    let pos = text.indexOf(def.cmd);
    let guard = 0;
    while (pos !== -1 && guard < 80) {
      guard += 1;
      const nextChar = text[pos + def.cmd.length];
      if (nextChar && /[a-zA-Z]/.test(nextChar)) {
        pos = text.indexOf(def.cmd, pos + def.cmd.length);
        continue;
      }
      let cursor = skipWhitespace(text, pos + def.cmd.length);
      if (def.hasFirstOptArg) {
        if (text[cursor] === '[') {
          const opt = readBalancedBrackets(text, cursor);
          if (opt) cursor = skipWhitespace(text, opt.endIndex);
        }
        const colorArg = readBalancedBraces(text, cursor);
        if (!colorArg) break;
        cursor = skipWhitespace(text, colorArg.endIndex);
      }
      const arg = readBalancedBraces(text, cursor);
      if (!arg) {
        pos = text.indexOf(def.cmd, pos + def.cmd.length);
        continue;
      }
      const inner = renderLatexWithMediaMarkers(arg.content, mediaList, store);
      const token = store.add(def.wrap(inner));
      text = text.slice(0, pos) + token + text.slice(arg.endIndex);
      pos = text.indexOf(def.cmd);
    }
  }

  // 14. Bỏ các lệnh trình bày thuần tuý không mang chữ hiển thị
  text = text
    .replace(
      /\\(?:noindent|centering|raggedright|raggedleft|smallskip|medskip|bigskip|hfill|vfill|par|break|allowbreak|displaystyle|textstyle|clearpage|newpage|pagebreak|hidedapso|showdapso)\b/g,
      ' '
    )
    .replace(/\\(?:vspace|hspace)\*?\{[^{}]*\}/g, ' ')
    .replace(
      /\\(?:color|fontsize|selectfont|bfseries|itshape|sffamily|rmfamily|ttfamily|small|footnotesize|normalsize|large|Large|LARGE|huge|Huge|tiny|scriptsize)\b(?:\{[^{}]*\})*(?:\{[^{}]*\})?/g,
      ' '
    )
    .replace(/\\label\{[^{}]*\}/g, '')
    .replace(/\\ref\{([^{}]*)\}/g, '[$1]')
    .replace(/\\pageref\*?\{([^{}]*)\}/g, '…')
    .replace(/\\dotfill\b/g, ' …… ')
    .replace(/\\quad\b|\\qquad\b/g, '  ')
    .replace(/\\ /g, ' ')
    .replace(/\\,/g, ' ')
    .replace(/\\;/g, ' ')
    .replace(/\\:/g, ' ')
    .replace(/\\!/g, '');

  // 15. Xuống dòng \\ và \newline
  text = text.replace(/\\\\(?:\[[^\]]*\])?|\\newline\b/g, () => store.add('<br />'));

  // 16. Kí tự đặc biệt đã escape trong LaTeX
  text = text
    .replace(/\\%/g, () => store.add('%'))
    .replace(/\\\$/g, () => store.add('$'))
    .replace(/\\&/g, () => store.add('&amp;'))
    .replace(/\\_/g, () => store.add('_'))
    .replace(/\\#/g, () => store.add('#'))
    .replace(/\\\{/g, () => store.add('{'))
    .replace(/\\\}/g, () => store.add('}'))
    .replace(/\\textbullet\b/g, () => store.add('&bull;'))
    .replace(/\\textdegree\b/g, () => store.add('&deg;'))
    .replace(/~/g, () => store.add('&nbsp;'))
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/``/g, '“')
    .replace(/''/g, '”');

  // 17. Escape toàn bộ văn bản thuần còn lại (trừ các token đã tạo sẵn)
  const escaped = escapeHtml(text);

  // 18. Chuyển dòng trống kép thành đoạn văn
  const paragraphs = escaped
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);

  const html =
    paragraphs.length <= 1
      ? paragraphs[0] ?? ''
      : paragraphs.map((p) => `<p class="mb-1.5 last:mb-0">${p}</p>`).join('');

  return isRootCall ? store.restore(html) : html;
}

export function renderLatexFragmentToHtml(rawLatex: string): string {
  const media: LatexMediaRef[] = [];
  const html = renderLatexWithMediaMarkers(rawLatex, media);
  return html.replace(/<!--NDH_MEDIA:(\d+)-->/g, (_, idxStr: string) => {
    const item = media[Number(idxStr)];
    if (!item) return '';
    if (item.kind === 'image') {
      return `<span class="inline-flex items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">[Ảnh: ${escapeHtml(item.path ?? '')}]</span>`;
    }
    return `<span class="inline-flex items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">[${item.kind === 'circuitikz' ? 'Sơ đồ mạch điện' : 'Hình vẽ TikZ'}]</span>`;
  });
}

/**
 * Chuyển một đoạn LaTeX thành danh sách các segment gồm HTML đã render KaTeX + media (ảnh thật/TikZ)
 * để React hiển thị trực tiếp ảnh từ IndexedDB an toàn mà không chèn HTML thô từ người dùng.
 */
export function renderLatexToSegments(rawLatex: string): RenderedLatexSegment[] {
  const mediaList: LatexMediaRef[] = [];
  const combinedHtml = renderLatexWithMediaMarkers(rawLatex, mediaList);
  if (!combinedHtml) return [];

  const segments: RenderedLatexSegment[] = [];
  const markerRegex = /<!--NDH_MEDIA:(\d+)-->/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = markerRegex.exec(combinedHtml)) !== null) {
    if (match.index > lastIdx) {
      const chunk = combinedHtml.slice(lastIdx, match.index);
      if (chunk.trim()) {
        segments.push({type: 'html', html: chunk});
      }
    }
    const media = mediaList[Number(match[1])];
    if (media) {
      segments.push({type: 'media', media});
    }
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < combinedHtml.length) {
    const tail = combinedHtml.slice(lastIdx);
    if (tail.trim()) {
      segments.push({type: 'html', html: tail});
    }
  }

  return segments;
}
