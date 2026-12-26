let cachedNdhtexSty: string | null = null;
const cachedMainTemplates = new Map<string, string>();

/**
 * Tải một bản duy nhất của `public/templates/ndhtex.sty` để chép vào dự án khi tạo mới
 * hoặc khi bật tuỳ biến giao diện trên dự án chưa có gói này.
 */
export async function loadNdhtexStyContent(): Promise<string> {
  if (cachedNdhtexSty !== null) return cachedNdhtexSty;
  const res = await fetch('/templates/ndhtex.sty', {cache: 'no-store'});
  if (!res.ok) {
    throw new Error(`Không tải được public/templates/ndhtex.sty (HTTP ${res.status}).`);
  }
  const text = await res.text();
  if (!text.includes('\\ProvidesPackage{ndhtex}')) {
    throw new Error('Nội dung ndhtex.sty không hợp lệ.');
  }
  cachedNdhtexSty = text;
  return text;
}

/**
 * Tải tệp đề thi mẫu gốc từ `public/templates/main-*.tex`.
 */
export async function loadRawMainTemplate(url: string): Promise<string | null> {
  if (cachedMainTemplates.has(url)) {
    return cachedMainTemplates.get(url) ?? null;
  }
  try {
    const res = await fetch(url, {cache: 'no-store'});
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.includes('\\begin{document}')) return null;
    cachedMainTemplates.set(url, text);
    return text;
  } catch {
    return null;
  }
}
