import { pool } from "../config/database.js";

export interface ProjectInput { name: string; key: string; description: string }

export async function create(input: ProjectInput) {
  return (await pool.query("INSERT INTO projects(name,key,description) VALUES ($1,$2,$3) RETURNING *", [input.name,input.key,input.description])).rows[0];
}

export async function list() {
  return (await pool.query("SELECT * FROM projects ORDER BY created_at,id")).rows;
}

export async function update(id: string, input: Partial<ProjectInput>) {
  return (await pool.query("UPDATE projects SET name=COALESCE($2,name), key=COALESCE($3,key), description=COALESCE($4,description) WHERE id=$1 RETURNING *", [id,input.name,input.key,input.description])).rows[0];
}

export async function remove(id: string) {
  return (await pool.query("DELETE FROM projects WHERE id=$1", [id])).rowCount === 1;
}
