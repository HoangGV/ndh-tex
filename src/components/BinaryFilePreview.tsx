import {useEffect, useMemo} from 'react';
import type {ProjectFileRecord} from '../storage/types';

interface BinaryFilePreviewProps {
  file: ProjectFileRecord;
}

function guessMimeType(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return 'application/octet-stream';
}

export function BinaryFilePreview({file}: BinaryFilePreviewProps) {
  const mime = guessMimeType(file.path);
  const isImage = mime.startsWith('image/');

  const objectUrl = useMemo(() => {
    if (!file.binary || file.binary.byteLength === 0) return null;
    const copy = new Uint8Array(file.binary.byteLength);
    copy.set(file.binary);
    return URL.createObjectURL(new Blob([copy], {type: mime}));
  }, [file.binary, mime]);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const sizeKb = file.binary ? (file.binary.byteLength / 1024).toFixed(1) : '0';

  return (
    <div className="flex h-full flex-col items-center justify-center overflow-auto bg-zinc-50 p-6 text-center dark:bg-zinc-900/60">
      {isImage && objectUrl ? (
        <div className="max-w-full space-y-3">
          <img
            src={objectUrl}
            alt={file.path}
            className="max-h-[65vh] max-w-full rounded border border-zinc-200 bg-white object-contain p-2 shadow-xs dark:border-zinc-700"
          />
          <p className="font-mono text-xs text-zinc-600 dark:text-zinc-400">
            {file.path} · {sizeKb} KB
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-medium text-zinc-800 dark:text-zinc-200">
            {file.path}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Tệp nhị phân ({sizeKb} KB) — không chỉnh sửa trực tiếp dưới dạng văn bản.
          </p>
        </div>
      )}
    </div>
  );
}
