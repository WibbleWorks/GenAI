// review-queue.js — spaced repetition queue (PLAN 2026-12 C3).
//
// Reuses the missed-question signal from quizzes: every wrong/skipped question
// enters the queue keyed by `lessonId:questionId`; a correct review graduates it
// through SM-2-lite intervals 1 -> 3 -> 7 days and then removes it. A wrong
// review resets to a 1-day interval and increments the miss count.
//
// The store is plain JSON (persisted additively in progress.reviewQueue):
//   { "lessonId:q3": { lessonId, questionId, concept, step, misses, dueAt } }
// step is 0..2 (index into INTERVALS); dueAt is an ISO timestamp.
//
// UMD: window.ReviewQueue in the browser, module.exports in Node for
// scripts/test-review-queue.mjs.

(function (root, factory) {
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.ReviewQueue = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    var INTERVALS = [1, 3, 7]; // days
    var DAY_MS = 24 * 60 * 60 * 1000;

    function keyFor(lessonId, questionId) {
        return String(lessonId) + ':' + String(questionId);
    }

    function toDate(now) {
        if (now instanceof Date) return now;
        var d = now ? new Date(now) : new Date();
        return isNaN(d.getTime()) ? new Date() : d;
    }

    function addDays(now, days) {
        return new Date(toDate(now).getTime() + days * DAY_MS).toISOString();
    }

    function clone(store) {
        var out = {};
        Object.keys(store || {}).forEach(function (k) {
            out[k] = Object.assign({}, store[k]);
        });
        return out;
    }

    // Sanitize a persisted queue (object or JSON string). Invalid entries drop.
    function parse(raw) {
        if (!raw) return {};
        var obj;
        try {
            obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
        } catch (e) {
            return {};
        }
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
        var out = {};
        Object.keys(obj).forEach(function (key) {
            var e = obj[key];
            if (!e || typeof e !== 'object') return;
            if (typeof e.lessonId !== 'string' || typeof e.questionId !== 'string') return;
            var due = Date.parse(e.dueAt);
            if (isNaN(due)) return;
            var step = parseInt(e.step, 10);
            if (!(step >= 0)) step = 0;
            if (step > INTERVALS.length - 1) step = INTERVALS.length - 1;
            var misses = parseInt(e.misses, 10);
            if (!(misses >= 1)) misses = 1;
            out[key] = {
                lessonId: e.lessonId,
                questionId: e.questionId,
                concept: typeof e.concept === 'string' ? e.concept : '',
                step: step,
                misses: misses,
                dueAt: new Date(due).toISOString(),
            };
        });
        return out;
    }

    // A wrong/skipped quiz question enters the queue (or resets to 1 day).
    function recordMisses(store, lessonId, misses, now) {
        var next = clone(store);
        (misses || []).forEach(function (m) {
            if (!m || typeof m.questionId !== 'string' || !m.questionId) return;
            var key = keyFor(lessonId, m.questionId);
            var cur = next[key];
            next[key] = {
                lessonId: String(lessonId),
                questionId: m.questionId,
                concept: m.concept || (cur && cur.concept) || '',
                step: 0,
                misses: (cur ? cur.misses : 0) + 1,
                dueAt: addDays(now || new Date(), INTERVALS[0]),
            };
        });
        return next;
    }

    // Apply review-session outcomes: correct advances 1 -> 3 -> 7 days, then
    // graduates (removed); wrong resets to 1 day with a higher miss count.
    function recordReviewResults(store, results, now) {
        var next = clone(store);
        (results || []).forEach(function (r) {
            if (!r || !r.key || !next[r.key]) return;
            var e = next[r.key];
            var base = now || new Date();
            // Do not advance/graduate before the due date: replaying a completed
            // review session must not skip the 1/3/7-day intervals.
            if (Date.parse(e.dueAt) > toDate(base).getTime()) return;
            if (r.correct) {
                if (e.step >= INTERVALS.length - 1) {
                    delete next[r.key]; // graduated after 1 / 3 / 7 days
                } else {
                    e.step += 1;
                    e.dueAt = addDays(base, INTERVALS[e.step]);
                }
            } else {
                e.step = 0;
                e.misses += 1;
                e.dueAt = addDays(base, INTERVALS[0]);
            }
        });
        return next;
    }

    function dueItems(store, now) {
        var t = toDate(now).getTime();
        return Object.keys(store || {})
            .map(function (k) { return Object.assign({ key: k }, store[k]); })
            .filter(function (e) { return Date.parse(e.dueAt) <= t; })
            .sort(function (a, b) {
                return (Date.parse(a.dueAt) - Date.parse(b.dueAt)) || a.key.localeCompare(b.key);
            });
    }

    function summary(store, now) {
        var keys = Object.keys(store || {});
        var items = dueItems(store, now);
        var next = null;
        keys.forEach(function (k) {
            var ts = Date.parse(store[k].dueAt);
            if (!isNaN(ts) && (next === null || ts < next)) next = ts;
        });
        return {
            total: keys.length,
            due: items.length,
            items: items,
            nextDue: next === null ? null : new Date(next).toISOString(),
        };
    }

    return {
        INTERVALS: INTERVALS,
        keyFor: keyFor,
        addDays: addDays,
        parse: parse,
        recordMisses: recordMisses,
        recordReviewResults: recordReviewResults,
        dueItems: dueItems,
        summary: summary,
    };
});
