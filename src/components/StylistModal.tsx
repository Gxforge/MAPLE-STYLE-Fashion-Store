import React, { useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { Product, StoreSettings } from '../types';
import { formatUsd, matchesSmartSearch } from '../lib/formatters';

interface StylistModalProps {
  products: Product[];
  settings: StoreSettings;
  onSelectProduct: (product: Product) => void;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  { label: '✨ Vestidos de noche & gala', query: 'vestido largo' },
  { label: '🔥 Blusas y tops por $17', query: 'blusa top' },
  { label: '👟 Suecas & Tacones Mujer', query: 'suecas tacones plataformas' },
  { label: '🏋️‍♀️ Monos deportivos & Licras', query: 'deportivo licra' },
  { label: '🕺 Outfits Hombre Urbano', query: 'pullover abrigo conjunto' },
  { label: '⌚ Relojes Casio & Olevs', query: 'reloj casio olevs' },
];

export const StylistModal: React.FC<StylistModalProps> = ({
  products,
  settings,
  onSelectProduct,
  onClose,
}) => {
  const [query, setQuery] = useState('vestido largo');

  const recommendations = useMemo(() => {
    const active = products.filter((p) => p.status === 'active');
    if (!query.trim()) return active.filter((p) => p.featured).slice(0, 8);
    const tokens = query.split(/\s+/).filter(Boolean);
    const scored = active
      .map((p) => {
        let score = 0;
        if (matchesSmartSearch(p, query)) score += 10;
        tokens.forEach((t) => {
          if (matchesSmartSearch(p, t)) score += 3;
        });
        if (p.featured) score += 2;
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, 8).map((x) => x.p);
  }, [products, query]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 680, padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sparkles size={22} color="var(--maple-500)" />
            <div>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20 }}>
                Asistente de Estilo · {settings.store_name}
              </h3>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Dime qué ocasión, prenda, color o talla buscas
              </span>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} style={{ padding: 7 }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ marginTop: 14 }}>
          <input
            className="admin-input"
            placeholder="Ej: vestido vino talla S, suecas 39, abrigo hombre, reloj casio..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 12 }}>
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.label}
              type="button"
              className={`filter-pill ${query === qp.query ? 'active' : ''}`}
              onClick={() => setQuery(qp.query)}
            >
              {qp.label}
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: 18,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
            gap: 12,
          }}
        >
          {recommendations.map((prod) => (
            <div
              key={prod.id}
              onClick={() => {
                onSelectProduct(prod);
                onClose();
              }}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                overflow: 'hidden',
                cursor: 'pointer',
              }}
            >
              <img
                src={prod.image_url}
                alt={prod.title}
                style={{ width: '100%', aspectRatio: '3/4', objectFit: 'cover' }}
              />
              <div style={{ padding: 9 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {prod.title}
                </div>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--maple-400)', marginTop: 3 }}>
                  {formatUsd(prod.price)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
