// ─── AI Assist §6 · Parser ────────────────────────────────────────────────
//
// This is NOT a language model. The sandbox has no LLM key and no ability to
// make model calls. Instead, this file implements a small rule-based grammar
// over regexes that turns short English commands into structured `Command`
// objects the applier can act on. Every pattern is documented inline so the
// grammar's coverage — and its limits — are legible to anyone reading it.
//
// Contract:
//   parseCommand(input: string) => Command | null
//     Command = {
//       kind: 'resize'|'rename'|'add_opening'|'wall_height'|
//             'material'|'delete_opening'|'help'|'unknown',
//       ...typed fields,
//       raw: string          // original input, for the transcript
//     }
//
// Every helper is a pure function; there is no I/O and no state.
//
// The `commands` export at the bottom is the source of truth the panel uses
// to render its "example commands" list and its help. Add a new pattern by
// pushing to `RULES` AND to `commands` in the same commit.

// ---- normalization helpers ----------------------------------------------

// Lowercase, collapse whitespace, strip trailing punctuation.
// Preserve the raw input separately so the transcript can show what the user
// actually typed.
export function normalize(text) {
  const s = String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  // Strip trailing punctuation only when there's real content before it,
  // so a lone "?" survives as a help query.
  return /[a-z0-9]/.test(s) ? s.replace(/[\.\!\?]+$/g, '') : s;
}

// Parse a length expression like "10 feet", "3m", "9'6\"", "2.5 ft".
// Returns { value, unit } where unit is 'ft' | 'm' | null (bare number, the
// applier infers from the project's unit_system). Returns null on no-match.
export function parseLength(str) {
  if (!str) return null;
  const s = String(str).trim().toLowerCase();

  // Feet + inches:   9'6"  or  9' 6"
  const fi = s.match(/^(\d+(?:\.\d+)?)\s*'\s*(\d+(?:\.\d+)?)\s*"?$/);
  if (fi) return { value: parseFloat(fi[1]) + parseFloat(fi[2]) / 12, unit: 'ft' };

  // Feet only:  9'    9 ft   9 feet
  const ft = s.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot)$/);
  if (ft) return { value: parseFloat(ft[1]), unit: 'ft' };

  // Meters:  3m  3 m  3 metres  3 meters
  const mt = s.match(/^(\d+(?:\.\d+)?)\s*(?:m|metre|metres|meter|meters)$/);
  if (mt) return { value: parseFloat(mt[1]), unit: 'm' };

  // Bare number — unit inferred from the project.
  const bare = s.match(/^(\d+(?:\.\d+)?)$/);
  if (bare) return { value: parseFloat(bare[1]), unit: null };

  return null;
}

// Parse a percent expression like "20%", "20 percent". Digits only — we
// stay honest about being rule-based rather than fake-parsing "twenty".
export function parsePercent(str) {
  if (!str) return null;
  const m = String(str).trim().match(/^(\d+(?:\.\d+)?)\s*(?:%|percent|pct)?$/);
  return m ? parseFloat(m[1]) : null;
}

// ---- rule table ---------------------------------------------------------
//
// Each rule has:
//   pattern:  a RegExp against the *normalized* input
//   build(m): given the regex match, returns a Command (or null to skip)
//
// Order matters: earlier rules win when two would match. Put specific
// patterns above generic ones.

const RULES = [
  // ─── Resize room by percent ───────────────────────────────────────────
  // "make the kitchen 20% bigger"    → { delta: +20 }
  // "shrink the bedroom by 15%"      → { delta: -15 }
  // "grow living room by 10 percent" → { delta: +10 }
  {
    id: 'resize.bigger',
    pattern: /^(?:make|resize|grow|expand)\s+(?:the\s+)?(.+?)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s*(?:%|percent|pct)\s*(?:bigger|larger|wider)?$/,
    build: (m) => ({ kind: 'resize', target: m[1].trim(), delta: parsePercent(m[2]) })
  },
  {
    id: 'resize.smaller',
    pattern: /^(?:shrink|reduce)\s+(?:the\s+)?(.+?)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s*(?:%|percent|pct)\s*(?:smaller|tighter)?$/,
    build: (m) => ({ kind: 'resize', target: m[1].trim(), delta: -parsePercent(m[2]) })
  },
  // "make the bedroom 15% smaller" — same head verb as bigger, opposite tail.
  {
    id: 'resize.makeSmaller',
    pattern: /^make\s+(?:the\s+)?(.+?)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s*(?:%|percent|pct)\s*(?:smaller|tighter)$/,
    build: (m) => ({ kind: 'resize', target: m[1].trim(), delta: -parsePercent(m[2]) })
  },

  // ─── Rename room ──────────────────────────────────────────────────────
  // "rename this room Bedroom"
  // "rename kitchen to Dining"
  // "label the room Kitchen"
  {
    id: 'rename.this',
    pattern: /^(?:rename|label|call)\s+(?:this|the)\s+room\s+(?:to\s+|as\s+)?(.+)$/,
    build: (m) => ({ kind: 'rename', target: '__selected__', label: titleCase(m[1]) })
  },
  {
    id: 'rename.named',
    pattern: /^(?:rename|label|call)\s+(?:the\s+)?(.+?)\s+(?:to|as)\s+(.+)$/,
    build: (m) => ({ kind: 'rename', target: m[1].trim(), label: titleCase(m[2]) })
  },

  // ─── Add opening ──────────────────────────────────────────────────────
  // "add a window to the north wall"
  // "add a door to wall 3"     (1-indexed for the user)
  // "put a window on the south wall"
  {
    id: 'opening.direction',
    pattern: /^(?:add|put|place|insert)\s+(?:a\s+|an\s+)?(door|window)\s+(?:to|on|in)\s+(?:the\s+)?(north|south|east|west)\s+wall$/,
    build: (m) => ({ kind: 'add_opening', opening: m[1], wallRef: { direction: m[2] } })
  },
  {
    id: 'opening.number',
    pattern: /^(?:add|put|place|insert)\s+(?:a\s+|an\s+)?(door|window)\s+(?:to|on|in)\s+(?:the\s+)?wall\s+#?(\d+)$/,
    build: (m) => ({ kind: 'add_opening', opening: m[1], wallRef: { index: parseInt(m[2], 10) - 1 } })
  },
  {
    id: 'opening.selected',
    pattern: /^(?:add|put|place|insert)\s+(?:a\s+|an\s+)?(door|window)(?:\s+here)?$/,
    build: (m) => ({ kind: 'add_opening', opening: m[1], wallRef: { selected: true } })
  },

  // ─── Wall / ceiling height ────────────────────────────────────────────
  // "raise ceiling to 10 feet"
  // "wall height 3m"
  // "set wall height to 9'"
  {
    id: 'height.raise',
    pattern: /^(?:raise|lift|lower|drop)\s+(?:the\s+)?(?:ceiling|wall|walls|ceilings)\s+(?:to\s+)?(.+)$/,
    build: (m) => {
      const len = parseLength(m[1]);
      return len ? { kind: 'wall_height', length: len } : null;
    }
  },
  {
    id: 'height.set',
    pattern: /^(?:set\s+)?(?:wall\s+height|ceiling\s+height|ceiling|wall\s+heights?)\s*(?:to\s+)?(.+)$/,
    build: (m) => {
      const len = parseLength(m[1]);
      return len ? { kind: 'wall_height', length: len } : null;
    }
  },

  // ─── Material change ──────────────────────────────────────────────────
  // "make the walls sage"
  // "floor to oak"
  // "set ceiling to warm white"
  {
    id: 'material.make',
    pattern: /^(?:make|set|paint|change)\s+(?:the\s+)?(walls?|floors?|ceilings?|roofs?)\s+(?:to\s+)?(.+)$/,
    build: (m) => ({ kind: 'material', surface: normSurface(m[1]), material: m[2].trim() })
  },
  {
    id: 'material.to',
    pattern: /^(walls?|floors?|ceilings?|roofs?)\s+(?:to|=)\s+(.+)$/,
    build: (m) => ({ kind: 'material', surface: normSurface(m[1]), material: m[2].trim() })
  },

  // ─── Delete opening ──────────────────────────────────────────────────
  // "remove the last window"
  {
    id: 'opening.deleteLast',
    pattern: /^(?:remove|delete)\s+(?:the\s+)?last\s+(door|window)$/,
    build: (m) => ({ kind: 'delete_opening', which: 'last', opening: m[1] })
  },

  // ─── Help ─────────────────────────────────────────────────────────────
  {
    id: 'help',
    pattern: /^(?:help|\?|what can (?:you|i)(?:\s+do)?)$/,
    build: () => ({ kind: 'help' })
  }
];

// Normalize a surface plural — "walls" → "wall".
function normSurface(s) {
  return String(s).toLowerCase().replace(/s$/, '');
}

// Title-case a room label so "bedroom" becomes "Bedroom".
function titleCase(s) {
  return String(s).trim().replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

// Main entry point. Returns a Command or an { kind:'unknown' } sentinel so
// the UI can render a "sorry, I don't understand" message without throwing.
export function parseCommand(input) {
  const raw = String(input || '');
  const text = normalize(raw);
  if (!text) return null;

  for (const rule of RULES) {
    const m = text.match(rule.pattern);
    if (!m) continue;
    const built = rule.build(m);
    if (!built) continue;
    return { ...built, raw, ruleId: rule.id };
  }
  return { kind: 'unknown', raw };
}

// Public list of supported commands, for the panel's help / example UI.
// Every entry maps roughly to a rule above.
export const commands = [
  {
    pattern: 'make the <room> N% bigger',
    help: 'Resize a room by a percent; "shrink" or "N% smaller" reverses.',
    example: 'make the kitchen 20% bigger'
  },
  {
    pattern: 'rename this room <Label>',
    help: 'Rename the selected room, or name one explicitly with "rename X to Y".',
    example: 'rename this room Bedroom'
  },
  {
    pattern: 'add a <door|window> to the <north|south|east|west> wall',
    help: 'Add an opening; wall picked by direction, index ("wall 2"), or selection.',
    example: 'add a window to the south wall'
  },
  {
    pattern: 'raise ceiling to <length>',
    help: 'Change the floor\'s wall height. Accepts "9\'", "10 feet", "3m".',
    example: 'raise ceiling to 10 feet'
  },
  {
    pattern: 'make the <walls|floor|ceiling|roof> <material>',
    help: 'Change the default material for a surface kind.',
    example: 'make the walls sage'
  },
  {
    pattern: 'remove the last <door|window>',
    help: 'Delete the most recently added opening of that kind.',
    example: 'remove the last window'
  }
];
