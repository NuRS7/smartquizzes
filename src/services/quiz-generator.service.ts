
import { Injectable } from '@angular/core';
import { Quiz } from '../models/quiz.model';

@Injectable({ providedIn: 'root' })
export class QuizGeneratorService {

  generateQuizHtml(quiz: Quiz): string {
    const quizDataJson = JSON.stringify(quiz);

    return `
<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${quiz.title}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class'
    }
  </script>
  <style>
    body { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
    .fade-in-up { animation: fade-in-up 0.5s ease-out forwards; }
    @keyframes fade-in-up { 0% { opacity: 0; transform: translateY(20px); } 100% { opacity: 1; transform: translateY(0); } }
    .fade-out-down { animation: fade-out-down 0.3s ease-in forwards; }
    @keyframes fade-out-down { 0% { opacity: 1; transform: translateY(0); } 100% { opacity: 0; transform: translateY(20px); } }

    .question-text-wrapper {
      max-height: 4.5rem; /* approx 3 lines */
      overflow: hidden;
      transition: max-height 0.4s ease-in-out;
      position: relative;
    }
    .question-text-wrapper.expanded {
      max-height: 1000px; /* large enough for any content */
    }
    .question-text-wrapper:not(.expanded)::after {
        content: '';
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 1.5rem;
        background: linear-gradient(to top, rgb(255 255 255 / 1), rgb(255 255 255 / 0));
    }
    .dark .question-text-wrapper:not(.expanded)::after {
        background: linear-gradient(to top, rgb(30 41 59 / 1), rgb(30 41 59 / 0));
    }
    
    .option-item { transition: background-color 0.3s, border-color 0.3s; }
    .option-item.correct { background-color: #dcfce7; border-color: #22c55e; color: #15803d; }
    .dark .option-item.correct { background-color: #14532d; border-color: #4ade80; color: #bbf7d0; }
    .option-item.incorrect { background-color: #fee2e2; border-color: #ef4444; color: #b91c1c; }
    .dark .option-item.incorrect { background-color: #7f1d1d; border-color: #f87171; color: #fecaca; }
    .question-card.answered .option-item:not(.correct, .incorrect) { opacity: 0.6; }
    .question-card.answered .option-item { pointer-events: none; }
  </style>
</head>
<body class="bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 transition-colors duration-300">

  <main id="quiz-container" class="w-full max-w-3xl mx-auto p-4 sm:p-6 lg:p-8">
    <div id="player-view"></div>
    <div id="results-view" class="hidden"></div>
  </main>
  
  <script id="quiz-data" type="application/json">${quizDataJson}</script>

  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const quizData = JSON.parse(document.getElementById('quiz-data').textContent);
      
      const processedQuestions = quizData.questions.map(q => {
        if (!quizData.settings.shuffleOptions || q.type === 'TRUE_FALSE') return { ...q, originalId: q.id };

        const optionsWithIndices = q.options.map((text, index) => ({ text, originalIndex: index }));
        for (let i = optionsWithIndices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [optionsWithIndices[i], optionsWithIndices[j]] = [optionsWithIndices[j], optionsWithIndices[i]];
        }

        const newOptions = optionsWithIndices.map(item => item.text);
        const newCorrectAnswers = q.correctAnswers.map(originalCorrectIndex => 
          optionsWithIndices.findIndex(item => item.originalIndex === originalCorrectIndex)
        ).sort((a, b) => a - b);

        return { ...q, originalId: q.id, options: newOptions, correctAnswers: newCorrectAnswers };
      });

      const state = {
        questions: quizData.settings.shuffleQuestions ? [...processedQuestions].sort(() => Math.random() - 0.5) : processedQuestions,
        currentQuestionIndex: 0,
        userAnswers: [],
        timeRemaining: quizData.settings.timeLimit,
        timerInterval: null,
      };

      const playerView = document.getElementById('player-view');
      const resultsView = document.getElementById('results-view');

      function startTimer() {
        if (quizData.settings.timeLimit <= 0) return;
        state.timerInterval = setInterval(() => {
          state.timeRemaining--;
          const timerEl = document.getElementById('timer');
          if (timerEl) {
            const minutes = Math.floor(state.timeRemaining / 60);
            const seconds = state.timeRemaining % 60;
            timerEl.textContent = \`\${minutes}:\${seconds < 10 ? '0' : ''}\${seconds}\`;
          }
          if (state.timeRemaining <= 0) {
            clearInterval(state.timerInterval);
            finishQuiz();
          }
        }, 1000);
      }

      function renderHeader() {
          const timeDisplay = quizData.settings.timeLimit > 0 ? \`<div id="timer" class="text-lg font-mono bg-slate-200 dark:bg-slate-700 px-3 py-1 rounded-md">\${Math.floor(state.timeRemaining / 60)}:\${(state.timeRemaining % 60).toString().padStart(2, '0')}</div>\` : '';
          return \`
            <header class="mb-6">
              <div class="flex justify-between items-center mb-2"><h1 class="text-3xl font-bold text-slate-800 dark:text-slate-100">\${quizData.title}</h1>\${timeDisplay}</div>
              <div class="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5"><div id="progress-bar" class="bg-sky-500 h-2.5 rounded-full transition-all duration-500" style="width: \${((state.currentQuestionIndex) / state.questions.length) * 100}%"></div></div>
              <p class="text-right text-sm mt-1 text-slate-500 dark:text-slate-400">Question \${state.currentQuestionIndex + 1} of \${state.questions.length}</p>
            </header>\`;
      }
      
      function renderQuestion() {
        if (!playerView || state.currentQuestionIndex >= state.questions.length) return;
        
        const question = state.questions[state.currentQuestionIndex];
        const userAnswer = state.userAnswers.find(a => a.questionId === question.originalId);
        const isAnswered = !!userAnswer;

        let questionTextHtml = (question.text.length > 150)
            ? \`<div class="question-text-wrapper"><h2 class="text-2xl font-semibold mb-6 text-slate-900 dark:text-slate-100 leading-relaxed">\${question.text}</h2></div><button class="read-more-btn text-sm text-sky-500 hover:underline mb-4">Read more</button>\`
            : \`<h2 class="text-2xl font-semibold mb-6 text-slate-900 dark:text-slate-100 leading-relaxed">\${question.text}</h2>\`;
        
        const optionsHtml = question.options.map((option, index) => {
            let classes = 'option-item flex items-center justify-between p-4 rounded-lg border border-slate-200 dark:border-slate-700';
            let feedbackIcon = '';
            if (isAnswered) {
                const isSelected = userAnswer.selectedAnswers.includes(index);
                const isCorrect = question.correctAnswers.includes(index);
                if (isCorrect) {
                    classes += ' correct';
                    if (isSelected || question.type !== 'MULTIPLE') feedbackIcon = '✔️';
                } else if (isSelected && !isCorrect) {
                    classes += ' incorrect';
                    feedbackIcon = '✖️';
                }
            } else {
                classes += ' cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50';
            }
            return \`<div data-option-index="\${index}" class="\${classes}"><span class="text-lg text-slate-800 dark:text-slate-200">\${option}</span><div class="feedback-icon w-6 h-6">\${feedbackIcon}</div></div>\`;
        }).join('');
        
        const backBtnDisabled = state.currentQuestionIndex === 0 ? 'disabled' : '';
        const nextBtnDisabled = !isAnswered ? 'disabled' : '';
        const isLastQuestion = state.currentQuestionIndex === state.questions.length - 1;
        const nextBtnText = isLastQuestion ? 'Finish Quiz' : 'Next &rarr;';
        const submitBtnHidden = (question.type !== 'MULTIPLE' || isAnswered) ? 'hidden' : '';

        playerView.innerHTML = \`
            \${renderHeader()}
            <div id="question-card" class="fade-in-up bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-2xl \${isAnswered ? 'answered' : ''}">
                \${questionTextHtml}
                <div class="space-y-4">\${optionsHtml}</div>
                <div class="mt-8 flex justify-between items-center">
                  <button id="back-btn" \${backBtnDisabled} class="px-6 py-2 bg-slate-200 dark:bg-slate-700 rounded-lg font-semibold hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed">&larr; Back</button>
                  <button id="submit-btn" class="\${submitBtnHidden} px-8 py-3 bg-sky-600 text-white rounded-lg font-semibold text-lg hover:bg-sky-700">Submit</button>
                  <button id="next-btn" \${nextBtnDisabled} class="px-6 py-2 bg-sky-600 text-white rounded-lg font-semibold hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed">\${nextBtnText}</button>
                </div>
            </div>\`;
        
        setTimeout(() => document.getElementById('progress-bar').style.width = \`\${((state.currentQuestionIndex + 1) / state.questions.length) * 100}%\`, 100);
        attachEventListeners(isAnswered);
      }

      function attachEventListeners(isAnswered) {
        const question = state.questions[state.currentQuestionIndex];
        if (!isAnswered) {
            document.querySelectorAll('.option-item').forEach(el => el.addEventListener('click', () => {
                if (question.type === 'MULTIPLE') {
                    el.classList.toggle('ring-2');
                    el.classList.toggle('ring-sky-500');
                } else {
                    submitAnswer([parseInt(el.dataset.optionIndex)]);
                }
            }));
            document.getElementById('submit-btn')?.addEventListener('click', () => {
                const selected = Array.from(document.querySelectorAll('.option-item.ring-2')).map(el => parseInt(el.dataset.optionIndex));
                submitAnswer(selected);
            });
        }
        document.querySelector('.read-more-btn')?.addEventListener('click', toggleReadMore);
        document.getElementById('back-btn')?.addEventListener('click', handleBackClick);
        document.getElementById('next-btn')?.addEventListener('click', handleNextClick);
      }
      
      function toggleReadMore(event) {
          const wrapper = event.target.previousElementSibling;
          wrapper.classList.toggle('expanded');
          event.target.textContent = wrapper.classList.contains('expanded') ? 'Show less' : 'Read more';
      }

      function submitAnswer(selectedAnswers) {
          const question = state.questions[state.currentQuestionIndex];
          const card = document.getElementById('question-card');
          card.classList.add('answered');

          state.userAnswers.push({ questionId: question.originalId, selectedAnswers: selectedAnswers });

          const sortedCorrect = [...question.correctAnswers].sort();
          const sortedUser = [...selectedAnswers].sort();
          const isCorrect = JSON.stringify(sortedCorrect) === JSON.stringify(sortedUser);

          document.querySelectorAll('.option-item').forEach((el, index) => {
              const isSelected = selectedAnswers.includes(index);
              const isActuallyCorrect = question.correctAnswers.includes(index);
              if (isActuallyCorrect) {
                  el.classList.add('correct');
                  el.querySelector('.feedback-icon').innerHTML = '✔️';
              }
              if (isSelected && !isActuallyCorrect) {
                  el.classList.add('incorrect');
                   el.querySelector('.feedback-icon').innerHTML = '✖️';
              }
          });
          
          document.getElementById('submit-btn')?.classList.add('hidden');
          const nextBtn = document.getElementById('next-btn');
          
          if (isCorrect) {
              nextBtn.disabled = false;
          } else {
              setTimeout(() => { nextBtn.disabled = false; }, 1500);
          }
      }

      function handleNextClick() {
          const card = document.getElementById('question-card');
          card?.classList.add('fade-out-down');
          setTimeout(() => {
              state.currentQuestionIndex++;
              if (state.currentQuestionIndex < state.questions.length) {
                  renderQuestion();
              } else {
                  finishQuiz();
              }
          }, 300);
      }

      function handleBackClick() {
          if (state.currentQuestionIndex === 0) return;
          const card = document.getElementById('question-card');
          card?.classList.add('fade-out-down');
          setTimeout(() => {
              state.currentQuestionIndex--;
              renderQuestion();
          }, 300);
      }

      function finishQuiz() {
        clearInterval(state.timerInterval);
        playerView.classList.add('hidden');
        resultsView.classList.remove('hidden');
        renderResults();
      }

      function renderResults() {
        let correctCount = 0;
        state.questions.forEach(q => {
          const userAnswer = state.userAnswers.find(a => a.questionId === q.originalId);
          if (userAnswer) {
            const sortedCorrect = [...q.correctAnswers].sort();
            const sortedUser = [...userAnswer.selectedAnswers].sort();
            if (JSON.stringify(sortedCorrect) === JSON.stringify(sortedUser)) correctCount++;
          }
        });
        const score = state.questions.length > 0 ? Math.round((correctCount / state.questions.length) * 100) : 0;

        resultsView.innerHTML = \`
          <div class="fade-in-up text-center">
            <h1 class="text-5xl font-extrabold">Quiz Complete!</h1>
            <div class="my-8 bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-2xl">
              <p class="text-sm uppercase font-semibold text-slate-500">Your Score</p>
              <p class="text-7xl font-bold text-sky-500 my-2">\${score}%</p>
              <p class="text-slate-600 dark:text-slate-400">\${correctCount} out of \${state.questions.length} correct</p>
            </div>
            <button onclick="location.reload()" class="px-8 py-3 bg-sky-600 text-white rounded-lg font-semibold text-lg hover:bg-sky-700">Play Again</button>
          </div>\`;
      }
      
      renderQuestion();
      startTimer();
    });
  </script>
</body>
</html>`;
  }
}
