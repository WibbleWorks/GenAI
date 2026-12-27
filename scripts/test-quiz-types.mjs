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

console.log('\n----');
if (failures > 0) {
    console.error(`QUIZ TYPE TESTS FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('QUIZ TYPE TESTS PASSED');
