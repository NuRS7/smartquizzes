
export interface Flashcard {
  id: number;
  front: string;
  back: string;
}

export interface FlashcardSettings {
  shuffle: boolean;
}

export interface FlashcardSet {
  title: string;
  flashcards: Flashcard[];
  settings: FlashcardSettings;
}
