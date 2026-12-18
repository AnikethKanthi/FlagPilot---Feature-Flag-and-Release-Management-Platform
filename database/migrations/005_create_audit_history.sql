CREATE TABLE audit_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  flag_id uuid,
  environment_id uuid,
  actor text NOT NULL CHECK (btrim(actor) <> ''),
  action text NOT NULL CHECK (btrim(action) <> ''),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (project_id, flag_id) REFERENCES feature_flags(project_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (project_id, environment_id) REFERENCES environments(project_id, id) ON DELETE RESTRICT
);
CREATE INDEX audit_history_project_time_idx ON audit_history(project_id, created_at DESC);
CREATE INDEX audit_history_flag_idx ON audit_history(project_id, flag_id);
CREATE INDEX audit_history_environment_idx ON audit_history(project_id, environment_id);
