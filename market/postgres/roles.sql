-- A role and a schema of the same name for each service. The task "database"
-- (doze.hcl) runs this in market's own database, and may run it again: what is
-- there stays as it is. A role is the whole server's, so the name must be free
-- in every project that shares it.
DO $$
DECLARE
  service text;
BEGIN
  FOREACH service IN ARRAY ARRAY['identity', 'catalog', 'orders', 'payments', 'recommendations'] LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = service) THEN
      EXECUTE format('CREATE ROLE %I LOGIN PASSWORD %L', service, service);
    END IF;
    EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I AUTHORIZATION %I', service, service);
  END LOOP;
END
$$;
