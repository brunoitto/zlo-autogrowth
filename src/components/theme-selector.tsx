'use client';

import { useEffect, useState } from 'react';
import { SunMoon } from 'lucide-react';

const storageKey = 'zlo-theme';
type Preference = 'auto' | 'light' | 'dark';
const preferenceOf = (value: string | null): Preference => value === 'light' || value === 'dark' ? value : 'auto';

export function ThemeSelector() {
  const [preference, setPreference] = useState<Preference>('auto');

  useEffect(() => {
    let current: Preference = 'auto';
    let timer: ReturnType<typeof setTimeout>;
    function apply() {
      clearTimeout(timer);
      const now = new Date();
      document.documentElement.dataset.theme = current === 'auto'
        ? (now.getHours() >= 18 || now.getHours() < 6 ? 'dark' : 'light') : current;
      const next = new Date(now);
      next.setHours(now.getHours() < 6 ? 6 : now.getHours() < 18 ? 18 : 30, 0, 0, 0);
      timer = setTimeout(apply, Math.min(next.getTime() - now.getTime(), 60_000));
    }
    function restore() {
      try { current = preferenceOf(localStorage.getItem(storageKey)); } catch { /* Storage can be unavailable. */ }
      setPreference(current);
      apply();
    }
    function change(event: Event) {
      current = (event as CustomEvent<Preference>).detail;
      apply();
    }
    restore();
    window.addEventListener('storage', restore);
    window.addEventListener('zlo-theme-change', change);
    window.addEventListener('focus', apply);
    document.addEventListener('visibilitychange', apply);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('storage', restore);
      window.removeEventListener('zlo-theme-change', change);
      window.removeEventListener('focus', apply);
      document.removeEventListener('visibilitychange', apply);
    };
  }, []);

  return <label className="ws-theme-selector" title="Automático: claro das 6h às 18h, pelo horário deste dispositivo">
    <SunMoon size={16} aria-hidden="true"/>
    <select aria-label="Tema da interface" value={preference} onChange={event => {
      const value = preferenceOf(event.target.value);
      setPreference(value);
      try { localStorage.setItem(storageKey, value); } catch { /* Keep the choice for this page. */ }
      window.dispatchEvent(new CustomEvent('zlo-theme-change', { detail: value }));
    }}>
      <option value="auto">Automático</option><option value="light">Claro</option><option value="dark">Escuro</option>
    </select>
  </label>;
}
