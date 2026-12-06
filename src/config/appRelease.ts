export const APP_VERSION = '3.1.0';
export const GITHUB_OWNER = 'technophobebd-lab';
export const GITHUB_REPO = 'Cha-khata';

export const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
export const APK_DOWNLOAD_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest/download/ChaKhata.apk`;
export const RELEASE_PAGE_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

export function normalizeVersionTag(tag: string): string {
  return tag.trim().replace(/^v/i, '').split('-')[0] || '0.0.0';
}

export function compareVersions(latestTag: string, currentVersion: string = APP_VERSION): number {
  const a = normalizeVersionTag(latestTag)
    .split('.')
    .map((part) => parseInt(part.replace(/\D+/g, ''), 10) || 0);
  const b = normalizeVersionTag(currentVersion)
    .split('.')
    .map((part) => parseInt(part.replace(/\D+/g, ''), 10) || 0);

  const length = Math.max(a.length, b.length, 3);
  for (let i = 0; i < length; i += 1) {
    const left = a[i] ?? 0;
    const right = b[i] ?? 0;
    if (left > right) return 1;
    if (left < right) return -1;
  }
  return 0;
}
