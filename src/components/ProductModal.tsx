import React, { useState } from 'react';
import {
  Check,
  CreditCard,
  Heart,
  MessageCircle,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import type { CurrencyView, Product, StoreSettings } from '../types';
import {
  buildProductShareUrl,
  buildSingleProductWhatsAppUrl,
  formatProductPrice,
  formatUsd,
} from '../lib/formatters';

interface ProductModalProps {
  product: Product;
  settings: StoreSettings;
  currencyView: CurrencyView;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  onAddToCart: (product: Product, size: string, color: string) => void;
  onClose: () => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  settings,
  currencyView,
  isFavorite,
  onToggleFavorite,
  onAddToCart,
  onClose,
}) => {
  const gallery = [product.image_url, ...(product.extra_images || [])].filter(Boolean);
  const allSizes = product.sizes?.length ? product.sizes : ['Única'];
  const soldOutSet = new Set(product.sold_out_sizes || []);
  const firstAvailable = allSizes.find((s) => !soldOutSet.has(s)) || allSizes[0];

  const [activeImg, setActiveImg] = useState(gallery[0]);
  const [selectedSize, setSelectedSize] = useState(firstAvailable);
  const [selectedColor, setSelectedColor] = useState(product.colors?.[0] || '');
  const [copied, setCopied] = useState(false);

  const isSoldOut = product.status === 'sold_out';
  const priceDisplay = formatProductPrice(product, currencyView, settings.usd_to_mn_rate);

  const handleShare = async () => {
    const shareUrl = buildProductShareUrl(product.sku);
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${product.title} | ${settings.store_name}`,
          text: `Mira este modelo en ${settings.store_name}: ${product.title} (${priceDisplay.primary})`,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            zIndex: 10,
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: 'rgba(10,10,16,0.85)',
            border: '1px solid var(--border-strong)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={18} />
        </button>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          }}
        >
          {/* Left Gallery */}
          <div style={{ background: '#0b0b11', padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                borderRadius: 16,
                overflow: 'hidden',
                aspectRatio: '3 / 4',
                background: '#151520',
                position: 'relative',
              }}
            >
              <img
                src={activeImg}
                alt={product.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              {product.badge_text && (
                <span className="maple-badge" style={{ position: 'absolute', top: 12, left: 12 }}>
                  {product.badge_text}
                </span>
              )}
            </div>

            {gallery.length > 1 && (
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImg(imgUrl)}
                    style={{
                      width: 64,
                      height: 80,
                      borderRadius: 10,
                      overflow: 'hidden',
                      padding: 0,
                      border:
                        activeImg === imgUrl
                          ? '2px solid var(--maple-500)'
                          : '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                      background: 'none',
                    }}
                  >
                    <img src={imgUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Details */}
          <div style={{ padding: '26px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--maple-400)',
                }}
              >
                {product.brand || 'MAPLE STYLE'} · {product.sku}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="icon-btn" onClick={handleShare} style={{ padding: '6px 11px' }}>
                  {copied ? <Check size={15} color="#22c55e" /> : <Share2 size={15} />}
                  <span>{copied ? 'Copiado' : 'Compartir'}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onToggleFavorite(product.id)}
                  style={{
                    padding: '6px 10px',
                    color: isFavorite ? 'var(--maple-400)' : '#fff',
                  }}
                >
                  <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>

            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 24,
                fontWeight: 800,
                margin: 0,
                lineHeight: 1.2,
              }}
            >
              {product.title}
            </h2>

            <div
              style={{
                background: 'rgba(255, 106, 0, 0.09)',
                border: '1px solid var(--maple-border)',
                borderRadius: 14,
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 900 }}>
                  {priceDisplay.primary}
                </span>
                {product.compare_at_price && product.compare_at_price > product.price && (
                  <span className="price-compare" style={{ fontSize: 15 }}>
                    {formatUsd(product.compare_at_price)}
                  </span>
                )}
              </div>
              {priceDisplay.secondary && (
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--maple-300)' }}>
                  ≈ {priceDisplay.secondary}
                </span>
              )}
            </div>

            {/* Sizes */}
            <div>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                }}
              >
                Selecciona tu talla:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {allSizes.map((sz) => {
                  const unavailable = soldOutSet.has(sz);
                  const active = selectedSize === sz && !unavailable;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={unavailable}
                      onClick={() => setSelectedSize(sz)}
                      style={{
                        minWidth: 46,
                        padding: '8px 14px',
                        borderRadius: 10,
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: unavailable ? 'not-allowed' : 'pointer',
                        opacity: unavailable ? 0.35 : 1,
                        textDecoration: unavailable ? 'line-through' : 'none',
                        background: active ? 'var(--maple-500)' : 'rgba(255,255,255,0.05)',
                        border: active ? '1px solid var(--maple-500)' : '1px solid var(--border-strong)',
                        color: '#fff',
                      }}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Colors */}
            {product.colors && product.colors.length > 0 && (
              <div>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    marginBottom: 8,
                  }}
                >
                  Color / Variante:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {product.colors.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedColor(col)}
                      style={{
                        padding: '6px 13px',
                        borderRadius: 99,
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        background:
                          selectedColor === col ? 'rgba(255,106,0,0.2)' : 'rgba(255,255,255,0.05)',
                        border:
                          selectedColor === col
                            ? '1px solid var(--maple-500)'
                            : '1px solid var(--border-subtle)',
                        color: selectedColor === col ? 'var(--maple-300)' : '#fff',
                      }}
                    >
                      {col}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(product.fit_note || product.description) && (
              <p
                style={{
                  margin: 0,
                  fontSize: 13.5,
                  lineHeight: 1.5,
                  color: 'var(--text-secondary)',
                  background: 'rgba(255,255,255,0.03)',
                  padding: '10px 13px',
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                }}
              >
                ✨ {product.fit_note}
                {product.description ? ` — ${product.description}` : ''}
              </p>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                disabled={isSoldOut}
                className="btn-maple"
                style={{
                  width: '100%',
                  padding: '14px 20px',
                  fontSize: 15,
                  opacity: isSoldOut ? 0.45 : 1,
                }}
                onClick={() => {
                  onAddToCart(product, selectedSize, selectedColor);
                  onClose();
                }}
              >
                <ShoppingBag size={18} />
                <span>{isSoldOut ? 'Artículo Agotado' : 'Agregar a mi Bolsa de Compra'}</span>
              </button>

              <a
                href={buildSingleProductWhatsAppUrl(product, settings, selectedSize, selectedColor)}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  width: '100%',
                  padding: '13px 20px',
                  borderRadius: 999,
                  background: 'rgba(37, 211, 102, 0.14)',
                  border: '1px solid rgba(37, 211, 102, 0.45)',
                  color: '#4ade80',
                  fontWeight: 800,
                  fontSize: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <MessageCircle size={18} />
                <span>Pedir directo por WhatsApp (con foto y talla)</span>
              </a>
            </div>

            {/* Store Guarantees */}
            <div
              style={{
                marginTop: 'auto',
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                display: 'grid',
                gap: 8,
                fontSize: 12.5,
                color: 'var(--text-secondary)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Truck size={15} color="var(--maple-400)" />
                <span>{settings.delivery_info}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CreditCard size={15} color="var(--maple-400)" />
                <span>{settings.payment_info}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={15} color="var(--maple-400)" />
                <span>Atención: {settings.schedule_text}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
