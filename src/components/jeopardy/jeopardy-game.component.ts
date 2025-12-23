
import { Component, ChangeDetectionStrategy, output, inject, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { JeopardyService } from '../../services/jeopardy.service';
import { Category, Case } from '../../models/jeopardy.model';

@Component({
  selector: 'app-jeopardy-game',
  templateUrl: './jeopardy-game.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  host: {
    '(window:keydown)': 'handleKeyboardEvents($event)'
  }
})
export class JeopardyGameComponent {
  backToHome = output<void>();
  jeopardyService = inject(JeopardyService);

  selectedTeamCount = signal<number | null>(null);
  displayedScores = signal<number[]>([]);
  highlightedCase = signal<{ cat: number; case: number }>({ cat: 0, case: 0 });

  constructor() {
    effect(() => {
      const teams = this.jeopardyService.teams();
      const currentDisplayed = this.displayedScores();

      if (currentDisplayed.length !== teams.length) {
        this.displayedScores.set(teams.map(t => t.score));
        return;
      }

      teams.forEach((team, index) => {
        const oldScore = currentDisplayed[index];
        if (team.score !== oldScore) {
          this.animateScore(index, oldScore, team.score);
        }
      });
    }, { allowSignalWrites: true });
  }

  animateScore(teamIndex: number, from: number, to: number) {
    const difference = to - from;
    // Scale duration based on score difference. Base 500ms + 1ms per point.
    const duration = 500 + Math.abs(difference);
    const startTime = performance.now();

    const step = (currentTime: number) => {
      const elapsedTime = currentTime - startTime;
      const progress = Math.min(elapsedTime / duration, 1);
      const currentDisplay = Math.floor(from + difference * progress);
      
      this.displayedScores.update(scores => {
        if(scores[teamIndex] !== currentDisplay) {
            scores[teamIndex] = currentDisplay;
            return [...scores];
        }
        return scores;
      });

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        // Ensure final score is exact
        this.displayedScores.update(scores => {
            if(scores[teamIndex] !== to) {
                scores[teamIndex] = to;
                return [...scores];
            }
            return scores;
        });
      }
    };
    requestAnimationFrame(step);
  }

  isHighlighted(catIndex: number, caseIndex: number): boolean {
    const highlight = this.highlightedCase();
    return highlight.cat === catIndex && highlight.case === caseIndex;
  }

  handleKeyboardEvents(event: KeyboardEvent) {
    const gameState = this.jeopardyService.gameState();
    const key = event.key;

    // Handle shortcuts for when the question modal is open
    if (gameState === 'question') {
      if (!this.jeopardyService.isAnswerVisible() && (key === ' ' || key === 'Spacebar')) {
        event.preventDefault();
        this.jeopardyService.revealAnswer();
      }
      return; // Stop further processing for question state
    }

    // Handle shortcuts for the main game board
    if (gameState === 'playing') {
      // Team selection with number keys
      const teamNumber = parseInt(key);
      if (!isNaN(teamNumber) && teamNumber >= 1 && teamNumber <= this.jeopardyService.teams().length) {
        event.preventDefault();
        this.jeopardyService.changeActiveTeam(teamNumber - 1);
        return;
      }

      // Board navigation and selection
      switch (key) {
        case 'ArrowUp':
          event.preventDefault();
          this.highlightedCase.update(h => ({ ...h, case: Math.max(0, h.case - 1) }));
          break;
        case 'ArrowDown':
          event.preventDefault();
          this.highlightedCase.update(h => ({ ...h, case: Math.min(4, h.case + 1) }));
          break;
        case 'ArrowLeft':
          event.preventDefault();
          this.highlightedCase.update(h => ({ ...h, cat: Math.max(0, h.cat - 1) }));
          break;
        case 'ArrowRight':
          event.preventDefault();
          this.highlightedCase.update(h => ({ ...h, cat: Math.min(4, h.cat + 1) }));
          break;
        case 'Enter':
          event.preventDefault();
          const highlight = this.highlightedCase();
          const board = this.jeopardyService.board();
          if (board[highlight.cat] && board[highlight.cat].cases[highlight.case]) {
            const category = board[highlight.cat];
            const caseItem = category.cases[highlight.case];
            this.jeopardyService.selectCase(category, caseItem);
          }
          break;
      }
    }
  }
  
  exportGame() {
      this.jeopardyService.generateAndSetHtml();
  }
  
  selectTeamCount(count: number) {
      this.selectedTeamCount.set(this.selectedTeamCount() === count ? null : count);
  }

  startGame() {
      const teamCount = this.selectedTeamCount();
      if (teamCount) {
          this.jeopardyService.setupGame(teamCount);
      }
  }
  
  updateCategoryTitle(catIndex: number, event: Event) {
    const title = (event.target as HTMLInputElement).value;
    this.jeopardyService.updateCategoryTitle(catIndex, title);
  }

  updateCaseField(catIndex: number, caseIndex: number, field: 'question' | 'answer', event: Event) {
    const value = (event.target as HTMLTextAreaElement).value;
    this.jeopardyService.updateCase(catIndex, caseIndex, field, value);
  }


  getWinner(): string {
    const teams = this.jeopardyService.teams();
    if (teams.length === 0) return 'No one';
    
    const sortedTeams = [...teams].sort((a, b) => b.score - a.score);
    if (sortedTeams.length > 1 && sortedTeams[0].score === sortedTeams[1]?.score) {
      return 'It\'s a tie!';
    }
    return `${sortedTeams[0].name} wins!`;
  }
}
