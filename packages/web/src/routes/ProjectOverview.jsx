// Placeholder — the real overview lands in §5.
import { useNavigate, useParams } from 'react-router-dom';
export function ProjectOverview() {
  const { projectId } = useParams();
  const nav = useNavigate();
  return (
    <div className="stack" style={{ padding: 'var(--space-5)' }}>
      <h1>Project overview</h1>
      <div className="muted">Building…</div>
      <button onClick={() => nav(`/projects/${projectId}/design`)}>Skip to designer</button>
    </div>
  );
}
