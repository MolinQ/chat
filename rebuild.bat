@echo off
REM Скрипт для быстрой пересборки проекта (Windows)
REM Использование: rebuild.bat [api|frontend|all]

set COMPONENT=%~1
if "%COMPONENT%"=="" set COMPONENT=all

if "%COMPONENT%"=="api" (
    echo 🔄 Пересборка API...
    docker compose build api
    docker compose up -d api
    echo ✅ API пересобран и перезапущен
) else if "%COMPONENT%"=="frontend" (
    echo 🔄 Пересборка Frontend...
    docker compose build frontend
    docker compose up -d frontend
    echo ✅ Frontend пересобран и перезапущен
) else (
    echo 🔄 Пересборка всего проекта...
    docker compose build
    docker compose up -d
    echo ✅ Проект пересобран и перезапущен
)

echo.
echo 📊 Статус контейнеров:
docker compose ps

