# Быстрая пересборка проекта

После изменений в коде используйте эти команды для пересборки и обновления контейнеров.

## Быстрые команды (npm scripts)

В корневой папке проекта:

```bash
# Пересобрать всё (API + Frontend)
npm run docker:rebuild

# Пересобрать только API
npm run docker:rebuild:api

# Пересобрать только Frontend
npm run docker:rebuild:frontend

# Перезапустить контейнеры без пересборки
npm run docker:restart

# Перезапустить только API
npm run docker:restart:api

# Перезапустить только Frontend
npm run docker:restart:frontend

# Посмотреть логи
npm run docker:logs

# Остановить все контейнеры
npm run docker:down

# Запустить контейнеры
npm run docker:up
```

## Использование скриптов

### Linux/Mac/Git Bash (Windows)

```bash
# Пересобрать всё
./rebuild.sh

# Пересобрать только API
./rebuild.sh api

# Пересобрать только Frontend
./rebuild.sh frontend
```

### Windows (CMD)

```cmd
REM Пересобрать всё
rebuild.bat

REM Пересобрать только API
rebuild.bat api

REM Пересобрать только Frontend
rebuild.bat frontend
```

## Прямые команды Docker Compose

Если предпочитаете использовать docker compose напрямую:

```bash
# Пересобрать и перезапустить всё
docker compose up -d --build

# Пересобрать и перезапустить только API
docker compose up -d --build api

# Пересобрать и перезапустить только Frontend
docker compose up -d --build frontend

# Пересобрать без перезапуска
docker compose build

# Посмотреть логи
docker compose logs -f

# Посмотреть логи конкретного сервиса
docker compose logs -f api
docker compose logs -f frontend
```

## Типичные сценарии

### После изменений в бэкенде:

```bash
npm run docker:rebuild:api
# или
./rebuild.sh api
```

### После изменений во фронтенде:

```bash
npm run docker:rebuild:frontend
# или
./rebuild.sh frontend
```

### После изменений и там, и там:

```bash
npm run docker:rebuild
# или
./rebuild.sh
```

### Быстрая перезагрузка без пересборки:

```bash
npm run docker:restart:api
npm run docker:restart:frontend
```

## Примечания

- Первая пересборка может занять несколько минут (загрузка зависимостей)
- Последующие пересборки будут быстрее благодаря кешу Docker
- Для просмотра логов в реальном времени используйте `npm run docker:logs` или `docker compose logs -f`
- Если нужно остановить и удалить контейнеры: `docker compose down`
- Для полной очистки (включая volumes): `docker compose down -v` ⚠️ (удалит данные БД!)

