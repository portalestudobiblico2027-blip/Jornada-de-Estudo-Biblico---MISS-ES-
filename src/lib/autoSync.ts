const RELOAD_KEY_PREFIX = 'jeb2027_reloaded_';
const CACHE_BUST_PARAM = '_r';
const CHECK_THROTTLE_MS = 30_000;

interface VersionManifest {
  buildId?: string;
  builtAt?: string;
}

let lastCheckTimestamp = 0;

/**
 * Removes the temporary cache-bust query parameter from the address bar
 * once the freshly updated build finishes booting.
 */
function stripCacheBustParam(): void {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(CACHE_BUST_PARAM)) return;
    url.searchParams.delete(CACHE_BUST_PARAM);
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Ignore history API restrictions
  }
}

/**
 * Clears any stale Service Worker registrations or Cache API buckets
 * that might pin old bundles across Firefox, Chrome, Brave, Edge, Opera GX, or Safari.
 */
async function clearStaleBrowserCaches(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
  } catch {
    // Ignore unsupported or restricted contexts
  }
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore unsupported or restricted contexts
  }
}

async function checkForNewBuild(force = false): Promise<void> {
  if (!import.meta.env.PROD) return;
  if (typeof __APP_BUILD_ID__ !== 'string' || !__APP_BUILD_ID__ || __APP_BUILD_ID__ === 'dev') {
    return;
  }
  if (window.__JEB_HAS_UNSAVED_CHANGES__) return;

  const now = Date.now();
  if (!force && now - lastCheckTimestamp < CHECK_THROTTLE_MS) return;
  lastCheckTimestamp = now;

  try {
    const versionUrl = `${import.meta.env.BASE_URL}version.json?t=${now}`;
    const res = await fetch(versionUrl, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return;
    const data = (await res.json()) as VersionManifest;
    const remoteBuildId = typeof data.buildId === 'string' ? data.buildId.trim() : '';
    if (!remoteBuildId || remoteBuildId === __APP_BUILD_ID__) return;

    const guardKey = `${RELOAD_KEY_PREFIX}${remoteBuildId}`;
    if (sessionStorage.getItem(guardKey) === '1') return;
    sessionStorage.setItem(guardKey, '1');

    await clearStaleBrowserCaches();

    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set(CACHE_BUST_PARAM, remoteBuildId);
    window.location.replace(nextUrl.toString());
  } catch {
    // Ignore offline or transient network failures silently
  }
}

/**
 * Starts automatic real-time update detection against dist/version.json.
 * Forces a single safe cache-bypassing reload whenever a newer GitHub Pages deploy is detected,
 * without touching layout, data, images, or unsaved administrator edits.
 */
export function startLiveUpdateWatcher(): () => void {
  stripCacheBustParam();
  if (!import.meta.env.PROD) {
    return () => undefined;
  }

  void clearStaleBrowserCaches();
  void checkForNewBuild(true);

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      void checkForNewBuild(false);
    }
  };
  const onFocus = () => {
    void checkForNewBuild(false);
  };
  const onPageShow = (event: PageTransitionEvent) => {
    // Handle Safari / Firefox back-forward cache (bfcache) restores
    if (event.persisted) {
      void checkForNewBuild(true);
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pageshow', onPageShow);

  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pageshow', onPageShow);
  };
}
