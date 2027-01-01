export const APP_VERSION = '3.4.1';
export const GITHUB_OWNER = 'technophobebd-lab';
export const GITHUB_REPO = 'Cha-khata';

export const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
export const RELEASE_PAGE_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

export interface ReleaseAssetSummary {
  name?: string;
  browser_download_url?: string;
}

export function normalizeVersionTag(tag: string): string {
  return tag.trim().replace(/^v/i, '').split('-')[0] || '0.0.0';
}

export function buildVersionedApkName(version: string = APP_VERSION): string {
  return `ChaKhata-v${normalizeVersionTag(version)}.apk`;
}

export function buildVersionedApkUrl(tagName: string, assetName?: string): string {
  const cleanTag = tagName.trim().startsWith('v')
    ? tagName.trim()
    : `v${normalizeVersionTag(tagName)}`;
  const file = assetName && assetName.trim() ? assetName.trim() : buildVersionedApkName(cleanTag);
  return `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/download/${cleanTag}/${file}`;
}

export function findVersionedApkAsset(
  assets?: ReleaseAssetSummary[],
): {name: string; url: string} | null {
  if (!Array.isArray(assets) || assets.length === 0) return null;

  const versionedMatch = assets.find(
    (asset) =>
      typeof asset.name === 'string' &&
      /^ChaKhata-v.*\.apk$/i.test(asset.name.trim()) &&
      typeof asset.browser_download_url === 'string' &&
      asset.browser_download_url.length > 0,
  );
  if (versionedMatch?.name && versionedMatch?.browser_download_url) {
    return {name: versionedMatch.name.trim(), url: versionedMatch.browser_download_url};
  }

  const anyApkMatch = assets.find(
    (asset) =>
      typeof asset.name === 'string' &&
      asset.name.trim().toLowerCase().endsWith('.apk') &&
      typeof asset.browser_download_url === 'string' &&
      asset.browser_download_url.length > 0,
  );
  if (anyApkMatch?.name && anyApkMatch?.browser_download_url) {
    return {name: anyApkMatch.name.trim(), url: anyApkMatch.browser_download_url};
  }
  return null;
}

export function findVersionedApkAssetUrl(assets?: ReleaseAssetSummary[]): string | null {
  return findVersionedApkAsset(assets)?.url ?? null;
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

export function extractTagFromReleasesUrl(resolvedUrl?: string | null): string | null {
  if (!resolvedUrl) return null;
  const match = resolvedUrl.match(/\/releases\/tag\/([^/?#]+)/i);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return match[1].trim() || null;
  }
}

export function extractTagFromReleasesHtml(html?: string | null): string | null {
  if (!html) return null;
  const match = html.match(/\/technophobebd-lab\/Cha-khata\/releases\/tag\/(v?\d+\.\d+\.\d+[^"'\s<#?]*)/i);
  return match?.[1]?.trim() || null;
}
