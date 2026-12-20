'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Agent, QueueRequest } from '../lib/core';

type Queue = { agents: Agent[]; requests: QueueRequest[] };
const priorityLabels = ['','High','Medium','Low'];
const reasonLabels = { no_matching_skill: 'No matching skill', no_capacity: 'No capacity' };

export default function Home() {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [loading, setLoading] = useState(true);
  const [priority, setPriority] = useState('all');
  const [assignment, setAssignment] = useState('all');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/queue', { cache: 'no-store' });
      if (!response.ok) throw new Error('Could not load requests.');
      setQueue(await response.json());
      setError('');
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const visible = (queue?.requests ?? []).filter(r =>
    (priority === 'all' || r.priority === Number(priority)) &&
    (assignment === 'all' || (assignment === 'assigned' ? !!r.assignedAgentId : !r.assignedAgentId))
  );

  async function runAssignment() {
    setBusy(true); setMessage(''); setError('');
    try {
      const response = await fetch('/api/assignments/run', { method: 'POST' });
      if (!response.ok) throw new Error('Could not run assignment.');
      const result = await response.json();
      await load();
      setMessage(`${result.assignedCount} assigned. ${result.unassignedIds.length} remain unassigned; see reasons in the queue.`);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function createRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true); setMessage(''); setError(''); setFields({});
    try {
      const response = await fetch('/api/requests', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: data.get('title'), priority: Number(data.get('priority')),
          skill: data.get('skill'), effortPoints: Number(data.get('effortPoints'))
        })
      });
      const result = await response.json();
      if (!response.ok) {
        setFields(result.fields ?? {});
        throw new Error(result.error || 'Could not add request.');
      }
      form.reset(); await load(); setMessage('Request added.');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return <main className="container">
    <header><strong>QuickOps</strong><span>Ops Queue</span></header>
    <div className="heading"><div><h1>Request queue</h1><p>Review requests and assign them by skill and available capacity.</p></div><button onClick={runAssignment} disabled={busy || loading || !queue}>{busy ? 'Running…' : 'Run'}</button></div>
    {error && <p className="feedback error" role="alert">{error}</p>}
    {message && <p className="feedback" role="status">{message}</p>}
    {queue && <p className="counts">{queue.requests.length} requests · {queue.requests.filter(r => r.assignedAgentId).length} assigned · {queue.requests.filter(r => !r.assignedAgentId).length} unassigned</p>}

    <section className="panel"><div className="section-head"><h2>Requests</h2><div className="filters"><label>Priority <select value={priority} onChange={e => setPriority(e.target.value)}><option value="all">All</option><option value="1">High</option><option value="2">Medium</option><option value="3">Low</option></select></label><label>Assignment <select value={assignment} onChange={e => setAssignment(e.target.value)}><option value="all">All</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option></select></label></div></div>
      {loading ? <p className="empty">Loading requests…</p> : !queue ? <p className="empty">Unable to show the queue. <button className="text-button" onClick={load}>Retry</button></p> : !visible.length ? <p className="empty">No requests match the filters.</p> : <div className="table-scroll"><table><thead><tr><th>Request</th><th>Priority</th><th>Skill</th><th>Effort</th><th>Assignment / reason</th></tr></thead><tbody>{visible.map(r => {
        const agent = queue.agents.find(a => a.id === r.assignedAgentId);
        return <tr key={r.id}><td><strong>{r.title}</strong><small>{r.id.startsWith('R') ? r.id : r.id.slice(0, 8)}</small></td><td>P{r.priority} · {priorityLabels[r.priority]}</td><td>{r.skill}</td><td>{r.effortPoints} pt{r.effortPoints === 1 ? '' : 's'}</td><td>{agent ? `${agent.name} (${agent.id})` : r.unassignedReason ? reasonLabels[r.unassignedReason] : 'Awaiting assignment'}</td></tr>;
      })}</tbody></table></div>}
    </section>

    <section className="panel form-panel"><h2>Add request</h2><form onSubmit={createRequest} noValidate><label>Title<input name="title" placeholder="Request title" minLength={3} maxLength={120} required aria-invalid={!!fields.title}/>{fields.title && <small className="field-error">{fields.title}</small>}</label><label>Priority<select name="priority" defaultValue="2"><option value="1">High (1)</option><option value="2">Medium (2)</option><option value="3">Low (3)</option></select>{fields.priority && <small className="field-error">{fields.priority}</small>}</label><label>Skill<select name="skill"><option value="api">API</option><option value="ui">UI</option><option value="data">Data</option><option value="security">Security</option></select>{fields.skill && <small className="field-error">{fields.skill}</small>}</label><label>Effort points<select name="effortPoints">{[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}</select>{fields.effortPoints && <small className="field-error">{fields.effortPoints}</small>}</label><button disabled={busy}>Add request</button></form></section>
  </main>;
}
