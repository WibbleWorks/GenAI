// loader.js — JSON-first lesson loading (D6, PLAN 2026-12).
//
// lessons/manifest.json + lessons/<level>/<id>.json are the single source of
// truth. lessons-fallback.js (generated from the JSON by extract-lessons.mjs)
// is loaded before this script as the offline fallback copy of every lesson.
// JSON wins field-by-field over fallback/inline lessons; lessons present only
// in JSON are inserted into their level (ordered by number).
//
// Boot: index.html loads this before main.js. It starts fetching immediately
// and exposes window.courseDataReady (a promise). main.js awaits it in init()
// before first render, with a timeout race so offline still boots fallback.
//
// Node harness: scripts/test-loader.mjs imports the pure fns below.

(function () {
    'use strict';

    var MANIFEST_URL = 'lessons/manifest.json';
    var TIMEOUT_MS = 8000;
    var MANIFEST_IDS = {};

    // Merge JSON lessons over courseData (fallback/inline). Returns
    // {applied, added, missing}. JSON wins field-by-field for matching ids;
    // unknown-level ids are reported as missing (quantum-course never leaks in).
    function overlayJsonLessons(courseData, jsonLessons) {
        var applied = [], added = [], missing = [];
        var byId = {};
        Object.values(courseData.levels || {}).forEach(function (level) {
            Object.entries(level.lessons || {}).forEach(function (entry) {
                byId[entry[0]] = entry[1];
            });
        });
        var guard = Object.keys(MANIFEST_IDS).length > 0;
        (jsonLessons || []).forEach(function (jl) {
            if (!jl || !jl.id) return;
            if (guard && !MANIFEST_IDS[jl.id]) { missing.push(jl.id); return; }
            var target = byId[jl.id];
            if (!target) {
                var lvl = courseData.levels && courseData.levels[jl.level];
                if (!lvl) { missing.push(jl.id); return; }
                if (!lvl.lessons) lvl.lessons = {};
                lvl.lessons[jl.id] = jl;
                byId[jl.id] = jl;
                added.push(jl.id);
            } else {
                Object.keys(jl).forEach(function (k) {
                    if (jl[k] !== undefined) target[k] = jl[k];
                });
            }
            applied.push(jl.id);
        });
        // Keep each level's insertion order monotonic by lesson number.
        Object.values(courseData.levels || {}).forEach(function (level) {
            var entries = Object.entries(level.lessons || {});
            entries.sort(function (a, b) { return (a[1].number || 0) - (b[1].number || 0); });
            var ordered = {};
            entries.forEach(function (e) { ordered[e[0]] = e[1]; });
            level.lessons = ordered;
        });
        var total = 0;
        Object.values(courseData.levels || {}).forEach(function (level) {
            total += Object.keys(level.lessons || {}).length;
        });
        if (courseData.meta) courseData.meta.totalLessons = total;
        return { applied: applied, added: added, missing: missing };
    }

    function fetchJson(url) {
        return fetch(url).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + url);
            return r.json();
        });
    }

    function loadAll(fetchFn) {
        fetchFn = fetchFn || fetchJson;
        return fetchFn(MANIFEST_URL).then(function (manifest) {
            var entries = (manifest && manifest.lessons) || [];
            MANIFEST_IDS = {};
            entries.forEach(function (e) { MANIFEST_IDS[e.id] = true; });
            return Promise.all(entries.map(function (e) {
                return fetchFn(e.path).catch(function () { return null; });
            }));
        }).then(function (lessons) {
            return lessons.filter(function (l) { return !!l; });
        });
    }

    // Browser glue: start immediately so main.js can await us.
    if (typeof window !== 'undefined') {
        var ready = null;
        try {
            var timeout = new Promise(function (_, reject) {
                setTimeout(function () { reject(new Error('loader timeout')); }, TIMEOUT_MS);
            });
            ready = Promise.race([loadAll(), timeout]).catch(function () { return null; });
        } catch (e) {
            ready = Promise.resolve(null);
        }
        window.courseDataReady = ready;
        window.applyJsonLessons = overlayJsonLessons;
    }

    // Node export for scripts/test-loader.mjs
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { overlayJsonLessons: overlayJsonLessons, loadAll: loadAll, MANIFEST_URL: MANIFEST_URL };
    }
})();
