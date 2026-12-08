// Типы повторяют DTO бэкенда (backend/core, пакеты */dto).

export type CardType = 'NORMAL' | 'MULTIPLE_CHOICE' | 'TEXT_INPUT';
export type Rating = 'DONT_KNOW' | 'HARD' | 'KNOW' | 'EASY';
export type AnswerResultType = 'CORRECT' | 'PARTIAL' | 'INCORRECT';

export interface User {
  id: number;
  username: string;
  email: string;
  createdAt: string;
}

export interface TokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresIn: number;
}

export interface Group {
  id: number;
  name: string;
  deckCount: number;
  parentId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Deck {
  id: number;
  title: string;
  description: string | null;
  groupId: number | null;
  cardCount: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CardOption {
  id: number;
  text: string;
  correct: boolean;
}

export interface Card {
  id: number;
  deckId: number;
  type: CardType;
  question: string;
  answer: string | null;
  options: CardOption[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateCardRequest {
  type: CardType;
  question: string;
  answer?: string;
  options?: { text: string; correct: boolean }[];
}

export interface StudyCard {
  id: number;
  type: CardType;
  question: string;
  answer?: string;
  options: { id: number; text: string }[];
}

export interface StudySession {
  deckId: number;
  deckTitle: string;
  cards: StudyCard[];
}

export interface Review {
  id: number;
  cardId: number;
  rating: Rating;
  reviewedAt: string;
}

export interface AnswerResult {
  result: AnswerResultType;
  correctOptionIds?: number[];
  correctAnswer?: string;
  review: Review;
}
