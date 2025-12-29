#!/bin/bash

# Скрипт для быстрой пересборки проекта
# Использование: ./rebuild.sh [api|frontend|all]

set -e

COMPONENT=${1:-all}

case $COMPONENT in
  api)
    echo "🔄 Пересборка API..."
    docker compose build api
    docker compose up -d api
    echo "✅ API пересобран и перезапущен"
    ;;
  frontend)
    echo "🔄 Пересборка Frontend..."
    docker compose build frontend
    docker compose up -d frontend
    echo "✅ Frontend пересобран и перезапущен"
    ;;
  all|*)
    echo "🔄 Пересборка всего проекта..."
    docker compose build
    docker compose up -d
    echo "✅ Проект пересобран и перезапущен"
    ;;
esac

echo ""
echo "📊 Статус контейнеров:"
docker compose ps

