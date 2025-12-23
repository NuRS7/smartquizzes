
import { Injectable } from '@angular/core';
import { FlashcardSet } from '../models/flashcard.model';

@Injectable({ providedIn: 'root' })
export class FlashcardGeneratorService {

  generateFlashcardsHtml(flashcardSet: FlashcardSet): string {
    const flashcardDataJson = JSON.stringify(flashcardSet);

    return `
<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${flashcardSet.title}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = { darkMode: 'class' }
  </script>
  <style>
    body { perspective: 1000px; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
    .card-container { transition: transform 0.6s; transform-style: preserve-3d; }
    .card-face { backface-visibility: hidden; -webkit-backface-visibility: hidden; }
    .card-back { transform: rotateY(180deg); }
    .is-flipped { transform: rotateY(180deg); }
    .fade-in-up { animation: fade-in-up 0.5s ease-out forwards; }
    @keyframes fade-in-up { 0% { opacity: 0; transform: translateY(20px); } 100% { opacity: 1; transform: translateY(0); } }
  </style>
</head>
<body class="bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 transition-colors duration-300 flex items-center justify-center min-h-screen p-4">

  <main id="flashcard-app" class="w-full max-w-2xl mx-auto">
    <!-- Player View -->
  </main>
  
  <script id="flashcard-data" type="application/json">${flashcardDataJson}</script>

  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const flashcardSet = JSON.parse(document.getElementById('flashcard-data').textContent);
      
      const state = {
        flashcards: flashcardSet.settings.shuffle ? [...flashcardSet.flashcards].sort(() => Math.random() - 0.5) : flashcardSet.flashcards,
        currentIndex: 0,
        known: new Set(),
        unknown: new Set(),
      };

      const app = document.getElementById('flashcard-app');

      function renderCard() {
        if (!app || state.currentIndex >= state.flashcards.length) {
          renderCompletion();
          return;
        }
        
        const card = state.flashcards[state.currentIndex];
        
        app.innerHTML = \`
          <div class="fade-in-up">
            <header class="text-center mb-4">
              <h1 class="text-3xl font-bold text-slate-800 dark:text-slate-100">\${flashcardSet.title}</h1>
              <p class="text-slate-500 dark:text-slate-400">Card \${state.currentIndex + 1} of \${state.flashcards.length}</p>
            </header>
            
            <div id="card" class="w-full h-80 cursor-pointer">
              <div id="card-inner" class="card-container relative w-full h-full">
                <!-- Front -->
                <div class="card-face absolute w-full h-full bg-white dark:bg-slate-800 rounded-2xl shadow-2xl flex items-center justify-center p-8">
                  <p class="text-3xl font-semibold text-center">\${card.front}</p>
                </div>
                <!-- Back -->
                <div class="card-back card-face absolute w-full h-full bg-white dark:bg-slate-800 rounded-2xl shadow-2xl flex flex-col items-center justify-center p-8">
                  <p class="text-2xl text-center flex-grow flex items-center">\${card.back}</p>
                  <div id="learning-controls" class="flex gap-4 pt-4 mt-auto w-full border-t border-slate-200 dark:border-slate-700">
                    <button data-action="unknown" class="flex-1 px-4 py-2 bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 rounded-lg font-semibold hover:bg-red-200 dark:hover:bg-red-900 transition">I didn't know</button>
                    <button data-action="known" class="flex-1 px-4 py-2 bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 rounded-lg font-semibold hover:bg-green-200 dark:hover:bg-green-900 transition">I knew this</button>
                  </div>
                </div>
              </div>
            </div>

            <nav class="flex justify-between items-center mt-6">
              <button id="prev-btn" class="px-6 py-2 bg-slate-200 dark:bg-slate-700 rounded-lg font-semibold hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed">&larr; Previous</button>
              <button id="next-btn" class="px-6 py-2 bg-sky-600 text-white rounded-lg font-semibold hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed">Next &rarr;</button>
            </nav>
          </div>
        \`;
        attachEventListeners();
      }
      
      function renderCompletion() {
        app.innerHTML = \`
          <div class="fade-in-up text-center bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-2xl">
            <h1 class="text-4xl font-extrabold">Set Complete!</h1>
            <div class="my-6 text-lg">
                <p class="text-green-500">\${state.known.size} cards marked as known.</p>
                <p class="text-red-500">\${state.unknown.size} cards marked as unknown.</p>
            </div>
            <button onclick="location.reload()" class="px-8 py-3 bg-sky-600 text-white rounded-lg font-semibold text-lg hover:bg-sky-700">Review Again</button>
          </div>\`;
      }

      function attachEventListeners() {
        document.getElementById('card')?.addEventListener('click', (e) => {
            if (e.target.closest('#learning-controls')) return;
            document.getElementById('card-inner')?.classList.toggle('is-flipped');
        });
        document.getElementById('prev-btn')?.addEventListener('click', prevCard);
        document.getElementById('next-btn')?.addEventListener('click', nextCard);
        document.querySelector('button[data-action="known"]')?.addEventListener('click', () => markCard(true));
        document.querySelector('button[data-action="unknown"]')?.addEventListener('click', () => markCard(false));
        updateNavButtons();
      }
      
      function updateNavButtons() {
        const prevBtn = document.getElementById('prev-btn');
        if(prevBtn) prevBtn.disabled = state.currentIndex === 0;
        const nextBtn = document.getElementById('next-btn');
        if (nextBtn) nextBtn.disabled = state.currentIndex >= state.flashcards.length;
      }
      
      function markCard(isKnown) {
          const cardId = state.flashcards[state.currentIndex].id;
          if (isKnown) {
              state.known.add(cardId);
              state.unknown.delete(cardId);
          } else {
              state.unknown.add(cardId);
              state.known.delete(cardId);
          }
          nextCard();
      }

      function nextCard() {
        if (state.currentIndex < state.flashcards.length) {
          state.currentIndex++;
          renderCard();
        }
      }

      function prevCard() {
        if (state.currentIndex > 0) {
          state.currentIndex--;
          renderCard();
        }
      }
      
      renderCard();
    });
  </script>
</body>
</html>`;
  }
}
