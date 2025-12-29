comands for docker

### Start project

```bash
docker compose up -d --build
```

### status check

```bash
docker compose ps
```

- **Frontend :** http://localhost:80
- **API:** http://localhost:3000
- **MinIO Console:** http://localhost:9001 (login: `minioadmin` / password: `minioadmin123`)
- **PostgreSQL:** localhost:5433

---

### Rebuild all

```bash
npm run docker:rebuild
```

```bash
docker compose up -d --build
```

### rebuild only Backend

```bash
npm run docker:rebuild:api
```

```bash
docker compose up -d --build api
```

### rebuild only frontend

```bash
npm run docker:rebuild:frontend
```

```bash
docker compose up -d --build frontend
```

### logs

```bash
npm run docker:logs
docker compose logs -f api
docker compose logs -f frontend
docker compose logs -f postgres
```

### restart (without build)

```bash
# Всё
npm run docker:restart

npm run docker:restart:api

npm run docker:restart:frontend
```

### stop container

```bash
npm run docker:down
docker compose down -v
```
