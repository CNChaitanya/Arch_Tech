import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import { PlanSketch } from '../landing/PlanSketch.jsx';
import { Preview3D } from '../landing/Preview3D.jsx';
import { Reveal, RevealStagger } from '../landing/Reveal.jsx';

// Public marketing page at /welcome. Composes three sub-components authored
// alongside this file (PlanSketch, Preview3D, Reveal) under src/landing/.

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
      <LandingNav />

      {/* ─── Hero ─── */}
      <section ref={heroRef} className="landing-hero">
        <motion.div style={{ y: heroY, opacity: heroOpacity }} className="landing-hero-inner">
          <Reveal>
            <span className="landing-eyebrow">Architectural design software</span>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="landing-hero-title hero">
              Draw a floor plan.<br />
              <span className="landing-hero-title-accent">Watch it become a home.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="landing-hero-lede">
              Arch Tech is the drafting-first design tool for architects and
              interior designers who want the speed of 2D and the confidence of 3D
              in the same room. Sketch it. Extrude it. Share it with your client.
            </p>
          </Reveal>
          <Reveal delay={0.35}>
            <div className="landing-cta-row">
              <Link to="/signup" className="landing-btn landing-btn-primary">
                Get started free
              </Link>
              <Link to="/login" className="landing-btn landing-btn-ghost">
                Sign in →
              </Link>
            </div>
          </Reveal>
        </motion.div>

        {/* Split preview: sketch on left, live 3D on right, both animate on load */}
        <Reveal delay={0.5} y={40}>
          <div className="landing-hero-preview">
            <div className="landing-hero-panel landing-hero-panel-2d">
              <div className="landing-hero-panel-head">
                <span className="landing-hero-panel-dot" style={{ background: 'var(--ink)' }} />
                <span>Floor plan · 2D</span>
              </div>
              <div className="landing-hero-panel-body">
                <PlanSketch />
              </div>
            </div>
            <div className="landing-hero-panel landing-hero-panel-3d">
              <div className="landing-hero-panel-head">
                <span className="landing-hero-panel-dot" style={{ background: 'var(--clay)' }} />
                <span>3D preview · auto-generated</span>
              </div>
              <div className="landing-hero-panel-body">
                <Preview3D />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ─── Features ─── */}
      <section className="landing-section landing-features">
        <Reveal>
          <div className="landing-section-head">
            <span className="landing-eyebrow">What you get</span>
            <h2 className="landing-h2 display">Four tools, one workflow.</h2>
            <p className="landing-lede">
              A drafting canvas, a real-time 3D preview, a shared client view,
              and a rule-based AI assist to speed up repetitive edits.
            </p>
          </div>
        </Reveal>
        <RevealStagger className="landing-feature-grid">
          <Reveal.Item className="landing-feature">
            <FeatureVisual kind="editor" />
            <h3 className="landing-feature-title">Snap-to-grid 2D editor</h3>
            <p className="landing-feature-body">
              Walls that align themselves. Doors and windows that stay on their
              wall. Rooms auto-detected from wall loops with live area readouts.
            </p>
          </Reveal.Item>
          <Reveal.Item className="landing-feature">
            <FeatureVisual kind="threed" />
            <h3 className="landing-feature-title">Live 3D preview & walkthrough</h3>
            <p className="landing-feature-body">
              Walls extrude the moment you draw them. Orbit around, or lock the
              cursor and walk through in first person with WASD.
            </p>
          </Reveal.Item>
          <Reveal.Item className="landing-feature">
            <FeatureVisual kind="collab" />
            <h3 className="landing-feature-title">Client collaboration</h3>
            <p className="landing-feature-body">
              Send an invite link. Your client gets a read-only project view
              with per-floor comment threads. No accounts to manage.
            </p>
          </Reveal.Item>
          <Reveal.Item className="landing-feature">
            <FeatureVisual kind="ai" />
            <h3 className="landing-feature-title">AI Assist</h3>
            <p className="landing-feature-body">
              Type "make the kitchen 20% bigger" or "add a window to the north
              wall". Rule-based today, model-backed later — always deterministic
              and reviewable.
            </p>
          </Reveal.Item>
        </RevealStagger>
      </section>

      {/* ─── Workflow strip ─── */}
      <section className="landing-section landing-workflow">
        <Reveal>
          <div className="landing-section-head">
            <span className="landing-eyebrow">The loop</span>
            <h2 className="landing-h2 display">Design → preview → share → repeat.</h2>
          </div>
        </Reveal>
        <RevealStagger className="landing-workflow-grid">
          {[
            { n: '01', h: 'Sketch on the canvas',   b: 'Snap walls into place, drop openings, label rooms.' },
            { n: '02', h: 'See it as a building',   b: 'Every save re-extrudes the plan into an inhabitable 3D scene.' },
            { n: '03', h: 'Send a link to your client', b: 'They review, comment per floor, and mark it approved.' },
            { n: '04', h: 'Iterate faster with AI', b: 'Ask for a tweak in plain English, review the diff, apply if you like it.' }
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
      </section>

      {/* ─── Voices (placeholder testimonials) ─── */}
      <section className="landing-section landing-voices">
        <Reveal>
          <div className="landing-section-head">
            <span className="landing-eyebrow">Used by</span>
            <h2 className="landing-h2 display">Small studios who ship a lot of drawings.</h2>
          </div>
        </Reveal>
        <RevealStagger className="landing-voices-grid">
          {[
            {
              quote: "We used to redraw sketches in Revit just to show clients the massing. Now the 3D is right there next to the plan.",
              who:   'Ilse J.', role: 'Principal, Studio Ilse Architects'
            },
            {
              quote: "The client-invite flow is exactly what I've been improvising with PDFs and email. Faster and less prone to version chaos.",
              who:   'Marcus O.', role: 'Interior designer, Oatridge Design'
            },
            {
              quote: "The AI edits sound gimmicky until you're two hours in and you type \"raise ceiling to 10 feet\" and it just works.",
              who:   'Priya K.', role: 'Senior architect, Kestrel + Bay'
            }
          ].map((q, i) => (
            <Reveal.Item key={i} className="landing-voice">
              <blockquote>"{q.quote}"</blockquote>
              <cite>
                <b>{q.who}</b>
                <span> · {q.role}</span>
              </cite>
            </Reveal.Item>
          ))}
        </RevealStagger>
        <div className="landing-voices-disclaimer small dim">
          Illustrative — placeholder studios shown while we collect real quotes.
        </div>
      </section>

      {/* ─── Closing CTA ─── */}
      <section className="landing-section landing-close">
        <Reveal>
          <div className="landing-close-card card hero">
            <h2 className="display" style={{ fontSize: '2rem', margin: 0 }}>
              Try it on your next floor plan.
            </h2>
            <p className="landing-lede" style={{ marginTop: 'var(--space-3)' }}>
              Free while in preview. No credit card. Bring your own client.
            </p>
            <div className="landing-cta-row" style={{ marginTop: 'var(--space-5)' }}>
              <Link to="/signup" className="landing-btn landing-btn-primary">Create your first project</Link>
              <Link to="/login" className="landing-btn landing-btn-ghost">Sign in →</Link>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="landing-footer">
        <div className="landing-brand-mark">◧ Arch Tech</div>
        <div className="small dim">© Arch Tech · designed for architects, built for browsers.</div>
      </footer>

      <style>{landingStyles}</style>
    </div>
  );
}

function LandingNav() {
  return (
    <nav className="landing-nav">
      <Link to="/welcome" className="landing-brand">◧ Arch Tech</Link>
      <div className="landing-nav-links">
        <a href="#features">Features</a>
        <a href="#loop">Workflow</a>
      </div>
      <div className="landing-nav-cta">
        <Link to="/login" className="landing-btn landing-btn-ghost small">Sign in</Link>
        <Link to="/signup" className="landing-btn landing-btn-primary small">Get started</Link>
      </div>
    </nav>
  );
}

function FeatureVisual({ kind }) {
  // Tiny inline SVGs — one per feature. Each is theme-aware via currentColor
  // and the ink/clay tokens, and none are stock photos.
  if (kind === 'editor') return (
    <svg viewBox="0 0 200 120" className="landing-feature-viz" aria-hidden>
      <defs>
        <pattern id="fv-g" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0 L0 0 0 10" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="0.5"/>
        </pattern>
      </defs>
      <rect width="200" height="120" fill="url(#fv-g)"/>
      <path d="M 40 30 L 160 30 L 160 90 L 40 90 Z" fill="none" stroke="var(--ink)" strokeWidth="2"/>
      <path d="M 100 30 L 100 90" stroke="var(--ink)" strokeWidth="1.5"/>
      <circle cx="60" cy="30" r="4" fill="var(--clay)"/>
      <circle cx="140" cy="90" r="4" fill="var(--clay)"/>
    </svg>
  );
  if (kind === 'threed') return (
    <svg viewBox="0 0 200 120" className="landing-feature-viz" aria-hidden>
      {/* isometric wireframe box */}
      <g transform="translate(100 60)" fill="none" stroke="var(--ink)" strokeWidth="1.6">
        <path d="M -40 -10 L 0 -30 L 40 -10 L 0 10 Z"/>
        <path d="M -40 -10 L -40 25 L 0 45 L 0 10"/>
        <path d="M 40 -10 L 40 25 L 0 45"/>
        <path d="M -40 25 L 40 25" strokeDasharray="2 3" strokeOpacity="0.5"/>
      </g>
    </svg>
  );
  if (kind === 'collab') return (
    <svg viewBox="0 0 200 120" className="landing-feature-viz" aria-hidden>
      <rect x="20" y="30" width="100" height="60" rx="6" fill="var(--surface-2)" stroke="var(--border-strong)"/>
      <line x1="30" y1="46" x2="90" y2="46" stroke="var(--text-secondary)" strokeWidth="2"/>
      <line x1="30" y1="56" x2="105" y2="56" stroke="var(--text-tertiary)" strokeWidth="1.5"/>
      <line x1="30" y1="66" x2="80"  y2="66" stroke="var(--text-tertiary)" strokeWidth="1.5"/>
      <circle cx="150" cy="65" r="22" fill="var(--ink-quiet)" stroke="var(--ink)" strokeWidth="1.5"/>
      <path d="M 138 62 L 148 72 L 162 58" stroke="var(--ink)" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
    </svg>
  );
  if (kind === 'ai') return (
    <svg viewBox="0 0 200 120" className="landing-feature-viz" aria-hidden>
      <rect x="20" y="35" width="160" height="16" rx="8" fill="var(--surface-2)"/>
      <rect x="20" y="35" width="90" height="16" rx="8" fill="var(--clay-quiet)"/>
      <text x="30" y="46" fontSize="9" fontFamily="var(--f-mono)" fill="var(--clay)">make the kitchen 20% bigger</text>
      <rect x="20" y="60" width="160" height="16" rx="8" fill="var(--ink-quiet)"/>
      <text x="30" y="71" fontSize="9" fontFamily="var(--f-mono)" fill="var(--ink)">✓ resized Kitchen by +20%</text>
      <circle cx="180" cy="87" r="4" fill="var(--clay)"/>
    </svg>
  );
  return null;
}

const landingStyles = /* css */`
.landing {
  min-height: 100vh;
  background: var(--surface-0);
  color: var(--text-primary);
}

.landing-nav {
  display: flex; align-items: center; gap: var(--space-4);
  padding: var(--space-4) var(--space-6);
  position: sticky; top: 0; z-index: 20;
  background: color-mix(in oklab, var(--surface-0) 85%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-subtle);
}
.landing-brand {
  font-family: var(--f-display);
  font-weight: 500; font-size: 1.125rem;
  color: var(--text-primary);
  text-decoration: none;
}
.landing-nav-links {
  display: flex; gap: var(--space-4); flex: 1;
  margin-left: var(--space-4);
}
.landing-nav-links a {
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 0.875rem;
}
.landing-nav-links a:hover { color: var(--text-primary); }
.landing-nav-cta { display: flex; gap: var(--space-2); }

/* Buttons — landing-scoped so we can style link-based CTAs uniformly */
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
.landing-eyebrow {
  font-family: var(--f-mono);
  font-size: 0.75rem;
  color: var(--clay);
  text-transform: uppercase; letter-spacing: 0.1em;
}
.landing-hero-title {
  font-family: var(--f-display);
  font-weight: 500;
  color: var(--text-primary);
  margin: 0;
  letter-spacing: -0.02em;
}
.landing-hero-title-accent {
  color: var(--ink);
  font-style: italic;
}
.landing-hero-lede {
  color: var(--text-secondary);
  font-size: 1.0625rem;
  line-height: 1.55;
  max-width: 34rem;
  margin: 0;
}
.landing-cta-row { display: flex; gap: var(--space-3); flex-wrap: wrap; }

.landing-hero-preview {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
}
@media (max-width: 620px) { .landing-hero-preview { grid-template-columns: 1fr; } }
.landing-hero-panel {
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-4);
  overflow: hidden;
  box-shadow: var(--elev-2);
  display: flex; flex-direction: column;
}
.landing-hero-panel-2d { color: var(--ink); }
.landing-hero-panel-3d { color: var(--clay); }
.landing-hero-panel-head {
  padding: var(--space-2) var(--space-3);
  font-family: var(--f-mono);
  font-size: 0.6875rem;
  color: var(--text-tertiary);
  text-transform: uppercase; letter-spacing: 0.06em;
  border-bottom: 1px solid var(--border-subtle);
  display: flex; align-items: center; gap: var(--space-2);
}
.landing-hero-panel-dot { width: 8px; height: 8px; border-radius: var(--r-pill); }
.landing-hero-panel-body {
  padding: var(--space-3);
  aspect-ratio: 3/2;
  display: grid; place-items: center;
  background: var(--surface-1);
}
.landing-plan-svg { width: 100%; height: 100%; color: var(--text-secondary); }
.landing-preview3d { width: 100%; height: 100%; position: relative; border-radius: var(--r-3); overflow: hidden; }
.landing-preview3d canvas { display: block; width: 100%; height: 100%; }
.landing-preview3d-hud {
  position: absolute; bottom: var(--space-2); right: var(--space-2);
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
.landing-h2 {
  font-family: var(--f-display);
  font-weight: 500;
  font-size: clamp(1.75rem, 3vw + 0.5rem, 2.5rem);
  letter-spacing: -0.01em;
  color: var(--text-primary);
  margin: 0;
}
.landing-lede { color: var(--text-secondary); font-size: 1rem; margin: 0; }

/* Feature grid */
.landing-feature-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-4);
}
.landing-feature {
  padding: var(--space-4);
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-4);
  display: flex; flex-direction: column; gap: var(--space-2);
}
.landing-feature-viz {
  width: 100%; height: auto; aspect-ratio: 5/3;
  color: var(--text-tertiary);
  background: var(--surface-0);
  border-radius: var(--r-3);
  padding: var(--space-2);
}
.landing-feature-title {
  font-family: var(--f-display);
  font-weight: 500;
  font-size: 1.125rem;
  color: var(--text-primary);
  margin: 0;
}
.landing-feature-body { color: var(--text-secondary); font-size: 0.9375rem; margin: 0; }

/* Workflow */
.landing-workflow-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-4);
}
.landing-workflow-step {
  display: flex; gap: var(--space-3); align-items: flex-start;
  padding: var(--space-4);
  border-left: 2px solid var(--ink);
  background: var(--surface-1);
  border-radius: var(--r-3);
}
.landing-workflow-num {
  color: var(--ink);
  font-size: 1.5rem;
  font-weight: 500;
  min-width: 2.5rem;
}
.landing-workflow-body h4 { margin: 0; font-family: var(--f-display); font-weight: 500; font-size: 1rem; }
.landing-workflow-body p { color: var(--text-secondary); margin: var(--space-1) 0 0; font-size: 0.875rem; }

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
}
.landing-voice blockquote {
  margin: 0;
  font-family: var(--f-display);
  font-style: italic;
  font-size: 1.0625rem;
  color: var(--text-primary);
  line-height: 1.4;
}
.landing-voice cite {
  font-style: normal;
  font-size: 0.8125rem;
  color: var(--text-secondary);
}
.landing-voices-disclaimer { margin-top: var(--space-4); }

/* Close */
.landing-close { padding-bottom: var(--space-9); }
.landing-close-card {
  padding: var(--space-8);
  background: var(--surface-1);
  text-align: center;
  border: 1px solid var(--border-subtle);
}
@media (max-width: 720px) { .landing-close-card { padding: var(--space-6); } }

.landing-footer {
  padding: var(--space-6);
  border-top: 1px solid var(--border-subtle);
  text-align: center;
  color: var(--text-secondary);
  display: flex; flex-direction: column; gap: var(--space-2);
  align-items: center;
}
.landing-brand-mark {
  font-family: var(--f-display);
  font-weight: 500;
  color: var(--text-primary);
}

.landing-hero-title { font-size: clamp(2rem, 4vw + 1rem, 3.5rem); line-height: 1.06; }
`;
