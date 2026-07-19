import { useEffect, useState } from 'react';

// Branded loader shown while the App bootstrap effect is deciding whether to
// resume a session. Themed as a blueprint drawing itself:
//   1. A grid fades in
//   2. Wall segments trace themselves in ink
//   3. The wordmark resolves
//
// Skippable via session cache — after a session has seen the boot once, we
// mark it and subsequent renders skip straight to the "resolved" frame so
// it never blocks repeat visits.
const SEEN_KEY = 'arch-tech-boot-seen';
const seenThisSession = () => {
  try { return sessionStorage.getItem(SEEN_KEY) === '1'; } catch { return false; }
};
const markSeen = () => { try { sessionStorage.setItem(SEEN_KEY, '1'); } catch {} };

export function BootSequence({ skipCache = false }) {
  const [phase, setPhase] = useState(() => (skipCache || !seenThisSession()) ? 0 : 3);

  useEffect(() => {
    if (phase >= 3) { markSeen(); return; }
    // Beat sequence: grid → walls → wordmark → done. Total ~1.6s.
    const t1 = setTimeout(() => setPhase(1), 300);
    const t2 = setTimeout(() => setPhase(2), 900);
    const t3 = setTimeout(() => { setPhase(3); markSeen(); }, 1600);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);   // one-shot on mount; phase is intentionally NOT a dep

  return (
    <div className="boot" data-phase={phase}>
      <style>{bootStyles}</style>
      <svg viewBox="0 0 240 160" width="360" aria-hidden="true" className="boot-svg">
        {/* Grid */}
        <g className="boot-grid">
          {Array.from({ length: 13 }).map((_, i) => (
            <line key={`v${i}`} x1={i * 20} y1={0} x2={i * 20} y2={160}
                  stroke="currentColor" strokeOpacity={i % 5 === 0 ? 0.22 : 0.10} strokeWidth={0.5} />
          ))}
          {Array.from({ length: 9 }).map((_, i) => (
            <line key={`h${i}`} x1={0} y1={i * 20} x2={240} y2={i * 20}
                  stroke="currentColor" strokeOpacity={i % 5 === 0 ? 0.22 : 0.10} strokeWidth={0.5} />
          ))}
        </g>
        {/* Walls tracing themselves */}
        <g className="boot-walls" stroke="var(--ink)" strokeWidth={2} fill="none" strokeLinecap="round">
          <line x1={60}  y1={40}  x2={180} y2={40}  className="w w1" />
          <line x1={180} y1={40}  x2={180} y2={120} className="w w2" />
          <line x1={180} y1={120} x2={60}  y2={120} className="w w3" />
          <line x1={60}  y1={120} x2={60}  y2={40}  className="w w4" />
          {/* interior wall + door gap */}
          <line x1={120} y1={40}  x2={120} y2={75}  className="w w5" />
          <line x1={120} y1={95}  x2={120} y2={120} className="w w6" />
        </g>
      </svg>
      <div className="boot-word">
        <span className="brand-mark">◧</span>
        <span className="brand-name">Arch Tech</span>
      </div>
      <div className="boot-lines">
        <div className="boot-line">
          <span className="dot" /> initializing workspace
        </div>
        <div className="boot-line">
          <span className="dot" /> loading design tokens
        </div>
        <div className="boot-line">
          <span className="dot" /> hydrating session
        </div>
      </div>
    </div>
  );
}

// Inline styles kept next to the component so this loader has zero external
// dependency — it can render before the main stylesheet finishes parsing.
const bootStyles = /* css */`
.boot {
  position: fixed; inset: 0;
  display: grid; place-items: center; grid-auto-flow: row; gap: var(--space-4);
  background: var(--surface-0);
  color: var(--ink);
  z-index: 9999;
  animation: boot-in var(--d-medium) var(--e-standard);
}
.boot[data-phase="3"] {
  animation: boot-out var(--d-medium) var(--e-standard) forwards;
  pointer-events: none;
}
@keyframes boot-in  { from { opacity: 0; } to { opacity: 1; } }
@keyframes boot-out { to   { opacity: 0; } }

.boot-svg { display: block; }
.boot-grid { opacity: 0; animation: fade-in var(--d-medium) var(--e-standard) forwards; }
.boot[data-phase="0"] .boot-grid { opacity: 0; }

.boot-walls .w {
  stroke-dasharray: 200;
  stroke-dashoffset: 200;
  animation: draw var(--d-hero) var(--e-emphasized) forwards;
}
.boot-walls .w1 { animation-delay: 200ms; }
.boot-walls .w2 { animation-delay: 400ms; }
.boot-walls .w3 { animation-delay: 600ms; }
.boot-walls .w4 { animation-delay: 800ms; }
.boot-walls .w5 { animation-delay: 900ms; }
.boot-walls .w6 { animation-delay: 900ms; }
.boot[data-phase="0"] .boot-walls .w { animation: none; }

@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }

.boot-word {
  display: flex; align-items: center; gap: var(--space-3);
  font-family: var(--f-display);
  font-size: 1.75rem;
  font-weight: 500;
  color: var(--text-primary);
  letter-spacing: -0.01em;
  opacity: 0;
  transform: translateY(6px);
  transition: opacity var(--d-medium) var(--e-standard) 1000ms,
              transform var(--d-medium) var(--e-standard) 1000ms;
}
.boot[data-phase="2"] .boot-word,
.boot[data-phase="3"] .boot-word { opacity: 1; transform: translateY(0); }
.brand-mark { color: var(--ink); font-size: 1.5rem; }

.boot-lines {
  font-family: var(--f-mono);
  font-size: 0.75rem;
  color: var(--text-tertiary);
  display: flex; flex-direction: column; gap: 2px;
  min-width: 240px;
}
.boot-line {
  opacity: 0;
  display: flex; align-items: center; gap: var(--space-2);
  animation: fade-in var(--d-medium) var(--e-standard) forwards;
}
.boot-line:nth-child(1) { animation-delay: 200ms; }
.boot-line:nth-child(2) { animation-delay: 500ms; }
.boot-line:nth-child(3) { animation-delay: 900ms; }
.dot {
  display: inline-block; width: 6px; height: 6px; border-radius: 999px;
  background: var(--sage);
  box-shadow: 0 0 6px color-mix(in oklab, var(--sage) 60%, transparent);
}

@media (prefers-reduced-motion: reduce) {
  .boot-walls .w, .boot-line, .boot-grid { animation: none !important; opacity: 1 !important; stroke-dashoffset: 0 !important; }
  .boot-word { opacity: 1 !important; transform: none !important; }
}
`;
