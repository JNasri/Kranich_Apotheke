-- Audit data is ordinary durable PostgreSQL data, never an in-process buffer.
-- Production must use a non-owner app role; a database owner can bypass any database trigger.
CREATE FUNCTION public.apotheke_block_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Audit history is append-only: UPDATE, DELETE and TRUNCATE are forbidden';
END;
$$;
CREATE TRIGGER audit_no_update_delete BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION public.apotheke_block_audit_change();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON "AuditLog"
  FOR EACH STATEMENT EXECUTE FUNCTION public.apotheke_block_audit_change();

CREATE FUNCTION public.apotheke_audit_row() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  old_data jsonb; new_data jsonb; row_data jsonb; scope text; verb text;
  hidden text[] := ARRAY['password','employeeCode','pinHash','codeLookup','tokenHash','pairingHash','message','reviewNote','sessionVersion'];
BEGIN
  IF TG_OP <> 'INSERT' THEN old_data := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN new_data := to_jsonb(NEW); END IF;
  row_data := COALESCE(new_data, old_data);
  scope := CASE WHEN TG_TABLE_NAME = 'Pharmacy' THEN row_data->>'id' ELSE row_data->>'pharmacyId' END;
  verb := COALESCE(NULLIF(current_setting('apotheke.action', true), ''), upper(TG_TABLE_NAME) || '_' || TG_OP);
  INSERT INTO public."AuditLog" ("id","pharmacyId","actorId","actorName","action","entityType","entityId","summary","reason","before","after","metadata")
  VALUES (gen_random_uuid()::text, scope,
    NULLIF(current_setting('apotheke.actor_id', true), ''),
    COALESCE(NULLIF(current_setting('apotheke.actor_name', true), ''), 'Database / ' || session_user),
    verb, TG_TABLE_NAME, row_data->>'id', TG_TABLE_NAME || ' · ' || verb,
    NULLIF(current_setting('apotheke.reason', true), ''), old_data - hidden, new_data - hidden,
    jsonb_build_object('operation',TG_OP,'credentialsChanged',
      TG_TABLE_NAME = 'User' AND (TG_OP = 'INSERT' OR (old_data->'password') IS DISTINCT FROM (new_data->'password') OR (old_data->'pinHash') IS DISTINCT FROM (new_data->'pinHash'))));
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER audit_pharmacy AFTER INSERT OR UPDATE OR DELETE ON "Pharmacy" FOR EACH ROW EXECUTE FUNCTION public.apotheke_audit_row();
CREATE TRIGGER audit_user AFTER INSERT OR UPDATE OR DELETE ON "User" FOR EACH ROW EXECUTE FUNCTION public.apotheke_audit_row();
CREATE TRIGGER audit_time AFTER INSERT OR UPDATE OR DELETE ON "TimeEntry" FOR EACH ROW EXECUTE FUNCTION public.apotheke_audit_row();
CREATE TRIGGER audit_request AFTER INSERT OR UPDATE OR DELETE ON "EmployeeRequest" FOR EACH ROW EXECUTE FUNCTION public.apotheke_audit_row();
CREATE TRIGGER audit_device AFTER INSERT OR UPDATE OR DELETE ON "Device" FOR EACH ROW EXECUTE FUNCTION public.apotheke_audit_row();

-- Fail explicitly if old data needs reconciliation. Never delete/close legacy records silently.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "TimeEntry" WHERE "clockOut" IS NULL AND "clockIn" IS NOT NULL AND "voidedAt" IS NULL GROUP BY "userId" HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Duplicate open attendance sessions exist. Reconcile these records before retrying this migration.';
  END IF;
END $$;
CREATE UNIQUE INDEX "TimeEntry_one_open_session" ON "TimeEntry" ("userId") WHERE "clockOut" IS NULL AND "clockIn" IS NOT NULL AND "voidedAt" IS NULL;
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_ordered" CHECK ("clockIn" IS NULL OR "clockOut" IS NULL OR "clockOut" > "clockIn") NOT VALID;
ALTER TABLE "User" ADD CONSTRAINT "User_target_range" CHECK ("weeklyTargetMinutes" BETWEEN 0 AND 10080);
ALTER TABLE "EmployeeRequest" ADD CONSTRAINT "Request_ordered" CHECK ("endDate" >= "startDate");

CREATE FUNCTION public.apotheke_guard_time() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW."userId", 0));
  IF NOT EXISTS (SELECT 1 FROM "User" WHERE "id" = NEW."userId" AND "pharmacyId" = NEW."pharmacyId") THEN
    RAISE EXCEPTION 'Attendance and user must belong to the same pharmacy';
  END IF;
  IF NEW."voidedAt" IS NULL AND NEW."clockIn" IS NOT NULL AND EXISTS (
    SELECT 1 FROM "TimeEntry" t WHERE t."userId" = NEW."userId" AND t."id" <> NEW."id" AND t."voidedAt" IS NULL AND t."clockIn" IS NOT NULL
      AND tstzrange(t."clockIn", COALESCE(t."clockOut", 'infinity'::timestamptz), '[)') && tstzrange(NEW."clockIn", COALESCE(NEW."clockOut", 'infinity'::timestamptz), '[)')
  ) THEN RAISE EXCEPTION 'Attendance sessions must not overlap'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_attendance BEFORE INSERT OR UPDATE ON "TimeEntry" FOR EACH ROW EXECUTE FUNCTION public.apotheke_guard_time();

CREATE FUNCTION public.apotheke_guard_request() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "User" WHERE "id" = NEW."userId" AND "pharmacyId" = NEW."pharmacyId") OR
    (NEW."reviewedById" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "User" WHERE "id" = NEW."reviewedById" AND "pharmacyId" = NEW."pharmacyId"))
  THEN RAISE EXCEPTION 'Request participants must belong to the same pharmacy'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_request BEFORE INSERT OR UPDATE ON "EmployeeRequest" FOR EACH ROW EXECUTE FUNCTION public.apotheke_guard_request();

-- Establish the boundary of the new history; previous activity cannot be reconstructed.
INSERT INTO "AuditLog" ("id","pharmacyId","actorName","action","entityType","summary","metadata")
SELECT gen_random_uuid()::text,"id",'System','AUDIT_INITIALIZED','Pharmacy','Audit-Protokoll aktiviert / Audit history initialized',jsonb_build_object('legacyHistoryAvailable',false) FROM "Pharmacy";
