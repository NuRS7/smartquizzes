
import { Injectable, signal, inject } from '@angular/core';
import { Category, Team, Case } from '../models/jeopardy.model';
import { JeopardyGeneratorService } from './jeopardy-generator.service';

@Injectable({ providedIn: 'root' })
export class JeopardyService {
  private generatorService = inject(JeopardyGeneratorService);

  gameState = signal<'setup' | 'playing' | 'question' | 'finished'>('setup');
  board = signal<Category[]>([]);
  teams = signal<Team[]>([]);
  activeCase = signal<Case | null>(null);
  activeTeamIndex = signal<number>(0);
  isAnswerVisible = signal<boolean>(false);
  generatedHtml = signal<string | null>(null);
  pointChange = signal<{ teamIndex: number; points: number } | null>(null);

  constructor() {
    this.initializeBoard();
  }

  initializeBoard() {
    const categories: Category[] = [];
    const pointValues = [100, 200, 300, 400, 500];
    for (let i = 0; i < 5; i++) {
        const cases: Case[] = [];
        for (let j = 0; j < 5; j++) {
            cases.push({
                question: '',
                answer: '',
                points: pointValues[j],
                used: false,
            });
        }
        categories.push({
            title: '',
            cases: cases,
        });
    }
    this.board.set(categories);
  }

  updateCategoryTitle(catIndex: number, title: string) {
    this.board.update(board => {
        if (board[catIndex]) {
            board[catIndex].title = title;
        }
        return [...board];
    });
  }

  updateCase(catIndex: number, caseIndex: number, field: 'question' | 'answer', value: string) {
      this.board.update(board => {
          if (board[catIndex] && board[catIndex].cases[caseIndex]) {
              board[catIndex].cases[caseIndex][field] = value;
          }
          return [...board];
      });
  }

  setupGame(teamCount: number) {
    const newTeams: Team[] = [];
    for (let i = 1; i <= teamCount; i++) {
      newTeams.push({ name: `Team ${i}`, score: 0 });
    }
    this.teams.set(newTeams);
    this.gameState.set('playing');
  }

  selectCase(category: Category, caseItem: Case) {
    if (caseItem.used || !caseItem.question.trim()) return;
    this.activeCase.set(caseItem);
    this.isAnswerVisible.set(false);
    this.gameState.set('question');
  }

  revealAnswer() {
    this.isAnswerVisible.set(true);
  }

  resolveCase(isCorrect: boolean) {
    const currentCase = this.activeCase();
    if (!currentCase) return;

    if (isCorrect) {
      const scoringTeamIndex = this.activeTeamIndex();
      this.teams.update(currentTeams => {
        currentTeams[scoringTeamIndex].score += currentCase.points;
        return [...currentTeams];
      });
      this.pointChange.set({ teamIndex: scoringTeamIndex, points: currentCase.points });
      setTimeout(() => this.pointChange.set(null), 2000); // Duration of float-up animation
    }

    // Mark case as used on the main board signal
    this.board.update(board => {
        for (const category of board) {
            const foundCase = category.cases.find(c => c.question === currentCase.question && c.points === currentCase.points);
            if (foundCase) {
                foundCase.used = true;
                break;
            }
        }
        return board;
    });

    this.activeCase.set(null);
    this.gameState.set('playing');

    if(this.isGameFinished()) {
      this.gameState.set('finished');
    }
  }
  
  generateAndSetHtml() {
    const html = this.generatorService.generateJeopardyHtml(this.board(), this.teams(), this.activeTeamIndex());
    this.generatedHtml.set(html);
  }

  changeActiveTeam(index: number) {
    this.activeTeamIndex.set(index);
  }

  adjustScore(teamIndex: number, amount: number) {
    this.teams.update(currentTeams => {
      currentTeams[teamIndex].score += amount;
      return [...currentTeams];
    });
  }

  isGameFinished(): boolean {
      return this.board().every(cat => cat.cases.every(c => c.used || !c.question.trim()));
  }

  resetGame() {
    this.gameState.set('setup');
    this.teams.set([]);
    this.activeCase.set(null);
    this.activeTeamIndex.set(0);
    this.isAnswerVisible.set(false);
    this.generatedHtml.set(null);
    this.initializeBoard();
  }
}
