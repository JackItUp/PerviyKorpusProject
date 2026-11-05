# Вразуми — фронтенд

React + Vite + TypeScript. Работает с API ядра (`backend/core`).

```bash
npm install
npm run dev      # http://localhost:5173, /api проксируется на http://localhost:8080
npm run build    # сборка в dist/
```

Переменные окружения:

- `VITE_API_PROXY_TARGET` — куда dev-сервер проксирует `/api` (по умолчанию `http://localhost:8080`).
- `VITE_API_URL` — базовый адрес API для прямых запросов без прокси, например `http://localhost:8080/api`.

В Docker фронтенд собирается и раздаётся nginx (см. `Dockerfile`, `nginx.conf`), `/api` проксируется в сервис `core`. Подробнее — в корневом `README.md`.
