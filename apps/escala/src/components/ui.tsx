'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { useApp } from '@/lib/store';
import type { Cell, ShiftTemplate } from '@/lib/scheduler/types';
import { shortLabel } from '@/lib/scheduler/time';

export function Lock({ open = false, size = 28 }: { open?: boolean; size?: number }) {
  return (
    <svg className={`lock-svg${open ? ' open' : ''}`} width={size} height={size * 1.15} viewBox="10 4 80 92" aria-hidden>
      <path className="shackle" d="M32 46 V28 A18 18 0 0 1 68 28 V34" fill="none" stroke="#C8F542" strokeWidth="9" strokeLinecap="round" />
      <rect x="16" y="44" width="68" height="48" rx="12" fill="#C8F542" />
      <circle cx="50" cy="63" r="7" fill="#0D0F12" />
      <rect x="46.5" y="64" width="7" height="15" rx="3.5" fill="#0D0F12" />
    </svg>
  );
}

export function Brand({ sub = 'ESCALA' }: { sub?: string }) {
  return (
    <span className="brand">
      <Lock size={24} />
      <span>
        <b>UNLOCK</b>
        <small className="mono">{sub}</small>
      </span>
    </span>
  );
}

export function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Modal({ onClose, children, wide }: { onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal style={wide ? { width: 'min(820px, 100%)' } : undefined}>
        {children}
      </div>
    </div>
  );
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="sheet-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal>
        <div className="grab" />
        {children}
      </div>
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <button type="button" className={`toggle${on ? ' on' : ''}`} aria-pressed={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function useOutside(ref: React.RefObject<HTMLElement | null>, fn: () => void) {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) f.current();
    };
    setTimeout(() => document.addEventListener('mousedown', h), 0);
    return () => document.removeEventListener('mousedown', h);
  }, [ref]);
}

export function ShiftPill({ cell, tpl, long }: { cell?: Cell; tpl?: ShiftTemplate; long?: boolean }) {
  if (!cell?.t || !tpl) return <span className="m-shift off">FOLGA</span>;
  const f = (m: number) => (m % 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m / 60}h`);
  return <span className={`m-shift ${tpl.color}`}>{long ? `${f(tpl.start)} às ${f(tpl.end)}` : shortLabel(tpl)}</span>;
}

export function initials(name: string) {
  return name
    .replace(/\(.*\)/, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

export const WHATSAPP = ''; // número com DDD, ex.: '34999999999'
export const INSTAGRAM = 'https://instagram.com/unlock_systems';
export function contactLink(text = 'Oi! Quero conhecer o Unlock Escala.') {
  return WHATSAPP ? `https://wa.me/55${WHATSAPP}?text=${encodeURIComponent(text)}` : INSTAGRAM;
}
