
import { Injectable } from '@angular/core';
import { Category, Team } from '../models/jeopardy.model';

@Injectable({ providedIn: 'root' })
export class JeopardyGeneratorService {

  generateJeopardyHtml(board: Category[], teams: Team[], activeTeamIndex: number): string {
    const gameData = {
        board,
        teams,
        activeTeamIndex
    };
    const gameDataJson = JSON.stringify(gameData);

    return `
<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Jeopardy Game</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = { darkMode: 'class' }
  </script>
  <style>
    :root {
      --bg-color: #020617; /* slate-950 */
      --card-bg: #1e293b; /* slate-800 */
      --category-bg: #111827; /* gray-900 */
      --case-bg-start: #1d4ed8; /* blue-700 */
      --case-bg-end: #312e81; /* indigo-900 */
      --accent-color: #facc15; /* yellow-400 */
      --accent-text-color: #fde047; /* yellow-300 */
      --text-color: #e2e8f0; /* slate-200 */
      --text-muted: #94a3b8; /* slate-400 */
      --green: #22c55e;
      --red: #ef4444;
    }
    body { 
        -webkit-font-smoothing: antialiased; 
        -moz-osx-font-smoothing: grayscale; 
        background-color: var(--bg-color);
        color: var(--text-color);
    }
    .fade-in { animation: fade-in 0.5s ease-out forwards; }
    @keyframes fade-in { 0% { opacity: 0; } 100% { opacity: 1; } }

    .modal-enter { animation: modal-enter 0.3s ease-out forwards; }
    @keyframes modal-enter { 
        0% { opacity: 0; transform: scale(0.95); } 
        100% { opacity: 1; transform: scale(1); } 
    }

    .modal-leave { animation: modal-leave 0.3s ease-in forwards; }
     @keyframes modal-leave { 
        0% { opacity: 1; transform: scale(1); } 
        100% { opacity: 0; transform: scale(0.95); } 
    }
  </style>
</head>
<body class="bg-slate-950 text-slate-200">

  <main id="jeopardy-app" class="w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
    <!-- Game content is rendered here -->
  </main>
  
  <div id="modal-container"></div>
  
  <script id="jeopardy-data" type="application/json">${gameDataJson}</script>

  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const initialData = JSON.parse(document.getElementById('jeopardy-data').textContent);
      const app = document.getElementById('jeopardy-app');
      const modalContainer = document.getElementById('modal-container');

      const state = {
        board: initialData.board,
        teams: initialData.teams,
        activeCase: null,
        activeTeamIndex: initialData.activeTeamIndex,
        isAnswerVisible: false,
        isFinished: false,
      };

      function isGameFinished() {
          return state.board.every(cat => cat.cases.every(c => c.used || !c.question.trim()));
      }

      function getWinner() {
        if (state.teams.length === 0) return 'No one';
        const sortedTeams = [...state.teams].sort((a, b) => b.score - a.score);
        if (sortedTeams.length > 1 && sortedTeams[0].score === sortedTeams[1]?.score) {
          return "It's a tie!";
        }
        return \`\${sortedTeams[0].name} wins!\`;
      }
      
      // --- RENDER FUNCTIONS ---
      function render() {
        if (state.isFinished) {
            renderFinished();
        } else {
            renderBoard();
        }
      }

      function renderBoard() {
        const categoriesHtml = state.board.map(cat => 
            \`<div class="bg-indigo-900/70 p-4 rounded-t-xl h-24 flex items-center justify-center text-center font-bold text-white shadow-lg break-words">\${cat.title || 'Category'}</div>\`
        ).join('');

        const casesHtml = state.board.map((cat, catIndex) => \`
            <div class="grid grid-rows-5 gap-2">
                \${cat.cases.map((c, caseIndex) => \`
                    <button 
                        data-cat="\${catIndex}" 
                        data-case="\${caseIndex}" 
                        \${(c.used || !c.question.trim()) ? 'disabled' : ''}
                        class="bg-gradient-to-br from-blue-800 to-indigo-900 h-24 flex items-center justify-center rounded-xl shadow-lg text-3xl font-extrabold transition-all duration-200 hover:from-blue-700 hover:to-indigo-800 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:from-blue-800 disabled:hover:scale-100 focus:outline-none focus:ring-4 focus:ring-yellow-400">
                        <span style="color: var(--accent-text-color); text-shadow: 0 0 10px rgba(253, 224, 71, 0.5);">\${c.points}</span>
                    </button>\`).join('')}
            </div>\`
        ).join('');
        
        const teamsHtml = state.teams.map((team, index) => \`
            <div data-team-index="\${index}" class="\${state.activeTeamIndex === index ? 'ring-4 ring-yellow-400 scale-105' : 'ring-2 ring-transparent'} bg-slate-800/80 p-4 rounded-xl shadow-xl w-48 text-center cursor-pointer transition-all duration-300 hover:scale-105">
                <div class="text-lg font-semibold text-white truncate">\${team.name}</div>
                <div class="text-4xl font-bold my-2" style="color: var(--accent-color);">\${team.score}</div>
                <div class="flex justify-center gap-2">
                    <button data-score-adj="100" class="w-10 h-10 bg-green-500 text-white rounded-full font-bold text-xl hover:bg-green-600 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-green-300">+</button>
                    <button data-score-adj="-100" class="w-10 h-10 bg-red-500 text-white rounded-full font-bold text-xl hover:bg-red-600 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-red-300">-</button>
                </div>
            </div>\`
        ).join('');

        app.innerHTML = \`
            <div class="w-full fade-in">
              <h1 class="text-5xl md:text-6xl font-extrabold tracking-tight text-center bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-indigo-500 to-purple-600 pb-8">Jeopardy</h1>
              <div class="grid grid-cols-5 gap-2">\${categoriesHtml}</div>
              <div class="grid grid-cols-5 gap-2 mt-2">\${casesHtml}</div>
              <div class="mt-10 flex justify-center gap-4 flex-wrap">\${teamsHtml}</div>
            </div>\`;
      }

      function renderFinished() {
        app.innerHTML = \`
            <div class="flex flex-col items-center justify-center min-h-[80vh] text-center fade-in">
                <h1 class="text-5xl md:text-7xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-yellow-400 to-amber-500 pb-4">Game Over!</h1>
                <p class="mt-4 text-3xl md:text-4xl text-slate-100">\${getWinner()}</p>
                <div class="mt-10">
                    <button id="play-again" class="px-8 py-3 bg-indigo-600 text-white rounded-xl font-semibold text-xl hover:bg-indigo-700 transform hover:scale-105 transition-all duration-300 shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-300">Play Again</button>
                </div>
            </div>\`;
      }
      
      function renderQuestionModal() {
        if (!state.activeCase) {
            const modalEl = document.getElementById('question-modal-wrapper');
            if (modalEl) {
                modalEl.classList.remove('modal-enter');
                modalEl.classList.add('modal-leave');
                setTimeout(() => { modalContainer.innerHTML = ''; }, 300);
            }
            return;
        }
        
        const answerHtml = state.isAnswerVisible
            ? \`<p class="text-5xl font-extrabold fade-in" style="color: var(--accent-color);">\${state.activeCase.answer}</p>\`
            : \`<div class="text-slate-400 italic">Press SPACE to reveal the answer</div>\`;
            
        const buttonsHtml = state.isAnswerVisible
            ? \`<div class="mt-auto flex justify-center gap-4 fade-in">
                  <button data-correct="false" class="px-12 py-4 bg-red-600/90 text-white rounded-xl text-xl font-bold hover:bg-red-600 transition-all duration-200 transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-red-500/50 shadow-lg">Incorrect</button>
                  <button data-correct="true" class="px-12 py-4 bg-green-600/90 text-white rounded-xl text-xl font-bold hover:bg-green-600 transition-all duration-200 transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-green-500/50 shadow-lg">Correct</button>
              </div>\`
            : '';

        const modalHtml = \`
            <div id="question-modal-wrapper" class="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 modal-enter">
              <div class="bg-slate-900 text-white w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col text-center overflow-hidden border border-slate-700">
                <div class="flex justify-between items-center p-4 bg-slate-800/50 shrink-0">
                    <h2 class="text-2xl font-bold" style="color: var(--accent-color);">\${state.activeCase.points} Points</h2>
                    <button id="close-modal" class="text-slate-400 hover:text-white transition-colors">
                        <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>
                <div class="flex-grow flex flex-col items-center justify-center p-8">
                    <p class="text-4xl font-bold leading-normal mb-8">\${state.activeCase.question}</p>
                    \${answerHtml}
                </div>
                \${buttonsHtml}
              </div>
            </div>\`;
        
        modalContainer.innerHTML = modalHtml;
      }

      // --- EVENT HANDLERS & LOGIC ---
      function selectCase(catIndex, caseIndex) {
        const caseItem = state.board[catIndex].cases[caseIndex];
        if (caseItem.used || !caseItem.question.trim()) return;
        
        state.activeCase = caseItem;
        state.isAnswerVisible = false;
        renderQuestionModal();
      }
      
      function resolveCase(isCorrect) {
          if (!state.activeCase) return;
          if (isCorrect) {
              state.teams[state.activeTeamIndex].score += state.activeCase.points;
          }
          state.activeCase.used = true;
          state.activeCase = null;

          if (isGameFinished()) {
              state.isFinished = true;
          }
          renderQuestionModal(); // To close modal
          render(); // To update board
      }
      
      function resetGame() {
        // Reset state from a deep copy of the original data to preserve it
        const originalData = JSON.parse(document.getElementById('jeopardy-data').textContent);
        state.board = originalData.board.map(cat => ({
            ...cat,
            cases: cat.cases.map(c => ({ ...c, used: false }))
        }));
        state.teams = originalData.teams.map(t => ({...t, score: 0}));
        state.activeCase = null;
        state.activeTeamIndex = 0;
        state.isFinished = false;
        render();
      }

      // --- GLOBAL EVENT LISTENER ---
      document.addEventListener('click', (e) => {
        const target = e.target;

        // Game board cases
        const caseButton = target.closest('[data-cat][data-case]');
        if(caseButton) {
            selectCase(parseInt(caseButton.dataset.cat), parseInt(caseButton.dataset.case));
            return;
        }

        // Team selection/scoring
        const teamCard = target.closest('[data-team-index]');
        if (teamCard) {
            const teamIndex = parseInt(teamCard.dataset.teamIndex);
            state.activeTeamIndex = teamIndex;
            
            const scoreButton = target.closest('[data-score-adj]');
            if (scoreButton) {
                e.stopPropagation();
                state.teams[teamIndex].score += parseInt(scoreButton.dataset.scoreAdj);
            }
            render();
            return;
        }

        // Play Again
        if (target.id === 'play-again') {
            resetGame();
            return;
        }
        
        // Modal buttons
        if (target.id === 'close-modal' || target.closest('#close-modal')) {
            resolveCase(false);
            return;
        }
        const correctButton = target.closest('[data-correct]');
        if (correctButton) {
            resolveCase(correctButton.dataset.correct === 'true');
            return;
        }
      });
      
      window.addEventListener('keydown', (e) => {
          if (state.activeCase && !state.isAnswerVisible && e.code === 'Space') {
              e.preventDefault();
              state.isAnswerVisible = true;
              renderQuestionModal();
          }
          // Escape key to close modal
          if (state.activeCase && e.code === 'Escape') {
              e.preventDefault();
              resolveCase(false);
          }
      });

      // --- INITIAL RENDER ---
      if(isGameFinished()) state.isFinished = true;
      render();
    });
  </script>
</body>
</html>`;
  }
}