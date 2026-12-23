#!/usr/bin/env bash
# Runs once, when the database server starts with an empty data folder.
# Three users, each with only the rights it needs:
#   carevoyage_owner   creates and changes tables, used by the migrations at the start of the backend
#   carevoyage_app     reads and writes data, used by the backend
#   carevoyage_backup  reads everything and changes nothing, used by the backup
set -eo pipefail
: "${DATABASE_OWNER_PASSWORD:?}" "${DATABASE_PASSWORD:?}" "${DATABASE_BACKUP_PASSWORD:?}"

psql -v ON_ERROR_STOP=1 -q --username "${POSTGRES_USER:-postgres}" --dbname postgres \
  -v owner_password="$DATABASE_OWNER_PASSWORD" -v app_password="$DATABASE_PASSWORD" -v backup_password="$DATABASE_BACKUP_PASSWORD" \
  -v db="${CAREVOYAGE_DB:-carevoyage}" <<'SQL'
CREATE ROLE carevoyage_owner LOGIN PASSWORD :'owner_password';
CREATE ROLE carevoyage_app LOGIN PASSWORD :'app_password';
CREATE ROLE carevoyage_backup LOGIN PASSWORD :'backup_password' IN ROLE pg_read_all_data;

CREATE DATABASE :"db" OWNER carevoyage_owner TEMPLATE template0;
REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"db" TO carevoyage_app, carevoyage_backup;

\connect :"db"
GRANT USAGE ON SCHEMA public TO carevoyage_app;
ALTER DEFAULT PRIVILEGES FOR ROLE carevoyage_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO carevoyage_app;
ALTER DEFAULT PRIVILEGES FOR ROLE carevoyage_owner IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO carevoyage_app;
SQL
echo "CareVoyage database and users created"
