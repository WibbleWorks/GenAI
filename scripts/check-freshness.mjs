#!/usr/bin/env node
// Freshness classifier (plan 2026-12 C1 / D3).
//
// Reads lessons/manifest.json + each lesson JSON and classifies every lesson by
// how old its `lastVerified` month is relative to an "as of" month:
//   fresh    age < 6 months
//   stale    6-12 months
//   critical > 12 months (or missing lastVerified)
// It also flags any in-content `Last verified: YYYY-MM` stamp that postdates the
// lesson-level lastVerified field.
//
// Usage:
//   node scripts/check-freshness.mjs [--dir lessons] [--asof YYYY-MM] [--json] [--fail-on-critical]
//
// `--dir` defaults to <repo>/lessons (pass a fixture dir in tests).
// `--asof` defaults to the current month (tests pass a fixed month).

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Freshness from '../freshness.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

function parseArgs(argv) {
    const a = { dir: join(ROOT, 'lessons'), asof: null, json: false, failOnCritical: false };
    for (let i = 0; i < argv.length; i++) {
        const k = argv[i];
        if (k === '--dir') a.dir = resolve(argv[++i]);
        else if (k === '--asof') a.asof = argv[++i];
        else if (k === '--json') a.json = true;
        else if (k === '--fail-on-critical') a.failOnCritical = true;
    }
    return a;
}

function currentMonth() {
    const d = new Date();
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

// Reference date whose UTC month is the `asof` month (day 1 midday UTC so
// timezone shifts cannot move it to the previous month).
function asOfDate(ym) {
    const idx = Freshness.monthIndex(ym);
    if (idx === null) return null;
    return new Date(Date.UTC(Math.floor(idx / 12), idx % 12, 1, 12, 0, 0));
}

// Pure classification of one lesson object (exported for tests/bot).
// STRICT: classification uses ONLY the schema `lastVerified` field. Content
// block stamps are informational (postdate check / reporting) and can never
// upgrade a missing or invalid field to fresh — the bot and the UI badge call
// the same Freshness.classify(field) and cannot disagree.
export function classifyLesson(lesson, pathLabel, asof) {
    const blockStamps = [...new Set(
        [...String(lesson.content || '').matchAll(/Last verified:\s*(\d{4}-\d{2})/g)].map(m => m[1])
    )].sort();
    const maxBlock = blockStamps.length ? blockStamps[blockStamps.length - 1] : null;
    const fieldValid = Freshness.monthIndex(lesson.lastVerified) !== null;
    const ref = asOfDate(asof);
    const result = Freshness.classify(fieldValid ? lesson.lastVerified : null, ref);
    const postdates = fieldValid ? blockStamps.filter(s => s > lesson.lastVerified) : [];
    return {
        id: lesson.id,
        title: lesson.title,
        number: lesson.number,
        level: lesson.level,
        path: pathLabel,
        lastVerified: fieldValid ? lesson.lastVerified : null,
        rawLastVerified: lesson.lastVerified === undefined ? null : lesson.lastVerified,
        maxBlockStamp: maxBlock,
        ageMonths: result.ageMonths,
        classification: result.status,
        futureDated: !!result.future,
        postdates,
        blockStamps,
    };
}

// Read a lessons directory (containing manifest.json) and build the report.
export function buildReport(dir, asof) {
    const asofIdx = Freshness.monthIndex(asof);
    if (asofIdx === null) throw new Error(`Invalid --asof month: ${asof} (expected YYYY-MM)`);
    const manifestPath = join(dir, 'manifest.json');
    if (!existsSync(manifestPath)) throw new Error(`No manifest.json in ${dir}`);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const lessons = [];
    for (const entry of manifest.lessons || []) {
        // manifest paths look like "lessons/<level>/<id>.json"; when --dir points
        // at a fixture dir, accept either the full path or the path without "lessons/".
        const rel = String(entry.path || '').replace(/^lessons\//, '');
        const candidates = [join(dir, rel), join(dir, entry.path || '')];
        const full = candidates.find(p => existsSync(p));
        const base = { id: entry.id, title: entry.id, number: entry.number, level: entry.level, path: entry.path };
        if (!full) {
            lessons.push({ ...base, lastVerified: null, effectiveVerified: null, maxBlockStamp: null,
                ageMonths: null, classification: 'critical', postdates: [], blockStamps: [], error: 'file missing' });
            continue;
        }
        let lesson;
        try {
            lesson = JSON.parse(readFileSync(full, 'utf8'));
        } catch (e) {
            lessons.push({ ...base, lastVerified: null, effectiveVerified: null, maxBlockStamp: null,
                ageMonths: null, classification: 'critical', postdates: [], blockStamps: [], error: 'invalid JSON' });
            continue;
        }
        lessons.push(classifyLesson(lesson, entry.path, asof));
    }
    const summary = { total: lessons.length, fresh: 0, stale: 0, critical: 0 };
    for (const l of lessons) summary[l.classification]++;
    return { asof, summary, lessons };
}

function main() {
    const args = parseArgs(process.argv.slice(2));
    const asof = args.asof || currentMonth();
    let report;
    try {
        report = buildReport(args.dir, asof);
    } catch (e) {
        console.error(e.message);
        process.exit(2);
    }
    const { summary, lessons } = report;
    if (args.json) {
        console.log(JSON.stringify(report, null, 2));
    } else {
        console.log(`Freshness report (as of ${asof}) — ${summary.total} lessons: ${summary.fresh} fresh, ${summary.stale} stale, ${summary.critical} critical`);
        for (const l of lessons) {
            const flag = l.classification === 'fresh' ? '✓' : (l.classification === 'stale' ? '!' : '✗');
            const extra = l.postdates && l.postdates.length ? ` [postdates: ${l.postdates.join(',')}]` : '';
            console.log(`  ${flag} ${String(l.number).padStart(2)} ${l.id}: ${l.classification} (lastVerified ${l.lastVerified || 'missing'}${l.ageMonths !== null ? `, ${l.ageMonths} mo` : ''})${extra}`);
        }
    }
    if (args.failOnCritical && summary.critical > 0) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
    main();
}
