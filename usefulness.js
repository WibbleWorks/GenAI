// usefulness.js — local-only per-lesson "was this useful?" counter (PLAN 2026-12 C9).
//
// Stored in its own localStorage key (`aiCourseUsefulness`) so it is NOT synced
// to Supabase with progress; it feeds the quarterly content audit (export
// includes the summary, or inspect localStorage in devtools).
//
// Store shape: { [lessonId]: { up: number, down: number, mine: 'up'|'down'|null } }
//
// UMD: window.Usefulness in the browser, module.exports in Node for
// scripts/test-p2-ui.mjs.

(function (root, factory) {
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.Usefulness = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    function parse(json) {
        if (!json) return {};
        try {
            var raw = typeof json === 'string' ? JSON.parse(json) : json;
            if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
            var out = {};
            Object.keys(raw).forEach(function (id) {
                var e = raw[id];
                if (!e || typeof e !== 'object') return;
                out[id] = {
                    up: Math.max(0, parseInt(e.up, 10) || 0),
                    down: Math.max(0, parseInt(e.down, 10) || 0),
                    mine: e.mine === 'up' || e.mine === 'down' ? e.mine : null,
                };
            });
            return out;
        } catch (e) {
            return {};
        }
    }

    // Record/change a vote for a lesson. Returns a NEW store (immutable style).
    // Same vote again is a no-op; switching moves the count to the other bucket.
    function recordVote(store, lessonId, vote) {
        if (vote !== 'up' && vote !== 'down') return store;
        var next = {};
        Object.keys(store || {}).forEach(function (id) { next[id] = Object.assign({}, store[id]); });
        var cur = next[lessonId] ? Object.assign({ up: 0, down: 0, mine: null }, next[lessonId]) : { up: 0, down: 0, mine: null };
        if (cur.mine === vote) { next[lessonId] = cur; return next; }
        if (cur.mine === 'up') cur.up = Math.max(0, cur.up - 1);
        if (cur.mine === 'down') cur.down = Math.max(0, cur.down - 1);
        if (vote === 'up') cur.up += 1;
        if (vote === 'down') cur.down += 1;
        cur.mine = vote;
        next[lessonId] = cur;
        return next;
    }

    function summary(store) {
        var totalUp = 0, totalDown = 0, lessons = {};
        Object.keys(store || {}).forEach(function (id) {
            var e = store[id];
            totalUp += e.up || 0;
            totalDown += e.down || 0;
            lessons[id] = { up: e.up || 0, down: e.down || 0 };
        });
        return { totalUp: totalUp, totalDown: totalDown, lessons: lessons };
    }

    return { parse: parse, recordVote: recordVote, summary: summary };
});
