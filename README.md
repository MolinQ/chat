- Node.js 18+
  Create file `.env` 
```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres123
POSTGRES_DB=appdb
POSTGRES_PORT=5433
NODE_ENV=production
API_PORT=3000
JWT_ACCESS_SECRET=change-this-to-random-secret-key-12345
JWT_REFRESH_SECRET=change-this-to-random-secret-key-67890
ACCESS_TOKEN_TTL=900
REFRESH_TOKEN_TTL=604800
COOKIE_SECRET=change-this-to-random-secret-key-abcde
CLIENT_URL=http://localhost:80
FILE_UPLOAD_DIR=/app/uploads
FRONTEND_PORT=80
VITE_API_URL=http://localhost:3000
```

3. start project:

```bash
docker compose up -d --build
```

4. run db migrations:

```bash
docker compose exec api npx prisma migrate deploy
```

5. App will be available:

- Frontend: http://localhost:80
- Backend API: http://localhost:3000

#### Backend

1. go to backend folder:

```bash
cd back
```

2. install dependencies:

```bash
npm install
```

3. Create file `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/appdb?schema=public"
JWT_ACCESS_SECRET="your-secret-key-here-change-in-production"
JWT_REFRESH_SECRET="your-refresh-secret-key-here-change-in-production"
COOKIE_SECRET="your-cookie-secret-here-change-in-production"
NODE_ENV="development"
PORT=3000
HOST="0.0.0.0"
CLIENT_URL="http://localhost:5173"
FILE_UPLOAD_DIR="./uploads"
ACCESS_TOKEN_TTL="15m"
REFRESH_TOKEN_TTL=604800
```
5. Generate prisma and start migrations:

```bash
npm run prisma:generate
npx prisma migrate dev
```

6. start server:

```bash
npm run dev
```

Will be available
 http://localhost:3000

#### Frontend

1. Вернитесь в корневую директорию проекта:

```bash
cd ..
```

2. Установите зависимости:

```bash
npm install
```

3. Создайте файл `.env` в корневой директории:

```env
VITE_API_URL=http://localhost:3000
```

4. Запустите dev сервер:

```bash
npm run dev
```

```bash
cd back
npm run prisma:generate
npx prisma migrate deploy
```

Или для разработки (создает новую миграцию):

```bash
npx prisma migrate dev
```
