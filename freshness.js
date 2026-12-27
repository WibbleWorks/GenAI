// freshness.js — shared "last verified" classification (PLAN 2026-12 C1 / D3).
//
// Used by:
//   - main.js (UI badges: sidebar + lesson header)
//   - scripts/check-freshness.mjs (bot report)
//   - scripts/test-freshness.mjs (unit tests)
//
// UMD: window.Freshness in the browser, module.exports in Node.
//
// Classes (months since lastVerified, by calendar month):
//   fresh    : age < 6 months      (green)
//   stale    : 6 <= age <= 12      (amber)
//   critical : age > 12, or missing/invalid lastVerified (red)

(function (root, factory) {
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.Freshness = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    var YEAR_MONTH = /^(\d{4})-(\d{2})$/;

    // Months since year 0 (calendar-month ordinal). Returns null if invalid.
    function monthIndex(ym) {
        var m = YEAR_MONTH.exec(String(ym == null ? '' : ym));
        if (!m) return null;
        var year = parseInt(m[1], 10);
        var month = parseInt(m[2], 10);
        if (month < 1 || month > 12) return null;
        return year * 12 + (month - 1);
    }

    function nowIndex(now) {
        var d = now instanceof Date ? now : (now ? new Date(now) : new Date());
        return d.getUTCFullYear() * 12 + d.getUTCMonth();
    }

    // Classify a YYYY-MM stamp against a reference date (default: today, UTC).
    // Strict: a missing/invalid/future-dated stamp is critical (never silently
    // treated as fresh). Labels are status-specific so red/amber chips don't
    // show a misleading check mark.
    function classify(lastVerified, now) {
        var vIdx = monthIndex(lastVerified);
        if (vIdx === null) {
            return {
                status: 'critical',
                lastVerified: null,
                ageMonths: null,
                label: 'unverified',
                chip: '? unverified',
            };
        }
        var m = YEAR_MONTH.exec(String(lastVerified));
        var ym = m[1] + '-' + m[2];
        var nIdx = nowIndex(now);
        if (vIdx > nIdx) {
            return {
                status: 'critical',
                lastVerified: ym,
                ageMonths: 0,
                future: true,
                label: '\u26a0 future-dated ' + ym,
                chip: '\u2717 ' + ym,
            };
        }
        var ageMonths = nIdx - vIdx;
        var status = ageMonths < 6 ? 'fresh' : (ageMonths <= 12 ? 'stale' : 'critical');
        var label = status === 'fresh' ? '\u2713 verified ' + ym
            : (status === 'stale' ? '\u26a0 verified ' + ym + ' (stale)'
                : '\u2717 verified ' + ym + ' (stale)');
        var chip = status === 'fresh' ? '\u2713 ' + ym
            : (status === 'stale' ? '\u26a0 ' + ym : '\u2717 ' + ym);
        return {
            status: status,
            lastVerified: ym,
            ageMonths: ageMonths,
            label: label,
            chip: chip,
        };
    }

    return { monthIndex: monthIndex, classify: classify };
});
