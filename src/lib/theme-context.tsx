'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

type Theme = 'dark' | 'light';

/** Where the switch was triggered from; the new theme wipes in from there. */
type ToggleOrigin = { clientX: number; clientY: number };

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: (origin?: ToggleOrigin) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  toggleTheme: () => {},
});

const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function getPreferredTheme(): Theme {
  try {
    const stored = window.localStorage.getItem('sudostart-theme');
    if (stored === 'light' || stored === 'dark') return stored;
  } catch { /* Storage may be blocked; use the system preference instead. */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // React uses the server snapshot during hydration, then reads the browser's
  // preference. Every theme consumer therefore starts with identical markup.
  const hydrated = useSyncExternalStore(subscribeToHydration, getClientSnapshot, getServerSnapshot);
  const [selectedTheme, setTheme] = useState<Theme | null>(null);
  const theme: Theme = selectedTheme ?? (hydrated ? getPreferredTheme() : 'light');

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('sudostart-theme', theme); } catch { /* The toggle still works without storage. */ }
  }, [theme, hydrated]);

  const toggleTheme = (origin?: ToggleOrigin) => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduce) {
      setTheme(next);
      return;
    }

    // Keyboard clicks report 0,0; start from the top centre instead.
    const hasPoint = origin && (origin.clientX || origin.clientY);
    const x = hasPoint ? origin.clientX : window.innerWidth / 2;
    const y = hasPoint ? origin.clientY : 0;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    const transition = document.startViewTransition(() => {
      // The attribute is set here, not only in the effect, so the new
      // snapshot is taken with the new theme applied.
      flushSync(() => setTheme(next));
      document.documentElement.setAttribute('data-theme', next);
    });
    transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 520, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
