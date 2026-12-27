#!/usr/bin/env node
// Unit tests for the C2 quiz types + scoring math (PLAN 2026-12 D4 / C2).
// Runs in plain Node with a tiny DOM stub: quiz-system.js only needs
// `window`, `document.getElementById` (null) and `window.course` for scoring.
//
// Run locally: node scripts/test-quiz-types.mjs

import { createRequire } from 'node:module';

let markCalls = [];
globalThis.window = {
    course: {
        currentLessonId: 'test_lesson',
        markLessonComplete(id, score, weak) { markCalls.push({ id, score, weak }); },
        adaptiveLearning() {},
    },
};
globalThis.document = { getElementById: () => null, querySelectorAll: () => [] };

const require = createRequire(import.meta.url);
const QuizSystem = require('../quiz-system.js');

let failures = 0;
function check(name, cond, detail = '') {
    if (cond) console.log(`  ok:  ${name}`);
    else { console.error(`  FAIL: ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}

// A mixed 5-question quiz covering every type (2 MCQ incl. 1 mcq-code).
const quiz = {
    id: 'mixed_quiz',
    title: 'Mixed quiz',
    passingScore: 60,
    timeLimit: 300,
    questions: [
        {
            id: 'q1', type: 'multiple-choice', question: 'Pick A',
            options: [
                { text: 'A', isCorrect: true }, { text: 'B', isCorrect: false },
                { text: 'C', isCorrect: false }, { text: 'D', isCorrect: false },
            ],
            explanation: 'A', difficulty: 1, concept: 'Concept MCQ',
        },
        {
            id: 'q2', type: 'mcq-code', question: 'Spot the bug', code: 'result = chain.run(prompt)',
            options: [
                { text: 'Uses the deprecated run API', isCorrect: true }, { text: 'No bug', isCorrect: false },
                { text: 'Missing import', isCorrect: false }, { text: 'Wrong indentation', isCorrect: false },
            ],
            explanation: 'Use invoke', difficulty: 2, concept: 'Concept CodeMcq',
        },
        {
            id: 'q3', type: 'code-completion', question: 'Complete the call',
            code: 'llm = ChatOpenAI(model="o4-mini", reasoning_effort="___")',
            answers: ['low', 'minimal'],
            explanation: 'low caps reasoning effort', difficulty: 2, concept: 'Concept Completion',
        },
        {
            id: 'q4', type: 'ordering', question: 'Order the steps',
            items: ['Step one', 'Step two', 'Step three', 'Step four'],
            correctOrder: [2, 0, 3, 1],
            explanation: '2,0,3,1', difficulty: 2, concept: 'Concept Ordering',
        },
        {
            id: 'q5', type: 'multiple-choice', question: 'Pick B',
            options: [
                { text: 'A', isCorrect: false }, { text: 'B', isCorrect: true },
                { text: 'C', isCorrect: false }, { text: 'D', isCorrect: false },
            ],
            explanation: 'B', difficulty: 1, concept: 'Concept MCQ2',
        },
    ],
};

function answerQuestion(qs, displayIdx, correct) {
    const q = qs._origQuestion(displayIdx);
    const type = q.type || 'multiple-choice';
    if (type === 'ordering') {
        const good = q.correctOrder.slice();
        let bad = good.slice().reverse();
        if (bad.join(',') === good.join(',')) bad = good.slice(1).concat(good[0]); // in case of palindromic order
        qs.userAnswers[displayIdx] = correct ? good : bad;
    } else if (type === 'code-completion') {
        qs.userAnswers[displayIdx] = correct ? `  ${q.answers[0].toUpperCase()}  ` : 'not-an-answer';
    } else {
        const map = qs.optionOrder[displayIdx];
        const correctOrig = q.options.findIndex(o => o.isCorrect);
        const wrongOrig = q.options.findIndex(o => !o.isCorrect);
        qs.userAnswers[displayIdx] = map.indexOf(correct ? correctOrig : wrongOrig);
    }
}

// --- 1. Score math: 0/20/40/60/80/100 achievable for 5 mixed-type questions ---
console.log('\n[1/4] Score math across all types (0/1 per question, 5 questions)');
const achievable = [];
for (let k = 0; k <= 5; k++) {
    const qs = new QuizSystem();
    qs.startQuiz(quiz);
    // questionOrder is shuffled; answer the first k DISPLAY questions correctly
    for (let i = 0; i < 5; i++) answerQuestion(qs, i, i < k);
    markCalls = [];
    qs.endQuiz();
    achievable.push(qs.score);
    check(`k=${k} correct → ${k * 20}%`, qs.score === k * 20, `got ${qs.score}`);
    check(`k=${k}: markLessonComplete called with ${k * 20}%`, markCalls.length === 1 && markCalls[0].score === k * 20, JSON.stringify(markCalls));
}
check('achievable totals are exactly 0,20,40,60,80,100', JSON.stringify(achievable) === '[0,20,40,60,80,100]', JSON.stringify(achievable));

// --- 2. Code-completion answer normalization --------------------------------
console.log('\n[2/4] code-completion normalization');
const qs2 = new QuizSystem();
const cq = quiz.questions[2];
check('exact match', qs2._isCodeAnswerCorrect(cq, 'low') === true);
check('case-folded + trimmed', qs2._isCodeAnswerCorrect(cq, '  LOW  ') === true);
check('alternate accepted answer', qs2._isCodeAnswerCorrect(cq, 'minimal') === true);
check('wrong answer rejected', qs2._isCodeAnswerCorrect(cq, 'high') === false);
check('empty rejected', qs2._isCodeAnswerCorrect(cq, '   ') === false);
const multiWord = { answers: ['answer_b, answer_a'] };
check('internal whitespace collapsed on match', qs2._isCodeAnswerCorrect(multiWord, ' Answer_B,   answer_A ') === true);

// --- 3. Ordering mapping + all-or-nothing --------------------------------
console.log('\n[3/4] ordering shuffle mapping + all-or-nothing');
const oq = quiz.questions[3];
check('correct permutation accepted', qs2._isOrderingCorrect(oq, [2, 0, 3, 1]) === true);
const swapped = [0, 2, 3, 1]; // 2 of 4 positions right
check('partial (2/4 positions) scores 0 (all-or-nothing)', qs2._isOrderingCorrect(oq, swapped) === false);
check('original item order is a permutation of 0..3', [...oq.correctOrder].sort().join(',') === '0,1,2,3');

let neverPreSorted = true;
for (let trial = 0; trial < 40; trial++) {
    const qs = new QuizSystem();
    qs.startQuiz(quiz);
    for (let i = 0; i < 5; i++) {
        const q = qs._origQuestion(i);
        if (q.type === 'ordering') {
            const shown = qs.optionOrder[i];
            if (qs._isOrderingCorrect(q, shown)) neverPreSorted = false;
        }
    }
    qs.cancelQuiz();
}
check('ordering items are never shown pre-sorted (40 shuffles)', neverPreSorted);

// --- 4. Weak concepts + mixed correctness by type --------------------------
console.log('\n[4/4] Weak-concept tracking + type correctness');
{
    const qs = new QuizSystem();
    qs.startQuiz(quiz);
    // Answer every question wrongly, but also check a type-specific all-correct run
    for (let i = 0; i < 5; i++) answerQuestion(qs, i, false);
    qs.endQuiz();
    const expectedWeak = ['Concept MCQ', 'Concept CodeMcq', 'Concept Completion', 'Concept Ordering', 'Concept MCQ2'];
    check('all-wrong adds every missed concept', expectedWeak.every(c => qs.weakConcepts.includes(c)), JSON.stringify(qs.weakConcepts));
    check('all-wrong score = 0', qs.score === 0, String(qs.score));

    const qsAll = new QuizSystem();
    qsAll.startQuiz(quiz);
    for (let i = 0; i < 5; i++) answerQuestion(qsAll, i, true);
    qsAll.endQuiz();
    check('all-correct (incl. code-completion + ordering) = 100', qsAll.score === 100, String(qsAll.score));
    check('all-correct has no weak concepts', qsAll.weakConcepts.length === 0, JSON.stringify(qsAll.weakConcepts));
    check('_lastScore keeps per-question records for review', qsAll._lastScore.userOriginalAnswers.length === 5 && qsAll._lastScore.userOriginalAnswers.every(r => r.correct === true));
}

// --- 5. Unconfirmed answers are committed at submit/timeout ----------------
console.log('\n[5/6] Unconfirmed drafts/arrangements count at submit');
{
    // code-completion typed but never checked
    const qs = new QuizSystem();
    qs.startQuiz(quiz);
    let compIdx = -1;
    for (let i = 0; i < 5; i++) {
        if ((qs._origQuestion(i).type || '') === 'code-completion') compIdx = i;
    }
    for (let i = 0; i < 5; i++) {
        if (i !== compIdx) answerQuestion(qs, i, false);
    }
    const cq2 = qs._origQuestion(compIdx);
    qs.textDrafts[compIdx] = `  ${cq2.answers[0].toUpperCase()} `; // unconfirmed: userAnswers stays null
    qs.endQuiz();
    check('unconfirmed code-completion draft is scored (20%)', qs.score === 20, String(qs.score));
    const rec = qs._lastScore.userOriginalAnswers.find(r => r.type === 'code-completion');
    check('review record keeps the draft answer as correct', rec && rec.answer === qs._lastScore.userOriginalAnswers.find(r => r.type === 'code-completion').answer && rec.correct === true, JSON.stringify(rec));

    // ordering arrangement moved but never checked
    const qs2b = new QuizSystem();
    qs2b.startQuiz(quiz);
    let oi = -1;
    for (let i = 0; i < 5; i++) { if ((qs2b._origQuestion(i).type || '') === 'ordering') oi = i; }
    for (let i = 0; i < 5; i++) { if (i !== oi) answerQuestion(qs2b, i, false); }
    qs2b.orderingPicks[oi] = qs2b._origQuestion(oi).correctOrder.slice(); // moved but never pressed "Check order"
    qs2b.orderingTouched[oi] = true;
    qs2b.endQuiz();
    check('unconfirmed ordering arrangement is scored (20%)', qs2b.score === 20, String(qs2b.score));

    // ordering never touched -> stays skipped (review shows null, not a wrong answer)
    const qs2c = new QuizSystem();
    qs2c.startQuiz(quiz);
    for (let i = 0; i < 5; i++) answerQuestion(qs2c, i, false);
    let oc = -1;
    for (let i = 0; i < 5; i++) { if ((qs2c._origQuestion(i).type || '') === 'ordering') oc = i; }
    qs2c.userAnswers[oc] = null;
    qs2c.endQuiz();
    const orec = qs2c._lastScore.userOriginalAnswers.find(r => r.type === 'ordering');
    check('untouched ordering stays skipped (answer null)', orec && orec.answer === null && orec.correct === false, JSON.stringify(orec));

    // untouched code-completion blank (no draft) remains skipped -> 0
    const qs3 = new QuizSystem();
    qs3.startQuiz(quiz);
    for (let i = 0; i < 5; i++) answerQuestion(qs3, i, false);
    qs3.textDrafts = new Array(5).fill(null);
    for (let i = 0; i < 5; i++) { if ((qs3._origQuestion(i).type || '') === 'code-completion') qs3.userAnswers[i] = null; }
    qs3.endQuiz();
    check('truly untouched code-completion stays skipped (0)', qs3.score === 0, String(qs3.score));
}

// --- 6. Production content regressions -------------------------------------
console.log('\n[6/6] Production content regressions');
{
    const fs = require('node:fs');
    const path = require('node:path');
    const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
    const mcp = JSON.parse(fs.readFileSync(path.join(root, 'lessons/research/mcp_tool_integration.json'), 'utf8'));
    const q7 = mcp.quiz.questions.find(q => q.id === 'q7');
    check('MCP q7 exists as code-completion', !!q7 && q7.type === 'code-completion');
    check('MCP q7 answers are quoted Python string literals (no bare safe_calculate)', q7.answers.every(a => /^["']safe_calculate["']$/.test(a)) && !q7.answers.includes('safe_calculate'), JSON.stringify(q7.answers));
    check('MCP q7 has exactly one ___ blank', (q7.code.match(/___/g) || []).length === 1);

    const reason = JSON.parse(fs.readFileSync(path.join(root, 'lessons/expert/reasoning_models.json'), 'utf8'));
    const oqProd = reason.quiz.questions.find(q => q.type === 'ordering');
    check('production ordering question exercises a non-identity correctOrder', !!oqProd && oqProd.correctOrder.join(',') !== '0,1,2,3', oqProd && oqProd.correctOrder.join(','));

    const agents = JSON.parse(fs.readFileSync(path.join(root, 'lessons/research/practical_agents.json'), 'utf8'));
    const aq4 = agents.quiz.questions.find(q => q.id === 'q4');
    check('Agents q4 concept is in the lesson concepts list', !!aq4 && agents.concepts.includes(aq4.concept), aq4 && aq4.concept);
}

console.log('\n----');
if (failures > 0) {
    console.error(`QUIZ TYPE TESTS FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('QUIZ TYPE TESTS PASSED');
