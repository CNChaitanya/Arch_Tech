import { useEffect, useState } from 'react';
import { Api } from '../api.js';
import { toastError } from '../toast.js';

export function CommentsPanel({ projectId, floorId, currentUserId, canDelete }) {
  const [comments, setComments] = useState(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => Api.listComments(projectId, floorId).then(r => setComments(r.comments)).catch(toastError);
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [floorId]);

  async function post(e) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      const r = await Api.postComment(projectId, floorId, { body: body.trim() });
      setComments(prev => [r.comment, ...(prev || [])]);
      setBody('');
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }

  async function remove(id) {
    if (!confirm('Delete this comment?')) return;
    try {
      await Api.deleteComment(projectId, id);
      setComments(prev => prev.filter(c => c.id !== id));
    } catch (e) { toastError(e); }
  }

  async function toggleResolved(c) {
    try {
      await Api.patchComment(projectId, c.id, { resolved: !c.resolvedAt });
      load();
    } catch (e) { toastError(e); }
  }

  return (
    <div className="stack">
      <form className="stack" onSubmit={post}>
        <textarea rows={3} value={body} onChange={e => setBody(e.target.value)}
                  placeholder="Leave a comment for this floor…" />
        <div className="row">
          <div className="grow" />
          <button className="primary" disabled={busy || !body.trim()}>
            {busy ? 'Posting…' : 'Post comment'}
          </button>
        </div>
      </form>
      <div className="comments-panel">
        {comments === null && <div className="muted small">Loading…</div>}
        {comments && comments.length === 0 && <div className="muted small">No comments yet.</div>}
        {comments && comments.map(c => (
          <div key={c.id} className="comment" style={c.resolvedAt ? { opacity: 0.6 } : undefined}>
            <div className="row">
              <div className="grow who">
                <b>{c.authorName}</b> · <span>{new Date(c.createdAt + 'Z').toLocaleString()}</span>
                {c.resolvedAt && <span className="pill" style={{ marginLeft: 6 }}>resolved</span>}
              </div>
              {(canDelete || c.authorId === currentUserId) && (
                <>
                  <button onClick={() => toggleResolved(c)} title="Toggle resolved">
                    {c.resolvedAt ? 'Reopen' : 'Resolve'}
                  </button>
                  <button className="danger" onClick={() => remove(c.id)}>Delete</button>
                </>
              )}
            </div>
            <div className="body">{c.body}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
