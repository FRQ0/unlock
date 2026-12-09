'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppState, CompanyData } from './model';
import { uid } from './model';
import { initialState } from './seed';

const KEY = 'unlock-escala:v1';

interface Toast {
  id: string;
  text: string;
  kind: 'ok' | 'erro' | 'info';
}

interface Store {
  ready: boolean;
  state: AppState;
  data: CompanyData;
  setCompany: (id: string) => void;
  update: (fn: (d: CompanyData) => void, audit?: { action: string; detail: string; who?: string }) => void;
  updateCompany: (id: string, fn: (d: CompanyData) => void) => void;
  addCompany: (d: CompanyData) => void;
  removeCompany: (id: string) => void;
  reset: () => void;
  notify: (d: CompanyData, to: string, title: string, body: string) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  toasts: Toast[];
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let s: AppState | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) s = JSON.parse(raw);
    } catch {
      s = null;
    }
    if (!s || s.v !== 1 || !s.companies[s.currentId]) s = initialState();
    setState(s);
    // sincroniza entre abas (painel do dono e app do funcionário no mesmo aparelho)
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue));
        } catch {}
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!state) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch {}
    }, 150);
  }, [state]);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = uid();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const notify = useCallback((d: CompanyData, to: string, title: string, body: string) => {
    d.notices.unshift({ id: uid('n'), to, title, body, at: new Date().toISOString(), read: [] });
    d.notices = d.notices.slice(0, 200);
  }, []);

  const store = useMemo<Store | null>(() => {
    if (!state) return null;
    const mutate = (id: string, fn: (d: CompanyData) => void, audit?: { action: string; detail: string; who?: string }) =>
      setState((prev) => {
        if (!prev) return prev;
        const copy: CompanyData = structuredClone(prev.companies[id]);
        fn(copy);
        if (audit) {
          copy.audit.unshift({ id: uid('a'), at: new Date().toISOString(), who: audit.who ?? copy.company.ownerName, action: audit.action, detail: audit.detail });
          copy.audit = copy.audit.slice(0, 500);
        }
        return { ...prev, companies: { ...prev.companies, [id]: copy } };
      });
    return {
      ready: true,
      state,
      data: state.companies[state.currentId],
      setCompany: (id) => setState((p) => (p ? { ...p, currentId: id } : p)),
      update: (fn, audit) => mutate(state.currentId, fn, audit),
      updateCompany: (id, fn) => mutate(id, fn),
      addCompany: (d) =>
        setState((p) => (p ? { ...p, currentId: d.company.id, order: [...p.order, d.company.id], companies: { ...p.companies, [d.company.id]: d } } : p)),
      removeCompany: (id) =>
        setState((p) => {
          if (!p || p.order.length <= 1) return p;
          const order = p.order.filter((x) => x !== id);
          const companies = { ...p.companies };
          delete companies[id];
          return { ...p, order, companies, currentId: p.currentId === id ? order[0] : p.currentId };
        }),
      reset: () => setState(initialState()),
      notify,
      toast,
      toasts,
    };
  }, [state, toasts, toast, notify]);

  if (!store) return <Boot />;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

function Boot() {
  return (
    <div className="boot">
      <div className="boot-lock" />
      <span className="mono">// PREPARANDO A DEMONSTRAÇÃO</span>
    </div>
  );
}

export function useApp(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useApp fora do StoreProvider');
  return s;
}
