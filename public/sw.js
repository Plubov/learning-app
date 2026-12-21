/*
 * The website's service worker: a script the browser keeps and runs beside
 * the page, which can answer the page's requests from its own storage. It
 * lets the app open and run without a connection (the flashcards then use
 * the cards kept on the phone, see src/lib/card-cache.ts).
 *
 * - The page itself (index.html, for every address of the app) comes from
 *   the network first, so a new version is always picked up; only when
 *   there is no answer within a few seconds does the stored copy open.
 * - The program files (/_expo/static/...) and pictures, fonts and sounds
 *   (/assets/...) have their content's hash in their names, so a stored
 *   copy is never out of date: they come from storage first. The icons and
 *   manifest.json have none: network first, stored copy offline.
 * - Whenever a new version of the page arrives, every program file it
 *   needs is stored at once, also those of screens not opened yet (each
 *   bundle names the files it loads later; they are followed).
 * - Only this site's own files. Requests to the database and the AI
 *   function are never touched.
 *
 * Plain JavaScript, not part of the app bundle: public/ is copied to the
 * site's root as it is. Registered from public/index.html (not on the
 * development server).
 */

const CACHE = 'app-files';
const PAGE = '/';
/** How long the page may take from the network before the stored copy opens. */
const PAGE_TIMEOUT_MS = 4000;
/** Files referenced in the page and in bundles. */
const FILE_PATTERN = /\/?(?:_expo\/static|assets)\/[^"'\s)\\]+?\.(?:js|css|ttf|otf|woff2?|png|jpg|svg|wav|mp3|m4a|ogg)/g;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(storeVersion());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // the database, the AI function, fonts from elsewhere

  if (request.mode === 'navigate') {
    event.respondWith(openPage(event));
    return;
  }
  if (url.pathname.startsWith('/_expo/static/') || url.pathname.startsWith('/assets/')) {
    event.respondWith(storedFirst(request));
  } else if (isIcon(url.pathname)) {
    // No version in their names: the network first, so a new icon arrives.
    event.respondWith(networkFirst(request));
  }
});

function isIcon(path) {
  return /^\/(favicon\.ico|icon-\d+\.png|apple-touch-icon\.png|manifest\.json)$/.test(path);
}

/** The page from the network (and stored), or the stored page when there is no answer in time. */
async function openPage(event) {
  const cache = await caches.open(CACHE);
  try {
    const response = await withTimeout(fetch(event.request), PAGE_TIMEOUT_MS);
    if (response.ok) {
      const html = await response.clone().text();
      const stored = await cache.match(PAGE);
      const storedHtml = stored ? await stored.text() : '';
      await cache.put(PAGE, response.clone());
      // A new version: store all its files in the background.
      if (html !== storedHtml) event.waitUntil(storeFiles(html));
    }
    return response;
  } catch {
    const stored = await cache.match(PAGE);
    if (stored) return stored;
    return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

/** A file from storage, or from the network (then stored). */
async function storedFirst(request) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(request, { ignoreSearch: true });
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

/** A file from the network (and stored), or the stored copy without a connection. */
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await withTimeout(fetch(request), PAGE_TIMEOUT_MS);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const stored = await cache.match(request, { ignoreSearch: true });
    if (stored) return stored;
    throw new Error('offline');
  }
}

/** Stores the current page and every file it needs. */
async function storeVersion() {
  try {
    const response = await fetch(PAGE, { cache: 'no-store' });
    if (!response.ok) return;
    const cache = await caches.open(CACHE);
    const html = await response.clone().text();
    await cache.put(PAGE, response);
    await storeFiles(html);
  } catch {
    // Offline while installing: the files are stored as they are used.
  }
}

/**
 * Stores every file the page refers to, and the files those refer to (a
 * bundle names the bundles of other screens), then removes stored files of
 * older versions that no longer appear.
 */
async function storeFiles(html) {
  const cache = await caches.open(CACHE);
  const needed = new Set();
  const waiting = filesIn(html);
  while (waiting.length > 0) {
    const path = waiting.shift();
    if (needed.has(path)) continue;
    needed.add(path);
    try {
      let response = await cache.match(path);
      if (!response) {
        response = await fetch(path);
        if (!response.ok) continue;
        await cache.put(path, response.clone());
      }
      if (path.endsWith('.js')) waiting.push(...filesIn(await response.text()));
    } catch {
      return; // the connection went: the rest is stored when used, and nothing is removed
    }
  }
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    const versioned = path.startsWith('/_expo/static/') || path.startsWith('/assets/');
    if (versioned && !needed.has(path)) await cache.delete(request);
  }
}

function filesIn(text) {
  const found = text.match(FILE_PATTERN) || [];
  return [...new Set(found.map((path) => (path.startsWith('/') ? path : `/${path}`)))];
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
