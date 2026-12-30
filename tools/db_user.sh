#!/bin/sh
# Runs once when the database is made: a separate user for the app, with no right to change tables.
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v pw="$APP_PASSWORD" <<'SQL'
CREATE ROLE dastavez_app LOGIN PASSWORD :'pw';
SQL
