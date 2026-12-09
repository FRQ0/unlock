// Aparece no mesmo instante do toque na aba, enquanto a página chega.
export default function Carregando() {
  return (
    <div aria-busy="true" aria-label="Carregando">
      <div className="pn-topo"><div className="esqueleto" style={{ height: 30, width: 180, borderRadius: 10 }} /></div>
      <div className="grade g4" style={{ marginBottom: 16 }}>
        {[0, 1, 2, 3].map((i) => <div key={i} className="kpi"><div className="esqueleto" style={{ width: '50%' }} /><div className="esqueleto" style={{ height: 28, width: '70%', marginTop: 12 }} /></div>)}
      </div>
      <div className="card"><div className="esqueleto" style={{ width: '40%' }} /><div className="esqueleto" style={{ marginTop: 14 }} /><div className="esqueleto" style={{ marginTop: 10, width: '85%' }} /><div className="esqueleto" style={{ marginTop: 10, width: '65%' }} /></div>
    </div>
  );
}
