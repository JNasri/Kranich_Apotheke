ALTER TABLE "User" ADD COLUMN "mfaSecret" TEXT,
  ADD COLUMN "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "mfaLastCounter" BIGINT,
  ADD COLUMN "mfaRecoveryHashes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Extend the redaction list used by the existing audit function before any MFA data is stored.
CREATE OR REPLACE FUNCTION public.apotheke_audit_row() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  old_data jsonb; new_data jsonb; row_data jsonb; scope text; verb text;
  hidden text[] := ARRAY['password','employeeCode','pinHash','codeLookup','tokenHash','pairingHash','message','reviewNote','sessionVersion','mfaSecret','mfaLastCounter','mfaRecoveryHashes'];
BEGIN
  IF TG_OP <> 'INSERT' THEN old_data := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN new_data := to_jsonb(NEW); END IF;
  row_data := COALESCE(new_data, old_data);
  scope := CASE WHEN TG_TABLE_NAME = 'Pharmacy' THEN row_data->>'id' ELSE row_data->>'pharmacyId' END;
  verb := COALESCE(NULLIF(current_setting('apotheke.action', true), ''), upper(TG_TABLE_NAME) || '_' || TG_OP);
  INSERT INTO public."AuditLog" ("id","pharmacyId","actorId","actorName","action","entityType","entityId","summary","reason","before","after","metadata")
  VALUES (gen_random_uuid()::text, scope, NULLIF(current_setting('apotheke.actor_id', true), ''),
    COALESCE(NULLIF(current_setting('apotheke.actor_name', true), ''), 'Database / ' || session_user),
    verb, TG_TABLE_NAME, row_data->>'id', TG_TABLE_NAME || ' · ' || verb,
    NULLIF(current_setting('apotheke.reason', true), ''), old_data - hidden, new_data - hidden,
    jsonb_build_object('operation',TG_OP,'credentialsChanged', TG_TABLE_NAME = 'User' AND (TG_OP = 'INSERT' OR (old_data->'password') IS DISTINCT FROM (new_data->'password') OR (old_data->'pinHash') IS DISTINCT FROM (new_data->'pinHash') OR (old_data->'mfaSecret') IS DISTINCT FROM (new_data->'mfaSecret'))));
  RETURN COALESCE(NEW, OLD);
END;
$$;
