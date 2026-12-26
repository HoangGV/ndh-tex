export const APP_VERSION = '1.0.0';

export interface ChangelogRelease {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export interface ChangelogDocument {
  app: string;
  currentVersion: string;
  releaseDate: string;
  releases: ChangelogRelease[];
}

/**
 * So sánh hai chuỗi phiên bản dạng x.y.z; trả về true nếu remote > local.
 */
export function isNewerVersion(remote: string, local: string): boolean {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const r = parse(remote);
  const l = parse(local);
  const maxLen = Math.max(r.length, l.length);
  for (let i = 0; i < maxLen; i++) {
    const rv = r[i] ?? 0;
    const lv = l[i] ?? 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}
