Createf file `.env`

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres123
POSTGRES_DB=appdb
POSTGRES_PORT=5433

MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=minioadmin123
MINIO_API_PORT=9000
MINIO_CONSOLE_PORT=9001
MINIO_BUCKET_NAME=uploads

NODE_ENV=production
API_PORT=3000
JWT_ACCESS_SECRET=change_this_to_random_secret
JWT_REFRESH_SECRET=change_this_to_random_secret
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=604800
COOKIE_SECRET=change_this_to_random_secret
CLIENT_URL=http://localhost:80
FILE_UPLOAD_DIR=/app/uploads

FRONTEND_PORT=80
VITE_API_URL=http://localhost:3000
```

## Шаг 2: Запустите проект

```bash
docker compose up -d
```

Это запустит:

- PostgreSQL на порту 5433 (внешний порт, внутренний 5432)
- MinIO на портах 9000 (API) и 9001 (Console)
- Backend API на порту 3000
- Frontend на порту 80

## Шаг 3: Проверьте работу

- Frontend: http://localhost:80
- Backend API: http://localhost:3000/health
- MinIO Console: http://localhost:9001

## Полезные команды

```bash
# Просмотр логов
docker compose logs -f

# Остановка
docker compose down

# Пересборка после изменений
docker compose up -d --build
```

Подробная инструкция в файле `DEPLOY.md`
