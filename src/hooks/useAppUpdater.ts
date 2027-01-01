import {useCallback, useEffect, useState} from 'react';
import {
  APP_VERSION,
  LATEST_RELEASE_API,
  RELEASE_PAGE_URL,
  ReleaseAssetSummary,
  buildVersionedApkName,
  buildVersionedApkUrl,
  compareVersions,
  extractTagFromReleasesHtml,
  extractTagFromReleasesUrl,
  findVersionedApkAsset,
  normalizeVersionTag,
} from '../config/appRelease';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'rate-limited'
  | 'offline'
  | 'error';

export interface AppUpdateState {
  status: UpdateStatus;
  latestVersion: string | null;
  latestTag: string | null;
  latestAssetName: string | null;
  downloadUrl: string;
  releaseUrl: string;
  lastCheckedAt: number | null;
  fromCache: boolean;
  errorMessage: string | null;
}

export interface CheckForUpdatesOptions {
  silent?: boolean;
  force?: boolean;
}

interface CachedCheck {
  appVersion?: string;
  checkedAt: number;
  latestVersion: string;
  latestTag: string;
  latestAssetName: string | null;
  downloadUrl: string;
  releaseUrl: string;
}

const RELEASE_CACHE_KEY = 'chakhata_release_check_v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours (for silent background checks only)
const REQUEST_TIMEOUT_MS = 10000; // ~10s timeout for live checks

interface GitHubReleasePayload {
  tag_name?: string;
  html_url?: string;
  assets?: ReleaseAssetSummary[];
}

function readCachedReleaseCheck(): CachedCheck | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(RELEASE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedCheck;
    if (
      !parsed ||
      typeof parsed.latestVersion !== 'string' ||
      typeof parsed.checkedAt !== 'number'
    ) {
      return null;
    }
    if (parsed.appVersion && parsed.appVersion !== APP_VERSION) {
      return null;
    }
    if (Date.now() - parsed.checkedAt >= CACHE_TTL_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedReleaseCheck(entry: CachedCheck): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      RELEASE_CACHE_KEY,
      JSON.stringify({...entry, appVersion: APP_VERSION}),
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function useAppUpdater() {
  const [state, setState] = useState<AppUpdateState>({
    status: 'idle',
    latestVersion: null,
    latestTag: null,
    latestAssetName: null,
    downloadUrl: RELEASE_PAGE_URL,
    releaseUrl: RELEASE_PAGE_URL,
    lastCheckedAt: null,
    fromCache: false,
    errorMessage: null,
  });

  const applyReleaseResult = useCallback(
    (
      latestVersion: string,
      latestTag: string,
      latestAssetName: string | null,
      downloadUrl: string,
      releaseUrl: string,
      checkedAt: number,
      fromCache: boolean,
    ) => {
      const hasNewer = compareVersions(latestVersion, APP_VERSION) > 0;
      setState({
        status: hasNewer ? 'update-available' : 'up-to-date',
        latestVersion,
        latestTag,
        latestAssetName,
        downloadUrl: downloadUrl || releaseUrl || RELEASE_PAGE_URL,
        releaseUrl: releaseUrl || RELEASE_PAGE_URL,
        lastCheckedAt: checkedAt,
        fromCache,
        errorMessage: null,
      });
    },
    [],
  );

  const tryPublicRedirectFallback = useCallback(
    async (signal: AbortSignal): Promise<CachedCheck | null> => {
      try {
        const res = await fetch(RELEASE_PAGE_URL, {
          redirect: 'follow',
          cache: 'no-store',
          signal,
        });
        let tag = extractTagFromReleasesUrl(res.url);
        if (!tag && res.ok) {
          const html = await res.text();
          tag = extractTagFromReleasesHtml(html);
        }
        if (!tag) return null;

        const normalized = normalizeVersionTag(tag);
        const assetName = buildVersionedApkName(normalized);
        const cleanTag = tag.startsWith('v') ? tag : `v${normalized}`;
        return {
          appVersion: APP_VERSION,
          checkedAt: Date.now(),
          latestVersion: normalized,
          latestTag: cleanTag,
          latestAssetName: assetName,
          downloadUrl: buildVersionedApkUrl(cleanTag, assetName),
          releaseUrl: `${RELEASE_PAGE_URL.replace(/\/latest$/, '')}/tag/${cleanTag}`,
        };
      } catch {
        return null;
      }
    },
    [],
  );

  const checkForUpdates = useCallback(
    async (options?: CheckForUpdatesOptions) => {
      const silent = Boolean(options?.silent);
      const force = Boolean(options?.force);

      // 6-hour cache applies ONLY to silent background checks on app open;
      // manual "Check for Updates" taps pass { force: true } and always fetch live.
      if (!force) {
        const cached = readCachedReleaseCheck();
        if (cached) {
          applyReleaseResult(
            cached.latestVersion,
            cached.latestTag || `v${cached.latestVersion}`,
            cached.latestAssetName ?? null,
            cached.downloadUrl,
            cached.releaseUrl,
            cached.checkedAt,
            true,
          );
          return;
        }
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!silent) {
          setState((prev) => ({
            ...prev,
            status: 'offline',
            lastCheckedAt: null,
            fromCache: false,
            errorMessage: "Couldn't check right now (offline or rate limit). Try again.",
          }));
        }
        return;
      }

      if (!silent) {
        setState((prev) => ({
          ...prev,
          status: 'checking',
          fromCache: false,
          errorMessage: null,
        }));
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        // Use no-store with zero custom headers so Android WebView skips HTTP cache
        // and never triggers unnecessary CORS preflight.
        const res = await fetch(LATEST_RELEASE_API, {
          cache: 'no-store',
          signal: controller.signal,
        });

        if (!res.ok) {
          if (res.status === 403 || res.status === 429) {
            const fallbackResult = await tryPublicRedirectFallback(controller.signal);
            if (fallbackResult) {
              writeCachedReleaseCheck(fallbackResult);
              applyReleaseResult(
                fallbackResult.latestVersion,
                fallbackResult.latestTag,
                fallbackResult.latestAssetName,
                fallbackResult.downloadUrl,
                fallbackResult.releaseUrl,
                fallbackResult.checkedAt,
                false,
              );
              return;
            }
            if (!silent) {
              setState((prev) => ({
                ...prev,
                status: 'rate-limited',
                downloadUrl: RELEASE_PAGE_URL,
                releaseUrl: RELEASE_PAGE_URL,
                lastCheckedAt: null,
                fromCache: false,
                errorMessage:
                  "Couldn't check right now (GitHub rate limit). Open Releases below or try again.",
              }));
            }
            return;
          }

          if (silent) return;
          if (res.status === 404) {
            setState((prev) => ({
              ...prev,
              status: 'error',
              lastCheckedAt: null,
              fromCache: false,
              errorMessage: `No GitHub Release published yet. Push v${APP_VERSION} to publish.`,
            }));
            return;
          }
          setState((prev) => ({
            ...prev,
            status: 'error',
            lastCheckedAt: null,
            fromCache: false,
            errorMessage: `Couldn't check right now (HTTP ${res.status}). Try again.`,
          }));
          return;
        }

        const data = (await res.json()) as GitHubReleasePayload;
        const rawTag = data.tag_name;
        if (!rawTag) {
          if (!silent) {
            setState((prev) => ({
              ...prev,
              status: 'error',
              lastCheckedAt: null,
              fromCache: false,
              errorMessage: "Couldn't read latest release tag from GitHub. Try again.",
            }));
          }
          return;
        }

        const normalized = normalizeVersionTag(rawTag);
        const resolvedRelease = data.html_url || RELEASE_PAGE_URL;
        const resolvedAsset = findVersionedApkAsset(data.assets);
        const resolvedDownload = resolvedAsset?.url || resolvedRelease;
        const resolvedAssetName = resolvedAsset?.name ?? null;
        const checkedAt = Date.now();

        writeCachedReleaseCheck({
          appVersion: APP_VERSION,
          checkedAt,
          latestVersion: normalized,
          latestTag: rawTag.trim(),
          latestAssetName: resolvedAssetName,
          downloadUrl: resolvedDownload,
          releaseUrl: resolvedRelease,
        });

        applyReleaseResult(
          normalized,
          rawTag.trim(),
          resolvedAssetName,
          resolvedDownload,
          resolvedRelease,
          checkedAt,
          false,
        );
      } catch {
        if (!silent) {
          const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
          setState((prev) => ({
            ...prev,
            status: isOffline ? 'offline' : 'error',
            lastCheckedAt: null,
            fromCache: false,
            errorMessage: "Couldn't check right now (offline or rate limit). Try again.",
          }));
        }
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [applyReleaseResult, tryPublicRedirectFallback],
  );

  useEffect(() => {
    void checkForUpdates({silent: true, force: false});
  }, [checkForUpdates]);

  return {
    updateState: state,
    checkForUpdates: (options?: CheckForUpdatesOptions) => checkForUpdates(options),
  };
}
