
import { Component, ChangeDetectionStrategy, output, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QuizService } from '../../services/quiz.service';
import { Question, QuestionType, Quiz, QuizSettings } from '../../models/quiz.model';

declare var mammoth: any;

@Component({
  selector: 'app-quiz-creator',
  templateUrl: './quiz-creator.component.html',
  // FIX: Set change detection to OnPush for better performance.
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class QuizCreatorComponent {
  backToHome = output<void>();

  questions = signal<Question[]>([]);
  quizTitle = signal<string>('My New Quiz');
  timeLimit = signal<number>(300);
  pointsPerQuestion = signal<number>(10);
  shuffleQuestions = signal<boolean>(true);
  shuffleOptions = signal<boolean>(true);
  isDragging = signal<boolean>(false);
  error = signal<string | null>(null);

  // FIX: Use inject() instead of constructor injection.
  private quizService = inject(QuizService);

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
    this.questions.set([]);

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
    const parsedQuestions: Question[] = [];
    const lines = csvText.replace(/\r\n/g, '\n').split('\n').filter(line => line.trim() !== '');

    lines.forEach((line, index) => {
      try {
        const parts = this.parseCsvRow(line);
        if (parts.length < 2 || !parts[0]) {
            throw new Error('Each row must have a question and at least one option.');
        }

        const text = parts[0];
        const options = parts.slice(1).filter(opt => opt); // Filter out empty strings

        if (options.length === 0) {
            throw new Error('At least one option must be provided for the question.');
        }

        const question: Question = {
          id: index + 1,
          text: text,
          options: options,
          correctAnswers: [],
          type: 'SINGLE', 
        };
        parsedQuestions.push(question);
      } catch (e: any) {
        this.error.set(`Error parsing line ${index + 1}: ${e.message}. Please ensure fields with commas are enclosed in double quotes.`);
        this.questions.set([]);
        return;
      }
    });

    if(!this.error()){
        this.questions.set(parsedQuestions);
    }
  }
  
  private parseDocxHtml(html: string) {
    this.error.set(null);
    const parsedQuestions: Question[] = [];
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;

    const elements = Array.from(tempDiv.querySelectorAll('p, li'));
    
    if (elements.length === 0) {
        this.error.set('Document appears to be empty or in an unsupported format.');
        return;
    }

    let currentQuestion: { text: string; options: string[] } | null = null;
    let questionIdCounter = 1;

    // Regex to detect common list markers (-, *, •, 1., a), etc.) as per parsing rules.
    const answerMarkerRegex = /^\s*(-|\*|•|([a-zA-Z0-9]+[.)]))\s+/;

    for (const el of elements) {
        let text = (el as HTMLElement).innerText.trim();
        if (!text) continue;

        const isAnswer = answerMarkerRegex.test(text);

        if (isAnswer) {
            // Rule: This is an answer line.
            if (currentQuestion) {
                // Rule: Strip the marker and leading space to get clean answer text.
                const cleanOption = text.replace(answerMarkerRegex, '');
                currentQuestion.options.push(cleanOption);
            }
            // If an answer is found without a preceding question, it's ignored.
        } else {
            // Rule: This is a question line (not starting with an answer marker).
            
            // First, if we have a complete question block, save it before starting a new one.
            // This correctly groups the previous question with its answers.
            if (currentQuestion && currentQuestion.options.length > 0) {
                parsedQuestions.push({
                    id: questionIdCounter++,
                    text: currentQuestion.text,
                    options: currentQuestion.options,
                    correctAnswers: [],
                    type: 'SINGLE',
                });
                currentQuestion = null; // Reset for the next block.
            }

            // Now, process the current line as part of a question.
            if (currentQuestion) {
                // Rule: Support for multi-line questions. Append to the current question.
                currentQuestion.text += '\n' + text;
            } else {
                // This is the start of a new question block.
                currentQuestion = { text: text, options: [] };
            }
        }
    }

    // Add the last question block if it exists at the end of the document.
    if (currentQuestion && currentQuestion.options.length > 0) {
        parsedQuestions.push({
            id: questionIdCounter++,
            text: currentQuestion.text,
            options: currentQuestion.options,
            correctAnswers: [],
            type: 'SINGLE',
        });
    }

    if (parsedQuestions.length === 0) {
        this.error.set('No valid questions found. A question should be a line of text, followed by a list of answers starting with markers like -, *, 1., or a).');
        this.questions.set([]);
    } else {
        this.questions.set(parsedQuestions);
    }
  }

  /**
   * Parses a single row of a CSV string, adhering to the RFC 4180 standard.
   * It correctly handles fields enclosed in double quotes, including commas and
   * escaped double quotes ("") within the field.
   * @param row The string for a single CSV row.
   * @returns An array of strings representing the fields in the row.
   */
  private parseCsvRow(row: string): string[] {
    const fields: string[] = [];
    let currentField = '';
    let i = 0;

    while (i < row.length) {
      const char = row[i];

      if (char === '"') {
        // --- Start of a quoted field ---
        let fieldContent = '';
        i++; // Move past the opening quote
        while (i < row.length) {
          if (row[i] === '"') {
            if (row[i + 1] === '"') {
              // This is an escaped quote (""), add a single " to the content
              fieldContent += '"';
              i += 2;
            } else {
              // This is the closing quote of the field
              i++;
              break;
            }
          } else {
            fieldContent += row[i];
            i++;
          }
        }
        fields.push(fieldContent);
      } else if (char === ',') {
        // --- An empty unquoted field followed by a comma ---
        fields.push(currentField);
        currentField = '';
        i++;
      }
      else {
        // --- Start of an unquoted field ---
        currentField = '';
        while (i < row.length && row[i] !== ',') {
          currentField += row[i];
          i++;
        }
        fields.push(currentField);
      }
      
      // Move past the comma delimiter if it exists
      if (row[i] === ',') {
        i++;
      }
    }
    
    // Handle case where the row ends with a comma, indicating a final empty field
    if (row.endsWith(',')) {
        fields.push('');
    }

    return fields;
  }
  
  updateField(questionId: number, field: 'text' | 'option' | 'correctAnswers' | 'type', value: any, optionIndex?: number) {
      this.questions.update(qs => {
          const question = qs.find(q => q.id === questionId);
          if (!question) return qs;

          switch(field) {
              case 'text':
                  question.text = value;
                  break;
              case 'option':
                  if (optionIndex !== undefined) {
                      question.options[optionIndex] = value;
                  }
                  break;
              case 'type':
                  question.type = value;
                  if (value === 'TRUE_FALSE') {
                    question.options = ['True', 'False'];
                  }
                  question.correctAnswers = [];
                  break;
          }
          return [...qs];
      });
  }

  updateCorrectAnswer(questionId: number, event: Event, optionIndex: number) {
    const target = event.target as HTMLInputElement;
    this.questions.update(qs => {
        const question = qs.find(q => q.id === questionId);
        if (!question) return qs;

        if (question.type === 'SINGLE' || question.type === 'TRUE_FALSE') {
            question.correctAnswers = [optionIndex];
        } else { // MULTIPLE
            if (target.checked) {
                question.correctAnswers = [...question.correctAnswers, optionIndex].sort();
            } else {
                question.correctAnswers = question.correctAnswers.filter(i => i !== optionIndex);
            }
        }
        return [...qs];
    });
  }
  
  isCorrect(question: Question, optionIndex: number): boolean {
    return question.correctAnswers.includes(optionIndex);
  }

  generateHtmlQuiz() {
    if (this.questions().length === 0) {
      this.error.set('Cannot generate quiz with no questions.');
      return;
    }

    const hasIncompleteAnswers = this.questions().some(q => q.correctAnswers.length === 0);
    if(hasIncompleteAnswers) {
      this.error.set('Please select a correct answer for every question before generating the quiz.');
      return;
    }
    
    this.error.set(null);

    const quiz: Quiz = {
      title: this.quizTitle(),
      questions: this.questions(),
      settings: {
        timeLimit: this.timeLimit(),
        pointsPerQuestion: this.pointsPerQuestion(),
        shuffleQuestions: this.shuffleQuestions(),
        shuffleOptions: this.shuffleOptions(),
      }
    };
    
    this.quizService.generateAndSetHtml(quiz);
  }
}
