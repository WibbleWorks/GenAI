// tests/offline.mjs — PWA offline reload smoke (PLAN 2026-12 C4).
//
// Boots the course in Chromium, waits for the service worker to precache the
// app shell, warms the Pyodide lab online (so its runtime + packages enter the
// versioned runtime cache), then kills the network and reloads:
//   - app shell + lesson JSON must render (courseData overlay incl. pilot)
//   - the Pyodide lab must still execute real Python from cache
//   - the offline indicator must switch to "Offline mode"
//
// Run locally:
//   python3 -m http.server 8765 &
//   node tests/offline.mjs
//
// CI: invoked from .github/workflows/ci.yml (job: smoke, after tests/smoke.mjs).

import { chromium } from 'playwright';

const BASE_URL = process.env.SMOKE_URL || 'http://localhost:8765/index.html';
let failures = 0;
function ok(msg) { console.log('  ok:  ' + msg); }
function fail(msg) { console.error('  FAIL: ' + msg); failures++; }

console.log('\n[offline] Booting Chromium...');
const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(e.message));

page.setDefaultTimeout(180000);
await page.goto(BASE_URL, { waitUntil: 'load' });

// 1. Service worker registers + activates (cache.addAll(SHELL) finishes before `ready`).
const ready = await page.evaluate(async () => {
    if (!window.PWA || !window.PWA.register) return false;
    try { return await window.PWA.register(); } catch (e) { return false; }
});
if (ready) ok('service worker registered and active');
else fail('service worker registration failed');

// 2. Ensure the page is controlled (clients.claim on activate may need a tick).
if (!(await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller)))) {
    await page.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 15000 }).catch(() => {});
}
if (await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller))) ok('page controlled by service worker');
else fail('page is not controlled by the service worker');

// 3. Warm Pyodide online (fetches runtime + numpy/pandas/sklearn/scipy -> SW cache).
let warm;
const withTimeout = (p, ms, label) => {
    let timer;
    return Promise.race([
        p,
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label + ' timed out after ' + ms + 'ms')), ms); }),
    ]).finally(() => clearTimeout(timer));
};
try {
    warm = await withTimeout(page.evaluate(async () => {
        const code = 'import numpy as np\nimport sklearn\nprint("WARM_" + str(int(np.prod([6, 7]))))';
        const out = await window.aiLab.runCode(code);
        return { mode: out.mode, output: out.output };
    }), 240000, 'Pyodide warmup');
} catch (e) {
    warm = { mode: 'throw', output: String(e.message || e) };
}
if (warm.mode === 'pyodide' && String(warm.output).includes('WARM_42')) {
    ok('online: Pyodide lab executed real Python with numpy + sklearn (runtime + packages fetched)');
} else {
    fail('online Pyodide warmup failed: ' + JSON.stringify(warm).slice(0, 240));
}

// 4. Wait for on-demand cache writes (Pyodide runtime assets) to settle.
await page.waitForFunction(async () => {
    const keys = await caches.keys();
    for (const k of keys) {
        const c = await caches.open(k);
        if ((await c.keys()).length > 30) return true;
    }
    return false;
}, null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1000);
const cacheStats = await page.evaluate(async () => {
    const out = {};
    for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).length;
    return out;
});
console.log('  cache entries:', JSON.stringify(cacheStats));

// 5. Online status indicator says offline-ready.
const onlineStatus = await page.evaluate(() => {
    const el = document.getElementById('offlineStatus');
    return el ? { hidden: el.hidden, text: el.textContent } : null;
});
if (onlineStatus && !onlineStatus.hidden && /Offline ready/i.test(onlineStatus.text)) ok('online: "Offline ready" indicator shown');
else fail('online offline-ready indicator missing: ' + JSON.stringify(onlineStatus));

// 6. Kill the network + fire the offline event; indicator flips.
await context.setOffline(true);
await page.evaluate(() => window.dispatchEvent(new Event('offline')));
const offlineStatus = await page.evaluate(() => {
    const el = document.getElementById('offlineStatus');
    return el ? { hidden: el.hidden, text: el.textContent } : null;
});
if (offlineStatus && !offlineStatus.hidden && /Offline mode/i.test(offlineStatus.text)) ok('offline event: indicator switches to "Offline mode"');
else fail('indicator did not switch on offline event: ' + JSON.stringify(offlineStatus));

// 7. Reload with the network down — app shell + lesson JSON must load from cache.
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.course, null, { timeout: 20000 }).catch(() => {});
let off;
try {
    off = await withTimeout(page.evaluate(async () => {
        if (window.courseDataReady) { try { await window.courseDataReady; } catch (e) { /* inline fallback */ } }
        let total = 0;
        Object.values(COURSE_DATA.levels || {}).forEach(l => { total += Object.keys(l.lessons || {}).length; });
        const pilot = window.course && window.course.findLesson ? window.course.findLesson('ai_introduction') : null;
        const code = 'import numpy as np\nimport sklearn\nprint("OFFLINE_" + str(int(np.prod([6, 7]))))';
        const res = await window.aiLab.runCode(code);
        const el = document.getElementById('offlineStatus');
        return {
            total,
            pilotChars: pilot && pilot.content ? pilot.content.length : 0,
            mode: res.mode,
            output: res.output,
            status: el ? el.textContent : null,
            statusHidden: el ? el.hidden : null,
        };
    }), 240000, 'offline reload evaluate');
} catch (e) {
    off = { error: String(e.message || e) };
}
if (off.total === 30) ok('offline reload: all 30 lessons available');
else fail('offline reload: lessons=' + off.total + ' ' + JSON.stringify(off).slice(0, 200));
if (off.pilotChars > 1000) ok('offline reload: JSON overlay rendered (ai_introduction pilot content)');
else fail('offline reload: pilot lesson content missing (' + off.pilotChars + ' chars)');
if (off.mode === 'pyodide' && String(off.output).includes('OFFLINE_42')) ok('offline reload: Pyodide lab ran from cache (numpy + sklearn imported)');
else fail('offline reload: Pyodide lab failed: ' + JSON.stringify({ mode: off.mode, output: String(off.output || '').slice(0, 180), error: off.error }).slice(0, 260));
if (off.statusHidden === false && /Offline/i.test(off.status || '')) ok('offline reload: indicator shows "Offline mode"');
else fail('offline reload indicator: ' + JSON.stringify({ hidden: off.statusHidden, text: off.status }));

if (pageErrors.length) fail('page errors during offline test: ' + pageErrors.slice(0, 3).join(' | '));
else ok('no page errors');

await browser.close();
console.log('\n----');
if (failures > 0) {
    console.error(`OFFLINE TEST FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('OFFLINE TEST PASSED');
