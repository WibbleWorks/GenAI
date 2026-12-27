#!/usr/bin/env node
// Unit tests for the C3 spaced-repetition queue (plan 2026-12 C3).
// Run locally: node scripts/test-review-queue.mjs

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const RQ = require('../review-queue.js');

let failures = 0;
function check(name, cond, detail = '') {
    if (cond) console.log(`  ok:  ${name}`);
    else { console.error(`  FAIL: ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}

const DAY = 86400000;
const T0 = new Date('2026-12-27T12:00:00.000Z');

console.log('\n[1/5] Keys, day arithmetic, parse');
check('keyFor formats lesson:question', RQ.keyFor('rag_vector_databases', 'q3') === 'rag_vector_databases:q3');
check('INTERVALS are 1/3/7 days', JSON.stringify(RQ.INTERVALS) === '[1,3,7]');
check('addDays adds 24h steps', RQ.addDays(T0, 1) === new Date(T0.getTime() + DAY).toISOString());
check('parse null → {}', Object.keys(RQ.parse(null)).length === 0);
check('parse malformed string → {}', Object.keys(RQ.parse('{nope')).length === 0);
check('parse array → {}', Object.keys(RQ.parse([])).length === 0);
const parsed = RQ.parse(JSON.stringify({
    good: { lessonId: 'l', questionId: 'q1', concept: 'c', step: 9, misses: -2, dueAt: '2026-12-28T12:00:00.000Z' },
    badDue: { lessonId: 'l', questionId: 'q2', dueAt: 'not-a-date' },
    badShape: 42,
}));
check('parse drops invalid entries', Object.keys(parsed).length === 1 && parsed.good);
check('parse clamps step + misses', parsed.good.step === 2 && parsed.good.misses === 1, JSON.stringify(parsed.good));

console.log('\n[2/5] Misses enqueue with a 1-day interval');
let store = {};
store = RQ.recordMisses(store, 'rag_vector_databases', [
    { questionId: 'q2', concept: 'Chunking' },
    { questionId: 'q4', concept: 'RAG evaluation' },
], T0);
const k2 = 'rag_vector_databases:q2';
check('two missed questions → two entries', Object.keys(store).length === 2);
check('new entry step 0, misses 1, due +1 day', store[k2].step === 0 && store[k2].misses === 1 && store[k2].dueAt === RQ.addDays(T0, 1), JSON.stringify(store[k2]));
check('concept stored for display', store[k2].concept === 'Chunking');
const store2 = RQ.recordMisses(store, 'rag_vector_databases', [{ questionId: 'q2', concept: 'Chunking' }], new Date(T0.getTime() + DAY));
check('re-miss resets step 0, increments misses, due +1 day from new now', store2[k2].step === 0 && store2[k2].misses === 2 && store2[k2].dueAt === RQ.addDays(new Date(T0.getTime() + DAY), 1));
check('immutable: original store untouched', store[k2].misses === 1);

console.log('\n[3/5] Correct reviews advance 1 → 3 → 7 days, then graduate');
let q = RQ.recordMisses({}, 'lesson', [{ questionId: 'q1', concept: 'c' }], T0);
let t = new Date(RQ.addDays(T0, 1)); // due day
q = RQ.recordReviewResults(q, [{ key: 'lesson:q1', correct: true }], t);
check('after 1st correct review: step 1, due +3 days', q['lesson:q1'].step === 1 && q['lesson:q1'].dueAt === RQ.addDays(t, 3), JSON.stringify(q['lesson:q1']));
t = new Date(RQ.addDays(t, 3));
q = RQ.recordReviewResults(q, [{ key: 'lesson:q1', correct: true }], t);
check('after 2nd correct review: step 2, due +7 days', q['lesson:q1'].step === 2 && q['lesson:q1'].dueAt === RQ.addDays(t, 7), JSON.stringify(q['lesson:q1']));
t = new Date(RQ.addDays(t, 7));
q = RQ.recordReviewResults(q, [{ key: 'lesson:q1', correct: true }], t);
check('after 3rd correct review: graduated (removed)', !('lesson:q1' in q) && Object.keys(q).length === 0, JSON.stringify(q));

console.log('\n[4/5] Wrong review resets; unknown keys ignored');
let qr = RQ.recordMisses({}, 'lesson', [{ questionId: 'q1', concept: 'c' }], T0);
let tr = new Date(RQ.addDays(T0, 1));
qr = RQ.recordReviewResults(qr, [{ key: 'lesson:q1', correct: true }], tr); // step 1
tr = new Date(RQ.addDays(tr, 3));
qr = RQ.recordReviewResults(qr, [{ key: 'lesson:q1', correct: false }], tr); // wrong
check('wrong review → step 0, misses 2, due +1 day', qr['lesson:q1'].step === 0 && qr['lesson:q1'].misses === 2 && qr['lesson:q1'].dueAt === RQ.addDays(tr, 1), JSON.stringify(qr['lesson:q1']));
const qUnknown = RQ.recordReviewResults(qr, [{ key: 'nope:q9', correct: true }], tr);
check('unknown review key ignored', JSON.stringify(qUnknown) === JSON.stringify(qr));

// Replay before due date must not advance/graduate
{
    let qr2 = RQ.recordMisses({}, 'lesson', [{ questionId: 'q1', concept: 'c' }], T0);
    const dueAt = new Date(RQ.addDays(T0, 1));
    qr2 = RQ.recordReviewResults(qr2, [{ key: 'lesson:q1', correct: true }], dueAt); // step 1, due +3d
    const tooEarly = new Date(dueAt.getTime() + 1000);
    const replay1 = RQ.recordReviewResults(qr2, [{ key: 'lesson:q1', correct: true }], tooEarly);
    check('replay before due date does not advance', replay1['lesson:q1'].step === 1 && replay1['lesson:q1'].dueAt === qr2['lesson:q1'].dueAt, JSON.stringify(replay1['lesson:q1']));
    let qr3 = replay1;
    for (let i = 0; i < 5; i++) qr3 = RQ.recordReviewResults(qr3, [{ key: 'lesson:q1', correct: true }], tooEarly);
    check('repeated same-sitting replays cannot graduate a card', !!qr3['lesson:q1'] && qr3['lesson:q1'].step === 1, JSON.stringify(qr3['lesson:q1']));
}

console.log('\n[5/5] Due items + summary');
let qs = RQ.recordMisses({}, 'lesson', [{ questionId: 'q1', concept: 'A' }], T0); // due T0+1d
qs = RQ.recordMisses(qs, 'lesson', [{ questionId: 'q2', concept: 'B' }], new Date(T0.getTime() + DAY / 2)); // due T0+1.5d
const mid = new Date(T0.getTime() + DAY); // only q1 due at exactly +1 day
const dueAtMid = RQ.dueItems(qs, mid);
check('dueItems includes entries due at/before now', dueAtMid.length === 1 && dueAtMid[0].questionId === 'q1', JSON.stringify(dueAtMid));
const sum0 = RQ.summary(qs, T0);
check('summary at T0: nothing due, total 2, nextDue = earliest', sum0.total === 2 && sum0.due === 0 && sum0.nextDue === RQ.addDays(T0, 1), JSON.stringify(sum0));
const sumMid = RQ.summary(qs, mid);
check('summary at +1d: 1 due of 2', sumMid.due === 1 && sumMid.total === 2 && sumMid.items[0].key === 'lesson:q1');
const later = new Date(T0.getTime() + 2 * DAY);
check('dueItems sorted by dueAt (earlier first)', RQ.dueItems(qs, later).map(x => x.questionId).join(',') === 'q1,q2');
check('empty summary', JSON.stringify(RQ.summary({}, T0)) === JSON.stringify({ total: 0, due: 0, items: [], nextDue: null }));

console.log('\n----');
if (failures > 0) {
    console.error(`REVIEW QUEUE TESTS FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('REVIEW QUEUE TESTS PASSED');
