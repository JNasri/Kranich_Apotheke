#!/bin/sh
# The official PostgreSQL entrypoint sources non-executable .sh files. Run in a
# subshell so its positional arguments, environment and shell flags are intact.
(
  set -eu
  : "${DB_OWNER_PASSWORD:?Missing DB_OWNER_PASSWORD}"
  : "${DB_APP_PASSWORD:?Missing DB_APP_PASSWORD}"
  export DB_OWNER_PASSWORD DB_APP_PASSWORD
  psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --no-psqlrc --set ON_ERROR_STOP=1 <<'SQL'
\getenv owner_password DB_OWNER_PASSWORD
\getenv app_password DB_APP_PASSWORD
\getenv database_name POSTGRES_DB
CREATE ROLE apotheke_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'owner_password';
CREATE ROLE apotheke_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'app_password';
ALTER DATABASE :"database_name" OWNER TO apotheke_owner;
REVOKE ALL ON DATABASE :"database_name" FROM PUBLIC, apotheke_app;
GRANT CONNECT ON DATABASE :"database_name" TO apotheke_app;
ALTER SCHEMA public OWNER TO apotheke_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC, apotheke_app;
GRANT USAGE ON SCHEMA public TO apotheke_app;
-- Default EXECUTE is global: a per-schema REVOKE cannot cancel that grant.
ALTER DEFAULT PRIVILEGES FOR ROLE apotheke_owner REVOKE EXECUTE ON ROUTINES FROM PUBLIC;
REVOKE SET ON PARAMETER session_replication_role FROM PUBLIC, apotheke_app;
ALTER ROLE apotheke_app SET search_path = public;
ALTER ROLE apotheke_owner SET search_path = public;
SQL
)
