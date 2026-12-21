CREATE UNIQUE INDEX projects_name_unique ON projects (lower(btrim(name)));
