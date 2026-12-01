import React, { useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { Product, StoreSettings } from '../types';
import { formatUsd, toUsdPrice } from '../lib/formatters';
import { searchStylistProducts } from '../lib/stylistSearch';
import { SmartImage } from './SmartImage';

interface StylistModalProps {
  products: Product[];
  settings: StoreSettings;
  onSelectProduct: (product: Product) => void;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  { label: 'Vestidos largos', query: 'vestido largo' },
  { label: 'Blusas y tops', query: 'blusa' },
  { label: 'Suecas para mujer', query: 'suecas mujer' },
  { label: 'Licras deportivas', query: 'licra' },
  { label: 'Conjuntos para hombre', query: 'conjunto hombre' },
  { label: 'Relojes', query: 'reloj' },
];

export const StylistModal: React.FC<StylistModalProps> = ({
  products,
  settings,
  onSelectProduct,
  onClose,
}) => {
  const [query, setQuery] = useState('vestido largo');

  const search = useMemo(
    () => searchStylistProducts(products, query, settings.usd_to_mn_rate),
    [products, query, settings.usd_to_mn_rate]
  );
  const recommendations = search.products;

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
            aria-label="Buscar prendas en el asistente"
            autoComplete="off"
            spellCheck={true}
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

        <div className="stylist-status" aria-live="polite">
          {search.correctedQuery ? <>Buscando: <button type="button" className="stylist-correction" onClick={() => setQuery(search.correctedQuery!)}>{search.correctedQuery}</button></> : query.trim() ? `${search.total} ${search.total === 1 ? 'resultado' : 'resultados'}` : 'Algunas prendas destacadas'}
        </div>
        {query.trim() && recommendations.length === 0 && <div className="stylist-empty">No encontramos coincidencias. Prueba con otra prenda, color o talla.</div>}
        <div
          style={{
            marginTop: 14,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
            gap: 12,
          }}
        >
          {recommendations.map((prod) => (
            <button
              type="button"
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
                padding: 0,
                textAlign: 'left',
                color: 'inherit',
              }}
            >
              <div className="stylist-image"><SmartImage src={prod.image_url} alt={prod.title} loading="lazy" variant="card" /></div>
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
                  {formatUsd(toUsdPrice(prod, settings.usd_to_mn_rate))}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
