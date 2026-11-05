import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../store/authStore';
import type { TokenResponse } from '../types';

// По умолчанию запросы идут на тот же origin по пути /api:
// в dev их проксирует Vite (vite.config.ts), в Docker — nginx (frontend/nginx.conf).
// Для прямого обращения к бэкенду задайте VITE_API_URL, например http://localhost:8080/api.
const baseURL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({ baseURL });

const AUTH_PUBLIC = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token && !AUTH_PUBLIC.some((p) => config.url?.startsWith(p))) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Refresh-токен одноразовый: повторное использование отзывает все сессии.
// Поэтому параллельные запросы с 401 ждут один общий запрос на обновление.
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const { refreshToken, setTokens, clear } = useAuthStore.getState();
  if (!refreshToken) {
    clear();
    throw new Error('Нет refresh-токена');
  }
  try {
    const { data } = await axios.post<TokenResponse>(`${baseURL}/auth/refresh`, { refreshToken });
    setTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch (e) {
    clear();
    throw e;
  }
}

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    const isAuthCall = AUTH_PUBLIC.some((p) => original?.url?.startsWith(p));
    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        refreshPromise ??= refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
        const token = await refreshPromise;
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        // clear() уже вызван: ProtectedRoute перекинет на /login
      }
    }
    return Promise.reject(error);
  },
);

interface ProblemDetail {
  title?: string;
  detail?: string;
  errors?: { field: string; message: string }[];
}

/** Человекочитаемое сообщение из ProblemDetail бэкенда. */
export function errorMessage(err: unknown, fallback = 'Что-то пошло не так'): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'Сервер недоступен. Проверьте, что бэкенд запущен.';
    const data = err.response.data as ProblemDetail | undefined;
    if (data?.errors?.length) return data.errors.map((e) => e.message).join('. ');
    if (data?.detail) return data.detail;
    if (data?.title) return data.title;
  }
  return fallback;
}
