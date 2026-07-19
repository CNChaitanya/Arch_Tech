import { useTheme } from '../theme.js';

export function ThemeToggle() {
  const mode = useTheme(s => s.mode);
  const set  = useTheme(s => s.set);
  return (
    <div className="theme-toggle" role="radiogroup" aria-label="Theme">
      {['light', 'dark', 'system'].map(m => (
        <button
          key={m}
          role="radio"
          aria-checked={mode === m}
          className={mode === m ? 'active' : ''}
          onClick={() => set(m)}
        >
          {m}
        </button>
      ))}
    </div>
  );
}
