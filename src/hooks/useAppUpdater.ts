import {useCallback, useEffect, useState} from 'react';
import {
  APK_DOWNLOAD_URL,
  APP_VERSION,
  LATEST_RELEASE_API,
  RELEASE_PAGE_URL,
  compareVersions,
  normalizeVersionTag,
} from '../config/appRelease';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'offline'
  | 'error';

export interface AppUpdateState {
  status: UpdateStatus;
  latestVersion: string | null;
  downloadUrl: string;
  releaseUrl: string;
  errorMessage: string | null;
}

interface CachedCheck {
  checkedAt: number;
  latestVersion: string;
  downloadUrl: string;
  releaseUrl: string;
}

const SESSION_CACHE_KEY = 'chakhata_release_check_v1';
const CACHE_TTL_MS = 15 * 60 * 1000;

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleasePayload {
  tag_name?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export function useAppUpdater() {
  const [state, setState] = useState<AppUpdateState>({
    status: 'idle',
    latestVersion: null,
    downloadUrl: APK_DOWNLOAD_URL,
    releaseUrl: RELEASE_PAGE_URL,
    errorMessage: null,
  });

  const applyReleaseResult = useCallback(
    (latestVersion: string, downloadUrl: string, releaseUrl: string) => {
      const hasNewer = compareVersions(latestVersion, APP_VERSION) > 0;
      setState({
        status: hasNewer ? 'update-available' : 'up-to-date',
        latestVersion,
        downloadUrl: downloadUrl || APK_DOWNLOAD_URL,
        releaseUrl: releaseUrl || RELEASE_PAGE_URL,
        errorMessage: null,
      });
    },
    [],
  );

  const checkForUpdates = useCallback(
    async (options?: {force?: boolean; silent?: boolean}) => {
      const force = Boolean(options?.force);
      const silent = Boolean(options?.silent);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!silent) {
          setState((prev) => ({
            ...prev,
            status: 'offline',
            errorMessage: 'Offline — connect to internet to check GitHub Releases.',
          }));
        }
        return;
      }

      if (!force && typeof window !== 'undefined') {
        try {
          const cachedRaw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw) as CachedCheck;
            if (
              cached.latestVersion &&
              Date.now() - cached.checkedAt < CACHE_TTL_MS
            ) {
              applyReleaseResult(
                cached.latestVersion,
                cached.downloadUrl,
                cached.releaseUrl,
              );
              return;
            }
          }
        } catch {
          // Ignore invalid cache
        }
      }

      if (!silent) {
        setState((prev) => ({
          ...prev,
          status: 'checking',
          errorMessage: null,
        }));
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);

      try {
        const res = await fetch(LATEST_RELEASE_API, {
          headers: {Accept: 'application/vnd.github+json'},
          cache: 'no-store',
          signal: controller.signal,
        });

        if (!res.ok) {
          if (silent) return;
          if (res.status === 404) {
            setState((prev) => ({
              ...prev,
              status: 'error',
              errorMessage: 'No GitHub Release published yet. Push a v3.1.0 tag to publish.',
            }));
            return;
          }
          if (res.status === 403 || res.status === 429) {
            setState((prev) => ({
              ...prev,
              status: 'error',
              errorMessage: 'GitHub API rate limit reached. Try again later.',
            }));
            return;
          }
          setState((prev) => ({
            ...prev,
            status: 'error',
            errorMessage: `Update check failed (HTTP ${res.status}).`,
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
              errorMessage: 'Latest release tag missing in GitHub response.',
            }));
          }
          return;
        }

        const normalized = normalizeVersionTag(rawTag);
        const apkAsset = data.assets?.find(
          (asset) =>
            typeof asset.name === 'string' &&
            asset.name.toLowerCase().endsWith('.apk') &&
            typeof asset.browser_download_url === 'string',
        );
        const resolvedDownload = apkAsset?.browser_download_url || APK_DOWNLOAD_URL;
        const resolvedRelease = data.html_url || RELEASE_PAGE_URL;

        try {
          window.sessionStorage.setItem(
            SESSION_CACHE_KEY,
            JSON.stringify({
              checkedAt: Date.now(),
              latestVersion: normalized,
              downloadUrl: resolvedDownload,
              releaseUrl: resolvedRelease,
            } satisfies CachedCheck),
          );
        } catch {
          // Ignore storage errors
        }

        applyReleaseResult(normalized, resolvedDownload, resolvedRelease);
      } catch {
        if (!silent) {
          setState((prev) => ({
            ...prev,
            status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error',
            errorMessage:
              typeof navigator !== 'undefined' && !navigator.onLine
                ? 'Offline — connect to internet to check GitHub Releases.'
                : 'Could not reach GitHub Releases right now.',
          }));
        }
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [applyReleaseResult],
  );

  useEffect(() => {
    void checkForUpdates({silent: true});
  }, [checkForUpdates]);

  return {
    updateState: state,
    checkForUpdates: () => checkForUpdates({force: true, silent: false}),
  };
}
