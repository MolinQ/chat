# Chat IPR

## Getting Started

### First step - Install dependencies

Install dependencies for the frontend:

```bash
npm install
# or
yarn install
```

Then install dependencies for the backend:

```bash
cd back
npm install
# or
yarn install
```

### Second step - Environment variables setup

Create a `.env` file in the root directory of the project (next to `docker-compose.yml`):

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

For local development, create a `.env` file in the `back/` directory:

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

And a `.env` file in the root directory for the frontend:

```env
VITE_API_URL=http://localhost:3000
```

### Third step - Database setup

Make sure PostgreSQL is running and the database is created:

```bash
createdb appdb
```

Then navigate to the backend directory and apply migrations:

```bash
cd back
npm run prisma:generate
npx prisma migrate deploy
# or for development (creates a new migration):
npx prisma migrate dev
cd ..
```

### Fourth step - Run the project

To run in development mode:

**Backend:**

```bash
cd back
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

**Frontend:**

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

The application will be available at:

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000

## Docker

To run using Docker:

```bash
docker compose up -d --build
```

Apply database migrations:

```bash
docker compose exec api npx prisma migrate deploy
```

The application will be available at:

- Frontend: http://localhost:80
- Backend API: http://localhost:3000

## Requirements

- Node.js 18+ and npm/yarn/pnpm/bun
- Docker and Docker Compose (for running via Docker)
- PostgreSQL (if running without Docker)
