// Generative AI & Machine Learning Course - Quiz System
// ====================================================
//
// Question types (docs/lesson.schema.json, PLAN 2026-12 D4/C2):
//   multiple-choice : pick 1 of 4 shuffled options
//   mcq-code        : multiple-choice with a code snippet shown above the options
//   code-completion : `code` containing a ___ blank + accepted `answers[]`
//                     (trimmed + case-folded match); checked with a button/Enter
//   ordering        : 4 `items` reordered with Up/Down buttons; `correctOrder`
//                     is a permutation of original item indices (0..3)
//
// Every type scores 0 or 1 per question, so the score math stays
// 0/20/40/60/80/100 for a 5-question quiz. Shuffle maps (`questionOrder`,
// `optionOrder`) keep correctness/weak-concept tracking in original indices.

class QuizSystem {
    constructor() {
        this.currentQuiz = null;
        this.currentQuestionIndex = 0;
        this.userAnswers = [];
        this.score = 0;
        this.quizContainer = null;
        this.quizDisplay = null;
        this.weakConcepts = [];
        this.correctCount = 0;
        this.timeLeft = 0;
        this.timer = null;
        this.startTime = null;
        this.timeLimit = 0;
        this._lastQuiz = null; // snapshot for restart after endQuiz clears state

        // T5.7 - shuffle maps: question display order -> original index,
        // and per-question: option display index -> original option index.
        // This lets us keep weakConcept/correct tracking stable across restarts
        // while preventing memorization by position.
        // For ordering questions optionOrder[i] is the initial shuffled item
        // permutation (display position -> original item index).
        this.questionOrder = [];
        this.optionOrder = []; // array of maps, indexed by display position

        // C2: ordering working state (current item order per display question,
        // as original item indices) and code-completion drafts.
        this.orderingPicks = [];
        this.orderingTouched = [];
        this.textDrafts = [];

        this.init();
    }

    init() {
        this.quizContainer = document.getElementById('quizContainer');
    }

    // Fisher-Yates shuffle. Returns a new array.
    _shuffle(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    _escapeHtml(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    _normAnswer(s) {
        return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');
    }

    _isCodeAnswerCorrect(question, raw) {
        const got = this._normAnswer(raw);
        if (!got) return false;
        return (question.answers || []).some(a => this._normAnswer(a) === got);
    }

    _isOrderingCorrect(question, picks) {
        if (!Array.isArray(picks)) return false;
        const co = question.correctOrder || [];
        if (picks.length !== co.length) return false;
        return picks.every((v, i) => v === co[i]);
    }

    _announce(msg) {
        const live = document.getElementById('quizLiveStatus');
        if (live) live.textContent = msg || '';
    }

    // Cancel any in-progress quiz (used when switching lessons)
    cancelQuiz() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.currentQuiz = null;
        this.currentQuestionIndex = 0;
        this.userAnswers = [];
        this._lastQuiz = null;
        this.questionOrder = [];
        this.optionOrder = [];
        this.orderingPicks = [];
        this.orderingTouched = [];
        this.textDrafts = [];
        if (this.quizContainer) {
            this.quizContainer.innerHTML = '';
            this.quizContainer.classList.remove('show');
        }
    }

    startQuiz(quiz) {
        if (!quiz || !quiz.questions || quiz.questions.length === 0) {
            console.error('Cannot start quiz: missing questions', quiz);
            return;
        }

        // Clear any previous timer/quiz
        this.cancelQuiz();

        this.currentQuiz = quiz;
        this._lastQuiz = quiz;
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.weakConcepts = [];
        this.correctCount = 0;
        this.timeLeft = quiz.timeLimit || 300;
        this.timeLimit = quiz.timeLimit || 300;

        // T5.7 - Shuffle question order, and shuffle each question's options
        // (or ordering items), tracking the mapping so we can still compute
        // correctness and weak concepts against original indices.
        const n = quiz.questions.length;
        this.questionOrder = this._shuffle([...Array(n).keys()]);
        this.optionOrder = [];
        this.orderingPicks = [];
        this.orderingTouched = new Array(n).fill(false);
        this.textDrafts = new Array(n).fill(null);
        this.questionOrder.forEach(origIdx => {
            const q = quiz.questions[origIdx];
            const type = q.type || 'multiple-choice';
            if (type === 'ordering') {
                const items = q.items || [];
                let perm = this._shuffle([...Array(items.length).keys()]);
                // Never present the already-correct order pre-sorted.
                if (items.length > 1 && this._isOrderingCorrect(q, perm)) {
                    perm = perm.slice(1).concat(perm[0]);
                }
                this.optionOrder.push(perm);
                this.orderingPicks.push(perm.slice());
            } else if (type === 'code-completion') {
                this.optionOrder.push([]);
                this.orderingPicks.push([]);
            } else {
                const opts = q.options || [];
                this.optionOrder.push(this._shuffle([...Array(opts.length).keys()]));
                this.orderingPicks.push([]);
            }
        });
        // userAnswers[i] holds, by question type:
        //   MCQs: the DISPLAY index the user picked (or null) -> map via optionOrder
        //   code-completion: the raw typed string (or null)
        //   ordering: array of original item indices in the user's order (or null)
        this.userAnswers = new Array(n).fill(null);

        // Start timer
        this.startTime = Date.now();
        this.updateTimer();
        this.timer = setInterval(() => this.updateTimer(), 1000);

        // Show quiz in panel
        if (this.quizContainer) {
            this.quizContainer.innerHTML = this.getQuizHTML();
            this.quizContainer.classList.add('show');
            // Now display the first question with proper event listeners
            this.displayQuestion();
        }

        console.log(`Started quiz: ${quiz.title} (shuffled)`);
    }

    // Resolve the original question given the current (shuffled) display position
    _origQuestion(displayIdx) {
        const origIdx = this.questionOrder[displayIdx];
        return this.currentQuiz.questions[origIdx];
    }

    // Resolve the original option object the user picked, given (displayIdx, pickedDisplayIdx)
    _origOption(displayIdx, pickedDisplayIdx) {
        const q = this._origQuestion(displayIdx);
        const optionMap = this.optionOrder[displayIdx];
        const origOptionIdx = optionMap[pickedDisplayIdx];
        return q.options[origOptionIdx];
    }

    updateTimer() {
        if (!this.currentQuiz) return;

        const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
        this.timeLeft = Math.max(0, this.timeLimit - elapsed);

        const timerDisplay = document.getElementById('quizTimer');
        if (timerDisplay) {
            const minutes = Math.floor(this.timeLeft / 60);
            const seconds = this.timeLeft % 60;
            timerDisplay.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
        }

        if (this.timeLeft <= 0) {
            this.endQuiz();
        }
    }

    displayQuestion() {
        if (!this.currentQuiz) return;

        const question = this._origQuestion(this.currentQuestionIndex);
        const questionElement = document.getElementById('quizQuestion');
        const optionsElement = document.getElementById('quizOptions');
        const progressElement = document.getElementById('quizProgress');
        const timerElement = document.getElementById('quizTimer');

        if (questionElement && optionsElement) {
            const type = question.type || 'multiple-choice';
            const tag = type === 'mcq-code' ? '<span class="quiz-type-tag">🧪 code-reading</span>'
                : type === 'code-completion' ? '<span class="quiz-type-tag">⌨️ code-completion</span>'
                : type === 'ordering' ? '<span class="quiz-type-tag">🔢 ordering</span>' : '';
            // mcq-code shows its snippet above the options. code-completion
            // renders the template (with the inline blank) inside the options area.
            const code = (type === 'mcq-code' && question.code)
                ? `<pre class="quiz-code" tabindex="0" role="region" aria-label="Code block"><code>${this._escapeHtml(question.code)}</code></pre>` : '';
            questionElement.innerHTML = `<h3>${question.question}</h3>${tag}${code}`;

            // Update progress
            if (progressElement) {
                progressElement.textContent = `Question ${this.currentQuestionIndex + 1} of ${this.currentQuiz.questions.length}`;
            }

            // Update timer
            if (timerElement) {
                const minutes = Math.floor(this.timeLeft / 60);
                const seconds = this.timeLeft % 60;
                timerElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            }

            // Update navigation buttons
            this.updateNavigation();

            // Rebuild the answer area for this question type
            this.addOptionHandlers();
        }
    }

    addOptionHandlers() {
        const optionsContainer = document.getElementById('quizOptions');
        if (!optionsContainer) return;

        const currentQIndex = this.currentQuestionIndex;
        const question = this._origQuestion(currentQIndex);
        const type = question.type || 'multiple-choice';
        this._announce('');

        if (type === 'code-completion') {
            this._renderCodeCompletion(optionsContainer, currentQIndex, question);
            return;
        }
        if (type === 'ordering') {
            this._renderOrdering(optionsContainer, currentQIndex, question);
            return;
        }

        const optionMap = this.optionOrder[currentQIndex];

        // Rebuild the options HTML from the SHUFFLED display order
        let optionsHTML = '';
        optionMap.forEach((origOptionIdx, displayIdx) => {
            const option = question.options[origOptionIdx];
            const letter = String.fromCharCode(65 + displayIdx);
            const isSelected = this.userAnswers[currentQIndex] === displayIdx;
            const isAnswered = this.userAnswers[currentQIndex] !== null;

            let classes = 'quiz-option';
            if (isAnswered) {
                if (isSelected) {
                    classes += ' selected';
                    if (option.isCorrect) {
                        classes += ' correct';
                    } else {
                        classes += ' incorrect';
                    }
                } else if (option.isCorrect) {
                    // This is the correct answer but not selected
                    classes += ' correct-unselected';
                }
            } else if (isSelected) {
                classes += ' selected';
            }

            optionsHTML += `
                <div class="${classes}" data-index="${displayIdx}" data-question="${currentQIndex}" role="button" tabindex="0" aria-label="Option ${letter}: ${this._escapeHtml(option.text)}">
                    <span class="option-letter">${letter}</span>
                    <span class="quiz-option-label">${option.text}</span>
                </div>
            `;
        });

        // Replace the entire options container HTML
        optionsContainer.innerHTML = optionsHTML;

        // Now add event listeners to the new options
        const newOptions = optionsContainer.querySelectorAll('.quiz-option');
        const quizSystem = this;

        newOptions.forEach(option => {
            const handleSelect = function(e) {
                // Allow keyboard activation (Enter / Space) and mouse click
                if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
                if (e.type === 'keydown') e.preventDefault();

                if (quizSystem.userAnswers[currentQIndex] !== null) return;

                // displayIdx = the SHUFFLED position the user clicked. We store
                // this and map back to the original option via optionOrder at scoring time.
                const displayIdx = parseInt(this.dataset.index, 10);
                quizSystem.userAnswers[currentQIndex] = displayIdx;

                // Track weak concept if the picked (original) option is incorrect
                const q = quizSystem._origQuestion(currentQIndex);
                const origOpt = q.options[quizSystem.optionOrder[currentQIndex][displayIdx]];
                if (!origOpt.isCorrect) {
                    if (q.concept && !quizSystem.weakConcepts.includes(q.concept)) {
                        quizSystem.weakConcepts.push(q.concept);
                    }
                }

                // Re-render options to show selected/correct/incorrect states
                quizSystem.addOptionHandlers();
            };
            option.addEventListener('click', handleSelect);
            option.addEventListener('keydown', handleSelect);
        });
    }

    // C2: code-completion — render `code` with an inline input at the `___` blank.
    _renderCodeCompletion(container, qIndex, question) {
        const answered = typeof this.userAnswers[qIndex] === 'string';
        const value = answered ? this.userAnswers[qIndex] : (this.textDrafts[qIndex] || '');
        const parts = String(question.code || '').split('___');
        let codeHtml = '';
        parts.forEach((part, i) => {
            codeHtml += this._escapeHtml(part);
            if (i < parts.length - 1) {
                codeHtml += `<input type="text" id="quizBlankInput" class="quiz-blank-input" aria-label="Fill in the blank in the code" autocomplete="off" autocapitalize="off" spellcheck="false" value="${this._escapeHtml(value)}"${answered ? ' disabled' : ''}>`;
            }
        });
        const correct = answered ? this._isCodeAnswerCorrect(question, this.userAnswers[qIndex]) : null;
        const firstAnswer = (question.answers || [])[0] || '';
        const feedback = answered
            ? (correct
                ? '<p class="quiz-feedback quiz-correct" role="status">✓ Correct</p>'
                : `<p class="quiz-feedback quiz-incorrect" role="status">✗ Not quite. Accepted answer: <code>${this._escapeHtml(firstAnswer)}</code></p>`)
            : '<p class="quiz-feedback" id="quizBlankFeedback" role="status">Fill in the blank, then check your answer.</p>';

        let html = `<p class="quiz-instruction">Complete the code by filling in the blank.</p>
            <pre class="quiz-code quiz-code-completion" tabindex="0" role="region" aria-label="Code block with blank"><code>${codeHtml}</code></pre>
            ${feedback}`;
        if (!answered) html += '<button type="button" class="btn-primary" id="quizCheckBtn">Check answer</button>';
        container.innerHTML = html;
        if (answered) return;

        const input = container.querySelector('#quizBlankInput');
        const checkBtn = container.querySelector('#quizCheckBtn');
        const feedbackEl = container.querySelector('#quizBlankFeedback');
        const quizSystem = this;
        const doCheck = function () {
            const raw = input ? input.value : '';
            if (!raw.trim()) {
                if (feedbackEl) feedbackEl.textContent = 'Type an answer first.';
                quizSystem._announce('Type an answer first.');
                if (input) input.focus();
                return;
            }
            quizSystem.userAnswers[qIndex] = raw;
            const ok = quizSystem._isCodeAnswerCorrect(question, raw);
            if (!ok && question.concept && !quizSystem.weakConcepts.includes(question.concept)) {
                quizSystem.weakConcepts.push(question.concept);
            }
            quizSystem.addOptionHandlers();
            quizSystem._announce(ok ? 'Correct.' : `Not quite. Accepted answer: ${firstAnswer}`);
        };
        if (checkBtn) checkBtn.addEventListener('click', doCheck);
        if (input) {
            input.addEventListener('input', function () { quizSystem.textDrafts[qIndex] = input.value; });
            input.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') { e.preventDefault(); doCheck(); }
            });
        }
    }

    // C2: ordering — Up/Down buttons reorder the 4 items; keyboard accessible
    // native buttons + persistent aria-live announcements on the quiz live region.
    _renderOrdering(container, qIndex, question) {
        const picks = (this.orderingPicks[qIndex] || []).slice();
        const items = question.items || [];
        const answered = Array.isArray(this.userAnswers[qIndex]);
        const correctOrder = question.correctOrder || [];
        const shownPicks = answered ? this.userAnswers[qIndex] : picks;

        let html = '<p class="quiz-instruction" id="orderingHelp">Put the steps in the right order with the Up and Down buttons, then check your answer.</p>';
        html += '<ol class="ordering-list" aria-describedby="orderingHelp">';
        shownPicks.forEach((origIdx, pos) => {
            const text = items[origIdx];
            const correctPos = answered && correctOrder[pos] === origIdx;
            let cls = 'ordering-item';
            if (answered) cls += correctPos ? ' correct' : ' incorrect';
            const upDisabled = answered || pos === 0;
            const downDisabled = answered || pos === shownPicks.length - 1;
            const shortText = String(text).length > 60 ? String(text).slice(0, 57) + '…' : String(text);
            html += `<li class="${cls}" data-orig="${origIdx}">
                <span class="ordering-pos" aria-hidden="true">${pos + 1}</span>
                <span class="ordering-text">${this._escapeHtml(text)}</span>
                <span class="ordering-mark" aria-hidden="true">${answered ? (correctPos ? '✓' : '✗') : ''}</span>
                ${answered ? `<span class="sr-only">${correctPos ? 'correct position' : 'wrong position'}</span>` : ''}
                <span class="ordering-actions">
                    <button type="button" class="btn-small ordering-move" data-move="up" data-pos="${pos}" data-orig="${origIdx}" aria-label="Move up: ${this._escapeHtml(shortText)}" ${upDisabled ? 'disabled' : ''}>↑</button>
                    <button type="button" class="btn-small ordering-move" data-move="down" data-pos="${pos}" data-orig="${origIdx}" aria-label="Move down: ${this._escapeHtml(shortText)}" ${downDisabled ? 'disabled' : ''}>↓</button>
                </span>
            </li>`;
        });
        html += '</ol>';
        if (answered) {
            const ok = this._isOrderingCorrect(question, this.userAnswers[qIndex]);
            html += `<p class="quiz-feedback ${ok ? 'quiz-correct' : 'quiz-incorrect'}" role="status">${ok ? '✓ Correct order' : '✗ Not quite — correct positions are marked ✓; the rest still need moving.'}</p>`;
        } else {
            html += '<button type="button" class="btn-primary" id="quizCheckBtn">Check order</button>';
        }
        container.innerHTML = html;
        if (answered) return;

        const quizSystem = this;
        container.querySelectorAll('.ordering-move').forEach(btn => {
            btn.addEventListener('click', function () {
                const pos = parseInt(this.dataset.pos, 10);
                const dir = this.dataset.move === 'up' ? -1 : 1;
                const nextPos = pos + dir;
                const arr = quizSystem.orderingPicks[qIndex];
                if (nextPos < 0 || nextPos >= arr.length) return;
                [arr[pos], arr[nextPos]] = [arr[nextPos], arr[pos]];
                quizSystem.orderingPicks[qIndex] = arr;
                quizSystem.orderingTouched[qIndex] = true;
                const orig = this.dataset.orig;
                const move = this.dataset.move;
                quizSystem.addOptionHandlers();
                // Keep keyboard focus on the moved item's controls
                const sameDir = container.querySelector(`.ordering-move[data-orig="${orig}"][data-move="${move}"]`);
                const otherDir = container.querySelector(`.ordering-move[data-orig="${orig}"][data-move="${move === 'up' ? 'down' : 'up'}"]`);
                const target = (sameDir && !sameDir.disabled) ? sameDir
                    : ((otherDir && !otherDir.disabled) ? otherDir : container.querySelector('#quizCheckBtn'));
                if (target) target.focus();
                const text = items[parseInt(orig, 10)];
                quizSystem._announce(`Moved to position ${nextPos + 1} of ${arr.length}: ${text}`);
            });
        });
        const checkBtn = container.querySelector('#quizCheckBtn');
        if (checkBtn) checkBtn.addEventListener('click', function () {
            const answer = quizSystem.orderingPicks[qIndex].slice();
            quizSystem.userAnswers[qIndex] = answer;
            const ok = quizSystem._isOrderingCorrect(question, answer);
            if (!ok && question.concept && !quizSystem.weakConcepts.includes(question.concept)) {
                quizSystem.weakConcepts.push(question.concept);
            }
            quizSystem.addOptionHandlers();
            quizSystem._announce(ok ? 'Correct order.' : 'Not quite. Correct positions are marked.');
        });
    }

    updateNavigation() {
        const prevBtn = document.getElementById('quizPrev');
        const nextBtn = document.getElementById('quizNext');
        const submitBtn = document.getElementById('quizSubmit');

        if (prevBtn) {
            prevBtn.style.display = this.currentQuestionIndex > 0 ? 'inline-flex' : 'none';
        }

        if (nextBtn && submitBtn) {
            if (this.currentQuestionIndex < this.currentQuiz.questions.length - 1) {
                nextBtn.style.display = 'inline-flex';
                submitBtn.style.display = 'none';
            } else {
                nextBtn.style.display = 'none';
                submitBtn.style.display = 'inline-flex';
            }
        }
    }

    nextQuestion() {
        if (this.currentQuestionIndex < this.currentQuiz.questions.length - 1) {
            this.currentQuestionIndex++;
            this.displayQuestion();
        }
    }

    prevQuestion() {
        if (this.currentQuestionIndex > 0) {
            this.currentQuestionIndex--;
            this.displayQuestion();
        }
    }

    endQuiz() {
        // Clear timer
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }

        // Deduplicate weak concepts (single source of truth is the click handler)
        const weakConcepts = [...new Set(this.weakConcepts)];

        // Score every question (0/1 per question, all types) against the
        // ORIGINAL quiz, mapping display answers back through the shuffle maps.
        let correctCount = 0;
        const numQuestions = this.currentQuiz.questions.length;
        const userOriginalAnswers = [];
        const missedQuestions = [];
        const reviewResults = [];
        this.userAnswers.forEach((displayAns, displayQIdx) => {
            const origQuestionIdx = this.questionOrder[displayQIdx];
            const q = this.currentQuiz.questions[origQuestionIdx];
            const type = q.type || 'multiple-choice';
            let record;
            let correct = false;
            let answered = false;

            if (type === 'code-completion') {
                // An unconfirmed draft typed into the blank still counts as the
                // learner's answer when the quiz is submitted / times out.
                const draft = (typeof displayAns === 'string') ? displayAns : this.textDrafts[displayQIdx];
                if (typeof draft === 'string' && draft.trim() !== '') {
                    answered = true;
                    correct = this._isCodeAnswerCorrect(q, draft);
                    record = { origQuestionIdx, type, answer: draft, correct };
                } else {
                    record = { origQuestionIdx, type, answer: null, correct: false };
                }
            } else if (type === 'ordering') {
                // Same discipline: the arrangement currently on screen is the
                // answer even if the learner never pressed "Check order".
                let picks = displayAns;
                const current = this.orderingPicks[displayQIdx];
                // Only an arrangement the learner actually moved counts; an untouched
                // question stays skipped (same "draft" discipline as code-completion).
                if (!Array.isArray(picks) && this.orderingTouched[displayQIdx] && Array.isArray(current) && current.length === ((q.items || []).length)) {
                    picks = current.slice();
                }
                if (Array.isArray(picks)) {
                    answered = true;
                    correct = this._isOrderingCorrect(q, picks);
                    record = { origQuestionIdx, type, answer: picks.slice(), correct };
                } else {
                    record = { origQuestionIdx, type, answer: null, correct: false };
                }
            } else if (displayAns === null || displayAns === undefined) {
                record = { origQuestionIdx, type, answer: null, correct: false };
            } else {
                answered = true;
                const origOptionIdx = this.optionOrder[displayQIdx][displayAns];
                const option = q.options[origOptionIdx];
                correct = !!(option && option.isCorrect);
                record = { origQuestionIdx, origOptionIdx, type, correct };
            }

            if (correct) correctCount++;
            if ((!answered || !correct) && q.concept && !weakConcepts.includes(q.concept)) {
                weakConcepts.push(q.concept);
            }
            userOriginalAnswers.push(record);
            if (q.reviewKey) reviewResults.push({ key: q.reviewKey, correct });
            else if (!correct) missedQuestions.push({ questionId: q.id, concept: q.concept });
        });

        const finalScore = Math.round((correctCount / numQuestions) * 100);
        const totalQuestions = numQuestions;
        const correct = correctCount;
        const incorrect = totalQuestions - correct;

        this.correctCount = correct;
        this.score = finalScore;
        this.weakConcepts = weakConcepts;
        // Save score-state for review mode (T5.8) so reviewers can re-display
        // every question with the user's pick + the correct answer + explanation.
        this._lastScore = {
            quiz: this._lastQuiz,
            questionOrder: this.questionOrder.slice(),
            optionOrder: this.optionOrder.map(m => m.slice()),
            userAnswers: this.userAnswers.slice(),
            userOriginalAnswers,
            score: finalScore,
            correct,
            incorrect,
            weakConcepts
        };

        const quizSnapshot = this._lastQuiz;

        // Show results
        if (this.quizContainer) {
            this.quizContainer.innerHTML = this.getResultsHTML(finalScore, correct, incorrect, quizSnapshot);
        }

        // Notify course system. Spaced-review sessions update the review queue
        // (C3) instead of re-scoring the source lesson.
        if (window.course) {
            const isReview = !!(quizSnapshot && quizSnapshot.reviewMode);
            if (isReview) {
                if (window.course.finishReviewSession) window.course.finishReviewSession(reviewResults);
            } else {
                const currentLessonId = window.course.currentLessonId;
                if (currentLessonId) {
                    if (window.course.recordQuizMisses) window.course.recordQuizMisses(currentLessonId, missedQuestions);
                    window.course.markLessonComplete(currentLessonId, finalScore, this.weakConcepts);
                    window.course.adaptiveLearning(this.weakConcepts);
                }
            }
        }

        // Reset state but keep _lastQuiz + _lastScore so restart / review work
        this.currentQuiz = null;
        this.currentQuestionIndex = 0;
        this.userAnswers = [];

        console.log(`Quiz completed. Score: ${finalScore}%, Weak concepts: ${this.weakConcepts.join(', ')}`);
    }

    // T5.8 - Review mode: render every question with the user's pick, the
    // correct answer, and the per-question explanation. Reuses _lastScore.
    showReview() {
        const last = this._lastScore;
        if (!last || !last.quiz) {
            if (this.quizContainer) this.quizContainer.innerHTML = '<p>No quiz to review yet. Take a quiz first.</p>';
            return;
        }
        const q = last.quiz;
        const escape = (s) => this._escapeHtml(s);
        let html = `<div class="quiz-results"><h3>📋 Review: ${q.title}</h3>`;
        last.questionOrder.forEach((origQIdx, displayQIdx) => {
            const question = q.questions[origQIdx];
            const type = question.type || 'multiple-choice';
            const record = (last.userOriginalAnswers || [])[displayQIdx] || {};
            html += `<div style="margin: 1rem 0; padding: 0.75rem; background: var(--surface-light); border-radius: 6px;">`;
            html += `<p style="font-weight:600;">Q${displayQIdx + 1}. ${question.question}</p>`;

            if (type === 'mcq-code' && question.code) {
                html += `<pre class="quiz-code" tabindex="0" role="region" aria-label="Code block"><code>${escape(question.code)}</code></pre>`;
            }

            if (type === 'code-completion') {
                const given = record.answer;
                html += `<p class="quiz-review-answer">Your answer: ${given ? `<code>${escape(given)}</code>` : '(skipped)'} ${record.correct ? '✓ correct' : '✗ incorrect'}</p>`;
                html += `<p class="quiz-review-answer">Accepted: <code>${escape((question.answers || [])[0] || '')}</code></p>`;
            } else if (type === 'ordering') {
                const items = question.items || [];
                const given = Array.isArray(record.answer) ? record.answer.map(i => escape(items[i])).join(' → ') : '(skipped)';
                const correct = (question.correctOrder || []).map(i => escape(items[i])).join(' → ');
                html += `<p class="quiz-review-answer">Your order: ${given} ${record.correct ? '✓ correct' : '✗ incorrect'}</p>`;
                html += `<p class="quiz-review-answer">Correct order: ${correct}</p>`;
            } else {
                const optMap = last.optionOrder[displayQIdx];
                const displayAns = last.userAnswers[displayQIdx];
                const origOptIdx = displayAns === null ? null : optMap[displayAns];
                const correctOrigIdx = question.options.findIndex(o => o.isCorrect);
                optMap.forEach((origOptIdx2, dIdx) => {
                    const opt = question.options[origOptIdx2];
                    const letter = String.fromCharCode(65 + dIdx);
                    let cls = 'quiz-option';
                    let marker = '';
                    if (origOptIdx2 === correctOrigIdx) { cls += ' correct'; marker = ' ✓ correct'; }
                    if (origOptIdx === origOptIdx2 && opt.isCorrect) { /* already correct */ }
                    else if (origOptIdx === origOptIdx2 && !opt.isCorrect) { cls += ' incorrect'; marker = ' ✗ your answer'; }
                    else if (displayAns === null && origOptIdx2 === correctOrigIdx) { /* correct NOT selected */ }
                    html += `<div class="${cls}" style="cursor:default;"><span class="option-letter">${letter}</span><span class="quiz-option-label">${opt.text}${marker}</span></div>`;
                });
                if (displayAns === null) {
                    html += `<p style="color: var(--ai-red); font-size: 0.8rem;">You skipped this question.</p>`;
                }
            }
            if (question.explanation) {
                html += `<p style="color: var(--text-secondary); font-size: 0.85rem; margin-top:0.5rem;"><strong>Explanation:</strong> ${question.explanation}</p>`;
            }
            html += `</div>`;
        });
        html += `<button class="btn-secondary" onclick="quiz.closeReview()" style="margin-top:1rem;width:100%;">Back to results</button>`;
        html += `</div>`;
        if (this.quizContainer) this.quizContainer.innerHTML = html;
    }

    closeReview() {
        // Re-render the results screen from _lastScore
        const last = this._lastScore;
        if (!last || !last.quiz) return;
        if (this.quizContainer) {
            this.quizContainer.innerHTML = this.getResultsHTML(last.score, last.correct, last.incorrect, last.quiz);
        }
    }

    getQuizHTML() {
        if (!this.currentQuiz) return '';

        return `
            <div class="quiz-display">
                <div class="quiz-header">
                    <div>
                        <div class="quiz-title">${this.currentQuiz.title}</div>
                        <div class="quiz-info">
                            <span id="quizProgress">Question 1 of ${this.currentQuiz.questions.length}</span>
                            <span>Passing: ${this.currentQuiz.passingScore}%</span>
                            <span>Time: <span id="quizTimer">${Math.floor(this.timeLeft/60)}:${(this.timeLeft%60).toString().padStart(2,'0')}</span></span>
                        </div>
                    </div>
                </div>

                <div class="quiz-question" id="quizQuestion">
                    <h3>${this.currentQuiz.questions[this.currentQuestionIndex].question}</h3>
                </div>

                <div class="quiz-options" id="quizOptions"></div>
                <div id="quizLiveStatus" class="sr-only" role="status" aria-live="polite"></div>

                <div class="quiz-navigation">
                    <button class="btn-secondary" id="quizPrev" onclick="quiz.prevQuestion()">← Previous</button>
                    <div style="flex: 1;"></div>
                    <button class="btn-secondary" id="quizNext" onclick="quiz.nextQuestion()">Next →</button>
                    <button class="btn-primary" id="quizSubmit" onclick="quiz.endQuiz()" style="display: none;">Submit Quiz</button>
                </div>
            </div>
        `;
    }

    getResultsHTML(score, correct, incorrect, quiz) {
        // Use the passed-in quiz snapshot if available (endQuiz nulls this.currentQuiz)
        const q = quiz || this.currentQuiz;
        if (!q) return '<div class="quiz-results"><p>Quiz session ended.</p></div>';

        const passed = score >= q.passingScore;
        const total = q.questions.length;

        let feedback = '';
        if (score >= 90) {
            feedback = `🌟 Excellent work! You've mastered this topic.`;
        } else if (score >= 75) {
            feedback = `👍 Good job! You have a solid understanding.`;
        } else if (score >= q.passingScore) {
            feedback = `✅ You passed! Consider reviewing the weak areas below.`;
        } else {
            feedback = `🔄 Keep practicing! Review the concepts and try again.`;
        }

        const weakList = this.weakConcepts.length > 0 ?
            `<div class="weak-areas">
                <h4>📋 Areas to Review:</h4>
                <ul>${this.weakConcepts.map(c => `<li>${c}</li>`).join('')}</ul>
             </div>` : '';

        return `
            <div class="quiz-results">
                <div class="quiz-score" style="color: ${passed ? 'var(--ai-green)' : 'var(--ai-red)'};">${score}%</div>
                <div class="quiz-feedback">
                    <strong>${feedback}</strong><br>
                    ${correct} of ${total} correct
                </div>
                ${weakList}
                <div style="display: flex; gap: 0.5rem; margin-top: 1rem;">
                    ${q.reviewMode
                        ? '<button class="btn-primary" onclick="quiz.closeReviewSession()" style="flex: 1;">Done</button>'
                        : `<button class="btn-primary" onclick="quiz.restartQuiz()" style="flex: 1;">
                        ${passed ? 'Continue' : 'Try Again'}
                    </button>`}
                    <button class="btn-secondary" onclick="quiz.showReview()" style="flex: 1;" aria-label="Review every question with explanations">
                        📋 Review answers
                    </button>
                </div>
            </div>
        `;
    }

    // End a spaced-review session (results screen "Done") and refresh the sidebar.
    closeReviewSession() {
        this.cancelQuiz();
        if (window.course && window.course.renderReviewSurface) window.course.renderReviewSurface();
    }

    // Restart the most recent quiz from the snapshot kept in _lastQuiz.
    // Review sessions rebuild from currently-due items instead of replaying a
    // stale snapshot (which could otherwise re-grade the same cards).
    restartQuiz() {
        if (this._lastQuiz && this._lastQuiz.reviewMode) {
            this.cancelQuiz();
            if (window.course && window.course.startReviewSession) window.course.startReviewSession();
            return;
        }
        if (this._lastQuiz) {
            this.startQuiz(this._lastQuiz);
        } else if (this.currentQuiz) {
            this.startQuiz(this.currentQuiz);
        } else {
            console.warn('No quiz to restart');
            if (this.quizContainer) {
                this.quizContainer.innerHTML = '<p>No quiz available to restart.</p>';
            }
        }
    }
}

// Initialize quiz system
window.quiz = new QuizSystem();

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = QuizSystem;
}
