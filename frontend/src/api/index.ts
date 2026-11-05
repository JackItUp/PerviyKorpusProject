import { api } from './client';
import type {
  AnswerResult,
  Card,
  CreateCardRequest,
  Deck,
  Group,
  Rating,
  Review,
  StudySession,
  TokenResponse,
  User,
} from '../types';

export const authApi = {
  register: (body: { username: string; email: string; password: string }) =>
    api.post<User>('/auth/register', body).then((r) => r.data),
  login: (body: { login: string; password: string }) =>
    api.post<TokenResponse>('/auth/login', body).then((r) => r.data),
  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
};

export const decksApi = {
  list: () => api.get<Deck[]>('/decks').then((r) => r.data),
  get: (id: number | string) => api.get<Deck>(`/decks/${id}`).then((r) => r.data),
  create: (body: { title: string; description?: string }) =>
    api.post<Deck>('/decks', body).then((r) => r.data),
  moveToGroup: (id: number, groupId: number | null) =>
    api.put<Deck>(`/decks/${id}/group`, { groupId }).then((r) => r.data),
};

export const groupsApi = {
  list: () => api.get<Group[]>('/groups').then((r) => r.data),
  create: (name: string) => api.post<Group>('/groups', { name }).then((r) => r.data),
  rename: (id: number, name: string) =>
    api.put<Group>(`/groups/${id}`, { name }).then((r) => r.data),
  remove: (id: number) => api.delete(`/groups/${id}`),
};

export const cardsApi = {
  list: (deckId: number | string) =>
    api.get<Card[]>(`/decks/${deckId}/cards`).then((r) => r.data),
  create: (deckId: number | string, body: CreateCardRequest) =>
    api.post<Card>(`/decks/${deckId}/cards`, body).then((r) => r.data),
};

export const studyApi = {
  session: (deckId: number | string) =>
    api.get<StudySession>(`/decks/${deckId}/study`).then((r) => r.data),
  review: (cardId: number, rating: Rating) =>
    api.post<Review>(`/cards/${cardId}/review`, { rating }).then((r) => r.data),
  answer: (cardId: number, body: { selectedOptionIds?: number[]; text?: string }) =>
    api.post<AnswerResult>(`/cards/${cardId}/answer`, body).then((r) => r.data),
};
