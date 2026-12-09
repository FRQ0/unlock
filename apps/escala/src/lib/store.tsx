'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppState, CompanyData } from './model';
import { uid } from './model';
import { STATE_V, initialState } from './seed';
import { ESPACO_FIXO, cloudOn, criarEspaco, lerEspaco, salvarEspaco, versaoEspaco } from './nuvem';

const KEY = 'queiroz-escala:v2';
const SPACE_KEY = 'queiroz-escala:espaco';

/** local = só neste aparelho · nuvem = salvo no Supabase · salvando · offline = sem conexão (guarda e tenta de novo) */
export type SyncStatus = 'local' | 'nuvem' | 'salvando' | 'offline';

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
  sync: SyncStatus;
  /** id do espaço na nuvem: quem tem o link vê a mesma escala */
  espaco: string | null;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sync, setSync] = useState<SyncStatus>('local');
  const [espaco, setEspaco] = useState<string | null>(null);
  const versao = useRef(0); // última versão da nuvem que este aparelho conhece
  const fromCloud = useRef(false); // o estado veio da nuvem: não precisa salvar de volta
  const dirty = useRef(false); // há mudança local ainda não salva

  useEffect(() => {
    let s: AppState | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) s = JSON.parse(raw);
    } catch {
      s = null;
    }
    if (!s || s.v !== STATE_V || !s.companies[s.currentId]) s = initialState();
    setState(s);
    // sincroniza entre abas (painel do dono e app do funcionário no mesmo aparelho)
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) {
        try {
          fromCloud.current = true;
          setState(JSON.parse(e.newValue));
        } catch {}
      }
    };
    window.addEventListener('storage', onStorage);

    // nuvem: o link com ?e=<id> abre o espaço de outra pessoa (equipe ou outro aparelho do dono)
    let stop = false;
    let poll: ReturnType<typeof setInterval> | null = null;
    const applyRemote = (dados: AppState, v: number) => {
      versao.current = v;
      fromCloud.current = true;
      setState((prev) => {
        const keep = prev && dados.companies[prev.currentId] ? prev.currentId : dados.currentId;
        return { ...dados, currentId: keep };
      });
    };
    (async () => {
      if (!cloudOn) return;
      const url = new URL(location.href);
      const fromUrl = url.searchParams.get('e');
      // sistema sob medida: um espaço fixo do estabelecimento (NEXT_PUBLIC_ESPACO_ID), igual em todo computador
      let id = fromUrl || ESPACO_FIXO || localStorage.getItem(SPACE_KEY);
      if (fromUrl) {
        url.searchParams.delete('e');
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
      try {
        setSync('salvando');
        let found = false;
        if (id) {
          const r = await lerEspaco(id);
          if (r && (r.dados as AppState)?.v === STATE_V) {
            applyRemote(r.dados as AppState, r.versao);
            found = true;
          }
        }
        if (!found) {
          const r = await criarEspaco(s.companies[s.currentId].company.name, s, id && id === ESPACO_FIXO ? id : undefined);
          id = r.id;
          versao.current = r.versao;
        }
        if (stop || !id) return;
        localStorage.setItem(SPACE_KEY, id);
        setEspaco(id);
        setSync('nuvem');
        // confere de tempos em tempos se outro aparelho mudou algo
        poll = setInterval(async () => {
          if (document.hidden || dirty.current || !id) return;
          try {
            const v = await versaoEspaco(id);
            if (v && v > versao.current) {
              const r = await lerEspaco(id);
              if (r && !dirty.current) applyRemote(r.dados as AppState, r.versao);
            }
            setSync('nuvem');
          } catch {
            setSync('offline');
          }
        }, 6000);
      } catch {
        setSync('offline');
      }
    })();
    return () => {
      stop = true;
      if (poll) clearInterval(poll);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const cloudTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!state) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch {}
    }, 150);
    if (fromCloud.current) {
      fromCloud.current = false;
      return;
    }
    if (!espaco) return;
    dirty.current = true;
    if (cloudTimer.current) clearTimeout(cloudTimer.current);
    cloudTimer.current = setTimeout(async () => {
      setSync('salvando');
      try {
        const v = await salvarEspaco(espaco, state);
        if (v) versao.current = v;
        dirty.current = false;
        setSync('nuvem');
      } catch {
        setSync('offline');
        // tenta de novo daqui a pouco
        cloudTimer.current = setTimeout(() => setState((p) => (p ? { ...p } : p)), 5000);
      }
    }, 700);
  }, [state, espaco]);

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
      sync,
      espaco,
    };
  }, [state, toasts, toast, notify, sync, espaco]);

  if (!store) return <Boot />;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

function Boot() {
  return (
    <div className="boot">
      <img className="boot-mark" src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/marca/icone-laranja.svg`} alt="" />
      <span className="mono">Preparando a escala</span>
    </div>
  );
}

export function useApp(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useApp fora do StoreProvider');
  return s;
}
