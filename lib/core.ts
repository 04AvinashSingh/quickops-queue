export const skills = ['api', 'ui', 'data', 'security'] as const;
export type Skill = typeof skills[number];
export type Reason = 'no_matching_skill' | 'no_capacity' | null;
export type Agent = { id: string; name: string; skills: Skill[]; capacity: number };
export type QueueRequest = { id: string; title: string; priority: number; createdAt: string; skill: Skill; effortPoints: number; assignedAgentId: string | null; unassignedReason: Reason };
export type CreateInput = Pick<QueueRequest, 'title' | 'priority' | 'skill' | 'effortPoints'>;

export function validateRequest(input: unknown): { value?: CreateInput; errors?: Record<string, string> } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { errors: { body: 'Expected a JSON object.' } };
  const data = input as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const title = typeof data.title === 'string' ? data.title.trim() : '';
  if (title.length < 3 || title.length > 120) errors.title = 'Title must be 3–120 characters.';
  if (![1, 2, 3].includes(data.priority as number)) errors.priority = 'Choose priority 1, 2, or 3.';
  if (!skills.includes(data.skill as Skill)) errors.skill = 'Choose api, ui, data, or security.';
  if (!Number.isInteger(data.effortPoints) || (data.effortPoints as number) < 1 || (data.effortPoints as number) > 5) errors.effortPoints = 'Effort must be an integer from 1 to 5.';
  if (Object.keys(errors).length) return { errors };
  return { value: { title, priority: data.priority as number, skill: data.skill as Skill, effortPoints: data.effortPoints as number } };
}

export function assign(agents: Agent[], requests: QueueRequest[]) {
  const remaining = new Map(agents.map(a => [a.id, a.capacity]));
  for (const r of requests) if (r.assignedAgentId) remaining.set(r.assignedAgentId, (remaining.get(r.assignedAgentId) ?? 0) - r.effortPoints);
  const pending = requests.filter(r => !r.assignedAgentId).sort((a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  let assignedCount = 0;
  for (const r of pending) {
    const skilled = agents.filter(a => a.skills.includes(r.skill));
    const eligible = skilled.filter(a => (remaining.get(a.id) ?? 0) >= r.effortPoints);
    eligible.sort((a, b) => (remaining.get(b.id)! - r.effortPoints) - (remaining.get(a.id)! - r.effortPoints) || a.id.localeCompare(b.id));
    if (eligible.length) {
      const agent = eligible[0];
      r.assignedAgentId = agent.id;
      r.unassignedReason = null;
      remaining.set(agent.id, remaining.get(agent.id)! - r.effortPoints);
      assignedCount++;
    } else r.unassignedReason = skilled.length ? 'no_capacity' : 'no_matching_skill';
  }
  return { assignedCount, unassignedIds: requests.filter(r => !r.assignedAgentId).map(r => r.id) };
}
