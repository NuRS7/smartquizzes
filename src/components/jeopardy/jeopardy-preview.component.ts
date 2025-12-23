
import { Component, ChangeDetectionStrategy, output, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { JeopardyService } from '../../services/jeopardy.service';
import { Page } from '../../app.component';

@Component({
  selector: 'app-jeopardy-preview',
  templateUrl: './jeopardy-preview.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class JeopardyPreviewComponent {
  backToGame = output<Page>();
  backToHome = output<void>();

  private sanitizer: DomSanitizer = inject(DomSanitizer);
  private jeopardyService = inject(JeopardyService);

  private htmlContent = this.jeopardyService.generatedHtml;

  gameSrc = computed<SafeResourceUrl | null>(() => {
    const html = this.htmlContent();
    if (html) {
      return this.sanitizer.bypassSecurityTrustResourceUrl(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      );
    }
    return null;
  });

  onBackToGame() {
    this.backToGame.emit('jeopardy-game');
  }

  downloadHtml() {
    const html = this.htmlContent();
    if (!html) return;
    
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jeopardy-game.html';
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
