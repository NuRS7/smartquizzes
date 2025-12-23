
import { Component, ChangeDetectionStrategy, output, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { QuizService } from '../../services/quiz.service';
import { Page } from '../../app.component';

@Component({
  selector: 'app-quiz-preview',
  templateUrl: './quiz-preview.component.html',
  // FIX: Set change detection to OnPush for better performance.
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class QuizPreviewComponent {
  backToCreator = output<Page>();
  backToHome = output<void>();

  private sanitizer: DomSanitizer = inject(DomSanitizer);
  private quizService = inject(QuizService);

  private htmlContent = this.quizService.generatedHtml;

  quizSrc = computed<SafeResourceUrl | null>(() => {
    const html = this.htmlContent();
    if (html) {
      return this.sanitizer.bypassSecurityTrustResourceUrl(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      );
    }
    return null;
  });

  onBackToCreator() {
    this.backToCreator.emit('create-quiz');
  }

  downloadHtml() {
    const html = this.htmlContent();
    if (!html) return;
    
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz.html';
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
