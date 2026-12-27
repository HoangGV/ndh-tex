/* eslint-disable no-restricted-globals */
/**
 * Worker trung gian cùng origin cho BusyTeX (texlyre-busytex).
 *
 * Lí do cần worker trung gian:
 * Trình duyệt cấm khởi tạo `new Worker('https://cdn-khac-origin/busytex_worker.js')`
 * do chính sách Same-Origin. Worker này chạy ở cùng origin của ứng dụng, nạp
 * `busytex_biber.js` và `busytex_pipeline.js` từ CDN (`VITE_TEX_ASSETS_URL`),
 * lưu cache bền trong Cache Storage riêng (`ndh-tex-engine-cache-v1`, tách biệt
 * hoàn toàn với cache mã nguồn PWA), và báo cáo tiến trình tải theo dung lượng thực.
 */

const ENGINE_CACHE_NAME = 'ndh-tex-engine-cache-v1';
const originalFetch = self.fetch.bind(self);

let cdnBaseUrl = '';
let pipeline = null;
let currentMountedTierIndex = 0;
let lastProgressSentAt = 0;

function basenameFromUrl(urlStr) {
  try {
    const u = new URL(urlStr, self.location.href);
    return u.pathname.split('/').pop() || urlStr;
  } catch {
    return String(urlStr).split('/').pop() || String(urlStr);
  }
}

function getFriendlyLabel(file) {
  if (file.includes('busytex.wasm')) return 'Lõi biên dịch WebAssembly (busytex.wasm)';
  if (file.includes('texlive-basic')) return 'Gói TeX cơ bản (texlive-basic)';
  if (file.includes('texlive-recommended')) return 'Gói TeX mở rộng (texlive-recommended)';
  if (file.includes('texlive-extra')) return 'Gói TeX bổ sung (texlive-extra)';
  if (file.includes('biber')) return 'Trình xử lí tài liệu tham khảo (biber)';
  if (file.includes('busytex_pipeline')) return 'Bộ điều phối BusyTeX';
  if (file.includes('busytex.js')) return 'Trình khởi chạy BusyTeX';
  return file;
}

function getStageForFile(file) {
  if (file.endsWith('.wasm')) return 'wasm';
  if (file.endsWith('.data')) return 'data';
  return 'script';
}

function postProgress(payload, force = false) {
  const now = Date.now();
  if (!force && now - lastProgressSentAt < 80) return;
  lastProgressSentAt = now;
  self.postMessage({ type: 'download_progress', payload });
}

function getContentTypeForFile(file, fallback) {
  if (file.endsWith('.wasm')) return 'application/wasm';
  if (file.endsWith('.js')) return 'application/javascript; charset=utf-8';
  return fallback || 'application/octet-stream';
}

async function openEngineCache() {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(ENGINE_CACHE_NAME);
  } catch {
    return null;
  }
}

async function fetchWithProgressAndCache(urlStr, init) {
  const file = basenameFromUrl(urlStr);
  const label = getFriendlyLabel(file);
  const stage = getStageForFile(file);
  const shouldCacheInCacheApi = file.endsWith('.wasm') || file.endsWith('.js');

  let cache = null;
  if (shouldCacheInCacheApi) {
    cache = await openEngineCache();
    if (cache) {
      const cached = await cache.match(urlStr);
      if (cached) {
        const total = Number(cached.headers.get('content-length') || 0);
        postProgress(
          { file, label, loaded: total, total, percent: 100, fromCache: true, stage },
          true
        );
        return cached;
      }
    }
  }

  let response;
  try {
    response = await originalFetch(urlStr, init);
  } catch (err) {
    throw new Error(
      `Không thể kết nối tới CDN để tải "${file}". Kiểm tra mạng hoặc cấu hình VITE_TEX_ASSETS_URL. (${err && err.message ? err.message : String(err)})`
    );
  }

  if (!response.ok) {
    throw new Error(`CDN trả về lỗi HTTP ${response.status} khi tải "${file}" (${urlStr}).`);
  }

  // Các tệp .data được chính texlive-*.js đọc stream và lưu cache bền trong IndexedDB (EM_PRELOAD_CACHE),
  // không lưu trùng vào Cache API để tránh chiếm gấp đôi dung lượng ổ đĩa.
  if (!shouldCacheInCacheApi) {
    return response;
  }

  const contentType = getContentTypeForFile(file, response.headers.get('content-type'));
  const contentLength = Number(response.headers.get('content-length') || 0);

  if (!response.body || typeof response.body.getReader !== 'function') {
    const buf = await response.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const headers = new Headers({
      'Content-Type': contentType,
      'Content-Length': String(bytes.byteLength),
    });
    if (cache) {
      try {
        await cache.put(urlStr, new Response(bytes.slice(), { status: 200, headers }));
      } catch {
        // Bỏ qua nếu đầy hạn mức bộ nhớ đệm
      }
    }
    postProgress(
      { file, label, loaded: bytes.byteLength, total: bytes.byteLength, percent: 100, fromCache: false, stage },
      true
    );
    return new Response(bytes, { status: 200, headers });
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    const total = contentLength > 0 ? contentLength : loaded;
    const percent = contentLength > 0 ? Math.min(100, Math.round((loaded / contentLength) * 100)) : 0;
    postProgress({ file, label, loaded, total, percent, fromCache: false, stage }, false);
  }

  const combined = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const headers = new Headers({
    'Content-Type': contentType,
    'Content-Length': String(loaded),
  });

  if (cache) {
    try {
      await cache.put(urlStr, new Response(combined.slice(), { status: 200, headers }));
    } catch {
      // Bỏ qua lỗi quota Cache API
    }
  }

  postProgress(
    { file, label, loaded, total: loaded, percent: 100, fromCache: false, stage },
    true
  );

  return new Response(combined, { status: 200, headers });
}

// Bọc self.fetch để mọi lượt tải tài nguyên CDN từ BusytexPipeline đều đi qua bộ đệm và báo tiến trình
self.fetch = function wrappedFetch(input, init) {
  const urlStr = typeof input === 'string' ? input : input && input.url ? input.url : '';
  if (cdnBaseUrl && urlStr.startsWith(cdnBaseUrl)) {
    return fetchWithProgressAndCache(urlStr, init);
  }
  return originalFetch(input, init);
};

/**
 * Nạp script từ CDN qua Cache API + Blob URL để chạy được cả khi ngoại tuyến (offline)
 * và không gặp lỗi đường dẫn tương đối khi gọi importScripts khác origin.
 */
async function cachedScriptLoader(urlStr) {
  const res = await fetchWithProgressAndCache(urlStr);
  const code = await res.text();
  const blob = new Blob([code], { type: 'application/javascript' });
  const blobUrl = URL.createObjectURL(blob);
  try {
    self.importScripts(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

const DATA_DOWNLOAD_REGEX = /^Downloading data\.\.\. \((\d+)\/(\d+)\)$/;
const PREPARING_REGEX = /^Preparing\.\.\. \((\d+)\/(\d+)\)$/;

function handlePipelinePrint(msg) {
  const text = String(msg || '');
  const dlMatch = DATA_DOWNLOAD_REGEX.exec(text);
  if (dlMatch) {
    const loaded = Number(dlMatch[1]);
    const total = Number(dlMatch[2]);
    const percent = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
    postProgress(
      {
        file: 'texlive-data',
        label: 'Đang tải dữ liệu gói TeX Live',
        loaded,
        total,
        percent,
        fromCache: false,
        stage: 'data',
      },
      loaded === total
    );
    return;
  }

  const prepMatch = PREPARING_REGEX.exec(text);
  if (prepMatch) {
    const loaded = Number(prepMatch[1]);
    const total = Number(prepMatch[2]);
    const percent = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
    postProgress(
      {
        file: 'preparing',
        label: 'Đang giải nén và gắn hệ tệp TeX ảo',
        loaded,
        total,
        percent,
        fromCache: false,
        stage: 'init',
      },
      loaded === total
    );
  }

  self.postMessage({ type: 'print', message: text });
}

const AUX_CACHE_EXTENSIONS = ['.aux', '.toc', '.out', '.lof', '.lot', '.nav', '.snm', '.vrb'];
const MAX_AUX_CACHE_ENTRIES = 5;
const MAX_SMART_CONVERGENCE_PASSES = 3;

/**
 * Bộ đệm tệp phụ trợ (.aux/.toc/.out/...) theo từng dự án + dấu vân tay preamble.
 * Giống cơ chế của latexmk/Overleaf: giữ .aux giữa các lần biên dịch để chỉ cần chạy 1 lượt
 * XeLaTeX khi bố cục/tham chiếu không đổi, nhưng tự động chạy đủ lượt ngay khi .aux thay đổi
 * hoặc LaTeX có cảnh báo cần biên dịch lại.
 */
const auxCache = new Map();

function isCacheableAuxPath(filePath) {
  const lower = String(filePath || '').toLowerCase();
  return AUX_CACHE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function fnv1aHash(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

function extractPreambleText(source) {
  if (typeof source !== 'string') return '';
  const lines = source.split(/\r?\n/);
  const preambleLines = [];
  for (const rawLine of lines) {
    const uncommented = rawLine.replace(/(^|[^\\])%.*$/, '$1');
    const idx = uncommented.indexOf('\\begin{document}');
    if (idx !== -1) {
      preambleLines.push(uncommented.slice(0, idx));
      break;
    }
    preambleLines.push(rawLine);
  }
  return preambleLines.join('\n');
}

function buildAuxCacheKey(projectId, mainTexPath, driver, files) {
  let mainSource = '';
  const styleParts = [];

  for (const f of files) {
    if (f.path === mainTexPath && typeof f.contents === 'string') {
      mainSource = f.contents;
    }
    const lower = f.path.toLowerCase();
    if (lower.endsWith('.sty') || lower.endsWith('.cls')) {
      const body = typeof f.contents === 'string' ? f.contents : `[bin:${f.contents ? f.contents.byteLength : 0}]`;
      styleParts.push(`${f.path}:${fnv1aHash(body)}`);
    }
  }

  styleParts.sort();
  const preambleHash = fnv1aHash(extractPreambleText(mainSource));
  const stylesHash = fnv1aHash(styleParts.join('|'));
  return `${projectId || 'default'}::${mainTexPath}::${driver}::${preambleHash}::${stylesHash}`;
}

function projectNeedsBibOrIndex(files, data) {
  if (data.bibtex === true || data.biber === true || data.makeindex === true) {
    return true;
  }
  const bibIndexRegex = /\\(?:bibliography|addbibresource|printbibliography|makeindex)\b/;
  for (const f of files) {
    if (f.path.toLowerCase().endsWith('.bib')) return true;
    if (typeof f.contents === 'string' && f.path.toLowerCase().endsWith('.tex')) {
      const stripped = f.contents.replace(/(^|[^\\])%.*$/gm, '$1');
      if (bibIndexRegex.test(stripped)) return true;
    }
  }
  return false;
}

function needsRerunFromLog(logText) {
  const text = String(logText || '');
  if (!text) return false;
  const fixedPatterns = [
    'Rerun to get',
    'Rerun LaTeX',
    'rerunfilecheck',
    'Label(s) may have changed',
    'There were undefined references',
    'run LaTeX again',
    'Please (re)run',
    'Rerun to make sure',
  ];
  for (const p of fixedPatterns) {
    if (text.includes(p)) return true;
  }
  if (/LaTeX Warning:.*(?:undefined|Rerun|changed)/i.test(text)) return true;
  if (/Package\s+\S+\s+Warning:.*Rerun/i.test(text)) return true;
  if (/No file [^\s]+\.(?:aux|toc|out|lof|lot)\./i.test(text)) return true;
  return false;
}

function areAuxMapsEqual(mapA, mapB) {
  if (!mapA || !mapB) return false;
  if (mapA.size !== mapB.size) return false;
  for (const [path, bytesA] of mapA.entries()) {
    const bytesB = mapB.get(path);
    if (!bytesB || bytesA.byteLength !== bytesB.byteLength) return false;
    for (let i = 0; i < bytesA.byteLength; i++) {
      if (bytesA[i] !== bytesB[i]) return false;
    }
  }
  return true;
}

async function snapshotAuxFilesFromPipeline(activePipeline, userFilePaths) {
  if (!activePipeline || typeof activePipeline.read_project_files !== 'function') {
    return null;
  }
  const auxMap = new Map();
  try {
    const allFiles = await activePipeline.read_project_files();
    for (const f of allFiles) {
      if (!f || !f.path || !f.contents) continue;
      if (userFilePaths.has(f.path)) continue;
      if (!isCacheableAuxPath(f.path)) continue;
      auxMap.set(f.path, new Uint8Array(f.contents));
    }
    return auxMap;
  } catch {
    // An toàn: nếu không đọc được hệ tệp ảo thì trả về null để bỏ qua so sánh bộ đệm
    return null;
  }
}

function saveAuxCache(key, auxMap) {
  if (!auxMap || auxMap.size === 0) return;
  if (auxCache.has(key)) {
    auxCache.delete(key);
  }
  auxCache.set(key, auxMap);
  while (auxCache.size > MAX_AUX_CACHE_ENTRIES) {
    const oldestKey = auxCache.keys().next().value;
    if (oldestKey === undefined) break;
    auxCache.delete(oldestKey);
  }
}

function mergeFilesWithAux(files, userFilePaths, auxMap) {
  if (!auxMap || auxMap.size === 0) return files;
  const merged = files.slice();
  for (const [path, bytes] of auxMap.entries()) {
    if (!userFilePaths.has(path)) {
      merged.push({ path, contents: new Uint8Array(bytes) });
    }
  }
  return merged;
}

function didErrorOccurInAuxFile(logText) {
  const text = String(logText || '');
  const firstErrIdx = text.search(/\r?\n!\s/);
  if (firstErrIdx === -1) {
    // Lỗi bất thường không có dòng "! " chuẩn -> chạy lại sạch cho chắc chắn
    return true;
  }
  const beforeErr = text.slice(0, firstErrIdx);
  const openStack = [];
  for (let i = 0; i < beforeErr.length; i++) {
    const ch = beforeErr[i];
    if (ch === '(') {
      const rest = beforeErr.slice(i + 1, i + 160);
      const m = /^([^\s()]+)/.exec(rest);
      openStack.push(m ? m[1] : '');
    } else if (ch === ')') {
      if (openStack.length > 0) openStack.pop();
    }
  }
  for (const openFile of openStack) {
    if (isCacheableAuxPath(openFile)) return true;
  }
  if (/(?:File ended while scanning|Runaway argument)[\s\S]{0,200}\.(?:aux|toc|out|lof|lot)/i.test(text)) {
    return true;
  }
  return false;
}

self.onmessage = async (event) => {
  const data = event.data || {};

  if (data.type === 'init') {
    try {
      let base = String(data.cdnBaseUrl || '').replace(/\/+$/, '');
      if (!base) {
        throw new Error('Thiếu địa chỉ CDN BusyTeX (VITE_TEX_ASSETS_URL).');
      }

      // Tự động phát hiện thư mục con /busytex nếu người dùng nhập URL gốc GitHub Pages
      if (!base.endsWith('/busytex')) {
        try {
          const directProbe = await originalFetch(`${base}/busytex_pipeline.js`, { method: 'HEAD' });
          if (!directProbe.ok) {
            const subProbe = await originalFetch(`${base}/busytex/busytex_pipeline.js`, { method: 'HEAD' });
            if (subProbe.ok) {
              base = `${base}/busytex`;
            }
          }
        } catch {
          // Nếu đang ngoại tuyến (offline), tiếp tục dùng URL đã lưu trong bộ đệm
        }
      }

      cdnBaseUrl = base;

      await cachedScriptLoader(`${cdnBaseUrl}/busytex_biber.js`);
      await cachedScriptLoader(`${cdnBaseUrl}/busytex_pipeline.js`);

      if (typeof self.BusytexPipeline !== 'function') {
        throw new Error('Không tìm thấy BusytexPipeline sau khi nạp busytex_pipeline.js từ CDN.');
      }

      const engineMode = data.engineMode || 'combined';
      const jsFile = engineMode === 'combined' ? 'busytex.js' : `${engineMode}.js`;
      const wasmFile = engineMode === 'combined' ? 'busytex.wasm' : `${engineMode}.wasm`;

      const busytexJs = `${cdnBaseUrl}/${jsFile}`;
      const busytexWasm = `${cdnBaseUrl}/${wasmFile}`;
      const biberJs = `${cdnBaseUrl}/biber.js`;
      const biberWasm = `${cdnBaseUrl}/biber.wasm`;
      const biberData = `${cdnBaseUrl}/biber.data`;

      const tierUrls = [
        `${cdnBaseUrl}/texlive-basic.js`,
        `${cdnBaseUrl}/texlive-recommended.js`,
        `${cdnBaseUrl}/texlive-extra.js`,
      ];
      const initialTierIndex =
        Number.isInteger(data.initialTierIndex) &&
        data.initialTierIndex >= 0 &&
        data.initialTierIndex < tierUrls.length
          ? data.initialTierIndex
          : 0;
      const preloadPackages = [tierUrls[initialTierIndex]];
      const catalogPackages = [...tierUrls];

      let appletVersions = {};
      currentMountedTierIndex = initialTierIndex;

      // Xây dựng chỉ mục gói chính xác từ cả đường dẫn "/<pkg>.sty" và "\ProvidesPackage{<pkg>}"
      // cho 3 tầng tích luỹ: basic ⊂ recommended ⊂ extra.
      const tierPackageIndexPromises = tierUrls.map((url) =>
        self
          .fetch(url)
          .then((r) => r.text())
          .then((text) => {
            const pkgSet = new Set();
            const styRegex = /\/([a-zA-Z0-9._-]+)\.sty"/g;
            for (const m of text.matchAll(styRegex)) {
              pkgSet.add(m[1].toLowerCase());
            }
            const provRegex = /\\ProvidesPackage\{([^}]+)\}/g;
            for (const m of text.matchAll(provRegex)) {
              pkgSet.add(m[1].trim().toLowerCase());
            }
            return pkgSet;
          })
          .catch(() => new Set())
      );

      pipeline = new self.BusytexPipeline(
        busytexJs,
        busytexWasm,
        catalogPackages,
        preloadPackages,
        data.texmfLocal || [],
        handlePipelinePrint,
        (versions) => {
          appletVersions = versions || {};
        },
        true,
        cachedScriptLoader,
        biberJs,
        biberWasm,
        biberData
      );

      // Ghi đè resolver để:
      // 1) Quét cả \usepackage và \RequirePackage trong mọi tệp .tex/.sty/.cls (kể cả ex_test.sty).
      // 2) Chọn DUY NHẤT 1 tầng tích luỹ nhỏ nhất đủ dùng (basic / recommended / extra),
      //    tránh việc BusytexPipeline sắp xếp chữ cái tải "recommended" đè lên "extra" làm hỏng ls-R.
      if (pipeline && pipeline.data_package_resolver) {
        const resolver = pipeline.data_package_resolver;
        resolver.resolve = async function singleTierResolve(files, mainTexPath) {
          const pkgRegex = /\\(?:usepackage|RequirePackage)(?:\[[^\]]*\])?\{([^}]+)\}/g;
          const providesRegex = /\\ProvidesPackage\{([^}]+)\}/;

          const localPackages = new Set();
          for (const f of files) {
            if (typeof f.contents !== 'string') continue;
            if (f.path.endsWith('.sty')) {
              const base = f.path.split('/').pop().replace(/\.sty$/i, '').toLowerCase();
              localPackages.add(base);
              const pm = providesRegex.exec(f.contents);
              if (pm && pm[1]) {
                localPackages.add(pm[1].trim().toLowerCase());
              }
            }
          }

          const usedPackages = new Set();
          for (const f of files) {
            if (typeof f.contents !== 'string') continue;
            const isTeXSource =
              f.path === mainTexPath ||
              f.path.endsWith('.tex') ||
              f.path.endsWith('.sty') ||
              f.path.endsWith('.cls');
            if (!isTeXSource) continue;

            const lines = f.contents.split(/\r?\n/);
            for (const rawLine of lines) {
              const line = rawLine.replace(/(^|[^\\])%.*$/, '$1');
              if (!line.includes('\\usepackage') && !line.includes('\\RequirePackage')) continue;
              for (const m of line.matchAll(pkgRegex)) {
                const names = m[1].split(',');
                for (const rawName of names) {
                  const name = rawName.trim().toLowerCase();
                  if (name && !localPackages.has(name)) {
                    usedPackages.add(name);
                  }
                }
              }
            }
          }

          const tierSets = await Promise.all(tierPackageIndexPromises);
          let neededTierIndex = 0;

          for (const pkg of usedPackages) {
            if (tierSets[0].has(pkg)) {
              continue;
            }
            if (tierSets[1].has(pkg)) {
              neededTierIndex = Math.max(neededTierIndex, 1);
              continue;
            }
            if (tierSets[2].has(pkg)) {
              neededTierIndex = Math.max(neededTierIndex, 2);
              continue;
            }
            // Gói không có trong bất kì tầng tĩnh nào (ví dụ vietnam.sty trong nhánh \ifPDFTeX)
            // thì không ép tải thêm tầng không cần thiết.
          }

          // Không hạ tầng khi đã nạp tầng cao hơn trong cùng phiên làm việc
          const targetTierIndex = Math.max(currentMountedTierIndex, neededTierIndex);
          const targetTierUrl = tierUrls[targetTierIndex];

          if (targetTierIndex !== currentMountedTierIndex) {
            const tierLabel =
              targetTierIndex === 2
                ? 'Đang nạp gói TeX bổ sung (texlive-extra)'
                : 'Đang nạp gói TeX mở rộng (texlive-recommended)';
            postProgress(
              {
                file: basenameFromUrl(targetTierUrl),
                label: tierLabel,
                loaded: 0,
                total: 0,
                percent: 5,
                fromCache: false,
                stage: 'data',
              },
              true
            );

            // Gỡ sạch tầng cũ trước khi nạp tầng tích luỹ mới để ls-R luôn khớp hoàn toàn
            self.BusytexPipeline.preRun = [];
            self.BusytexPipeline.data_packages = [];
            pipeline.data_package_promises = {};
            pipeline.Module = null;
            currentMountedTierIndex = targetTierIndex;
          }

          resolver.data_packages_js = [targetTierUrl];

          const resolved = {
            __ndh_tier__: { used: true, source: targetTierUrl },
          };
          for (const lp of localPackages) {
            resolved[lp] = { used: true, source: 'local' };
          }
          return resolved;
        };
      }

      // Chờ cả Module lẫn on_initialized_promise để bắt ngay lỗi tải WASM/data thay vì chờ timeout
      await Promise.all([pipeline.Module, pipeline.on_initialized_promise]);

      self.postMessage({
        type: 'initialized',
        versions: appletVersions,
      });
    } catch (err) {
      pipeline = null;
      self.postMessage({
        type: 'init_error',
        message: err && err.message ? err.message : String(err),
      });
    }
    return;
  }

  if (data.type === 'compile') {
    const requestId = data.requestId;
    if (!pipeline) {
      self.postMessage({
        type: 'compile_error',
        requestId,
        message: 'Bộ máy BusyTeX chưa được khởi tạo.',
      });
      return;
    }

    try {
      const mainTexPath = data.mainTexPath || 'main.tex';
      const driver = data.driver || 'xetex_bibtex8_dvipdfmx';
      const verbose = data.verbose || 'silent';
      const remoteEndpoint = data.remoteEndpoint || '';
      const files = (data.files || []).map((f) => ({
        path: f.path,
        contents: f.content,
      }));
      const userFilePaths = new Set(files.map((f) => f.path));

      const cacheKey = buildAuxCacheKey(data.projectId, mainTexPath, driver, files);
      const cachedAux = data.forceClean ? null : auxCache.get(cacheKey) || null;
      const canUseSmartAux =
        !data.forceClean &&
        data.rerun !== false &&
        !projectNeedsBibOrIndex(files, data) &&
        Boolean(cachedAux && cachedAux.size > 0);

      const runPipeline = (compileFiles, rerunFlag) =>
        pipeline.compile(
          compileFiles,
          mainTexPath,
          data.bibtex ?? null,
          data.biber ?? null,
          data.makeindex ?? null,
          rerunFlag,
          verbose,
          driver,
          data.dataPackagesJs ?? null,
          remoteEndpoint,
          false
        );

      let result;
      let usedAuxCache = false;
      let passes = 1;

      if (canUseSmartAux) {
        usedAuxCache = true;
        let prevAux = cachedAux;
        result = await runPipeline(mergeFilesWithAux(files, userFilePaths, prevAux), false);

        if (result.exit_code !== 0) {
          // Nếu lỗi xảy ra khi đang đọc tệp phụ trợ cũ -> xoá đệm và biên dịch lại sạch 100%
          if (didErrorOccurInAuxFile(result.log)) {
            auxCache.delete(cacheKey);
            usedAuxCache = false;
            result = await runPipeline(files, data.rerun ?? true);
            if (result.exit_code === 0) {
              const freshAux = await snapshotAuxFilesFromPipeline(pipeline, userFilePaths);
              saveAuxCache(cacheKey, freshAux);
            }
          }
        } else {
          let nextAux = await snapshotAuxFilesFromPipeline(pipeline, userFilePaths);

          if (nextAux === null) {
            if (needsRerunFromLog(result.log)) {
              auxCache.delete(cacheKey);
              passes += 1;
              result = await runPipeline(files, data.rerun ?? true);
            }
          } else {
            // Quy tắc hội tụ chuẩn latexmk: chỉ chạy thêm lượt khi .aux thay đổi hoặc log báo Rerun
            while (
              passes < MAX_SMART_CONVERGENCE_PASSES &&
              (!areAuxMapsEqual(prevAux, nextAux) || needsRerunFromLog(result.log))
            ) {
              prevAux = nextAux;
              passes += 1;
              result = await runPipeline(mergeFilesWithAux(files, userFilePaths, prevAux), false);
              if (result.exit_code !== 0) break;
              const updatedAux = await snapshotAuxFilesFromPipeline(pipeline, userFilePaths);
              if (updatedAux === null) break;
              nextAux = updatedAux;
            }

            if (result.exit_code === 0) {
              saveAuxCache(cacheKey, nextAux);
            }
          }
        }
      } else {
        if (data.forceClean) {
          auxCache.delete(cacheKey);
        }
        result = await runPipeline(files, data.rerun ?? null);
        if (result.exit_code === 0 && !projectNeedsBibOrIndex(files, data)) {
          const freshAux = await snapshotAuxFilesFromPipeline(pipeline, userFilePaths);
          saveAuxCache(cacheKey, freshAux);
        }
        passes = Array.isArray(result.logs)
          ? Math.max(
              1,
              result.logs.filter(
                (entry) =>
                  entry &&
                  typeof entry.cmd === 'string' &&
                  !entry.cmd.startsWith('bibtex') &&
                  !entry.cmd.startsWith('makeindex') &&
                  !entry.cmd.startsWith('xdvipdfmx')
              ).length
            )
          : 1;
      }

      const pdf = result.pdf && result.pdf.byteLength > 0 ? result.pdf : undefined;
      const synctex = result.synctex && result.synctex.byteLength > 0 ? result.synctex : undefined;

      const transferables = [];
      if (pdf && pdf.buffer instanceof ArrayBuffer) {
        transferables.push(pdf.buffer);
      }
      if (synctex && synctex.buffer instanceof ArrayBuffer && synctex.buffer !== (pdf && pdf.buffer)) {
        transferables.push(synctex.buffer);
      }

      self.postMessage(
        {
          type: 'compile_result',
          requestId,
          success: result.exit_code === 0 && Boolean(pdf),
          pdf,
          synctex,
          log: result.log || '',
          exitCode: typeof result.exit_code === 'number' ? result.exit_code : 1,
          logs: result.logs || [],
          passes,
          usedAuxCache,
          mountedTierIndex: currentMountedTierIndex,
        },
        transferables
      );
    } catch (err) {
      self.postMessage({
        type: 'compile_error',
        requestId,
        message: err && err.message ? err.message : String(err),
      });
    }
  }
};
