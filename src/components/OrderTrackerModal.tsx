import React, { useState } from 'react';
import { PackageSearch, Search, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface OrderTrackerModalProps {
  initialCode?: string;
  onClose: () => void;
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  nuevo: { label: 'Recibido · Pendiente de confirmar', color: '#f59e0b' },
  confirmado: { label: 'Confirmado · Preparando tu pedido', color: '#3b82f6' },
  en_camino: { label: 'En camino a tu domicilio', color: '#ff6a00' },
  entregado: { label: 'Entregado satisfactoriamente', color: '#22c55e' },
  cancelado: { label: 'Pedido cancelado', color: '#ef4444' },
};

export const OrderTrackerModal: React.FC<OrderTrackerModalProps> = ({
  initialCode = '',
  onClose,
}) => {
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<any | null>(null);
  const [notFound, setNotFound] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setNotFound(false);
    setOrder(null);
    const { data, error } = await supabase.rpc('track_order_by_code', {
      p_code: code.trim(),
    });
    setLoading(false);
    if (error || !data) {
      setNotFound(true);
      return;
    }
    setOrder(data);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 480, padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <PackageSearch size={22} color="var(--maple-500)" />
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20 }}>
              Rastrear mi Pedido
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} style={{ padding: 7 }}>
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '10px 0 16px' }}>
          Ingresa el código de tu pedido (por ejemplo <strong>MS-A1B2C3D4E5F67890</strong>) para consultar su estado en vivo.
        </p>

        <form onSubmit={handleTrack} style={{ display: 'flex', gap: 8 }}>
          <input
            className="admin-input"
            placeholder="Ej: MS-A1B2C3D4E5F67890"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button type="submit" className="btn-maple" style={{ padding: '10px 18px' }}>
            <Search size={16} />
            <span>Buscar</span>
          </button>
        </form>

        {loading && (
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 16 }}>
            Consultando estado...
          </p>
        )}

        {notFound && (
          <div
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 12,
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.35)',
              fontSize: 13,
              color: '#fca5a5',
            }}
          >
            No encontramos un pedido con ese código. Verifica que esté bien escrito (ej. MS-A1B2C3D4E5F67890).
          </div>
        )}

        {order && (
          <div
            style={{
              marginTop: 18,
              padding: 16,
              borderRadius: 14,
              background: 'var(--bg-card)',
              border: '1px solid var(--maple-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 16 }}>{order.order_code}</strong>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  padding: '4px 10px',
                  borderRadius: 99,
                  background: 'rgba(255,255,255,0.06)',
                  color: STATUS_LABELS[order.status]?.color || '#fff',
                }}
              >
                {STATUS_LABELS[order.status]?.label || order.status}
              </span>
            </div>


          </div>
        )}
      </div>
    </div>
  );
};
