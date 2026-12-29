ALTER TABLE projects ADD COLUMN configuration_revision bigint NOT NULL DEFAULT 0;

CREATE FUNCTION bump_configuration_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE projects SET configuration_revision = configuration_revision + 1 WHERE id = OLD.project_id;
    RETURN OLD;
  END IF;
  UPDATE projects SET configuration_revision = configuration_revision + 1 WHERE id = NEW.project_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER flags_cache_revision AFTER INSERT OR UPDATE OR DELETE ON feature_flags
FOR EACH ROW EXECUTE FUNCTION bump_configuration_revision();
CREATE TRIGGER environments_cache_revision AFTER INSERT OR UPDATE OR DELETE ON environments
FOR EACH ROW EXECUTE FUNCTION bump_configuration_revision();
CREATE TRIGGER configurations_cache_revision AFTER INSERT OR UPDATE OR DELETE ON flag_configurations
FOR EACH ROW EXECUTE FUNCTION bump_configuration_revision();
