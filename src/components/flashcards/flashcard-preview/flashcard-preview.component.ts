
import { Component, ChangeDetectionStrategy, output, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FlashcardService } from '../../../services/flashcard.service';
import { Page } from '../../../app.component';

@Component({
  selector: 'app-flashcard-preview',
  templateUrl: './flashcard-preview.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class FlashcardPreviewComponent {
  backToCreator = output<Page>();
  backToHome = output<void>();

  // FIX: Explicitly type `sanitizer` as `DomSanitizer` to prevent it from being inferred as `unknown`.
  private sanitizer: DomSanitizer = inject(DomSanitizer);
  private flashcardService = inject(FlashcardService);

  private htmlContent = this.flashcardService.generatedHtml;

  flashcardSrc = computed<SafeResourceUrl | null>(() => {
    const html = this.htmlContent();
    if (html) {
      return this.sanitizer.bypassSecurityTrustResourceUrl(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      );
    }
    return null;
  });

  onBackToCreator() {
    this.backToCreator.emit('create-flashcards');
  }

  downloadHtml() {
    const html = this.htmlContent();
    if (!html) return;
    
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flashcards.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  openInNewTab() {
    const html = this.htmlContent();
    if (!html) return;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  }
}
