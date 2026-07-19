import { motion, useReducedMotion } from 'framer-motion';

/**
 * Sketched-in-real-time floor plan. Pure SVG so it renders offline, scales
 * infinitely, and animates via stroke-dashoffset instead of raster.
 *
 * Coordinate system: 480x320 viewBox. Grid at 20-unit spacing. Design mimics
 * a single-storey L-shaped studio + entry hall + patio, sized so it feels
 * like a real drafting sheet rather than a diagram.
 */
export function PlanSketch() {
  const reduce = useReducedMotion();
  const total = reduce ? 0.4 : 4.2; // seconds of pen work
  const t = (frac) => (reduce ? 0 : total * frac);
  const dur = (frac) => (reduce ? 0.2 : total * frac);

  // Wall polyline (outer envelope) — closed via return to start.
  const outer =
    'M 60,80 L 60,240 L 300,240 L 300,180 L 420,180 L 420,80 L 60,80';
  // Interior wall separating two rooms.
  const interior = 'M 200,80 L 200,180 L 300,180';

  // Straight helpers for door swing / opening indicators.
  return (
    <svg
      viewBox="0 0 480 320"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Animated architectural floor plan being drawn"
      className="landing-plan-svg"
    >
      {/* Paper tint — inherits the surface token via CSS, but we also draw a
          subtle grid so it reads as drafting paper. */}
      <defs>
        <pattern id="lp-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.08"
            strokeWidth="0.5"
          />
        </pattern>
        <pattern id="lp-grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
          <path
            d="M 100 0 L 0 0 0 100"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeWidth="0.7"
          />
        </pattern>
      </defs>

      <rect width="480" height="320" fill="url(#lp-grid)" />
      <rect width="480" height="320" fill="url(#lp-grid-major)" />

      {/* Title block */}
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: t(0.05) }}
      >
        <rect
          x="20" y="16" width="200" height="40" rx="2"
          fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="0.6"
        />
        <text x="30" y="34" fontSize="10" fontFamily="var(--f-mono)" fill="currentColor" opacity="0.6">
          PROJECT · ARCH-024
        </text>
        <text x="30" y="48" fontSize="8" fontFamily="var(--f-mono)" fill="currentColor" opacity="0.4">
          SHEET A-101 · SCALE 1:50
        </text>
      </motion.g>

      {/* Outer walls — drawn in one continuous pen stroke */}
      <motion.path
        d={outer}
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2.4"
        strokeLinecap="square"
        strokeLinejoin="miter"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{
          pathLength: { duration: dur(0.42), delay: t(0.1), ease: [0.6, 0.05, 0.3, 0.95] },
          opacity: { duration: 0.2, delay: t(0.1) }
        }}
      />

      {/* Interior wall */}
      <motion.path
        d={interior}
        fill="none"
        stroke="var(--ink)"
        strokeWidth="1.8"
        strokeLinecap="square"
        strokeLinejoin="miter"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{
          pathLength: { duration: dur(0.15), delay: t(0.55), ease: [0.6, 0.05, 0.3, 0.95] },
          opacity: { duration: 0.2, delay: t(0.55) }
        }}
      />

      {/* Door swing (arc + gap in wall) */}
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: t(0.72) }}
      >
        {/* mask the wall segment for the door opening */}
        <rect x="140" y="76" width="30" height="8" fill="var(--surface-1)" />
        <path
          d="M 140,80 A 30,30 0 0 1 170,110"
          fill="none"
          stroke="var(--ink)"
          strokeOpacity="0.55"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        <line x1="140" y1="80" x2="140" y2="110" stroke="var(--ink)" strokeWidth="1.2" />
      </motion.g>

      {/* Window notation (three parallel lines in outer wall) */}
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: t(0.78) }}
      >
        <rect x="330" y="76" width="60" height="8" fill="var(--surface-1)" />
        <line x1="330" y1="78" x2="390" y2="78" stroke="var(--ink)" strokeWidth="0.8" />
        <line x1="330" y1="80" x2="390" y2="80" stroke="var(--ink)" strokeWidth="0.8" />
        <line x1="330" y1="82" x2="390" y2="82" stroke="var(--ink)" strokeWidth="0.8" />
      </motion.g>

      {/* Dimension line — bottom */}
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: t(0.84) }}
      >
        <line x1="60" y1="270" x2="420" y2="270" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.6" />
        <line x1="60" y1="265" x2="60" y2="275" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.6" />
        <line x1="420" y1="265" x2="420" y2="275" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.6" />
        <text
          x="240" y="284" textAnchor="middle"
          fontSize="10"
          fontFamily="var(--f-mono)"
          fill="currentColor"
          opacity="0.65"
        >
          12.0 m
        </text>
      </motion.g>

      {/* Room labels */}
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: t(0.9) }}
      >
        <text
          x="130" y="164" textAnchor="middle"
          fontSize="12"
          fontFamily="var(--f-display)"
          fill="var(--text-primary)"
          fontStyle="italic"
        >
          Studio
        </text>
        <text
          x="130" y="180" textAnchor="middle"
          fontSize="9"
          fontFamily="var(--f-mono)"
          fill="var(--text-secondary)"
        >
          22.4 m²
        </text>
        <text
          x="250" y="220" textAnchor="middle"
          fontSize="10"
          fontFamily="var(--f-display)"
          fill="var(--text-primary)"
          fontStyle="italic"
        >
          Hall
        </text>
        <text
          x="360" y="134" textAnchor="middle"
          fontSize="12"
          fontFamily="var(--f-display)"
          fill="var(--text-primary)"
          fontStyle="italic"
        >
          Living
        </text>
      </motion.g>

      {/* North arrow */}
      <motion.g
        initial={{ opacity: 0, rotate: -20 }}
        animate={{ opacity: 1, rotate: 0 }}
        transition={{ duration: 0.4, delay: t(0.96) }}
        style={{ transformOrigin: '440px 280px' }}
      >
        <circle cx="440" cy="280" r="14" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.7" />
        <path d="M 440,268 L 435,282 L 440,278 L 445,282 Z" fill="var(--ink)" opacity="0.75" />
        <text x="440" y="298" textAnchor="middle" fontSize="8" fontFamily="var(--f-mono)" fill="currentColor" opacity="0.6">N</text>
      </motion.g>
    </svg>
  );
}
