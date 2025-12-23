
import { Component, ChangeDetectionStrategy, output, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FlashcardService } from '../../../services/flashcard.service';
import { Flashcard, FlashcardSet } from '../../../models/flashcard.model';

declare var mammoth: any;

@Component({
  selector: 'app-flashcard-creator',
  templateUrl: './flashcard-creator.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class FlashcardCreatorComponent {
  backToHome = output<void>();

  flashcards = signal<Flashcard[]>([]);
  setTitle = signal<string>('My New Flashcards');
  shuffle = signal<boolean>(true);
  isDragging = signal<boolean>(false);
  error = signal<string | null>(null);

  private flashcardService = inject(FlashcardService);

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
    
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.handleFile(files[0]);
    }
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.handleFile(input.files[0]);
    }
  }

  handleFile(file: File) {
    this.error.set(null);
    this.flashcards.set([]);

    if (file.type === 'text/csv') {
      const reader = new FileReader();
      reader.onload = (e) => this.parseCSV(e.target?.result as string);
      reader.readAsText(file);
    } else if (file.name.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const reader = new FileReader();
      reader.onload = (e) => {
        mammoth.convertToHtml({ arrayBuffer: e.target?.result as ArrayBuffer })
          .then((result: any) => this.parseDocxHtml(result.value))
          .catch((err: any) => {
              console.error('DOCX conversion error:', err);
              this.error.set('Could not read the DOCX file. It might be corrupted or in an unsupported format.');
          });
      };
      reader.readAsArrayBuffer(file);
    } else {
      this.error.set('Invalid file type. Please upload a CSV or DOCX file.');
    }
  }

  parseCSV(csvText: string) {
    this.error.set(null);
    const parsedCards: Flashcard[] = [];
    const lines = csvText.replace(/\r\n/g, '\n').split('\n').filter(line => line.trim() !== '');

    lines.forEach((line, index) => {
      // Simple CSV parsing: assumes "front,back" with no internal commas.
      const parts = line.split(',');
      if (parts.length < 2) {
        this.error.set(`Error on line ${index + 1}: Each line must have a front and back, separated by a comma.`);
        this.flashcards.set([]);
        return;
      }
      
      parsedCards.push({
        id: index + 1,
        front: parts[0].trim(),
        back: parts.slice(1).join(',').trim(), // Re-join in case back has commas
      });
    });

    if (!this.error()) {
      this.flashcards.set(parsedCards);
    }
  }
  
  private parseDocxHtml(html: string) {
    this.error.set(null);
    const parsedCards: Flashcard[] = [];
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;

    const elements = Array.from(tempDiv.querySelectorAll('p, li'));
    
    if (elements.length === 0) {
        this.error.set('Document appears to be empty or in an unsupported format.');
        return;
    }

    let currentCard: { front: string | null, back: string } = { front: null, back: '' };
    let cardIdCounter = 1;

    for (const el of elements) {
        let text = (el as HTMLElement).innerText.trim();
        
        if (text) { // Line has content
            if (currentCard.front === null) {
                currentCard.front = text;
            } else {
                currentCard.back = currentCard.back ? `${currentCard.back}\n${text}` : text;
            }
        } else { // Line is empty, signaling end of a card
            if (currentCard.front && currentCard.back) {
                parsedCards.push({
                    id: cardIdCounter++,
                    front: currentCard.front,
                    back: currentCard.back,
                });
            }
            currentCard = { front: null, back: '' }; // Reset
        }
    }

    // Add the last card if the document doesn't end with an empty line
    if (currentCard.front && currentCard.back) {
        parsedCards.push({
            id: cardIdCounter++,
            front: currentCard.front,
            back: currentCard.back,
        });
    }

    if (parsedCards.length === 0) {
        this.error.set('No valid flashcards found. Format should be: Front text on one line, back text on the next, with an empty line between cards.');
        this.flashcards.set([]);
    } else {
        this.flashcards.set(parsedCards);
    }
  }
  
  updateField(cardId: number, field: 'front' | 'back', value: any) {
    this.flashcards.update(cards => {
        const card = cards.find(c => c.id === cardId);
        if (card) {
            card[field] = value;
        }
        return [...cards];
    });
  }

  generateFlashcards() {
    if (this.flashcards().length === 0) {
      this.error.set('Cannot generate flashcards with no content.');
      return;
    }
    
    this.error.set(null);

    const flashcardSet: FlashcardSet = {
      title: this.setTitle(),
      flashcards: this.flashcards(),
      settings: {
        shuffle: this.shuffle(),
      }
    };
    
    this.flashcardService.generateAndSetHtml(flashcardSet);
  }
}
