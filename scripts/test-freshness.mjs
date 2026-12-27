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
import { runIssues, runPrAdvisory, updateIssueBody } from './freshness-bot.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let failures = 0;
function check(name, cond, detail = '') {
    if (cond) console.log(`  ok:  ${name}`);
    else { console.error(`  FAIL: ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}
function throws(fn) {
    try { fn(); return false; } catch (e) { return true; }
}

// --- 1. Freshness classifier unit checks ------------------------------------
console.log('\n[1/5] Freshness classification boundaries');
const cls = (ym, now = new Date(Date.UTC(2026, 11, 15))) => Freshness.classify(ym, now).status;
check('fresh: age 0 (2026-12)', cls('2026-12') === 'fresh');
check('fresh: age 5 months (2026-07)', cls('2026-07') === 'fresh');
check('stale: age 6 months (2026-06)', cls('2026-06') === 'stale');
check('stale: age 12 months (2025-12)', cls('2025-12') === 'stale');
check('critical: age 13 months (2025-11)', cls('2025-11') === 'critical');
check('critical: missing', cls(null) === 'critical');
check('critical: malformed month 2026-13 rejected', cls('2026-13') === 'critical');
check('critical: future-dated month (2027-01 as of 2026-12)', cls('2027-01') === 'critical' && Freshness.classify('2027-01', new Date(Date.UTC(2026, 11, 15))).future === true);
const fresh = Freshness.classify('2026-12', new Date(Date.UTC(2026, 11, 15)));
check('fresh label is "✓ verified YYYY-MM" with ✓ chip', fresh.label === '✓ verified 2026-12' && fresh.chip === '✓ 2026-12', `${fresh.label} / ${fresh.chip}`);
const stale = Freshness.classify('2026-06', new Date(Date.UTC(2026, 11, 15)));
check('stale label/chip use a warning icon, not a check mark', stale.label.startsWith('⚠') && stale.chip.startsWith('⚠'), `${stale.label} / ${stale.chip}`);
const crit = Freshness.classify('2025-11', new Date(Date.UTC(2026, 11, 15)));
check('critical label/chip use ✗ (no misleading ✓)', crit.label.startsWith('✗') && crit.chip.startsWith('✗'), `${crit.label} / ${crit.chip}`);
check('unverified chip for missing field', Freshness.classify(undefined, new Date()).chip === '? unverified');

// --- 2. Fixture directory + report -------------------------------------------
console.log('\n[2/5] Strict report over a fixture lessons dir');
const tmp = mkdtempSync(join(tmpdir(), 'freshness-'));
try {
    mkdirSync(join(tmp, 'expert'), { recursive: true });
    const lessons = [
        { id: 'fresh_lesson', number: 1, level: 'expert', lastVerified: '2026-12', content: '<p>Last verified: 2026-12</p>' },
        { id: 'stale_lesson', number: 2, level: 'expert', lastVerified: '2026-06', content: '<p>Last verified: 2026-06</p>' },
        { id: 'critical_lesson', number: 3, level: 'expert', lastVerified: '2025-11', content: '<p>Last verified: 2025-11</p>' },
        { id: 'missing_lesson', number: 4, level: 'expert', content: '<p>No stamp at all</p>' },
        { id: 'missing_with_fresh_block', number: 5, level: 'expert', content: '<p>Last verified: 2026-12</p>' },
        { id: 'invalid_with_fresh_block', number: 6, level: 'expert', lastVerified: '2026-13', content: '<p>Last verified: 2026-12</p>' },
        { id: 'future_lesson', number: 7, level: 'expert', lastVerified: '2027-01', content: '<p>Last verified: 2027-01</p>' },
        { id: 'postdated_lesson', number: 8, level: 'expert', lastVerified: '2026-01', content: '<p>Last verified: 2026-01</p><p>Last verified: 2026-06</p>' },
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
    check('summary total = 8', report.summary.total === 8, JSON.stringify(report.summary));
    check('summary fresh = 1', report.summary.fresh === 1, JSON.stringify(report.summary));
    check('summary stale = 2', report.summary.stale === 2, JSON.stringify(report.summary));
    check('summary critical = 5', report.summary.critical === 5, JSON.stringify(report.summary));
    check('fresh_lesson → fresh', byId.fresh_lesson.classification === 'fresh');
    check('stale_lesson → stale', byId.stale_lesson.classification === 'stale');
    check('critical_lesson → critical', byId.critical_lesson.classification === 'critical');
    check('missing_lesson → critical', byId.missing_lesson.classification === 'critical');
    check('BLOCKER regression: missing field + fresh block stamp → critical (not fresh)', byId.missing_with_fresh_block.classification === 'critical' && byId.missing_with_fresh_block.lastVerified === null, JSON.stringify(byId.missing_with_fresh_block.classification));
    check('BLOCKER regression: invalid field + fresh block stamp → critical', byId.invalid_with_fresh_block.classification === 'critical' && byId.invalid_with_fresh_block.rawLastVerified === '2026-13', JSON.stringify(byId.invalid_with_fresh_block));
    check('future-dated field → critical + futureDated flag', byId.future_lesson.classification === 'critical' && byId.future_lesson.futureDated === true);
    check('postdated_lesson → stale (block stamps never upgrade the field)', byId.postdated_lesson.classification === 'stale');
    check('postdated flag detects block stamp newer than field', JSON.stringify(byId.postdated_lesson.postdates) === '["2026-06"]', JSON.stringify(byId.postdated_lesson.postdates));
    check('classifyLesson is pure/exported', classifyLesson({ id: 'x', lastVerified: '2026-12', content: '' }, 'p', '2026-12').classification === 'fresh');

    // CLI works and emits JSON
    const cliOut = execFileSync('node', [join(ROOT, 'scripts/check-freshness.mjs'), '--dir', tmp, '--asof', '2026-12', '--json'], { encoding: 'utf8' });
    const cliReport = JSON.parse(cliOut);
    check('CLI --json emits the same summary', cliReport.summary.critical === 5 && cliReport.lessons.length === 8);

    // --- 3. Bot: issues opened / updated / closed (fixture aged stamp) --------
    console.log('\n[3/5] freshness-bot issue lifecycle (fake gh)');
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
            const ti = args.indexOf('--title');
            if (ti !== -1) it.title = args[ti + 1];
            it.body = args[args.indexOf('--body') + 1];
            return '';
        }
        if (cmd === 'issue comment') {
            const num = Number(args[2]);
            const it = issues.find(i => i.number === num);
            if (it) (it.comments = it.comments || []).push(args[args.indexOf('--body') + 1]);
            return '';
        }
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

    const criticalIds = ['critical_lesson', 'future_lesson', 'invalid_with_fresh_block', 'missing_lesson', 'missing_with_fresh_block'];
    const res1 = runIssues(report, fakeGh);
    check('opens one issue per critical lesson (5)', res1.opened.slice().sort().join(',') === criticalIds.join(','), JSON.stringify(res1));
    check('exactly 5 issues created', issues.length === 5, String(issues.length));
    const critIssue = issues.find(i => i.title.includes('(critical_lesson)'));
    check('issue title uses stale-code convention', critIssue.title.startsWith('[Stale code]') && critIssue.title.includes('(critical_lesson)'), critIssue.title);
    check('issue body carries dedupe marker + path + age + status block', critIssue.body.includes('<!-- freshness-bot:critical_lesson -->') && critIssue.body.includes('lessons/expert/critical_lesson.json') && critIssue.body.includes('13 months') && critIssue.body.includes('<!-- freshness-bot-status:start -->') && critIssue.body.includes('<!-- freshness-bot-status:end -->'));
    check('create calls pass stale-code + content labels', ghCalls.filter(c => c[0] === 'issue' && c[1] === 'create').every(c => c.includes('stale-code') && c.includes('content')));

    // Human edits inside the template must survive re-runs
    critIssue.body = critIssue.body.replace('# error output here (if any)', 'Human note: reproduced the error on 2026-12-27');
    const res2 = runIssues(report, fakeGh);
    check('re-run updates instead of duplicating', res2.opened.length === 0 && res2.updated.slice().sort().join(',') === criticalIds.join(','), JSON.stringify(res2));
    check('still exactly 5 issues after re-run', issues.length === 5, String(issues.length));
    check('human edits to the issue template are preserved on update', critIssue.body.includes('Human note: reproduced the error on 2026-12-27'), critIssue.body.slice(0, 300));
    check('status block still present exactly once', (critIssue.body.match(/<!-- freshness-bot-status:start -->/g) || []).length === 1);

    // A maintainer retitle survives bot updates
    critIssue.title = '[Stale code] critical_lesson - maintainer retitle';
    runIssues(report, fakeGh);
    check('maintainer retitle preserved on update', critIssue.title === '[Stale code] critical_lesson - maintainer retitle', critIssue.title);

    // A marker-less issue whose title looks similar must never be edited/overwritten
    issues.push({ number: 99, title: '[Stale code] Human wrote this (missing_lesson)', body: 'human-authored body, no marker', closed: false });
    runIssues(report, fakeGh);
    check('title-only lookalike issue is left untouched', issues.find(i => i.number === 99).body === 'human-authored body, no marker' && issues.find(i => i.number === 99).closed === false);

    // Marker present but no bot status block -> comment instead of overwriting body
    const noMarkers = { number: 98, title: 'x', body: '<!-- freshness-bot:critical_lesson -->\nlegacy body without status markers', closed: false };
    const merged = updateIssueBody(noMarkers.body, { id: 'critical_lesson', classification: 'critical', number: 3, title: 't', path: 'p', lastVerified: '2025-11', ageMonths: 13 }, '2026-12');
    check('updateIssueBody returns null without status markers (no overwrite)', merged === null);

    // An empty/broken report must not mass-close open issues
    const emptyReport = { asof: '2026-12', summary: { total: 0, fresh: 0, stale: 0, critical: 0 }, lessons: [] };
    const resEmpty = runIssues(emptyReport, fakeGh);
    check('empty report closes nothing', resEmpty.closed.length === 0 && issues.filter(i => i.number <= 5).every(i => i.closed === false), JSON.stringify(resEmpty));

    // Resolve all lessons -> open issues close (incl. a vanished lesson id)
    const resolvedReport = {
        ...report,
        lessons: report.lessons.map(l => l.classification === 'critical'
            ? { ...l, lastVerified: '2026-12', classification: 'fresh', ageMonths: 0 }
            : l),
    };
    issues.push({ number: 97, title: '[Stale code] Old lesson (vanished_lesson)', body: '<!-- freshness-bot:vanished_lesson -->\nold', closed: false });
    const res3 = runIssues(resolvedReport, fakeGh);
    check('resolved lessons close their issues', criticalIds.every(id => res3.closed.includes(id)), JSON.stringify(res3.closed));
    check('vanished lesson id also closes its issue', res3.closed.includes('vanished_lesson'));
    check('closed issues are closed in fake store', issues.filter(i => i.number <= 5 || i.number === 97).every(i => i.closed === true));

    // Fail-closed behavior: list errors abort rather than creating duplicates
    const failingListGh = (args) => { throw new Error('gh: HTTP 502'); };
    check('issue-list failure aborts audit (fail closed, no duplicates)', throws(() => runIssues(report, failingListGh)));

    // --- 4. PR advisory ---------------------------------------------------
    console.log('\n[4/5] PR advisory (touches stale lesson)');
    const adv1 = runPrAdvisory(report, 42, ['lessons/expert/stale_lesson.json', 'main.js'], fakeGh);
    check('advisory posted for stale lesson file', adv1.posted === true && adv1.lessons.join(',') === 'stale_lesson', JSON.stringify(adv1));
    check('comment carries hidden marker + lesson path', commentsFor(42).length === 1 && commentsFor(42)[0].body.includes('<!-- freshness-advisory -->') && commentsFor(42)[0].body.includes('lessons/expert/stale_lesson.json'));
    const adv2 = runPrAdvisory(report, 42, ['lessons/expert/stale_lesson.json'], fakeGh);
    check('re-run does not duplicate the advisory comment', adv2.posted === false && adv2.alreadyPresent === true && commentsFor(42).length === 1, JSON.stringify(adv2));
    const adv3 = runPrAdvisory(report, 43, ['lessons/expert/fresh_lesson.json'], fakeGh);
    check('fresh lesson file gets no advisory', adv3.posted === false && adv3.lessons.length === 0 && commentsFor(43).length === 0, JSON.stringify(adv3));
    const adv4 = runPrAdvisory(report, 44, ['lessons/expert/missing_lesson.json'], fakeGh);
    check('critical lesson also gets advisory', adv4.posted === true && adv4.lessons.join(',') === 'missing_lesson' && commentsFor(44).length === 1);
    const failingPrGh = (args) => {
        const cmd = args.slice(0, 2).join(' ');
        if (cmd === 'pr view') throw new Error('gh: HTTP 502');
        if (cmd === 'pr comment') return '';
        return '[]';
    };
    check('comment-list failure aborts advisory (fail closed, no duplicate risk)', throws(() => runPrAdvisory(report, 45, ['lessons/expert/stale_lesson.json'], failingPrGh)));

    // --- 5. Real course ---------------------------------------------------
    console.log('\n[5/5] Real course report');
    const real = buildReport(join(ROOT, 'lessons'), '2026-12');
    check('real course: 30 lessons, all fresh as of 2026-12', real.summary.total === 30 && real.summary.fresh === 30 && real.summary.critical === 0, JSON.stringify(real.summary));
} finally {
    rmSync(tmp, { recursive: true, force: true });
}

console.log('\n----');
if (failures > 0) {
    console.error(`FRESHNESS TESTS FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('FRESHNESS TESTS PASSED');
