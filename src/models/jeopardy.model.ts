
export interface Case {
  question: string;
  answer: string;
  points: number;
  used: boolean;
}

export interface Category {
  title: string;
  cases: Case[];
}

export interface Team {
  name: string;
  score: number;
}
