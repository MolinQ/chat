# Messenger Backend

TypeScript Fastify backend for chat, presence, and WebRTC calls with PostgreSQL + Prisma and Socket.IO.

## Stack

- Fastify 5 + @fastify/jwt/cookie/cors/sensible/multipart/static
- Prisma ORM + PostgreSQL
- Socket.IO for realtime messaging, presence, and WebRTC signaling
- Local filesystem storage for avatars + attachments

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Create `.env`**

   ```
   NODE_ENV=development
   PORT=3000
   HOST=0.0.0.0
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/messenger?schema=public
   JWT_ACCESS_SECRET=change-me-access
   JWT_REFRESH_SECRET=change-me-refresh
   ACCESS_TOKEN_TTL=15m
   REFRESH_TOKEN_TTL=604800
   COOKIE_SECRET=change-me-cookie
   CLIENT_URL=http://localhost:5173
   FILE_UPLOAD_DIR=./uploads
   ```

3. **Generate Prisma client & run migrations**

   ```bash
   DATABASE_URL=... npx prisma migrate dev --name init
   ```

4. **Start the server**
   ```bash
   npm run dev
   # or
   npm run build && npm start
   ```

Uploads are saved under `FILE_UPLOAD_DIR` and served at `/uploads/*`.

## API Overview

### Auth (`/auth/*`)

- `POST /auth/register { email, username, password, bio? }`
- `POST /auth/login { email, password }`
- `POST /auth/logout`
- `POST /auth/refresh`
- `GET /auth/session`

Cookies (`accessToken`, `refreshToken`) are HTTP-only; frontend requests must use `credentials: "include"` / `withCredentials: true`.

### Profiles (`/profiles/*`)

- `GET /profiles/me`
- `PATCH /profiles/me` with JSON `{ username?, bio? }`
- `POST /profiles/me/avatar` multipart field `avatar`
- `GET /profiles/:userId`

### Search (`/search/users`)

- Query string `?q=term` matches username/email (case-insensitive).

### Chats & Messages (`/chats/*`)

- `GET /chats` list membership + last message
- `POST /chats { peerId }` creates/reuses direct chat
- `GET /chats/:chatId` chat metadata
- `GET /chats/:chatId/messages?limit=30&cursor=<messageId>` cursor pagination
- `POST /chats/:chatId/messages`
  - JSON `{ content }` or multipart (`content` + `file` fields)
  - Returns created message and emits `message:new`
- `POST /chats/:chatId/read { messageId }`

Read receipts and attachments are stored in Prisma models (`MessageReadReceipt`, `FileAsset`).

## Realtime Integration

Connect Socket.IO client with cookies:

```ts
import { io } from "socket.io-client";

const socket = io("http://localhost:3000", { withCredentials: true });
```

## Scripts

- `npm run dev` – Fastify with ts-node-dev watcher
- `npm run build` – type-check + emit `dist`
- `npm start` – run compiled build
- `npm run prisma:generate` / `npm run prisma:migrate` – Prisma helpers
