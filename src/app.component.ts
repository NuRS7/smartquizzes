
import { Component, ChangeDetectionStrategy, signal, effect, Renderer2, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

import { LandingComponent } from './components/landing/landing.component';
import { QuizCreatorComponent } from './components/quiz-creator/quiz-creator.component';
import { QuizPreviewComponent } from './components/quiz-preview/quiz-preview.component';
import { FlashcardCreatorComponent } from './components/flashcards/flashcard-creator/flashcard-creator.component';
import { FlashcardPreviewComponent } from './components/flashcards/flashcard-preview/flashcard-preview.component';
import { JeopardyGameComponent } from './components/jeopardy/jeopardy-game.component';
import { JeopardyPreviewComponent } from './components/jeopardy/jeopardy-preview.component';

import { QuizService } from './services/quiz.service';
import { FlashcardService } from './services/flashcard.service';
import { JeopardyService } from './services/jeopardy.service';

export type Page = 'landing' | 'create-quiz' | 'preview-quiz' | 'create-flashcards' | 'preview-flashcards' | 'jeopardy-game' | 'preview-jeopardy';
export type Theme = 'light' | 'dark';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    LandingComponent,
    QuizCreatorComponent,
    QuizPreviewComponent,
    FlashcardCreatorComponent,
    FlashcardPreviewComponent,
    JeopardyGameComponent,
    JeopardyPreviewComponent,
  ],
})
export class AppComponent {
  currentPage = signal<Page>('landing');
  theme = signal<Theme>('dark');
  
  private renderer = inject(Renderer2);
  private quizService = inject(QuizService);
  private flashcardService = inject(FlashcardService);
  private jeopardyService = inject(JeopardyService);

  constructor() {
    effect(() => {
      const html = this.quizService.generatedHtml();
      if (html) {
        this.currentPage.set('preview-quiz');
      }
    });

    effect(() => {
      const html = this.flashcardService.generatedHtml();
      if (html) {
        this.currentPage.set('preview-flashcards');
      }
    });

    effect(() => {
      const html = this.jeopardyService.generatedHtml();
      if (html) {
        this.currentPage.set('preview-jeopardy');
      }
    });

    effect(() => {
      if (this.theme() === 'dark') {
        this.renderer.addClass(document.documentElement, 'dark');
      } else {
        this.renderer.removeClass(document.documentElement, 'dark');
      }
    });
  }

  changePage(page: Page) {
    if (page === 'landing') {
      // FIX: Corrected method call from non-existent 'resetQuiz' to 'reset'.
      this.quizService.reset();
      this.flashcardService.reset();
      this.jeopardyService.resetGame();
    } else if (page === 'jeopardy-game') {
        this.jeopardyService.generatedHtml.set(null);
    }
    this.currentPage.set(page);
  }

  toggleTheme() {
    this.theme.update(current => current === 'light' ? 'dark' : 'light');
  }

  startDemoQuiz() {
    this.quizService.loadDemoQuiz();
  }
}
