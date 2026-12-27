#!/usr/bin/env node
// Unit tests for the freshness classifier + bot (plan 2026-12 C1).
// No network, no GitHub: fixtures + an injected `gh` runner.
//
// Run locally: node scripts/test-freshness.mjs

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import Freshness from '../freshness.js';
import { buildReport, classifyLesson } from './check-freshness.mjs';
import { runIssues, runPrAdvisory } from './freshness-bot.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let failures = 0;
function check(name, cond, detail = '') {
    if (cond) console.log(`  ok:  ${name}`);
    else { console.error(`  FAIL: ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}

// --- 1. Freshness classifier unit checks ------------------------------------
console.log('\n[1/4] Freshness classification boundaries');
const cls = (ym) => Freshness.classify(ym, new Date(Date.UTC(2026, 11, 15))).status; // 2026-12
check('fresh: age 0 (2026-12)', cls('2026-12') === 'fresh');
check('fresh: age 5 months (2026-07)', cls('2026-07') === 'fresh');
check('stale: age 6 months (2026-06)', cls('2026-06') === 'stale');
check('stale: age 12 months (2025-12)', cls('2025-12') === 'stale');
check('critical: age 13 months (2025-11)', cls('2025-11') === 'critical');
check('critical: missing', cls(null) === 'critical');
check('critical: malformed month 2026-13 rejected', cls('2026-13') === 'critical');
check('label is "✓ verified YYYY-MM"', Freshness.classify('2026-12', new Date(Date.UTC(2026, 11, 15))).label === '✓ verified 2026-12');

// --- 2. Fixture directory + report -------------------------------------------
console.log('\n[2/4] Report over a fixture lessons dir');
const tmp = mkdtempSync(join(tmpdir(), 'freshness-'));
try {
    mkdirSync(join(tmp, 'expert'), { recursive: true });
    const lessons = [
        { id: 'fresh_lesson', number: 1, level: 'expert', lastVerified: '2026-12', content: '<p>Last verified: 2026-12</p>' },
        { id: 'stale_lesson', number: 2, level: 'expert', lastVerified: '2026-06', content: '<p>Last verified: 2026-06</p>' },
        { id: 'critical_lesson', number: 3, level: 'expert', lastVerified: '2025-11', content: '<p>Last verified: 2025-11</p>' },
        { id: 'missing_lesson', number: 4, level: 'expert', content: '<p>No stamp at all</p>' },
        { id: 'postdated_lesson', number: 5, level: 'expert', lastVerified: '2026-01', content: '<p>Last verified: 2026-01</p><p>Last verified: 2026-06</p>' },
    ];
    const manifest = { lessons: [] };
    for (const l of lessons) {
        const path = `lessons/expert/${l.id}.json`;
        writeFileSync(join(tmp, 'expert', `${l.id}.json`), JSON.stringify(l));
        manifest.lessons.push({ id: l.id, path, number: l.number, level: 'expert' });
    }
    writeFileSync(join(tmp, 'manifest.json'), JSON.stringify(manifest));

    const report = buildReport(tmp, '2026-12');
    const byId = Object.fromEntries(report.lessons.map(l => [l.id, l]));
    check('summary total = 5', report.summary.total === 5, JSON.stringify(report.summary));
    check('summary fresh = 1', report.summary.fresh === 1, JSON.stringify(report.summary));
    check('summary stale = 2', report.summary.stale === 2, JSON.stringify(report.summary));
    check('summary critical = 2', report.summary.critical === 2, JSON.stringify(report.summary));
    check('fresh_lesson → fresh', byId.fresh_lesson.classification === 'fresh');
    check('stale_lesson → stale', byId.stale_lesson.classification === 'stale');
    check('critical_lesson → critical', byId.critical_lesson.classification === 'critical');
    check('missing_lesson → critical', byId.missing_lesson.classification === 'critical');
    check('postdated_lesson → stale', byId.postdated_lesson.classification === 'stale');
    check('postdated flag detects block stamp newer than field', JSON.stringify(byId.postdated_lesson.postdates) === '["2026-06"]', JSON.stringify(byId.postdated_lesson.postdates));
    check('classifyLesson is pure/exported', classifyLesson({ id: 'x', lastVerified: '2026-12', content: '' }, 'p', '2026-12').classification === 'fresh');

    // CLI works and emits JSON
    const cliOut = execFileSync('node', [join(ROOT, 'scripts/check-freshness.mjs'), '--dir', tmp, '--asof', '2026-12', '--json'], { encoding: 'utf8' });
    const cliReport = JSON.parse(cliOut);
    check('CLI --json emits the same summary', cliReport.summary.critical === 2 && cliReport.lessons.length === 5);

    // --- 3. Bot: issues opened / updated / closed (fixture aged stamp) --------
    console.log('\n[3/4] freshness-bot issue lifecycle (fake gh)');
    const ghCalls = [];
    let issues = [];
    let nextNumber = 1;
    const prComments = {}; // per-PR comments: { prNumber: [{body}] }
    const commentsFor = (pr) => (prComments[pr] = prComments[pr] || []);
    const fakeGh = (args) => {
        ghCalls.push(args.slice());
        const cmd = args.slice(0, 2).join(' ');
        if (cmd === 'label list') return JSON.stringify([{ name: 'stale-code' }, { name: 'content' }]);
        if (cmd === 'issue list') return JSON.stringify(issues.filter(i => !i.closed));
        if (cmd === 'issue create') {
            const title = args[args.indexOf('--title') + 1];
            const body = args[args.indexOf('--body') + 1];
            const num = nextNumber++;
            issues.push({ number: num, title, body, closed: false });
            return `https://github.com/WibbleWorks/GenAI/issues/${num}`;
        }
        if (cmd === 'issue edit') {
            const num = Number(args[2]);
            const it = issues.find(i => i.number === num);
            if (!it) throw new Error('edit unknown issue');
            it.title = args[args.indexOf('--title') + 1];
            it.body = args[args.indexOf('--body') + 1];
            return '';
        }
        if (cmd === 'issue comment') return '';
        if (cmd === 'issue close') {
            const num = Number(args[2]);
            const it = issues.find(i => i.number === num);
            if (it) it.closed = true;
            return '';
        }
        if (cmd === 'pr view') return JSON.stringify({ comments: commentsFor(args[2]) });
        if (cmd === 'pr comment') {
            commentsFor(args[2]).push({ body: args[args.indexOf('--body') + 1] });
            return '';
        }
        throw new Error('unexpected gh call: ' + args.join(' '));
    };

    const res1 = runIssues(report, fakeGh);
    check('opens one issue per critical lesson', res1.opened.sort().join(',') === 'critical_lesson,missing_lesson', JSON.stringify(res1));
    check('exactly 2 issues created', issues.length === 2, String(issues.length));
    check('issue title uses stale-code convention', issues[0].title.startsWith('[Stale code]') && issues[0].title.includes('(critical_lesson)'), issues[0].title);
    check('issue body carries dedupe marker + path + age', issues[0].body.includes('<!-- freshness-bot:critical_lesson -->') && issues[0].body.includes('lessons/expert/critical_lesson.json') && issues[0].body.includes('13 months'));
    check('create calls pass stale-code + content labels', ghCalls.filter(c => c[0] === 'issue' && c[1] === 'create').every(c => c.includes('stale-code') && c.includes('content')));

    const res2 = runIssues(report, fakeGh);
    check('re-run updates instead of duplicating', res2.opened.length === 0 && res2.updated.sort().join(',') === 'critical_lesson,missing_lesson', JSON.stringify(res2));
    check('still exactly 2 issues after re-run', issues.length === 2, String(issues.length));

    // Resolve one lesson -> open issue is auto-closed with a comment
    const resolvedReport = {
        ...report,
        lessons: report.lessons.map(l => l.id === 'critical_lesson'
            ? { ...l, lastVerified: '2026-12', classification: 'fresh', ageMonths: 0 }
            : l),
    };
    const res3 = runIssues(resolvedReport, fakeGh);
    check('resolved lesson closes its issue', res3.closed.includes('critical_lesson') && issues.find(i => i.title.includes('(critical_lesson)')).closed === true, JSON.stringify(res3));

    // --- 4. PR advisory ---------------------------------------------------
    console.log('\n[4/4] PR advisory (touches stale lesson)');
    const adv1 = runPrAdvisory(report, 42, ['lessons/expert/stale_lesson.json', 'main.js'], fakeGh);
    check('advisory posted for stale lesson file', adv1.posted === true && adv1.lessons.join(',') === 'stale_lesson', JSON.stringify(adv1));
    check('comment carries hidden marker + lesson path', commentsFor(42).length === 1 && commentsFor(42)[0].body.includes('<!-- freshness-advisory -->') && commentsFor(42)[0].body.includes('lessons/expert/stale_lesson.json'));
    const adv2 = runPrAdvisory(report, 42, ['lessons/expert/stale_lesson.json'], fakeGh);
    check('re-run does not duplicate the advisory comment', adv2.posted === false && adv2.alreadyPresent === true && commentsFor(42).length === 1, JSON.stringify(adv2));
    const adv3 = runPrAdvisory(report, 43, ['lessons/expert/fresh_lesson.json'], fakeGh);
    check('fresh lesson file gets no advisory', adv3.posted === false && adv3.lessons.length === 0 && commentsFor(43).length === 0, JSON.stringify(adv3));
    const adv4 = runPrAdvisory(report, 44, ['lessons/expert/missing_lesson.json'], fakeGh);
    check('critical lesson also gets advisory', adv4.posted === true && adv4.lessons.join(',') === 'missing_lesson' && commentsFor(44).length === 1);

    // Real course: every lesson backfilled 2026-12 -> all fresh as of 2026-12
    const real = buildReport(join(ROOT, 'lessons'), '2026-12');
    check('real course: 23 lessons, all fresh as of 2026-12', real.summary.total === 23 && real.summary.fresh === 23 && real.summary.critical === 0, JSON.stringify(real.summary));
} finally {
    rmSync(tmp, { recursive: true, force: true });
}

console.log('\n----');
if (failures > 0) {
    console.error(`FRESHNESS TESTS FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('FRESHNESS TESTS PASSED');
