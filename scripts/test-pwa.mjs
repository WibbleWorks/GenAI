#!/usr/bin/env node
// Static/unit tests for C4 PWA wiring (plan 2026-12 C4 + D6 groundwork).
// No browser needed — checks the manifest, service-worker shell list, version
// sync, and index.html wiring. The real offline reload test lives in
// tests/offline.mjs (Playwright, run in CI).
//
// Run locally: node scripts/test-pwa.mjs

import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

let failures = 0;
function check(name, cond, detail = '') {
    if (cond) console.log(`  ok:  ${name}`);
    else { console.error(`  FAIL: ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}

// --- version sync ------------------------------------------------------------
console.log('\n[1/5] Version sync (meta.version == PWA/sW/certificate/export)');
const courseDataSrc = read('course-data.js');
const metaVersion = /version:\s*"([\d.]+)"/.exec(courseDataSrc)?.[1];
const PWA = require(join(ROOT, 'pwa.js'));
const Certificate = require(join(ROOT, 'certificate.js'));
const swSrc = read('sw.js');
const cacheVersion = /const CACHE_VERSION = '([^']+)'/.exec(swSrc)?.[1];
check('course-data meta.version looks like semver', !!metaVersion && /^\d+\.\d+\.\d+$/.test(metaVersion), String(metaVersion));
check('PWA.VERSION matches meta.version', PWA.getVersion() === metaVersion, `${PWA.getVersion()} vs ${metaVersion}`);
check('sw.js CACHE_VERSION is genai-v<meta.version>', cacheVersion === `genai-v${metaVersion}`, `${cacheVersion} vs genai-v${metaVersion}`);
check('certificate default version matches meta.version', Certificate.buildModel({ name: 'x' }).version === metaVersion, Certificate.buildModel({ name: 'x' }).version);
check('exportProgress version string matches meta.version', read('main.js').includes(`version: '${metaVersion}'`));
check('PWA.SW_URL is sw.js', PWA.SW_URL === 'sw.js');
check('PWA.register + getState exported', typeof PWA.register === 'function' && typeof PWA.getState === 'function');

// --- manifest ----------------------------------------------------------------
console.log('\n[2/5] Web app manifest');
const manifest = JSON.parse(read('manifest.webmanifest'));
check('name + short_name present', !!manifest.name && !!manifest.short_name);
check('display standalone', manifest.display === 'standalone');
check('start_url + scope relative', manifest.start_url === './index.html' && manifest.scope === './');
check('theme/background colors set', manifest.theme_color === '#0f172a' && manifest.background_color === '#0f172a');
check('icons referenced exist (svg, any + maskable)', Array.isArray(manifest.icons) && manifest.icons.length >= 1
    && manifest.icons.every(i => existsSync(join(ROOT, i.src)))
    && manifest.icons.some(i => i.purpose && i.purpose.includes('maskable')));
check('icon.svg is a valid svg document', /<svg[\s>]/.test(read('icons/icon.svg')) && /<\/svg>/.test(read('icons/icon.svg')));

// --- service worker shell list ----------------------------------------------
console.log('\n[3/5] Service worker precache shell');
const lessonsManifest = JSON.parse(read('lessons/manifest.json'));
const lessonPaths = lessonsManifest.lessons.map(l => l.path);
const shellMatch = /const SHELL = \[\n([\s\S]*?)\n\];/.exec(swSrc);
const shell = shellMatch ? [...shellMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
const requiredShell = [
    'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg',
    'freshness.js', 'usefulness.js', 'certificate.js', 'review-queue.js', 'pwa.js',
    'rubric.js', 'notebook.js', 'provider-toggle.js',
    'ai-animations.js', 'quiz-system.js', 'course-data.js', 'lessons-fallback.js', 'practical-examples.js',
    'loader.js', 'main.js', 'auth.js', 'lessons/manifest.json',
];
check('SHELL includes every app-shell file', requiredShell.every(p => shell.includes(p)), requiredShell.filter(p => !shell.includes(p)).join(','));
check('SHELL includes all 30 lesson JSON files', lessonPaths.length === 30 && lessonPaths.every(p => shell.includes(p)), lessonPaths.filter(p => !shell.includes(p)).join(','));
check('every SHELL entry exists on disk', shell.length > 0 && shell.every(p => existsSync(join(ROOT, p))), shell.filter(p => !existsSync(join(ROOT, p))).join(','));
check('no duplicate SHELL entries', new Set(shell).size === shell.length);

// --- service worker behavior flags ------------------------------------------
console.log('\n[4/5] Service worker strategy flags');
check('install precaches SHELL + skipWaiting', /cache\.addAll\(SHELL\)/.test(swSrc) && /self\.skipWaiting\(\)/.test(swSrc));
check('activate deletes old genai-* caches + clients.claim', /keys\.filter\(k => k\.startsWith\('genai-'\)/.test(swSrc) && /self\.clients\.claim\(\)/.test(swSrc));
check('only GET requests handled; range requests skipped', /req\.method !== 'GET'/.test(swSrc) && /headers\.has\('range'\)/.test(swSrc));
check('navigations are network-first with cached index.html fallback', /req\.mode === 'navigate'/.test(swSrc) && /fetch\(req\)\.then/.test(swSrc) && /\.catch\(\(\) => caches\.match\('index\.html'\)\)/.test(swSrc));
check('same-origin assets are network-first with cache update + fallback', /fetch\(req\)\.then\(async resp =>/.test(swSrc) && /await cache\.put\(req, resp\.clone\(\)\)/.test(swSrc) && /caches\.match\(req\)\.then\(cached => cached \|\| new Response/.test(swSrc));
check('auth-config.json is never cached (no progress/auth data cached)', /auth-config\.json/.test(swSrc) && !/supabase\.co/.test(swSrc));
check('Pyodide CDN host whitelisted for on-demand caching', /cdn\\\.jsdelivr\\\.net\\\/pyodide/.test(swSrc) && /CACHEABLE_CROSS_ORIGIN/.test(swSrc));
check('cross-origin assets cached only after fetch (cache-first once seen)', /caches\.match\(req\)/.test(swSrc) && /\.put\(req, copy\)/.test(swSrc));

// --- index.html wiring --------------------------------------------------------
console.log('\n[5/5] index.html wiring');
const html = read('index.html');
check('manifest link + theme-color + icon', /<link rel="manifest" href="manifest\.webmanifest">/.test(html)
    && /<meta name="theme-color" content="#0f172a">/.test(html) && /<link rel="icon" href="icons\/icon\.svg"/.test(html));
check('pwa.js loaded before main.js', html.indexOf('src="pwa.js"') > 0 && html.indexOf('src="pwa.js"') < html.indexOf('src="main.js"'));
check('review-queue.js loaded before main.js', html.indexOf('src="review-queue.js"') > 0 && html.indexOf('src="review-queue.js"') < html.indexOf('src="main.js"'));
check('offline status indicator in sidebar', /id="offlineStatus"/.test(html) && /class="offline-status"/.test(html));
check('review surface in sidebar + script wired in main.js', /id="reviewSummary"/.test(html) && /id="startReviewBtn"/.test(html) && read('main.js').includes('renderReviewSurface'));
check('P4 scripts loaded before main.js (rubric/notebook/provider/rubric fallback)', ['rubric.js','notebook.js','provider-toggle.js','lessons-fallback.js'].every(f => {
    const i = html.indexOf('src="' + f + '"');
    return i > 0 && i < html.indexOf('src="main.js"');
}));
check('provider selector in sidebar', /id="providerToggle"/.test(html) && /OpenAI-compatible/.test(html) && /Anthropic/.test(html) && /Ollama/.test(html));


console.log('\n----');
if (failures > 0) {
    console.error(`PWA TESTS FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('PWA TESTS PASSED');
