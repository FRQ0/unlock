'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Brand } from '@/components/ui';
import { dateTime, today, weekStartOf } from '@/lib/dates';
import { violationsFor } from '@/lib/input';
import { useApp } from '@/lib/store';

export default function PainelGeral() {
  const { state, setCompany, removeCompany, reset, toast } = useApp();
  const router = useRouter();
  const ws = weekStartOf(today());
  const rows = state.order.map((id) => {
    const d = state.companies[id];
    const s = d.schedules[ws];
    const errs = s ? violationsFor(d, s).filter((v) => v.severity === 'erro').length : null;
    const last = d.audit[0]?.at;
    return { id, d, s, errs, last };
  });
  const totalEmps = rows.reduce((n, r) => n + r.d.employees.filter((e) => e.active && e.kind !== 'dono').length, 0);
  return (
    <div className="gridbg-soft" style={{ minHeight: '100vh' }}>
      <div className="l-nav">
        <Brand sub="Todas as empresas" />
        <div className="row">
          <Link href="/painel/" className="btn sm">
            Voltar ao painel
          </Link>
        </div>
      </div>
      <div className="l-sec" style={{ position: 'relative', paddingTop: 40 }}>
        <span className="mono acc">// CLIENTES</span>
        <h1 className="wide" style={{ fontSize: 'clamp(32px,4vw,52px)', margin: '10px 0 20px' }}>
          {rows.length} empresas · {totalEmps} funcionários
        </h1>
        <div className="row" style={{ marginBottom: 18 }}>
          <Link href="/comecar/" className="btn primary">
            + Nova empresa
          </Link>
          <button
            className="btn"
            onClick={() => {
              if (confirm('Restaurar a demonstração? Apaga as empresas criadas neste aparelho.')) {
                reset();
                toast('Demonstração restaurada');
              }
            }}
          >
            Restaurar demonstração
          </button>
        </div>
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="list">
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Cidade</th>
                <th>Equipe</th>
                <th>Escala da semana</th>
                <th>Pedidos</th>
                <th>Última atividade</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.d.company.name}</b>
                    <div className="mono muted" style={{ fontSize: 9.5 }}>
                      {r.d.company.segment.toUpperCase()} · {r.d.company.plan.toUpperCase()}
                    </div>
                  </td>
                  <td>
                    {r.d.company.city}-{r.d.company.uf}
                  </td>
                  <td className="num">{r.d.employees.filter((e) => e.active && e.kind !== 'dono').length}</td>
                  <td>
                    {!r.s ? (
                      <span className="badge">Sem escala</span>
                    ) : r.errs ? (
                      <span className="badge bad">{r.errs} problema(s)</span>
                    ) : (
                      <span className="badge ok">{r.s.status === 'publicada' ? 'Publicada ✓' : 'Rascunho ✓'}</span>
                    )}
                  </td>
                  <td className="num">{r.d.requests.filter((x) => x.status === 'aguardando').length}</td>
                  <td className="muted" style={{ fontSize: 13 }}>
                    {r.last ? dateTime(r.last) : '—'}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      className="btn sm"
                      onClick={() => {
                        setCompany(r.id);
                        router.push('/painel/');
                      }}
                    >
                      Entrar como cliente
                    </button>
                    {rows.length > 1 && (
                      <button className="btn sm ghost" onClick={() => confirm(`Excluir ${r.d.company.name}?`) && removeCompany(r.id)}>
                        Excluir
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
