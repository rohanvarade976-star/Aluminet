import { lazy } from 'react';

// A page chunk that cannot be downloaded (typically after a new deploy removed the old hashed files).
// The message differs per browser: Chrome/Edge, Firefox, Safari, and the CSS companion of a chunk.
const CHUNK_ERROR = /dynamically imported module|importing a module script failed|unable to preload css|loading chunk .* failed|chunkloaderror/i;
export const isChunkLoadError = (error) =>
  !!error && (error.name === 'ChunkLoadError' || CHUNK_ERROR.test(String(error.message || error)));

// One automatic reload per window, so a chunk that is really gone cannot cause a reload loop.
const RELOAD_KEY = 'aluminet:chunk-reload-at';
export const RELOAD_WINDOW_MS = 10_000;

// Returns true if a reload may happen now (and records it). Without working sessionStorage it never reloads:
// we could not tell whether we already tried.
export function claimChunkReload(now = Date.now(), storage) {
  try {
    const store = storage ?? window.sessionStorage;
    const last = Number(store.getItem(RELOAD_KEY));
    if (last && now - last < RELOAD_WINDOW_MS) return false;
    store.setItem(RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

// React.lazy with a preload handle: page.preload() starts downloading the chunk (and is safe to call many times).
// If the chunk fails to load when the page is actually opened, the app reloads once to pick up the new deploy;
// if that does not help, the error reaches the ErrorBoundary, which shows a "Reload" message.
// preload() never reloads: a failed background download is not something the user asked for.
export default function lazyPage(loader) {
  let promise;
  const download = () => (promise ||= loader());
  const load = () => download().catch((error) => {
    promise = undefined; // let a later attempt download again
    if (isChunkLoadError(error) && claimChunkReload()) {
      window.location.reload();
      return new Promise(() => {}); // stay on the loading state until the reload happens
    }
    throw error;
  });
  const Page = lazy(load);
  Page.preload = () => { download().catch(() => { promise = undefined; }); };
  return Page;
}
