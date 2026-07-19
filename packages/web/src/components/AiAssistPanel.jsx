import { useEffect, useMemo, useRef, useState } from 'react';
import { parseCommand, commands as helpCommands } from '../ai/parser.js';
import { applyCommand } from '../ai/apply.js';
import { generateSuggestions } from '../ai/suggestions.js';

// AI Assist side panel for the Editor.
// The engine is deterministic rule-based (see ai/parser.js + ai/apply.js) —
// NOT a language model call. The "Rule-based · not a language model" badge
// makes that explicit in the UI.

const EXAMPLES = helpCommands.slice(0, 6).map(c => c.example);

export function AiAssistPanel({
  geometry, floor, project, materials,
  selectedRoomId, selectedWallId,
  onApplyGeometry, onApplyFloor, onApplyMaterial
}) {
  const [tab, setTab] = useState('chat'); // 'chat' | 'suggestions'
  const [transcript, setTranscript] = useState(() => [{
    kind: 'system',
    body: 'Hi. Try commands like "make the kitchen 20% bigger", "add a window to the north wall", or "raise ceiling to 10 feet". Type "help" for the full list.'
  }]);
  const [input, setInput] = useState('');
  const [preview, setPreview] = useState(null); // pending change awaiting Apply
  const inputRef = useRef(null);

  const ctx = useMemo(() => ({
    geometry, floor, materials,
    selectedRoomId, selectedWallId,
    unitSystem: project?.unitSystem
  }), [geometry, floor, materials, selectedRoomId, selectedWallId, project]);

  function send(text) {
    if (!text.trim()) return;
    const cmd = parseCommand(text);
    setTranscript(t => [...t, { kind: 'user', body: text.trim() }]);
    setInput('');

    if (!cmd) return;
    if (cmd.kind === 'help') {
      setTranscript(t => [...t, {
        kind: 'system',
        body: helpCommands.map(c => `• ${c.pattern} — ${c.help}`).join('\n')
      }]);
      return;
    }
    if (cmd.kind === 'unknown') {
      setTranscript(t => [...t, {
        kind: 'system',
        body: `I don't understand that one. Try "help" for supported commands.`
      }]);
      return;
    }
    const result = applyCommand(cmd, ctx);
    if (result.warnings?.length) {
      setTranscript(t => [...t, { kind: 'warning', body: result.warnings.join('\n') }]);
    }
    if (!result.changed?.length) {
      if (!result.warnings?.length) {
        setTranscript(t => [...t, { kind: 'system', body: 'Nothing to change.' }]);
      }
      return;
    }
    setPreview({ cmd, result });
  }

  function applyPreview() {
    if (!preview) return;
    const { result } = preview;
    if (result.nextGeometry && result.nextGeometry !== geometry) onApplyGeometry?.(result.nextGeometry);
    if (result.nextFloor) onApplyFloor?.(result.nextFloor);
    if (result.materialChange) onApplyMaterial?.(result.materialChange);
    setTranscript(t => [...t, {
      kind: 'applied',
      body: 'Applied: ' + result.changed.map(c => c.note).join(', ')
    }]);
    setPreview(null);
    inputRef.current?.focus();
  }

  function discardPreview() {
    setPreview(null);
    setTranscript(t => [...t, { kind: 'system', body: 'Discarded.' }]);
    inputRef.current?.focus();
  }

  const scroller = useRef(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  }, [transcript, preview]);

  return (
    <div className="ai-panel">
      <header className="ai-header">
        <div className="ai-title-row">
          <span className="ai-brand-dot" />
          <h3 className="ai-title">AI Assist</h3>
          <span className="ai-badge" title="Deterministic rule-based engine, not a language model call">
            Rule-based
          </span>
        </div>
        <div className="ai-tabs">
          <button className={`ai-tab ${tab === 'chat' ? 'active' : ''}`}       onClick={() => setTab('chat')}>Chat</button>
          <button className={`ai-tab ${tab === 'suggestions' ? 'active' : ''}`} onClick={() => setTab('suggestions')}>Suggestions</button>
        </div>
      </header>

      {tab === 'chat' && (
        <>
          <div ref={scroller} className="ai-transcript">
            {transcript.map((m, i) => (
              <div key={i} className={`ai-msg ai-msg-${m.kind}`}>
                <div className="ai-msg-role">{roleLabel(m.kind)}</div>
                <div className="ai-msg-body">{m.body}</div>
              </div>
            ))}
            {preview && (
              <div className="ai-preview">
                <div className="ai-preview-head">Preview</div>
                <ul className="ai-preview-list">
                  {preview.result.changed.map((c, i) => (
                    <li key={i}>{c.note}</li>
                  ))}
                </ul>
                <div className="ai-preview-actions">
                  <button className="primary" onClick={applyPreview}>Apply</button>
                  <button onClick={discardPreview}>Discard</button>
                </div>
              </div>
            )}
          </div>

          <form className="ai-input" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Ask for a change — "add a door on wall 1"'
            />
            <button className="primary" type="submit" disabled={!input.trim()}>Send</button>
          </form>

          <div className="ai-examples">
            {EXAMPLES.map(ex => (
              <button key={ex} className="ai-example-chip" onClick={() => send(ex)}>
                {ex}
              </button>
            ))}
          </div>
        </>
      )}

      {tab === 'suggestions' && (
        <SuggestionsTab
          geometry={geometry}
          floor={floor}
          materials={materials}
          assignments={floor?.assignments}
          unitSystem={project?.unitSystem}
          onApply={(command) => {
            // Route through applyCommand for a uniform path (same as chat).
            const result = applyCommand(command, ctx);
            if (result.warnings?.length) {
              setTranscript(t => [...t, { kind: 'warning', body: result.warnings.join('\n') }]);
            }
            if (result.changed?.length) {
              setPreview({ cmd: command, result });
              setTab('chat');
            }
          }}
        />
      )}

      <style>{aiPanelStyles}</style>
    </div>
  );
}

function roleLabel(kind) {
  switch (kind) {
    case 'user':    return 'You';
    case 'system':  return 'Assistant';
    case 'warning': return '⚠ Note';
    case 'applied': return '✓ Applied';
    default:        return '';
  }
}

function SuggestionsTab({ geometry, floor, materials, assignments, unitSystem, onApply }) {
  const suggestions = useMemo(
    () => generateSuggestions({ geometry, materials, assignments, floor, unitSystem }),
    [geometry, materials, assignments, floor, unitSystem]
  );

  return (
    <div className="ai-suggestions">
      <div className="ai-suggestion-note">
        Heuristic-based suggestions — read from room shapes, materials, and
        ceiling height. Not generated by a language model.
      </div>
      {suggestions.length === 0 && (
        <div className="muted small" style={{ padding: 'var(--space-3) 0' }}>
          Nothing to suggest — your plan looks reasonable as-is.
        </div>
      )}
      {suggestions.map((s) => (
        <div key={s.id} className="ai-suggestion-card">
          <div className="ai-suggestion-title">{s.title}</div>
          <div className="ai-suggestion-body">{s.rationale}</div>
          <button onClick={() => onApply?.(s.command)}>Apply</button>
        </div>
      ))}
    </div>
  );
}

const aiPanelStyles = /* css */`
.ai-panel {
  display: flex; flex-direction: column;
  height: 100%;
  background: var(--surface-1);
  border-left: 1px solid var(--border-subtle);
  min-width: 320px; max-width: 380px;
}
.ai-header {
  padding: var(--space-3);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--surface-1);
}
.ai-title-row { display: flex; align-items: center; gap: var(--space-2); }
.ai-brand-dot {
  width: 10px; height: 10px; border-radius: var(--r-pill);
  background: var(--clay);
  box-shadow: 0 0 6px color-mix(in oklab, var(--clay) 50%, transparent);
}
.ai-title {
  margin: 0;
  font-family: var(--f-display);
  font-size: 1.125rem;
  font-weight: 500;
}
.ai-badge {
  font-family: var(--f-mono);
  font-size: 0.6875rem;
  color: var(--clay);
  background: var(--clay-quiet);
  padding: 2px var(--space-2);
  border-radius: var(--r-pill);
}
.ai-tabs { display: flex; gap: var(--space-1); margin-top: var(--space-2); }
.ai-tab {
  flex: 1; padding: var(--space-1) var(--space-2);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--r-2);
  color: var(--text-secondary);
  font-size: 0.75rem; font-weight: 500;
  cursor: pointer;
}
.ai-tab.active {
  background: var(--surface-2);
  color: var(--text-primary);
}
.ai-transcript {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: var(--space-3);
  display: flex; flex-direction: column; gap: var(--space-3);
}
.ai-msg { display: flex; flex-direction: column; gap: 2px; }
.ai-msg-role {
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-tertiary);
}
.ai-msg-body {
  white-space: pre-wrap;
  font-size: 0.8125rem;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--r-3);
  border: 1px solid var(--border-subtle);
  background: var(--surface-0);
  color: var(--text-primary);
}
.ai-msg-user .ai-msg-body {
  background: var(--ink-quiet);
  border-color: transparent;
  color: var(--text-primary);
  align-self: flex-end;
  max-width: 90%;
}
.ai-msg-user { align-items: flex-end; }
.ai-msg-user .ai-msg-role { color: var(--ink); }
.ai-msg-warning .ai-msg-body { background: var(--amber-quiet); color: var(--amber); border-color: transparent; }
.ai-msg-applied .ai-msg-body { background: var(--sage-quiet); color: var(--sage); border-color: transparent; }

.ai-preview {
  border: 1px solid var(--clay);
  border-radius: var(--r-3);
  background: color-mix(in oklab, var(--clay-quiet) 60%, var(--surface-1));
  padding: var(--space-3);
  animation: ai-preview-in var(--d-medium) var(--e-emphasized);
}
@keyframes ai-preview-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.ai-preview-head {
  font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.06em;
  color: var(--clay); font-weight: 600;
  margin-bottom: var(--space-2);
}
.ai-preview-list { margin: 0; padding-left: var(--space-4); font-size: 0.8125rem; color: var(--text-primary); }
.ai-preview-actions { display: flex; gap: var(--space-2); margin-top: var(--space-3); justify-content: flex-end; }

.ai-input {
  display: flex; gap: var(--space-2);
  padding: var(--space-3);
  border-top: 1px solid var(--border-subtle);
}
.ai-input input { flex: 1; }

.ai-examples {
  display: flex; flex-wrap: wrap; gap: var(--space-1);
  padding: 0 var(--space-3) var(--space-3);
}
.ai-example-chip {
  font-size: 0.6875rem;
  padding: var(--space-1) var(--space-2);
  background: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-pill);
  color: var(--text-secondary);
  cursor: pointer;
}
.ai-example-chip:hover { background: var(--ink-quiet); color: var(--ink); border-color: transparent; }

.ai-suggestions { padding: var(--space-3); overflow-y: auto; flex: 1; }
.ai-suggestion-note {
  font-family: var(--f-mono);
  font-size: 0.6875rem;
  color: var(--clay);
  background: var(--clay-quiet);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--r-2);
  margin-bottom: var(--space-3);
}
.ai-suggestions h4 {
  margin: var(--space-3) 0 var(--space-2) 0;
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-tertiary);
}
.ai-suggestion-card {
  padding: var(--space-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-3);
  background: var(--surface-0);
  margin-bottom: var(--space-2);
  display: flex; flex-direction: column; gap: var(--space-1);
}
.ai-suggestion-title { font-weight: 600; color: var(--text-primary); }
.ai-suggestion-body { font-size: 0.8125rem; color: var(--text-secondary); }
.ai-suggestion-card button { align-self: flex-start; margin-top: var(--space-2); }
`;
