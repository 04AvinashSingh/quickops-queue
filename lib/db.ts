import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { assign, type Agent, type QueueRequest, type CreateInput, type Skill, type Reason } from './core';

const file = process.env.QUICKOPS_DB_PATH || path.join(process.cwd(), 'quickops.sqlite');
let db: DatabaseSync | undefined;
function database() {
  if (db) return db;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, name TEXT NOT NULL, skills TEXT NOT NULL, capacity INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, title TEXT NOT NULL, priority INTEGER NOT NULL, created_at TEXT NOT NULL, skill TEXT NOT NULL, effort_points INTEGER NOT NULL, assigned_agent_id TEXT REFERENCES agents(id), unassigned_reason TEXT); CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);');
  if (!db.prepare("SELECT value FROM meta WHERE key='seeded'").get()) {
    const seed = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'seed.json'), 'utf8')) as { agents: Agent[]; requests: QueueRequest[] };
    db.exec('BEGIN IMMEDIATE');
    try {
      const addAgent = db.prepare('INSERT INTO agents VALUES (?, ?, ?, ?)');
      const addRequest = db.prepare('INSERT INTO requests VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)');
      for (const a of seed.agents) addAgent.run(a.id, a.name, JSON.stringify(a.skills), a.capacity);
      for (const r of seed.requests) addRequest.run(r.id, r.title, r.priority, r.createdAt, r.skill, r.effortPoints);
      db.prepare("INSERT INTO meta VALUES ('seeded', '1')").run();
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  return db;
}
function getAgents(d: DatabaseSync): Agent[] {
  return (d.prepare('SELECT * FROM agents ORDER BY id').all() as any[]).map(a => ({ id: a.id, name: a.name, skills: JSON.parse(a.skills), capacity: a.capacity }));
}
function getRequests(d: DatabaseSync): QueueRequest[] {
  return (d.prepare('SELECT * FROM requests ORDER BY priority, created_at, id').all() as any[]).map(r => ({ id: r.id, title: r.title, priority: r.priority, createdAt: r.created_at, skill: r.skill as Skill, effortPoints: r.effort_points, assignedAgentId: r.assigned_agent_id, unassignedReason: r.unassigned_reason as Reason }));
}
export function getQueue() { const d = database(); return { agents: getAgents(d), requests: getRequests(d) }; }
export function createRequest(input: CreateInput) {
  const d = database();
  const request: QueueRequest = { id: crypto.randomUUID(), ...input, createdAt: new Date().toISOString(), assignedAgentId: null, unassignedReason: null };
  d.prepare('INSERT INTO requests VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)').run(request.id, request.title, request.priority, request.createdAt, request.skill, request.effortPoints);
  return request;
}
export function runAssignment() {
  const d = database();
  d.exec('BEGIN IMMEDIATE');
  try {
    const agents = getAgents(d);
    const requests = getRequests(d);
    const result = assign(agents, requests);
    const update = d.prepare('UPDATE requests SET assigned_agent_id = ?, unassigned_reason = ? WHERE id = ? AND assigned_agent_id IS NULL');
    for (const r of requests) if (r.assignedAgentId || r.unassignedReason) update.run(r.assignedAgentId, r.unassignedReason, r.id);
    d.exec('COMMIT');
    return result;
  } catch (error) { d.exec('ROLLBACK'); throw error; }
}
