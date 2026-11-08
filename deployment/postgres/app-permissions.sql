-- Reapply after EVERY migration and restore, before starting the application.
-- Run as bootstrap administrator, never as the public app role.
\set ON_ERROR_STOP on
SELECT current_database() AS database_name \gset
BEGIN;
ALTER ROLE apotheke_app NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
REVOKE ALL ON DATABASE :"database_name" FROM PUBLIC, apotheke_app;
GRANT CONNECT ON DATABASE :"database_name" TO apotheke_app;
REVOKE ALL ON SCHEMA public FROM PUBLIC, apotheke_app;
GRANT USAGE ON SCHEMA public TO apotheke_app;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, apotheke_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, apotheke_app;
REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM PUBLIC, apotheke_app;
ALTER DEFAULT PRIVILEGES FOR ROLE apotheke_owner REVOKE EXECUTE ON ROUTINES FROM PUBLIC;
REVOKE SET ON PARAMETER session_replication_role FROM PUBLIC, apotheke_app;

DO $permissions$
DECLARE
  relation record;
  event_bit integer;
  app_oid oid := 'apotheke_app'::regrole;
  owner_oid oid := 'apotheke_owner'::regrole;
BEGIN
  IF EXISTS (SELECT FROM pg_auth_members WHERE member = app_oid) THEN
    RAISE EXCEPTION 'Application role must not be a member of any other role';
  END IF;
  IF has_parameter_privilege('apotheke_app', 'session_replication_role', 'SET') THEN
    RAISE EXCEPTION 'Application role must not be able to disable trigger execution';
  END IF;
  IF EXISTS (SELECT FROM pg_database WHERE datname = current_database() AND datdba <> owner_oid) THEN
    RAISE EXCEPTION 'Database must belong to apotheke_owner';
  END IF;
  IF EXISTS (
    SELECT FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'S', 'v', 'm') AND c.relowner <> owner_oid
  ) OR EXISTS (
    SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proowner <> owner_oid
  ) THEN
    RAISE EXCEPTION 'Public relations and functions must belong to apotheke_owner';
  END IF;
  IF to_regclass('public."AuditLog"') IS NULL THEN
    RAISE EXCEPTION 'AuditLog missing; apply the audit migration before granting app access';
  END IF;
  FOREACH event_bit IN ARRAY ARRAY[8, 16, 32] LOOP
    IF NOT EXISTS (
      SELECT FROM pg_trigger
      WHERE tgrelid = 'public."AuditLog"'::regclass AND NOT tgisinternal
        AND tgenabled IN ('O', 'A') AND (tgtype::integer & event_bit) <> 0
    ) THEN
      RAISE EXCEPTION 'AuditLog must have enabled DELETE, UPDATE and TRUNCATE protection triggers';
    END IF;
  END LOOP;

  FOR relation IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      AND c.relname IN ('Pharmacy', 'User', 'TimeEntry', 'EmployeeRequest', 'Device')
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON TABLE public.%I TO apotheke_app', relation.relname);
  END LOOP;
END
$permissions$;

GRANT SELECT, INSERT ON TABLE public."AuditLog" TO apotheke_app;
GRANT SELECT, INSERT ON TABLE public."ClockReceipt" TO apotheke_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."RateLimitBucket" TO apotheke_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO apotheke_app;
-- DELETE is limited to rate-limit buckets. No TRUNCATE, CREATE, TRIGGER,
-- REFERENCES, routine EXECUTE, grant options,
-- role membership, ownership or Prisma migration metadata access is granted.
COMMIT;
