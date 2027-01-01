# Assessment and Review

Assessment in the GenAI course combines per-lesson adaptive quizzes, spaced review of missed questions, and staged capstone rubrics.

## Quizzes

`quiz-system.js` renders four question types (multiple-choice, `mcq-code` spot-the-bug, `code-completion`, and keyboard-accessible `ordering`). Each question scores 0 or 1; the ad-hoc pass threshold is `passingScore` (60% for five-question quizzes). Question and option order are shuffled per attempt, with original indices mapped back at scoring time. An end-of-quiz **Review mode** shows every question with the learner's pick, the correct answer, and each `explanation`. Lesson quizzes gate progression via prerequisites; the header offers a placement test (five core questions plus a track bonus, 60% to skip Foundations) and a builder/researcher/leader learning path.

## Spaced review

Missed questions enter an additive `reviewQueue` stored inside the progress object. `review-queue.js` implements SM-2-lite intervals of 1, 3, and 7 days: a wrong answer resets to 1 day and a correct answer at 7 days graduates the card. The sidebar Review surface and a lesson-level "Review N due" button start a review quiz from due questions (capped at 10), which updates the queue rather than rescoring the lesson. Queue state is unit-tested and travels through export/import and Supabase sync.

## Capstones and certificate

Each of the four capstones renders a 5-row × 4-level self-grade rubric (pass ≥14/20 with at least 3 per row) with per-row evidence links; self-scores persist in progress. Passing all four earns **Portfolio-Complete+** (the earlier 3-of-3 tier is grandfathered). On completion, `certificate.js` draws a PNG certificate client-side with name, date, track, lesson count, average score, and submitted capstones; `certificateIssuedAt` is stored in progress. A local-only "Was this lesson useful?" thumbs up/down widget (`usefulness.js`) records per-device feedback under its own storage key and is included in progress exports.

See [Content Model](content-model.md), [Progress and PWA](progress-and-pwa.md), and [Runtime and Client Modules](../tools/runtime-and-client-modules.md).

Last updated: 2027-01-01 | Sources: README.md, quiz-system.js, review-queue.js, rubric.js, certificate.js, usefulness.js, docs/SUSTAINABILITY_PROCESS.md
