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
      const preloadPackages = [tierUrls[0]];
      const catalogPackages = [...tierUrls];

      let appletVersions = {};
      let currentMountedTierIndex = 0;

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
                ? 'Đang tải gói TeX bổ sung (texlive-extra)'
                : 'Đang tải gói TeX mở rộng (texlive-recommended)';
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
      const files = (data.files || []).map((f) => ({
        path: f.path,
        contents: f.content,
      }));

      const result = await pipeline.compile(
        files,
        data.mainTexPath || 'main.tex',
        data.bibtex ?? null,
        data.biber ?? null,
        data.makeindex ?? null,
        data.rerun ?? null,
        data.verbose || 'silent',
        data.driver || 'xetex_bibtex8_dvipdfmx',
        data.dataPackagesJs ?? null,
        data.remoteEndpoint || '',
        false
      );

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
