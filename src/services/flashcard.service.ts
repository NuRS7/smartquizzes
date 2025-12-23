
import { Injectable, signal, inject } from '@angular/core';
import { FlashcardSet } from '../models/flashcard.model';
import { FlashcardGeneratorService } from './flashcard-generator.service';

@Injectable({ providedIn: 'root' })
export class FlashcardService {
  private generatorService = inject(FlashcardGeneratorService);

  generatedHtml = signal<string | null>(null);

  generateAndSetHtml(flashcardSet: FlashcardSet) {
    const html = this.generatorService.generateFlashcardsHtml(flashcardSet);
    this.generatedHtml.set(html);
  }

  reset() {
    this.generatedHtml.set(null);
  }
}
