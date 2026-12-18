CREATE TABLE flag_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  flag_id uuid NOT NULL,
  environment_id uuid NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  rollout_percentage integer NOT NULL DEFAULT 0 CHECK (rollout_percentage BETWEEN 0 AND 100),
  targeting_rules jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(targeting_rules) = 'array'),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (project_id, flag_id) REFERENCES feature_flags(project_id, id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, environment_id) REFERENCES environments(project_id, id) ON DELETE CASCADE,
  UNIQUE (flag_id, environment_id)
);
CREATE INDEX flag_configurations_project_flag_idx ON flag_configurations(project_id, flag_id);
CREATE INDEX flag_configurations_environment_idx ON flag_configurations(project_id, environment_id);
