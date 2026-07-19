import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import { PlanSketch } from '../landing/PlanSketch.jsx';
import { Preview3D } from '../landing/Preview3D.jsx';
import { Reveal, RevealStagger } from '../landing/Reveal.jsx';
import { DevAccess } from '../components/DevAccess.jsx';

// Public marketing page at /welcome. Deliberately styled to feel like an
// architect's title sheet: title block, dimension callouts, drafting marks,
// spec-sheet metadata rows. The visual language is the message.

const REV = '2026.07 · rev C';
const SHEET_NO = 'A-000';

export function Landing() {
  const reduce = useReducedMotion();
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start']
  });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 60]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.6, 1], [1, 0.6, 0]);

  return (
    <div className="landing">
      <div className="landing-grid" aria-hidden />
      <LandingNav />

      {/* ─── Title block (like an architectural title sheet) ─── */}
      <TitleBlock />

      {/* ─── Hero ─── */}
      <section ref={heroRef} className="landing-hero">
        <motion.div style={{ y: heroY, opacity: heroOpacity }} className="landing-hero-inner">
          <Reveal>
            <div className="landing-eyebrow-row">
              <CrosshairMark />
              <span className="landing-eyebrow">Drafting software for the browser</span>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="landing-hero-title hero">
              A drawing is<br />
              <span className="landing-hero-title-accent">the fastest way</span><br />
              to think about a room.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="landing-hero-lede">
              Arch Tech pairs a snap-to-grid 2D drafting board with a live 3D model
              of whatever you draw. Sketch a wall — it extrudes. Move a door — the
              room updates. Share a link — your client comments on the floor plan,
              not the PDF.
            </p>
          </Reveal>
          <Reveal delay={0.35}>
            <div className="landing-cta-row">
              <Link to="/signup" className="landing-btn landing-btn-primary">
                Get started — free
              </Link>
              <Link to="/login" className="landing-btn landing-btn-ghost">
                Sign in →
              </Link>
              <DevAccess label="Developer access — skip auth" />
            </div>
          </Reveal>
          <Reveal delay={0.5}>
            <SpecStrip />
          </Reveal>
        </motion.div>

        {/* Split preview: sketch on left, live 3D on right */}
        <Reveal delay={0.5} y={40}>
          <div className="landing-hero-preview">
            <CornerMarks />
            <div className="landing-hero-panel landing-hero-panel-2d">
              <div className="landing-hero-panel-head">
                <span className="landing-hero-panel-dot" style={{ background: 'var(--ink)' }} />
                <span>SHEET A-101 · plan · 2D</span>
                <span className="landing-hero-panel-scale">1:50</span>
              </div>
              <div className="landing-hero-panel-body">
                <PlanSketch />
                <DimensionCallout />
              </div>
            </div>
            <div className="landing-hero-panel landing-hero-panel-3d">
              <div className="landing-hero-panel-head">
                <span className="landing-hero-panel-dot" style={{ background: 'var(--clay)' }} />
                <span>SHEET A-301 · axonometric · 3D</span>
                <span className="landing-hero-panel-scale">iso 45°</span>
              </div>
              <div className="landing-hero-panel-body">
                <Preview3D />
                <NorthArrow />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ─── Keyword ticker ─── */}
      <KeywordBand />

      {/* ─── Features / "drawing set" ─── */}
      <section id="features" className="landing-section landing-features">
        <SectionHeader
          eyebrow="Drawing set"
          count="04"
          title="The tools that show up in every project."
          lede="Every studio has an editor, a viewer, a way to talk to clients, and a shortcut for the parts nobody wants to redraw. Arch Tech ships all four in one workspace."
        />
        <RevealStagger className="landing-feature-grid">
          <Reveal.Item className="landing-feature">
            <div className="landing-feature-head">
              <span className="landing-feature-index mono">SHEET A-101</span>
              <span className="landing-feature-dot" style={{ background: 'var(--ink)' }} />
            </div>
            <FeatureVisual kind="editor" />
            <h3 className="landing-feature-title">Snap-to-grid 2D editor</h3>
            <p className="landing-feature-body">
              Walls align themselves. Openings stay attached to their wall. Rooms
              come out of wall loops with live area readouts you'd otherwise have
              to double-check on paper.
            </p>
          </Reveal.Item>
          <Reveal.Item className="landing-feature">
            <div className="landing-feature-head">
              <span className="landing-feature-index mono">SHEET A-301</span>
              <span className="landing-feature-dot" style={{ background: 'var(--clay)' }} />
            </div>
            <FeatureVisual kind="threed" />
            <h3 className="landing-feature-title">Live 3D preview</h3>
            <p className="landing-feature-body">
              Walls extrude the moment you draw them. Orbit for the massing check,
              lock the cursor for a first-person walkthrough with WASD. No re-export
              step in the middle.
            </p>
          </Reveal.Item>
          <Reveal.Item className="landing-feature">
            <div className="landing-feature-head">
              <span className="landing-feature-index mono">SHEET C-401</span>
              <span className="landing-feature-dot" style={{ background: 'var(--sage)' }} />
            </div>
            <FeatureVisual kind="collab" />
            <h3 className="landing-feature-title">Client review, per floor</h3>
            <p className="landing-feature-body">
              One link, no accounts. Your client sees a read-only project and drops
              comments on the floor they mean. Version chaos stays in the PDFs you
              stopped sending.
            </p>
          </Reveal.Item>
          <Reveal.Item className="landing-feature">
            <div className="landing-feature-head">
              <span className="landing-feature-index mono">SHEET AI-901</span>
              <span className="landing-feature-dot" style={{ background: 'var(--clay)' }} />
            </div>
            <FeatureVisual kind="ai" />
            <h3 className="landing-feature-title">AI Assist — reviewable</h3>
            <p className="landing-feature-body">
              Type "make the kitchen 20% bigger" or "add a window on the north
              wall." Rule-based today, model-backed later. Every edit shows a diff
              you approve before it lands.
            </p>
          </Reveal.Item>
        </RevealStagger>
      </section>

      {/* ─── Workflow strip — a construction sequence ─── */}
      <section id="loop" className="landing-section landing-workflow">
        <SectionHeader
          eyebrow="Construction sequence"
          count="04"
          title="Design → preview → share → iterate."
          lede="The loop most studios run manually across three tools. Here it's one screen."
        />
        <div className="landing-workflow-track">
          <RevealStagger className="landing-workflow-grid">
            {[
              { n: '01', h: 'Draft on the canvas',       b: 'Snap walls into place, drop openings, label rooms as you go.' },
              { n: '02', h: 'See it as a building',      b: 'Every save re-extrudes into an inhabitable 3D scene — no export.' },
              { n: '03', h: 'Send the link',             b: 'Client opens a read-only view, comments land against the exact floor.' },
              { n: '04', h: 'Ask for the tweak',         b: 'Prompt AI Assist in plain English, review the diff, apply if it fits.' }
            ].map(step => (
              <Reveal.Item key={step.n} className="landing-workflow-step">
                <div className="landing-workflow-num mono">{step.n}</div>
                <div className="landing-workflow-body">
                  <h4>{step.h}</h4>
                  <p>{step.b}</p>
                </div>
              </Reveal.Item>
            ))}
          </RevealStagger>
        </div>
      </section>

      {/* ─── Site notes (renamed from voices) ─── */}
      <section className="landing-section landing-voices">
        <SectionHeader
          eyebrow="Site notes"
          count="03"
          title="Studios who ship a lot of drawings."
          lede="Small practices where the person drafting is also the one meeting the client tomorrow."
        />
        <RevealStagger className="landing-voices-grid">
          {[
            {
              tag: 'Studio Ilse',
              quote: "We used to redraw sketches in Revit just to show clients the massing. Now the 3D is right there next to the plan.",
              who:   'Ilse J.', role: 'Principal · Studio Ilse Architects'
            },
            {
              tag: 'Oatridge',
              quote: "The client-invite flow is exactly what I've been improvising with PDFs and email. Faster, and less prone to version chaos.",
              who:   'Marcus O.', role: 'Interior designer · Oatridge Design'
            },
            {
              tag: 'Kestrel + Bay',
              quote: "The AI edits sound gimmicky until you're two hours in, type \"raise ceiling to 10 feet,\" and it just works.",
              who:   'Priya K.', role: 'Senior architect · Kestrel + Bay'
            }
          ].map((q, i) => (
            <Reveal.Item key={i} className="landing-voice">
              <div className="landing-voice-tag mono">◧ {q.tag}</div>
              <blockquote>"{q.quote}"</blockquote>
              <cite>
                <b>{q.who}</b>
                <span>{q.role}</span>
              </cite>
            </Reveal.Item>
          ))}
        </RevealStagger>
        <div className="landing-voices-disclaimer small dim mono">
          — Illustrative. Placeholder studios shown while real quotes are collected.
        </div>
      </section>

      {/* ─── Closing CTA ─── */}
      <section className="landing-section landing-close">
        <Reveal>
          <div className="landing-close-card">
            <div className="landing-close-stamp mono">▶ REV C · preview build</div>
            <h2 className="display landing-close-title">
              Try it on the next floor plan on your desk.
            </h2>
            <p className="landing-close-lede">
              Free while in preview. No credit card, no seat count. Bring your own
              client, keep your own file structure.
            </p>
            <div className="landing-cta-row" style={{ marginTop: 'var(--space-5)', justifyContent: 'center' }}>
              <Link to="/signup" className="landing-btn landing-btn-primary">Create your first project</Link>
              <Link to="/login" className="landing-btn landing-btn-ghost">Sign in →</Link>
              <DevAccess label="Developer access — skip auth" />
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div className="landing-brand-mark">◧ Arch Tech</div>
          <div className="landing-footer-meta mono">
            <span>{SHEET_NO}</span>
            <span className="dot" />
            <span>{REV}</span>
            <span className="dot" />
            <span>Drafted for browsers, built for architects.</span>
          </div>
        </div>
      </footer>

      <style>{landingStyles}</style>
    </div>
  );
}

/* ─────────────────────── Sub-components ─────────────────────── */

function LandingNav() {
  return (
    <nav className="landing-nav">
      <Link to="/welcome" className="landing-brand">
        <span aria-hidden>◧</span>
        <span>Arch Tech</span>
        <span className="landing-brand-tag mono">v2</span>
      </Link>
      <div className="landing-nav-links">
        <a href="#features">Drawing set</a>
        <a href="#loop">Sequence</a>
      </div>
      <div className="landing-nav-cta">
        <Link to="/login" className="landing-btn landing-btn-ghost small">Sign in</Link>
        <Link to="/signup" className="landing-btn landing-btn-primary small">Get started</Link>
      </div>
    </nav>
  );
}

function TitleBlock() {
  return (
    <div className="landing-titleblock" aria-hidden>
      <div className="landing-titleblock-row">
        <span className="landing-titleblock-cell">
          <em>Project</em>
          <b>Arch Tech · Design System v2</b>
        </span>
        <span className="landing-titleblock-cell">
          <em>Sheet</em>
          <b>{SHEET_NO}</b>
        </span>
        <span className="landing-titleblock-cell">
          <em>Rev</em>
          <b>{REV}</b>
        </span>
        <span className="landing-titleblock-cell">
          <em>Scale</em>
          <b>N.T.S.</b>
        </span>
        <span className="landing-titleblock-cell">
          <em>Status</em>
          <b><span className="pulse" /> preview</b>
        </span>
      </div>
    </div>
  );
}

function SpecStrip() {
  return (
    <div className="landing-spec">
      <div>
        <div className="landing-spec-k mono">plan</div>
        <div className="landing-spec-v">snap-grid · dimensioned</div>
      </div>
      <div>
        <div className="landing-spec-k mono">3d</div>
        <div className="landing-spec-v">live extrude · WASD walk</div>
      </div>
      <div>
        <div className="landing-spec-k mono">share</div>
        <div className="landing-spec-v">per-floor comments</div>
      </div>
      <div>
        <div className="landing-spec-k mono">assist</div>
        <div className="landing-spec-v">reviewable AI diffs</div>
      </div>
    </div>
  );
}

function SectionHeader({ eyebrow, count, title, lede }) {
  return (
    <Reveal>
      <div className="landing-section-head">
        <div className="landing-section-head-meta">
          <span className="landing-eyebrow mono">{eyebrow}</span>
          {count && <span className="landing-section-count mono">/ {count}</span>}
        </div>
        <h2 className="landing-h2 display">{title}</h2>
        {lede && <p className="landing-lede">{lede}</p>}
      </div>
    </Reveal>
  );
}

function CrosshairMark() {
  return (
    <span className="landing-crosshair" aria-hidden>
      <span /><span /><span /><span />
      <em />
    </span>
  );
}

function CornerMarks() {
  return (
    <>
      <span className="landing-corner tl" aria-hidden />
      <span className="landing-corner tr" aria-hidden />
      <span className="landing-corner bl" aria-hidden />
      <span className="landing-corner br" aria-hidden />
    </>
  );
}

function DimensionCallout() {
  return (
    <div className="landing-dim" aria-hidden>
      <span className="landing-dim-line" />
      <span className="landing-dim-label mono">4.20 m</span>
    </div>
  );
}

function NorthArrow() {
  return (
    <div className="landing-north" aria-hidden>
      <svg viewBox="0 0 40 40" width="34" height="34">
        <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M20 6 L14 26 L20 22 L26 26 Z" fill="currentColor" />
        <text x="20" y="36" fontFamily="var(--f-mono)" fontSize="7" fill="currentColor"
              textAnchor="middle" letterSpacing="0.1em">N</text>
      </svg>
    </div>
  );
}

function KeywordBand() {
  const words = [
    'snap-grid', 'dimensioned lines', 'wall extrude', 'axonometric',
    '1:50 scale', 'per-floor comments', 'title block', 'north arrow',
    'reviewable AI', 'material assign', 'first-person walk', 'floor plan v2'
  ];
  return (
    <div className="landing-band" aria-hidden>
      <div className="landing-band-track">
        {[...words, ...words].map((w, i) => (
          <span key={i} className="landing-band-word mono">
            <span className="landing-band-dot" />
            {w}
          </span>
        ))}
      </div>
    </div>
  );
}

function FeatureVisual({ kind }) {
  // Tiny inline SVGs — one per feature. Theme-aware via currentColor
  // and the ink/clay tokens.
  if (kind === 'editor') return (
    <svg viewBox="0 0 200 120" className="landing-feature-viz" aria-hidden>
      <defs>
        <pattern id="fv-g" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0 L0 0 0 10" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="0.5"/>
        </pattern>
      </defs>
      <rect width="200" height="120" fill="url(#fv-g)"/>
      <path d="M 40 30 L 160 30 L 160 90 L 40 90 Z" fill="none" stroke="var(--ink)" strokeWidth="2"/>
      <path d="M 100 30 L 100 90" stroke="var(--ink)" strokeWidth="1.5"/>
      <path d="M 40 60 L 100 60" stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.6"/>
      <circle cx="60" cy="30" r="4" fill="var(--clay)"/>
      <circle cx="140" cy="90" r="4" fill="var(--clay)"/>
      <text x="46" y="26" fontSize="6" fontFamily="var(--f-mono)" fill="var(--clay)" letterSpacing="0.06em">A1</text>
      <text x="146" y="102" fontSize="6" fontFamily="var(--f-mono)" fill="var(--clay)" letterSpacing="0.06em">A2</text>
    </svg>
  );
  if (kind === 'threed') return (
    <svg viewBox="0 0 200 120" className="landing-feature-viz" aria-hidden>
      <defs>
        <pattern id="fv-g2" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0 L0 0 0 10" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.5"/>
        </pattern>
      </defs>
      <rect width="200" height="120" fill="url(#fv-g2)"/>
      <g transform="translate(100 62)" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M -40 -10 L 0 -30 L 40 -10 L 0 10 Z"/>
        <path d="M -40 -10 L -40 25 L 0 45 L 0 10"/>
        <path d="M 40 -10 L 40 25 L 0 45"/>
        <path d="M -40 25 L 40 25" strokeDasharray="2 3" strokeOpacity="0.5"/>
        <path d="M -22 -19 L -22 16" strokeWidth="1" strokeOpacity="0.5"/>
        <path d="M 22 -19 L 22 16" strokeWidth="1" strokeOpacity="0.5"/>
      </g>
      <text x="12" y="16" fontSize="6" fontFamily="var(--f-mono)" fill="var(--clay)" letterSpacing="0.08em">iso 45°</text>
    </svg>
  );
  if (kind === 'collab') return (
    <svg viewBox="0 0 200 120" className="landing-feature-viz" aria-hidden>
      <rect x="20" y="30" width="100" height="60" rx="6" fill="var(--surface-2)" stroke="var(--border-strong)"/>
      <line x1="30" y1="46" x2="90" y2="46" stroke="var(--text-secondary)" strokeWidth="2"/>
      <line x1="30" y1="56" x2="105" y2="56" stroke="var(--text-tertiary)" strokeWidth="1.5"/>
      <line x1="30" y1="66" x2="80"  y2="66" stroke="var(--text-tertiary)" strokeWidth="1.5"/>
      <circle cx="155" cy="65" r="22" fill="var(--sage-quiet)" stroke="var(--sage)" strokeWidth="1.5"/>
      <path d="M 143 62 L 153 72 L 167 58" stroke="var(--sage)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      <text x="12" y="20" fontSize="6" fontFamily="var(--f-mono)" fill="var(--sage)" letterSpacing="0.08em">FLOOR 2 · 3 open</text>
    </svg>
  );
  if (kind === 'ai') return (
    <svg viewBox="0 0 200 120" className="landing-feature-viz" aria-hidden>
      <rect x="20" y="34" width="160" height="18" rx="9" fill="var(--surface-2)"/>
      <rect x="20" y="34" width="120" height="18" rx="9" fill="var(--clay-quiet)"/>
      <text x="30" y="46" fontSize="9" fontFamily="var(--f-mono)" fill="var(--clay)">make the kitchen 20% bigger</text>
      <rect x="20" y="62" width="160" height="18" rx="9" fill="var(--sage-quiet)"/>
      <text x="30" y="74" fontSize="9" fontFamily="var(--f-mono)" fill="var(--sage)">✓ resized Kitchen +20% · review diff</text>
      <circle cx="180" cy="90" r="3.5" fill="var(--clay)"/>
      <text x="12" y="20" fontSize="6" fontFamily="var(--f-mono)" fill="var(--clay)" letterSpacing="0.08em">PROMPT · DIFF · APPLY</text>
    </svg>
  );
  return null;
}

const landingStyles = /* css */`
.landing {
  min-height: 100vh;
  background: var(--surface-0);
  color: var(--text-primary);
  position: relative;
  overflow-x: hidden;
}

/* Faint blueprint grid across the whole page */
.landing-grid {
  position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(to right, color-mix(in oklab, var(--border-subtle) 55%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in oklab, var(--border-subtle) 55%, transparent) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse at 50% 30%, black 40%, transparent 90%);
  opacity: 0.5;
}
.landing > *:not(.landing-grid) { position: relative; z-index: 1; }

/* Nav */
.landing-nav {
  display: flex; align-items: center; gap: var(--space-4);
  padding: var(--space-4) var(--space-6);
  position: sticky; top: 0; z-index: 20;
  background: color-mix(in oklab, var(--surface-0) 82%, transparent);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border-subtle);
}
.landing-brand {
  display: inline-flex; align-items: baseline; gap: var(--space-2);
  font-family: var(--f-display);
  font-weight: 500; font-size: 1.125rem;
  color: var(--text-primary);
  text-decoration: none;
}
.landing-brand-tag {
  font-size: 0.625rem;
  padding: 1px var(--space-2);
  background: var(--clay-quiet);
  color: var(--clay);
  border-radius: var(--r-1);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.landing-nav-links {
  display: flex; gap: var(--space-4); flex: 1;
  margin-left: var(--space-4);
}
.landing-nav-links a {
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 0.875rem;
  font-family: var(--f-mono);
  letter-spacing: 0.02em;
  position: relative;
}
.landing-nav-links a::before {
  content: '· '; color: var(--clay); opacity: 0.6;
}
.landing-nav-links a:hover { color: var(--text-primary); }
.landing-nav-cta { display: flex; gap: var(--space-2); }

/* Title block */
.landing-titleblock {
  border-bottom: 1px solid var(--border-subtle);
  border-top: 1px solid var(--border-subtle);
  background: color-mix(in oklab, var(--surface-1) 60%, transparent);
}
.landing-titleblock-row {
  max-width: 1200px; margin: 0 auto;
  padding: var(--space-2) var(--space-6);
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr 1fr;
  gap: var(--space-4);
}
.landing-titleblock-cell {
  display: flex; flex-direction: column; gap: 2px;
  font-family: var(--f-mono);
  font-size: 0.6875rem;
  color: var(--text-primary);
  border-left: 1px solid var(--border-subtle);
  padding-left: var(--space-3);
}
.landing-titleblock-cell:first-child { border-left: none; padding-left: 0; }
.landing-titleblock-cell em {
  font-style: normal;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--text-tertiary);
  font-size: 0.5625rem;
}
.landing-titleblock-cell b { font-weight: 500; }
.landing-titleblock-cell .pulse {
  display: inline-block;
  width: 6px; height: 6px; border-radius: var(--r-pill);
  background: var(--sage);
  margin-right: 6px;
  box-shadow: 0 0 6px color-mix(in oklab, var(--sage) 60%, transparent);
  animation: landingPulse 1.8s var(--e-standard) infinite;
}
@keyframes landingPulse {
  0%, 100% { transform: scale(1);   opacity: 1; }
  50%      { transform: scale(1.4); opacity: 0.55; }
}
@media (max-width: 900px) {
  .landing-titleblock-row { grid-template-columns: 1fr 1fr; gap: var(--space-2); padding: var(--space-3) var(--space-4); }
  .landing-titleblock-cell { border-left: none; padding-left: 0; }
}

/* Buttons */
.landing-btn {
  display: inline-flex; align-items: center; justify-content: center;
  padding: var(--space-3) var(--space-5);
  border-radius: var(--r-2);
  font-weight: 500;
  font-family: var(--f-body);
  text-decoration: none;
  transition: background var(--d-fast) var(--e-standard),
              color var(--d-fast) var(--e-standard),
              transform var(--d-instant) var(--e-standard),
              box-shadow var(--d-fast) var(--e-standard);
  border: 1px solid transparent;
  letter-spacing: 0.01em;
}
.landing-btn.small { padding: var(--space-2) var(--space-3); font-size: 0.8125rem; }
.landing-btn:active { transform: scale(0.98); }
.landing-btn:hover  { text-decoration: none; }
.landing-btn-primary {
  background: var(--ink);
  color: var(--text-on-accent);
}
.landing-btn-primary:hover {
  background: var(--ink-hover);
  box-shadow: var(--elev-2);
}
.landing-btn-ghost {
  color: var(--text-primary);
  border-color: var(--border-strong);
  background: transparent;
}
.landing-btn-ghost:hover { background: var(--surface-2); }

/* Hero */
.landing-hero {
  padding: var(--space-8) var(--space-6) var(--space-9);
  max-width: 1200px; margin: 0 auto;
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  gap: var(--space-8);
  align-items: center;
}
@media (max-width: 900px) {
  .landing-hero {
    grid-template-columns: 1fr;
    padding: var(--space-6) var(--space-4);
    gap: var(--space-6);
  }
}
.landing-hero-inner { display: flex; flex-direction: column; gap: var(--space-4); }

.landing-eyebrow-row { display: flex; align-items: center; gap: var(--space-3); }
.landing-eyebrow {
  font-family: var(--f-mono);
  font-size: 0.75rem;
  color: var(--clay);
  text-transform: uppercase; letter-spacing: 0.12em;
}

.landing-crosshair {
  position: relative;
  width: 20px; height: 20px;
  display: inline-block; flex-shrink: 0;
}
.landing-crosshair span {
  position: absolute; background: var(--clay);
}
.landing-crosshair span:nth-child(1) { top: 0; left: 9px; width: 2px; height: 6px; }
.landing-crosshair span:nth-child(2) { bottom: 0; left: 9px; width: 2px; height: 6px; }
.landing-crosshair span:nth-child(3) { top: 9px; left: 0; width: 6px; height: 2px; }
.landing-crosshair span:nth-child(4) { top: 9px; right: 0; width: 6px; height: 2px; }
.landing-crosshair em {
  position: absolute; inset: 7px; border-radius: 50%;
  border: 1px solid var(--clay);
}

.landing-hero-title {
  font-family: var(--f-display);
  font-weight: 500;
  color: var(--text-primary);
  margin: 0;
  letter-spacing: -0.025em;
  line-height: 1.02;
}
.landing-hero-title-accent {
  color: var(--ink);
  font-style: italic;
  font-weight: 400;
  position: relative;
  display: inline-block;
}
.landing-hero-title-accent::after {
  content: '';
  position: absolute;
  left: 0; right: 0; bottom: 0.05em;
  height: 0.09em;
  background: var(--clay);
  opacity: 0.35;
  transform: skewX(-14deg);
}
.landing-hero-lede {
  color: var(--text-secondary);
  font-size: 1.0625rem;
  line-height: 1.6;
  max-width: 34rem;
  margin: 0;
}
.landing-cta-row {
  display: flex; gap: var(--space-3); flex-wrap: wrap;
  align-items: center;
}

/* Spec strip below the hero copy */
.landing-spec {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0;
  border-top: 1px dashed var(--border-strong);
  padding-top: var(--space-4);
  margin-top: var(--space-3);
}
.landing-spec > div {
  padding: 0 var(--space-3);
  border-left: 1px solid var(--border-subtle);
}
.landing-spec > div:first-child { border-left: none; padding-left: 0; }
.landing-spec-k {
  font-size: 0.625rem;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--text-tertiary);
}
.landing-spec-v {
  font-size: 0.8125rem;
  color: var(--text-primary);
  margin-top: 2px;
}
@media (max-width: 620px) {
  .landing-spec { grid-template-columns: 1fr 1fr; row-gap: var(--space-3); }
  .landing-spec > div:nth-child(3) { border-left: none; padding-left: 0; }
}

/* Hero preview panels */
.landing-hero-preview {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
  padding: var(--space-4);
}
@media (max-width: 620px) { .landing-hero-preview { grid-template-columns: 1fr; } }

.landing-corner {
  position: absolute;
  width: 18px; height: 18px;
  pointer-events: none;
  border: 1.5px solid var(--clay);
}
.landing-corner.tl { top: 0; left: 0; border-right: none; border-bottom: none; }
.landing-corner.tr { top: 0; right: 0; border-left: none; border-bottom: none; }
.landing-corner.bl { bottom: 0; left: 0; border-right: none; border-top: none; }
.landing-corner.br { bottom: 0; right: 0; border-left: none; border-top: none; }

.landing-hero-panel {
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-3);
  overflow: hidden;
  box-shadow: var(--elev-2);
  display: flex; flex-direction: column;
  position: relative;
}
.landing-hero-panel-2d { color: var(--ink); }
.landing-hero-panel-3d { color: var(--clay); }
.landing-hero-panel-head {
  padding: var(--space-2) var(--space-3);
  font-family: var(--f-mono);
  font-size: 0.6875rem;
  color: var(--text-tertiary);
  text-transform: uppercase; letter-spacing: 0.08em;
  border-bottom: 1px solid var(--border-subtle);
  display: flex; align-items: center; gap: var(--space-2);
  background: color-mix(in oklab, var(--surface-2) 60%, transparent);
}
.landing-hero-panel-scale { margin-left: auto; color: var(--text-secondary); }
.landing-hero-panel-dot { width: 8px; height: 8px; border-radius: var(--r-pill); }
.landing-hero-panel-body {
  padding: var(--space-3);
  aspect-ratio: 3/2;
  display: grid; place-items: center;
  background: var(--surface-1);
  position: relative;
}
.landing-plan-svg { width: 100%; height: 100%; color: var(--text-secondary); }
.landing-preview3d { width: 100%; height: 100%; position: relative; border-radius: var(--r-3); overflow: hidden; }
.landing-preview3d canvas { display: block; width: 100%; height: 100%; }
.landing-preview3d-hud {
  position: absolute; bottom: var(--space-2); left: var(--space-2);
  font-family: var(--f-mono); font-size: 0.6875rem;
  color: var(--text-tertiary);
  display: flex; align-items: center; gap: var(--space-1);
  background: color-mix(in oklab, var(--surface-1) 70%, transparent);
  padding: 2px var(--space-2);
  border-radius: var(--r-pill);
}
.landing-preview3d-hud-dot {
  width: 6px; height: 6px; border-radius: var(--r-pill);
  background: var(--sage);
  box-shadow: 0 0 6px color-mix(in oklab, var(--sage) 60%, transparent);
}

/* Dimension callout on the 2D panel */
.landing-dim {
  position: absolute;
  right: var(--space-3);
  top: 50%; transform: translateY(-50%);
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  color: var(--ink);
  pointer-events: none;
}
.landing-dim-line {
  width: 1.5px; height: 62px;
  background: linear-gradient(to bottom,
    currentColor 0, currentColor 10%,
    transparent 10%, transparent 20%,
    currentColor 20%, currentColor 90%,
    transparent 90%, transparent 100%);
}
.landing-dim-line::before, .landing-dim-line::after {
  content: ''; display: block;
  width: 8px; height: 1.5px; background: currentColor;
  margin-left: -3px;
}
.landing-dim-line::after { transform: translateY(56px); }
.landing-dim-label {
  font-size: 0.625rem;
  padding: 1px 4px;
  background: var(--surface-1);
  border: 1px solid currentColor;
  border-radius: var(--r-1);
}

/* North arrow on the 3D panel */
.landing-north {
  position: absolute;
  bottom: var(--space-3); right: var(--space-3);
  color: var(--clay);
  opacity: 0.85;
}

/* Keyword marquee */
.landing-band {
  border-top: 1px solid var(--border-subtle);
  border-bottom: 1px solid var(--border-subtle);
  background: color-mix(in oklab, var(--surface-1) 60%, transparent);
  overflow: hidden;
  padding: var(--space-3) 0;
}
.landing-band-track {
  display: flex;
  gap: var(--space-5);
  width: max-content;
  animation: landingScroll 42s linear infinite;
}
.landing-band-word {
  display: inline-flex; align-items: center; gap: var(--space-2);
  font-size: 0.75rem;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  white-space: nowrap;
}
.landing-band-dot {
  width: 6px; height: 6px; border-radius: var(--r-pill);
  background: var(--clay);
}
@keyframes landingScroll {
  from { transform: translateX(0); }
  to   { transform: translateX(-50%); }
}

/* Sections */
.landing-section {
  padding: var(--space-9) var(--space-6);
  max-width: 1200px; margin: 0 auto;
}
@media (max-width: 720px) { .landing-section { padding: var(--space-8) var(--space-4); } }
.landing-section-head {
  display: flex; flex-direction: column; gap: var(--space-2);
  max-width: 620px;
  margin-bottom: var(--space-6);
}
.landing-section-head-meta {
  display: flex; align-items: baseline; gap: var(--space-2);
  border-bottom: 1px dashed var(--border-strong);
  padding-bottom: var(--space-2);
}
.landing-section-count {
  color: var(--text-tertiary);
  font-size: 0.6875rem;
  margin-left: auto;
}
.landing-h2 {
  font-family: var(--f-display);
  font-weight: 500;
  font-size: clamp(1.75rem, 3vw + 0.5rem, 2.5rem);
  letter-spacing: -0.015em;
  color: var(--text-primary);
  margin: var(--space-2) 0 0;
}
.landing-lede { color: var(--text-secondary); font-size: 1rem; margin: var(--space-2) 0 0; }

/* Feature "sheets" */
.landing-feature-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-4);
}
.landing-feature {
  padding: var(--space-4);
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-3);
  display: flex; flex-direction: column; gap: var(--space-2);
  position: relative;
  transition: transform var(--d-medium) var(--e-standard),
              box-shadow var(--d-medium) var(--e-standard),
              border-color var(--d-medium) var(--e-standard);
}
.landing-feature::before {
  content: '';
  position: absolute; inset: var(--space-2);
  border: 1px dashed var(--border-subtle);
  border-radius: calc(var(--r-3) - 4px);
  pointer-events: none; opacity: 0;
  transition: opacity var(--d-medium) var(--e-standard);
}
.landing-feature:hover {
  transform: translateY(-2px);
  box-shadow: var(--elev-2);
  border-color: var(--border-strong);
}
.landing-feature:hover::before { opacity: 0.35; }
.landing-feature-head {
  display: flex; align-items: center; justify-content: space-between;
  font-family: var(--f-mono);
  font-size: 0.625rem;
  color: var(--text-tertiary);
  text-transform: uppercase; letter-spacing: 0.12em;
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--border-subtle);
  margin-bottom: var(--space-1);
}
.landing-feature-dot { width: 8px; height: 8px; border-radius: var(--r-pill); }
.landing-feature-viz {
  width: 100%; height: auto; aspect-ratio: 5/3;
  color: var(--text-tertiary);
  background: var(--surface-0);
  border-radius: var(--r-2);
  padding: var(--space-2);
}
.landing-feature-title {
  font-family: var(--f-display);
  font-weight: 500;
  font-size: 1.125rem;
  color: var(--text-primary);
  margin: 0;
}
.landing-feature-body { color: var(--text-secondary); font-size: 0.9375rem; margin: 0; line-height: 1.55; }

/* Workflow */
.landing-workflow-track {
  position: relative;
}
.landing-workflow-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-4);
  position: relative;
}
.landing-workflow-step {
  display: flex; gap: var(--space-3); align-items: flex-start;
  padding: var(--space-4);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--ink);
  background: var(--surface-1);
  border-radius: var(--r-3);
  position: relative;
  transition: transform var(--d-medium) var(--e-standard),
              box-shadow var(--d-medium) var(--e-standard);
}
.landing-workflow-step:hover {
  transform: translateY(-2px);
  box-shadow: var(--elev-2);
}
.landing-workflow-step::after {
  content: '';
  position: absolute;
  right: -6px; top: 50%;
  width: 12px; height: 12px;
  background: var(--clay);
  border: 2px solid var(--surface-0);
  border-radius: 50%;
  transform: translateY(-50%);
  opacity: 0.5;
}
.landing-workflow-step:last-child::after { display: none; }
@media (max-width: 720px) { .landing-workflow-step::after { display: none; } }
.landing-workflow-num {
  color: var(--ink);
  font-size: 1.5rem;
  font-weight: 500;
  min-width: 2.5rem;
  border-right: 1px solid var(--border-subtle);
  padding-right: var(--space-3);
}
.landing-workflow-body h4 { margin: 0; font-family: var(--f-display); font-weight: 500; font-size: 1rem; }
.landing-workflow-body p { color: var(--text-secondary); margin: var(--space-1) 0 0; font-size: 0.875rem; line-height: 1.55; }

/* Voices */
.landing-voices-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: var(--space-4);
}
.landing-voice {
  padding: var(--space-4);
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-3);
  display: flex; flex-direction: column; gap: var(--space-3);
  position: relative;
}
.landing-voice-tag {
  font-size: 0.625rem;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--clay);
  padding-bottom: var(--space-2);
  border-bottom: 1px dashed var(--border-strong);
}
.landing-voice blockquote {
  margin: 0;
  font-family: var(--f-display);
  font-style: italic;
  font-size: 1.0625rem;
  color: var(--text-primary);
  line-height: 1.42;
}
.landing-voice cite {
  font-style: normal;
  font-size: 0.8125rem;
  color: var(--text-secondary);
  display: flex; flex-direction: column; gap: 2px;
}
.landing-voice cite b { color: var(--text-primary); }
.landing-voices-disclaimer {
  margin-top: var(--space-4);
  padding-top: var(--space-3);
  border-top: 1px dashed var(--border-subtle);
  color: var(--text-tertiary);
  font-size: 0.6875rem;
  letter-spacing: 0.02em;
}

/* Close */
.landing-close { padding-bottom: var(--space-9); }
.landing-close-card {
  padding: var(--space-9) var(--space-6);
  background: var(--surface-1);
  text-align: center;
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-4);
  position: relative;
  overflow: hidden;
}
.landing-close-card::before,
.landing-close-card::after {
  content: '';
  position: absolute;
  width: 260px; height: 260px;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.4;
  pointer-events: none;
}
.landing-close-card::before {
  background: var(--ink-quiet);
  top: -100px; left: -100px;
}
.landing-close-card::after {
  background: var(--clay-quiet);
  bottom: -100px; right: -100px;
}
.landing-close-stamp {
  display: inline-block;
  padding: 2px var(--space-3);
  border: 1px dashed var(--clay);
  color: var(--clay);
  border-radius: var(--r-1);
  font-size: 0.625rem;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  margin-bottom: var(--space-4);
  position: relative; z-index: 1;
}
.landing-close-title {
  font-size: clamp(1.75rem, 3.5vw + 0.5rem, 2.75rem);
  margin: 0;
  color: var(--text-primary);
  letter-spacing: -0.02em;
  line-height: 1.05;
  position: relative; z-index: 1;
}
.landing-close-lede {
  color: var(--text-secondary);
  margin: var(--space-4) auto 0;
  max-width: 34rem;
  font-size: 1.0625rem;
  line-height: 1.55;
  position: relative; z-index: 1;
}
@media (max-width: 720px) { .landing-close-card { padding: var(--space-6); } }

/* Footer */
.landing-footer {
  border-top: 1px solid var(--border-subtle);
}
.landing-footer-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-5) var(--space-6);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  flex-wrap: wrap;
}
.landing-brand-mark {
  font-family: var(--f-display);
  font-weight: 500;
  color: var(--text-primary);
}
.landing-footer-meta {
  display: flex; align-items: center; gap: var(--space-3);
  color: var(--text-tertiary);
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
}
.landing-footer-meta .dot {
  width: 3px; height: 3px; border-radius: 50%;
  background: var(--border-strong);
}

.landing-hero-title { font-size: clamp(2.25rem, 5vw + 0.75rem, 4rem); line-height: 1.0; }
`;
