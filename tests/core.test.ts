import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { assign, validateRequest, type Agent, type QueueRequest } from '../lib/core.ts';
const seed = JSON.parse(fs.readFileSync(new URL('../seed.json', import.meta.url), 'utf8'));
function setup() { return { agents: structuredClone(seed.agents) as Agent[], requests: (structuredClone(seed.requests) as QueueRequest[]).map(r => ({ ...r, assignedAgentId: null, unassignedReason: null })) }; }
test('seed ordering, capacity, skill and deterministic tie-break', () => {
  const { agents, requests } = setup();
  const result = assign(agents, requests);
  assert.equal(result.assignedCount, 6);
  assert.deepEqual(result.unassignedIds, ['R105', 'R106', 'R108']);
  assert.deepEqual(Object.fromEntries(requests.map(r => [r.id, r.assignedAgentId ?? r.unassignedReason])), { R101:'A2', R102:'A1', R103:'A3', R104:'A2', R105:'no_matching_skill', R106:'no_capacity', R107:'A1', R108:'no_capacity', R109:'A2' });
  const snapshot = structuredClone(requests);
  assert.equal(assign(agents, requests).assignedCount, 0);
  assert.deepEqual(requests, snapshot);
});
test('request ID breaks identical priority and timestamp ties', () => {
  const agents: Agent[] = [{ id:'A1', name:'One', skills:['api'], capacity:1 }];
  const requests: QueueRequest[] = ['R2','R1'].map(id => ({ id, title:'Test', priority:1, createdAt:'2026-01-01T00:00:00.000Z', skill:'api', effortPoints:1, assignedAgentId:null, unassignedReason:null }));
  assign(agents, requests);
  assert.equal(requests.find(r => r.id === 'R1')?.assignedAgentId, 'A1');
  assert.equal(requests.find(r => r.id === 'R2')?.unassignedReason, 'no_capacity');
});
test('validation rejects bad values and trims title', () => {
  assert.deepEqual(Object.keys(validateRequest({ title:'x', priority:4, skill:'other', effortPoints:0 }).errors ?? {}).sort(), ['effortPoints','priority','skill','title']);
  assert.deepEqual(validateRequest({ title:'  New request  ', priority:2, skill:'api', effortPoints:3 }).value?.title, 'New request');
  assert.ok(validateRequest(null).errors?.body);
});
