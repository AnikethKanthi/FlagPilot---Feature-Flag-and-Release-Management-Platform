INSERT INTO projects (name, key, description)
VALUES ('Demo Store', 'demo-store', 'Synthetic demonstration project')
ON CONFLICT (key) DO NOTHING;

INSERT INTO environments (project_id, name, key)
SELECT p.id, e.name, e.key FROM projects p
CROSS JOIN (VALUES ('Development', 'development'), ('Staging', 'staging'), ('Production', 'production')) e(name, key)
WHERE p.key = 'demo-store'
ON CONFLICT (project_id, key) DO NOTHING;

INSERT INTO feature_flags (project_id, name, key, description)
SELECT id, 'New checkout', 'new-checkout', 'Synthetic checkout rollout'
FROM projects WHERE key = 'demo-store'
ON CONFLICT (project_id, key) DO NOTHING;

WITH inserted AS (
  INSERT INTO flag_configurations (project_id, flag_id, environment_id, enabled, rollout_percentage)
  SELECT p.id, f.id, e.id, true, CASE WHEN e.key = 'development' THEN 100 WHEN e.key = 'staging' THEN 50 ELSE 25 END
  FROM projects p
  JOIN feature_flags f ON f.project_id = p.id AND f.key = 'new-checkout'
  JOIN environments e ON e.project_id = p.id AND e.key IN ('development', 'staging', 'production')
  WHERE p.key = 'demo-store'
  ON CONFLICT (flag_id, environment_id) DO NOTHING
  RETURNING *
)
INSERT INTO audit_history (project_id, flag_id, environment_id, actor, action, after_state)
SELECT project_id, flag_id, environment_id, 'synthetic-seed', 'configuration.created', to_jsonb(inserted)
FROM inserted;
