'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { useApp } from '@/lib/store';
import type { Cell, ShiftTemplate } from '@/lib/scheduler/types';
import { shortLabel } from '@/lib/scheduler/time';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Ícone "qz" da Queiroz Gestão (placa laranja). */
export function Mark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return <img className={`mark ${className}`} src={`${base}/marca/icone-laranja.svg`} width={size} height={size} alt="" aria-hidden />;
}

/** Placa "qz" com volume (camadas em 3D, segue o mouse de leve). */
export function Tile3D({ className = '', glyph = 'simbolo-escuro' }: { className?: string; glyph?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (e: PointerEvent) => {
      const x = e.clientX / innerWidth - 0.5;
      const y = e.clientY / innerHeight - 0.5;
      el.style.setProperty('--ry', `${-18 + x * 30}deg`);
      el.style.setProperty('--rx', `${12 - y * 24}deg`);
    };
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  }, []);
  return (
    <div className={`tile3d ${className}`} aria-hidden>
      <div className="tile3d-obj" ref={ref}>
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="lay" style={{ ['--i' as string]: i }} />
        ))}
        <span className="lay front">
          <img src={`${base}/marca/${glyph}.svg`} alt="" />
        </span>
      </div>
    </div>
  );
}

/** Logo da Queiroz Gestão + nome do produto. */
export function Brand({ sub = 'Escala' }: { sub?: string }) {
  return (
    <span className="brand">
      <img src={`${base}/marca/logo-fundo-escuro.svg`} height={30} width={103} alt="Queiroz Gestão" />
      <small>{sub}</small>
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
export function contactLink(text = 'Oi! Quero conhecer o Queiroz Escala.') {
  return WHATSAPP ? `https://wa.me/55${WHATSAPP}?text=${encodeURIComponent(text)}` : `${base}/comecar/`;
}
