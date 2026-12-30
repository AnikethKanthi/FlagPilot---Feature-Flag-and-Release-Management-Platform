ALTER TABLE audit_history ADD COLUMN source_audit_id uuid REFERENCES audit_history(id) ON DELETE RESTRICT;
CREATE INDEX audit_history_configuration_time_idx ON audit_history(project_id, environment_id, flag_id, created_at DESC);

CREATE FUNCTION audit_configuration_write() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  previous jsonb;
  source_id uuid;
  operator_id text;
BEGIN
  IF TG_OP = 'UPDATE' THEN previous := to_jsonb(OLD); END IF;
  source_id := nullif(current_setting('flagpilot.source_audit_id', true), '')::uuid;
  operator_id := coalesce(nullif(current_setting('flagpilot.operator_id', true), ''), current_user);
  INSERT INTO audit_history
    (project_id, environment_id, flag_id, actor, action, before_state, after_state, source_audit_id)
  VALUES
    (NEW.project_id, NEW.environment_id, NEW.flag_id, operator_id,
     CASE WHEN source_id IS NOT NULL THEN 'configuration.rollback'
          WHEN TG_OP = 'INSERT' THEN 'configuration.created'
          ELSE 'configuration.updated' END,
     previous, to_jsonb(NEW), source_id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER configuration_audit AFTER INSERT OR UPDATE ON flag_configurations
FOR EACH ROW EXECUTE FUNCTION audit_configuration_write();
