import React, { useState } from 'react';
import { Heart, MessageCircle, ShoppingBag } from 'lucide-react';
import type { CurrencyView, Product, StoreSettings } from '../types';
import {
  buildSingleProductWhatsAppUrl,
  formatProductPrice,
  formatUsd,
} from '../lib/formatters';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
  settings: StoreSettings;
  currencyView: CurrencyView;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  settings,
  currencyView,
  isFavorite,
  onToggleFavorite,
  onOpenProduct,
  onQuickAdd,
}) => {
  const availableSizes = (product.sizes || []).filter(
    (s) => !(product.sold_out_sizes || []).includes(s)
  );
  const [selectedSize, setSelectedSize] = useState<string>(availableSizes[0] || '');
  const [hovered, setHovered] = useState(false);

  const isSoldOut = product.status === 'sold_out';
  const priceDisplay = formatProductPrice(product, currencyView, settings.usd_to_mn_rate);

  const discountPct =
    product.compare_at_price && product.compare_at_price > product.price
      ? Math.round(((product.compare_at_price - product.price) / product.compare_at_price) * 100)
      : 0;

  const displayImg =
    hovered && product.extra_images && product.extra_images.length > 0
      ? product.extra_images[0]
      : product.image_url;

  return (
    <article
      className="product-card"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="product-media" onClick={() => onOpenProduct(product)}>
        <SmartImage
          src={displayImg}
          alt={product.title}
          loading="lazy"
          decoding="async"
          variant="card"
        />

        <div className="card-badges">
          {discountPct > 0 && <span className="discount-badge">-{discountPct}%</span>}
          {product.badge_text ? (
            <span className="maple-badge">{product.badge_text}</span>
          ) : product.featured ? (
            <span className="maple-badge">TOP</span>
          ) : null}
        </div>

        <button
          type="button"
          aria-label="Guardar en favoritos"
          className={`fav-btn ${isFavorite ? 'liked' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
        >
          <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>

        {isSoldOut && (
          <div className="soldout-overlay">
            <span>AGOTADO</span>
          </div>
        )}
      </div>

      <div className="product-body">
        <div className="product-brand-row">
          <span>{product.brand || 'MAPLE STYLE'}</span>
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{product.sku}</span>
        </div>

        <h3 className="product-title" onClick={() => onOpenProduct(product)}>
          {product.title}
        </h3>

        {availableSizes.length > 0 && (
          <div className="card-sizes">
            {availableSizes.slice(0, 5).map((sz) => (
              <button
                key={sz}
                type="button"
                className={`card-size-chip ${selectedSize === sz ? 'selected' : ''}`}
                onClick={() => setSelectedSize(sz)}
              >
                {sz}
              </button>
            ))}
          </div>
        )}

        <div className="product-price-row">
          <div>
            <span className="price-main">{priceDisplay.primary}</span>
            {product.compare_at_price && product.compare_at_price > product.price && (
              <span className="price-compare">{formatUsd(product.compare_at_price)}</span>
            )}
          </div>
          {priceDisplay.secondary && <span className="price-sub">{priceDisplay.secondary}</span>}
        </div>

        <div className="card-actions">
          <button
            type="button"
            disabled={isSoldOut}
            className="btn-card-add"
            style={isSoldOut ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
            onClick={() => onQuickAdd(product, selectedSize || availableSizes[0] || 'Única')}
          >
            <ShoppingBag size={14} />
            <span>{isSoldOut ? 'Agotado' : 'Agregar'}</span>
          </button>

          <a
            href={buildSingleProductWhatsAppUrl(
              product,
              settings,
              selectedSize || availableSizes[0] || '',
              product.colors?.[0] || ''
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-card-wa"
            title="Consultar por WhatsApp"
          >
            <MessageCircle size={16} />
          </a>
        </div>
      </div>
    </article>
  );
};
