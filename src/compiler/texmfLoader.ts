import type {CompilerFile} from './types';

export interface LoadedTexmfPackage {
  filename: string;
  content: string;
  source: 'public-texmf' | 'user-upload';
  sizeBytes: number;
  providesPackage: string | null;
  detectedCommands: string[];
  detectedEnvironments: string[];
}

const TEXMF_DB_NAME = 'ndh-tex-local-texmf';
const TEXMF_STORE_NAME = 'packages';

function isHtmlFallback(text: string): boolean {
  const head = text.trimStart().slice(0, 80).toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html');
}

function inspectStyleMetadata(filename: string, content: string): {
  providesPackage: string | null;
  detectedCommands: string[];
  detectedEnvironments: string[];
} {
  const providesMatch = /\\ProvidesPackage\{([^}]+)\}/.exec(content);
  const providesPackage = providesMatch ? providesMatch[1].trim() : filename.replace(/\.sty$/i, '');

  const cmdSet = new Set<string>();
  const cmdRegex = /\\(?:newcommand|renewcommand|providecommand|NewDocumentCommand|DeclareRobustCommand)\*?\{?\\([a-zA-Z@]+)\}?/g;
  for (const m of content.matchAll(cmdRegex)) {
    if (!m[1].includes('@')) cmdSet.add('\\' + m[1]);
  }
  const defRegex = /\\def\\([a-zA-Z]+)\b/g;
  for (const m of content.matchAll(defRegex)) {
    cmdSet.add('\\' + m[1]);
  }

  const envSet = new Set<string>();
  const envRegex = /\\(?:newenvironment|renewenvironment|NewDocumentEnvironment)\*?\{([^}]+)\}/g;
  for (const m of content.matchAll(envRegex)) {
    envSet.add(m[1].trim());
  }

  return {
    providesPackage,
    detectedCommands: Array.from(cmdSet).sort(),
    detectedEnvironments: Array.from(envSet).sort(),
  };
}

function openTexmfDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(TEXMF_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(TEXMF_STORE_NAME)) {
        db.createObjectStore(TEXMF_STORE_NAME, {keyPath: 'filename'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

export async function saveUploadedTexmfPackage(filename: string, content: string): Promise<LoadedTexmfPackage> {
  const cleanName = filename.split(/[\\/]/).pop() || filename;
  const db = await openTexmfDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(TEXMF_STORE_NAME, 'readwrite');
      tx.objectStore(TEXMF_STORE_NAME).put({filename: cleanName, content});
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  }

  const meta = inspectStyleMetadata(cleanName, content);
  return {
    filename: cleanName,
    content,
    source: 'user-upload',
    sizeBytes: new TextEncoder().encode(content).byteLength,
    ...meta,
  };
}

export async function removeUploadedTexmfPackage(filename: string): Promise<void> {
  const db = await openTexmfDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(TEXMF_STORE_NAME, 'readwrite');
    tx.objectStore(TEXMF_STORE_NAME).delete(filename);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}

async function readUploadedTexmfPackages(): Promise<LoadedTexmfPackage[]> {
  const db = await openTexmfDb();
  if (!db) return [];
  const rows = await new Promise<Array<{filename: string; content: string}>>((resolve) => {
    const tx = db.transaction(TEXMF_STORE_NAME, 'readonly');
    const req = tx.objectStore(TEXMF_STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as Array<{filename: string; content: string}>) || []);
    req.onerror = () => resolve([]);
  });
  db.close();

  return rows.map((row) => {
    const meta = inspectStyleMetadata(row.filename, row.content);
    return {
      filename: row.filename,
      content: row.content,
      source: 'user-upload',
      sizeBytes: new TextEncoder().encode(row.content).byteLength,
      ...meta,
    };
  });
}

/**
 * Tự động nạp các gói mở rộng trong public/texmf/ (như ex_test.sty)
 * kết hợp với các tệp gói người dùng nạp bổ sung trong trình duyệt.
 */
export async function loadLocalTexmfPackages(): Promise<LoadedTexmfPackage[]> {
  const results = new Map<string, LoadedTexmfPackage>();

  // 1. Đọc danh sách gói từ /texmf/manifest.json
  let filenames: string[] = ['ex_test.sty'];
  try {
    const manifestRes = await fetch('/texmf/manifest.json', {cache: 'no-cache'});
    if (manifestRes.ok) {
      const contentType = manifestRes.headers.get('content-type') || '';
      if (contentType.includes('json')) {
        const data = (await manifestRes.json()) as {files?: string[]};
        if (Array.isArray(data.files) && data.files.length > 0) {
          filenames = data.files;
        }
      }
    }
  } catch {
    // Dùng danh sách mặc định ['ex_test.sty']
  }

  // 2. Tải từng tệp từ /texmf/<filename>, loại bỏ HTML fallback của SPA
  await Promise.all(
    filenames.map(async (filename) => {
      try {
        const res = await fetch(`/texmf/${encodeURIComponent(filename)}`, {cache: 'no-cache'});
        if (!res.ok) return;
        const text = await res.text();
        if (!text.trim() || isHtmlFallback(text)) return;
        const meta = inspectStyleMetadata(filename, text);
        results.set(filename, {
          filename,
          content: text,
          source: 'public-texmf',
          sizeBytes: new TextEncoder().encode(text).byteLength,
          ...meta,
        });
      } catch {
        // Bỏ qua nếu tệp chưa được chép vào public/texmf/
      }
    })
  );

  // 3. Gộp các gói người dùng tải lên tạm thời (chỉ dùng khi chưa có tệp cùng tên trong public/texmf/)
  const uploaded = await readUploadedTexmfPackages();
  for (const pkg of uploaded) {
    if (!results.has(pkg.filename)) {
      results.set(pkg.filename, pkg);
    }
  }

  return Array.from(results.values());
}

/**
 * Chuyển danh sách gói texmf cục bộ thành CompilerFile để gắn trực tiếp vào hệ tệp ảo BusyTeX.
 * Việc gắn các tệp .sty trực tiếp giúp BusytexDataPackageResolver nhận diện gói là "local",
 * không bị hiểu nhầm là gói thiếu và không phải tải thêm dữ liệu không cần thiết.
 */
export function texmfPackagesToCompilerFiles(packages: LoadedTexmfPackage[]): CompilerFile[] {
  return packages.map((pkg) => ({
    path: pkg.filename,
    content: pkg.content,
  }));
}
