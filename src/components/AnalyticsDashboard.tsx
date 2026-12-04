import React, { useEffect, useState } from 'react';
import { BarChart3, Eye, MousePointer2, RefreshCw, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface TrafficStats {
  today: number;
  last_7_days: number;
  last_30_days: number;
  total: number;
  sessions_30_days: number;
  product_views_30_days: number;
  daily: Array<{ date: string; views: number }>;
  top_products: Array<{ id: string; title: string; sku: string; views: number }>;
}
const number = (value: number) => Number(value).toLocaleString('es-CU');

export function AnalyticsDashboard() {
  const [stats, setStats] = useState<TrafficStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [updated, setUpdated] = useState('');
  const load = async () => {
    setLoading(true); setError(false);
    try {
      const { data, error: rpcError } = await supabase.rpc('get_store_analytics');
      if (rpcError || !data) throw rpcError || new Error('No hay datos');
      setStats(data as TrafficStats);
      setUpdated(new Date().toLocaleTimeString('es-CU', { hour: '2-digit', minute: '2-digit' }));
    } catch { setError(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const max = Math.max(1, ...(stats?.daily || []).map(x => Number(x.views)));
  const metrics = stats && [
    { label: 'Visitas hoy', value: stats.today, note: 'Hora de Cuba', icon: Eye },
    { label: 'Últimos 7 días', value: stats.last_7_days, note: 'Incluye hoy', icon: BarChart3 },
    { label: 'Últimos 30 días', value: stats.last_30_days, note: 'Visualizaciones de la tienda', icon: Eye },
    { label: 'Sesiones · 30 días', value: stats.sessions_30_days, note: 'Aproximadas, no personas únicas', icon: Users },
    { label: 'Productos abiertos', value: stats.product_views_30_days, note: 'Últimos 30 días', icon: MousePointer2 },
    { label: 'Visitas acumuladas', value: stats.total, note: 'Desde la activación', icon: Eye },
  ];
  return (
    <section className="analytics-section" aria-labelledby="analytics-title">
      <div className="analytics-head">
        <div>
          <h3 id="analytics-title"><BarChart3 size={20} /> Actividad de la tienda</h3>
          <p>Visitas y productos que despiertan interés {updated && `· Actualizado ${updated}`}</p>
        </div>
        <button type="button" className="icon-btn" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'spinning' : ''} /> Actualizar estadísticas
        </button>
      </div>
      {error && <p className="analytics-error" role="alert">No se pudieron cargar las estadísticas. Comprueba la conexión y vuelve a intentarlo.</p>}
      {!stats && !error && <p className="analytics-note">Cargando estadísticas…</p>}
      {metrics && <>
        <div className="analytics-metrics">
          {metrics.map(m => <div className="admin-card analytics-metric" key={m.label}>
            <div className="analytics-label"><m.icon size={16} />{m.label}</div>
            <strong>{number(m.value)}</strong><small>{m.note}</small>
          </div>)}
        </div>
        <div className="analytics-panels">
          <div className="admin-card analytics-panel">
            <h4>Visitas de los últimos 7 días</h4>
            <div className="analytics-chart" role="img" aria-label={`Visitas por día: ${(stats?.daily || []).map(d => `${d.date}: ${d.views}`).join(', ')}`}>
              {(stats?.daily || []).map(day => <div className="analytics-day" key={day.date}>
                <span className="analytics-day-value">{number(day.views)}</span>
                <div className="analytics-bar-track"><div className="analytics-bar" style={{ height: `${Number(day.views) ? Math.max(7, Number(day.views) / max * 100) : 0}%` }} /></div>
                <span className="analytics-day-label">{day.date.slice(8, 10)}/{day.date.slice(5, 7)}</span>
              </div>)}
            </div>
          </div>
          <div className="admin-card analytics-panel">
            <h4>Productos más vistos <small>· 30 días</small></h4>
            {!stats?.top_products?.length ? <p className="analytics-note">Aún no hay productos vistos en este período.</p> : <ol className="analytics-top">
              {stats.top_products.map(p => <li key={p.id}><div><strong>{p.title}</strong><small>{p.sku}</small></div><span>{number(p.views)} {Number(p.views) === 1 ? 'vista' : 'vistas'}</span></li>)}
            </ol>}
          </div>
        </div>
        <p className="analytics-footnote">Datos aproximados desde la activación, en horario de Cuba. Una visita es una carga de la tienda; una sesión no equivale necesariamente a una persona. No incluye visitas sin conexión, de administradores autenticados ni de navegadores que solicitan no ser rastreados. No se almacenan nombres ni datos de pedidos en estas estadísticas.</p>
      </>}
    </section>
  );
}
