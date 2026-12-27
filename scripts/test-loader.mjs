// scripts/test-loader.mjs
//
// D6 (PLAN 2026-12): JSON-only loader harness. Proves without a browser that:
//   1. overlayJsonLessons inserts every manifest lesson into empty levels
//      (ordered by lesson number) and updates meta.totalLessons
//   2. JSON overrides matching fallback/inline entries field-by-field
//   3. unknown levels/ids (e.g. quantum-course) are ignored, never leaked
//   4. lessons-fallback.js populates the offline fallback with all lessons
//   5. loadAll() reads manifest + all JSON files via the fetch stub
//
// Run: node scripts/test-loader.mjs

import { readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const { overlayJsonLessons, loadAll } = require('../loader.js');

let fail = 0;
const check = (cond, msg) => {
    if (cond) console.log('  ok: ' + msg);
    else { console.error('  FAIL: ' + msg); fail++; }
};

const manifest = JSON.parse(readFileSync(join(ROOT, 'lessons/manifest.json'), 'utf8'));
const jsonLessons = manifest.lessons.map(e => JSON.parse(readFileSync(join(ROOT, e.path), 'utf8')));
const LEVELS = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];
// loadAll first: it records the manifest ids the overlay uses as a whitelist.
const fetchStub = (url) => Promise.resolve(JSON.parse(readFileSync(join(ROOT, url), 'utf8')));
const loaded = await loadAll(fetchStub);

const emptyCourse = () => {
    const levels = {};
    for (const l of LEVELS) levels[l] = { lessons: {} };
    return { meta: { totalLessons: 0 }, levels };
};

// 1. Overlay inserts every manifest lesson into empty levels, ordered by number
const fresh = emptyCourse();
const res = overlayJsonLessons(fresh, jsonLessons);
check(res.applied.length === manifest.lessons.length,
    `all ${manifest.lessons.length} manifest lessons applied (${res.applied.length})`);
check(res.added.length === manifest.lessons.length,
    `all ${manifest.lessons.length} lessons inserted into empty levels (${res.added.length})`);
check(res.missing.length === 0, 'no missing lessons');
check(fresh.meta.totalLessons === manifest.lessons.length, 'meta.totalLessons updated');
let ordered = true;
for (const l of LEVELS) {
    const nums = Object.values(fresh.levels[l].lessons).map(x => x.number);
    for (let i = 1; i < nums.length; i++) if (nums[i] < nums[i - 1]) ordered = false;
}
check(ordered, 'level insertion order is monotonic by lesson number');
const first = jsonLessons[0];
const appliedFirst = fresh.levels[first.level].lessons[first.id];
check(appliedFirst && appliedFirst.content === first.content, 'inserted lesson has full content');

// 2. Override existing fallback entry field-by-field
const withFallback = emptyCourse();
withFallback.levels.beginner.lessons[first.id] = { id: first.id, title: 'stale fallback', content: '' };
const r2 = overlayJsonLessons(withFallback, [first]);
const merged = withFallback.levels.beginner.lessons[first.id];
check(r2.applied.length === 1 && r2.added.length === 0, 'existing fallback id is overridden, not duplicated');
check(merged.title === first.title && merged.content === first.content, 'JSON wins field-by-field over fallback');

// 3. Unknown levels/ids ignored, never leak
const r3 = overlayJsonLessons(emptyCourse(), [
    { id: 'quantum_ai_intersection', level: 'research', content: 'X' },
    { id: 'nope', level: 'nowhere', content: 'Y' },
]);
check(r3.missing.length === 2 && r3.applied.length === 0, 'unknown lessons ignored (quantum never leaks into core)');

// 4. lessons-fallback.js populates the offline copy
const fallbackSrc = readFileSync(join(ROOT, 'lessons-fallback.js'), 'utf8');
const fbCtx = { COURSE_DATA: emptyCourse() };
vm.createContext(fbCtx);
vm.runInContext(fallbackSrc, fbCtx, { filename: 'lessons-fallback.js' });
let fbCount = 0;
for (const l of LEVELS) fbCount += Object.keys(fbCtx.COURSE_DATA.levels[l].lessons).length;
check(fbCount === manifest.lessons.length, `fallback bundle populates ${fbCount}/${manifest.lessons.length} lessons`);
check(fbCtx.COURSE_DATA.meta.totalLessons === manifest.lessons.length, 'fallback updates meta.totalLessons');
check(fbCtx.COURSE_DATA.levels.beginner.lessons[first.id]?.content === first.content, 'fallback lesson content matches JSON');

// 5. loadAll() with file-backed fetch stub (already awaited above)
check(loaded.length === manifest.lessons.length, `loadAll fetched ${loaded.length} lessons`);

console.log('\n----');
if (fail > 0) { console.error(`LOADER TEST FAILED (${fail})`); process.exit(1); }
console.log('LOADER TEST PASSED');
