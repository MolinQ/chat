#!/bin/sh
set -e

echo "Waiting for database to be ready..."
until npx prisma db execute --stdin <<EOF
SELECT 1;
EOF
> /dev/null 2>&1; do
  echo "Database is unavailable - sleeping"
  sleep 2
done

echo "Running database migrations..."
npx prisma migrate deploy

echo "Starting application..."
exec node dist/server.js
