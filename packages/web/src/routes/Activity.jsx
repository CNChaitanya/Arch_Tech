import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Api } from '../api.js';
import { toastError } from '../toast.js';

// Chronological feed across every project the caller is a member of.
// Server does the union of comments / invites / project-created events;
// this page just groups them by day and renders.

export function Activity() {
  const [events, setEvents] = useState(null);

  useEffect(() => {
    Api.activity().then(r => setEvents(r.events)).catch(toastError);
  }, []);

  return (
    <div className="stack" style={{ maxWidth: 720, margin: '0 auto', padding: 'var(--space-5) var(--space-4)' }}>
      <div className="stack" style={{ gap: 'var(--space-2)' }}>
        <h1 className="display" style={{ fontSize: '2rem', margin: 0 }}>Activity</h1>
        <div className="muted small">
          Everything that's happened across your projects, newest first.
        </div>
      </div>

      {events === null && <div className="muted">Loading…</div>}

      {events && events.length === 0 && (
        <div className="card muted stack" style={{ alignItems: 'center', padding: 'var(--space-6)' }}>
          <div className="display" style={{ fontSize: '1.5rem' }}>No activity yet</div>
          <div className="small">Create a project or accept an invite to start filling this page.</div>
          <Link to="/">← Back to projects</Link>
        </div>
      )}

      {events && events.length > 0 && groupByDay(events).map(([day, items]) => (
        <div key={day} className="stack" style={{ gap: 'var(--space-2)' }}>
          <div className="day-marker mono small">{day}</div>
          {items.map((e, i) => <EventRow key={i} e={e} />)}
        </div>
      ))}

      <style>{feedStyles}</style>
    </div>
  );
}

function EventRow({ e }) {
  const meta = kindMeta(e.kind);
  return (
    <Link to={`/projects/${e.projectId}`} className="activity-row card interactive">
      <div className="activity-icon" style={{ background: meta.bg, color: meta.fg }}>
        {meta.icon}
      </div>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 'var(--space-2)' }}>
          <b>{e.actorName}</b>
          <span className="muted">·</span>
          <span className="muted small">{e.projectName}</span>
          {e.floorName && (
            <>
              <span className="muted small">›</span>
              <span className="muted small">{e.floorName}</span>
            </>
          )}
        </div>
        <div style={{ marginTop: 'var(--space-1)', color: 'var(--text-secondary)' }}>
          <span style={{ color: meta.fg }}>{meta.verb}</span> {e.preview}
        </div>
      </div>
      <div className="mono small dim" style={{ whiteSpace: 'nowrap' }}>{timeOf(e.at)}</div>
    </Link>
  );
}

function kindMeta(kind) {
  switch (kind) {
    case 'comment':          return { icon: '💬', verb: 'commented:',       bg: 'var(--ink-quiet)',   fg: 'var(--ink)' };
    case 'invite_created':   return { icon: '✉',  verb: 'invited a client', bg: 'var(--clay-quiet)',  fg: 'var(--clay)' };
    case 'invite_accepted':  return { icon: '✓',  verb: 'joined',           bg: 'var(--sage-quiet)',  fg: 'var(--sage)' };
    case 'project_created':  return { icon: '◧',  verb: 'started',          bg: 'var(--surface-2)',   fg: 'var(--text-primary)' };
    default:                 return { icon: '·',  verb: '',                 bg: 'var(--surface-2)',   fg: 'var(--text-secondary)' };
  }
}

function groupByDay(events) {
  const buckets = new Map();
  for (const e of events) {
    const d = dayLabel(e.at);
    if (!buckets.has(d)) buckets.set(d, []);
    buckets.get(d).push(e);
  }
  return [...buckets.entries()];
}

function dayLabel(iso) {
  const d = new Date(iso + (iso.includes('Z') || iso.includes('+') ? '' : 'Z'));
  const today = new Date(); today.setHours(0,0,0,0);
  const yest = new Date(today); yest.setDate(today.getDate() - 1);
  const target = new Date(d); target.setHours(0,0,0,0);
  if (target.getTime() === today.getTime()) return 'Today';
  if (target.getTime() === yest.getTime())  return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}
function timeOf(iso) {
  const d = new Date(iso + (iso.includes('Z') || iso.includes('+') ? '' : 'Z'));
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

const feedStyles = /* css */`
.day-marker {
  color: var(--text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: var(--space-3) 0 var(--space-1) 0;
  border-top: 1px solid var(--border-subtle);
}
.day-marker:first-child { border-top: none; padding-top: 0; }
.activity-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  color: inherit;
  text-decoration: none;
}
.activity-row:hover { text-decoration: none; }
.activity-icon {
  width: 36px; height: 36px;
  border-radius: var(--r-pill);
  display: grid; place-items: center;
  flex: 0 0 auto;
  font-size: 1rem;
}
`;
