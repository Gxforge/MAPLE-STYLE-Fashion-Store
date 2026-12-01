import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Heart,
  Home,
  PackageSearch,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CartItem,
  Category,
  CurrencyView,
  Department,
  Product,
  StoreSettings,
} from '../types';
import { DEPARTMENT_LABELS } from '../types';
import {
  matchesSmartSearch,
  toUsdPrice,
} from '../lib/formatters';
import { ProductCard } from './ProductCard';
import { ProductModal } from './ProductModal';
import { CartDrawer } from './CartDrawer';
import { OrderTrackerModal } from './OrderTrackerModal';
import { StylistModal } from './StylistModal';
import { MapleIcon } from './MapleIcon';
import { SmartImage } from './SmartImage';
import { CarouselRail } from './CarouselRail';
import { trackStoreEvent } from '../lib/analytics';

interface StorefrontViewProps {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  loading: boolean;
}

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '36', '37', '38', '39', '40', '42', '43'];

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  settings,
  categories,
  products,
  loading,
}) => {
  const [currencyView, setCurrencyView] = useState<CurrencyView>('BOTH');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<'all' | Department>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [priceFilter, setPriceFilter] = useState<'all' | 'under20' | '20to35' | 'over35'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'newest'>('featured');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [visibleCount, setVisibleCount] = useState(30);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('maple_favs_v1') || '[]');
    } catch {
      return [];
    }
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('maple_cart_v1') || '[]');
    } catch {
      return [];
    }
  });

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const lastTrackedProduct = useRef<string | null>(null);
  useEffect(() => {
    if (activeProduct && lastTrackedProduct.current !== activeProduct.id) void trackStoreEvent('product_view', activeProduct.id);
    lastTrackedProduct.current = activeProduct?.id || null;
  }, [activeProduct]);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [lastOrderCode, setLastOrderCode] = useState('');
  const [stylistOpen, setStylistOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const catalogRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('maple_favs_v1', JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem('maple_cart_v1', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  // Deep link ?p=MAP-XXX opens the product modal automatically
  useEffect(() => {
    if (!products.length) return;
    const params = new URLSearchParams(window.location.search);
    const sku = params.get('p');
    if (sku) {
      const found = products.find((p) => p.sku.toUpperCase() === sku.toUpperCase());
      if (found) setActiveProduct(found);
    }
  }, [products]);

  // Keyboard shortcut '/' for instant search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const toggleFavorite = (productId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      showToast(exists ? 'Eliminado de favoritos' : 'Guardado en tus favoritos');
      return next;
    });
  };

  const addToCart = (product: Product, size: string, color = '') => {
    const cleanSize = size || product.sizes?.[0] || 'Única';
    const cleanColor = color || product.colors?.[0] || '';
    const key = `${product.id}::${cleanSize}::${cleanColor}`;

    setCart((prev) => {
      const existing = prev.find((it) => it.key === key);
      if (existing) {
        return prev.map((it) => (it.key === key ? { ...it, quantity: it.quantity + 1 } : it));
      }
      return [...prev, { key, product, size: cleanSize, color: cleanColor, quantity: 1 }];
    });
    showToast(`${product.title} (${cleanSize}) agregado a tu bolsa`);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((it) => (it.key === key ? { ...it, quantity: it.quantity + delta } : it))
        .filter((it) => it.quantity > 0)
    );
  };

  const removeCartItem = (key: string) => {
    setCart((prev) => prev.filter((it) => it.key !== key));
  };

  const publicProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.status === 'hidden') return false;
      if (!settings.show_sold_out_public && p.status === 'sold_out') return false;
      return true;
    });
  }, [products, settings.show_sold_out_public]);

  const featuredProducts = useMemo(
    () => publicProducts.filter((p) => p.featured && p.status === 'active').slice(0, 16),
    [publicProducts]
  );

  // Story circles with real category cover photos
  const storyItems = useMemo(() => {
    const list: Array<{ id: string; label: string; img: string; count: number }> = [
      {
        id: 'all',
        label: `Todo (${publicProducts.length})`,
        img: '/logo-square.webp',
        count: publicProducts.length,
      },
    ];
    for (const cat of categories) {
      const catProds = publicProducts.filter((p) => p.category_id === cat.id);
      if (catProds.length === 0) continue;
      const cover =
        cat.image_url || (catProds.find((p) => p.featured) || catProds[0]).image_url;
      list.push({
        id: cat.id,
        label: `${cat.name} (${catProds.length})`,
        img: cover,
        count: catProds.length,
      });
    }
    return list;
  }, [categories, publicProducts]);

  // Tarjetas grandes de departamento (estilo Yole Shop)
  const departmentCards = useMemo(() => {
    const kickers: Record<Department, string> = {
      mujer: 'Vestidos · Tops · Conjuntos',
      calzado_mujer: 'Suecas · Tacones · Sandalias',
      hombre: 'Pullovers · Monos · Pantalones',
      calzado_hombre: 'Suecas · Sandalias · Shorpetas',
      relojes_accesorios: 'Casio · Olevs · Carteras',
    };
    return (Object.keys(DEPARTMENT_LABELS) as Department[])
      .map((d) => {
        const prods = publicProducts.filter((p) => p.department === d && p.status === 'active');
        const cover =
          (prods.find((p) => p.featured) || prods[0])?.image_url || '/hero-editorial.webp';
        return {
          id: d,
          label: DEPARTMENT_LABELS[d],
          kicker: kickers[d],
          count: prods.length,
          cover,
        };
      })
      .filter((d) => d.count > 0);
  }, [publicProducts]);

  const filteredProducts = useMemo(() => {
    let list = publicProducts.filter((p) => {
      if (onlyFavorites && !favorites.includes(p.id)) return false;
      if (selectedDept !== 'all' && p.department !== selectedDept) return false;
      if (selectedCategory !== 'all' && p.category_id !== selectedCategory) return false;
      if (selectedSize) {
        const avail = (p.sizes || []).filter((s) => !(p.sold_out_sizes || []).includes(s));
        if (!avail.some((s) => s.toUpperCase() === selectedSize.toUpperCase())) return false;
      }
      if (priceFilter !== 'all') {
        const usd = toUsdPrice(p, settings.usd_to_mn_rate);
        if (priceFilter === 'under20' && usd > 20) return false;
        if (priceFilter === '20to35' && (usd <= 20 || usd > 35)) return false;
        if (priceFilter === 'over35' && usd <= 35) return false;
      }
      if (searchQuery.trim() && !matchesSmartSearch(p, searchQuery)) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      if (a.status === 'sold_out' && b.status !== 'sold_out') return 1;
      if (a.status !== 'sold_out' && b.status === 'sold_out') return -1;

      if (sortBy === 'price_asc') {
        return toUsdPrice(a, settings.usd_to_mn_rate) - toUsdPrice(b, settings.usd_to_mn_rate);
      }
      if (sortBy === 'price_desc') {
        return toUsdPrice(b, settings.usd_to_mn_rate) - toUsdPrice(a, settings.usd_to_mn_rate);
      }
      if (sortBy === 'newest') {
        return (b.created_at || '').localeCompare(a.created_at || '');
      }
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return (a.sort_order || 0) - (b.sort_order || 0);
    });

    return list;
  }, [
    publicProducts,
    onlyFavorites,
    favorites,
    selectedDept,
    selectedCategory,
    selectedSize,
    priceFilter,
    searchQuery,
    sortBy,
    settings.usd_to_mn_rate,
  ]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(30);
  }, [selectedDept, selectedCategory, selectedSize, priceFilter, searchQuery, onlyFavorites]);

  const totalBagItems = cart.reduce((acc, it) => acc + it.quantity, 0);
  const scrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resetAllFilters = () => {
    setSelectedDept('all');
    setSelectedCategory('all');
    setSelectedSize('');
    setPriceFilter('all');
    setSortBy('featured');
    setSearchQuery('');
    setOnlyFavorites(false);
  };

  const hasActiveFilters =
    selectedDept !== 'all' ||
    selectedCategory !== 'all' ||
    Boolean(selectedSize) ||
    priceFilter !== 'all' ||
    Boolean(searchQuery.trim()) ||
    onlyFavorites;

  return (
    <div className="storefront-layout">
      {/* Sticky Header */}
      <header className="site-header">
        <div className="site-header-inner">
          <div className="brand-lockup" onClick={resetAllFilters}>
            <img src="/logo-square.webp" alt={settings.store_name} className="brand-avatar" />
            <div className="brand-title-wrap">
              <div className="brand-wordmark">
                MAPLE <span>STYLE</span>
              </div>
              <div className="brand-script">{settings.store_subtitle || 'Fashion Store'}</div>
            </div>
          </div>

          <div className="header-search">
            <Search
              size={16}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              ref={searchInputRef}
              type="search"
              placeholder="Buscar vestidos, suecas, pullovers, relojes, talla S, vino..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="header-actions">
            <div
              className="currency-toggle header-currency"
              role="group"
              aria-label="Selector de moneda"
            >
              <button
                type="button"
                className={currencyView === 'USD' ? 'active' : ''}
                onClick={() => setCurrencyView('USD')}
              >
                USD
              </button>
              <button
                type="button"
                className={currencyView === 'BOTH' ? 'active' : ''}
                onClick={() => setCurrencyView('BOTH')}
              >
                USD + MN
              </button>
              <button
                type="button"
                className={currencyView === 'MN' ? 'active' : ''}
                onClick={() => setCurrencyView('MN')}
              >
                MN
              </button>
            </div>

            <button
              type="button"
              className="icon-btn hide-mobile"
              onClick={() => setStylistOpen(true)}
              title="Asistente de Estilo"
            >
              <Sparkles size={16} color="var(--maple-400)" />
              <span>Estilista</span>
            </button>

            <button
              type="button"
              className="icon-btn hide-mobile"
              onClick={() => setTrackerOpen(true)}
              title="Rastrear pedido"
            >
              <PackageSearch size={16} />
              <span>Mi Pedido</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setOnlyFavorites((v) => !v);
                scrollToCatalog();
              }}
              style={
                onlyFavorites
                  ? { borderColor: 'var(--maple-500)', background: 'var(--maple-soft)' }
                  : undefined
              }
              title="Ver mis favoritos"
            >
              <Heart
                size={16}
                color={favorites.length ? 'var(--maple-400)' : 'currentColor'}
                fill={onlyFavorites ? 'currentColor' : 'none'}
              />
              {favorites.length > 0 && <span className="badge-counter">{favorites.length}</span>}
            </button>

            <button
              type="button"
              className="icon-btn primary-bag"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag size={16} />
              <span className="hide-mobile">Bolsa</span>
              <span className="badge-counter">{totalBagItems}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Tarjetas grandes de departamento (primero, estilo Yole Shop) */}
      {departmentCards.length > 0 && (
        <section className="section-container" style={{ marginTop: 16 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: 10,
              gap: 10,
            }}
          >
            <strong style={{ fontSize: 14.5, color: 'var(--text-secondary)', fontWeight: 800 }}>
              Desliza las {departmentCards.length} categorías
            </strong>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Ver colección →</span>
          </div>
          <CarouselRail className="dept-rail" label="categorías">
            {departmentCards.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`dept-card ${selectedDept === d.id ? 'active' : ''}`}
                onClick={() => {
                  setOnlyFavorites(false);
                  setSelectedDept(d.id);
                  setSelectedCategory('all');
                  scrollToCatalog();
                }}
              >
                <SmartImage src={d.cover} alt={d.label} loading="lazy" variant="card" />
                <span className="dept-card-shade" />
                <span className="dept-card-body">
                  <span className="dept-card-kicker">{d.kicker}</span>
                  <strong className="dept-card-title">{d.label}</strong>
                  <span className="dept-card-count">{d.count} modelos</span>
                  <span className="dept-card-cta">Ver colección →</span>
                </span>
              </button>
            ))}
          </CarouselRail>
        </section>
      )}

      {/* Visual Story Circles */}
      <section className="section-container">
        <CarouselRail className="stories-rail" label="subcategorías">
          {storyItems.map((st) => {
            const active = selectedCategory === st.id && !onlyFavorites;
            return (
              <button
                key={st.id}
                type="button"
                className={`story-chip ${active ? 'active' : ''}`}
                onClick={() => {
                  setOnlyFavorites(false);
                  setSelectedDept('all');
                  setSelectedCategory(st.id);
                  scrollToCatalog();
                }}
              >
                <div className="story-ring">
                  <div className="story-ring-inner">
                    <SmartImage src={st.img} alt={st.label} loading="lazy" variant="compact" />
                  </div>
                </div>
                <span className="story-label">{st.label}</span>
              </button>
            );
          })}
        </CarouselRail>
      </section>

      {/* Spotlight VIP Horizontal Rail (shown when no narrow search is active) */}
      {!hasActiveFilters && featuredProducts.length > 0 && (
        <section className="section-container">
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontSize: 21,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Flame size={20} color="var(--maple-500)" />
                <span>Lo Más Pedido · Selección VIP</span>
              </h2>
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Desliza para descubrir los favoritos de la semana en {settings.store_name}
              </span>
            </div>
          </div>

          <CarouselRail className="spotlight-rail" label="productos destacados">
            {featuredProducts.map((prod) => (
              <ProductCard
                key={`spot-${prod.id}`}
                product={prod}
                settings={settings}
                currencyView={currencyView}
                isFavorite={favorites.includes(prod.id)}
                onToggleFavorite={toggleFavorite}
                onOpenProduct={setActiveProduct}
                onQuickAdd={(p, sz) => addToCart(p, sz)}
              />
            ))}
          </CarouselRail>
        </section>
      )}

      {/* Main Catalog & Smart Filters */}
      <section className="section-container" ref={catalogRef}>
        <div className="catalog-topbar">
          <div className="catalog-count">
            Mostrando <strong>{filteredProducts.length}</strong> modelos
            {onlyFavorites ? ' en tus favoritos' : ''}
            {selectedSize ? ` · Talla ${selectedSize}` : ''}
          </div>
          <div className="catalog-actions">
            {(hasActiveFilters || sortBy !== 'featured') && <button type="button" className="filter-clear" onClick={resetAllFilters}>Limpiar</button>}
            <button type="button" className={`filter-toggle ${hasActiveFilters || sortBy !== 'featured' ? 'has-filters' : ''}`} aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={() => setFiltersOpen(v => !v)}>
              <SlidersHorizontal size={16} /><span>Filtros</span>{(hasActiveFilters || sortBy !== 'featured') && <span className="filter-indicator" aria-label="Filtros activos" />}
            </button>
          </div>
        </div>
        <div id="catalog-filters" className="filter-toolbar" hidden={!filtersOpen}>
          {/* Row 1: Departments + Sort */}
          <div className="filter-row">
            <div className="pill-scroll">
              <button
                type="button"
                className={`filter-pill ${selectedDept === 'all' && !onlyFavorites ? 'active' : ''}`}
                onClick={() => {
                  setOnlyFavorites(false);
                  setSelectedDept('all');
                  setSelectedCategory('all');
                }}
              >
                Todo ({publicProducts.length})
              </button>
              {(Object.keys(DEPARTMENT_LABELS) as Department[]).map((dept) => {
                const count = publicProducts.filter((p) => p.department === dept).length;
                if (count === 0) return null;
                return (
                  <button
                    key={dept}
                    type="button"
                    className={`filter-pill ${selectedDept === dept ? 'active' : ''}`}
                    onClick={() => {
                      setOnlyFavorites(false);
                      setSelectedDept(dept);
                      setSelectedCategory('all');
                    }}
                  >
                    {DEPARTMENT_LABELS[dept]} ({count})
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={14} color="var(--maple-400)" />
              <select
                className="admin-select"
                style={{ width: 'auto', padding: '6px 12px', fontSize: 12.5 }}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
              >
                <option value="featured">Destacados primero</option>
                <option value="price_asc">Precio: menor a mayor</option>
                <option value="price_desc">Precio: mayor a menor</option>
                <option value="newest">Más recientes</option>
              </select>
            </div>
          </div>

          {/* Row 2: Subcategories for selected Dept */}
          {selectedDept !== 'all' && (
            <div className="pill-scroll">
              <button
                type="button"
                className={`filter-pill ${selectedCategory === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('all')}
              >
                Todas en {DEPARTMENT_LABELS[selectedDept]}
              </button>
              {categories
                .filter((c) => c.department === selectedDept)
                .map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`filter-pill ${selectedCategory === cat.id ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(cat.id)}
                  >
                    {cat.name}
                  </button>
                ))}
            </div>
          )}

          {/* Row 3: "¿Qué hay en mi talla?" + Price Filters */}
          <div className="filter-row">
            <div className="pill-scroll" style={{ alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginRight: 4 }}>
                Talla:
              </span>
              {ALL_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`size-pill ${selectedSize === sz ? 'active' : ''}`}
                  onClick={() => setSelectedSize((prev) => (prev === sz ? '' : sz))}
                >
                  {sz}
                </button>
              ))}
            </div>

            <div className="pill-scroll">
              <button
                type="button"
                className={`filter-pill ${priceFilter === 'under20' ? 'active' : ''}`}
                onClick={() => setPriceFilter((p) => (p === 'under20' ? 'all' : 'under20'))}
              >
                Hasta $20
              </button>
              <button
                type="button"
                className={`filter-pill ${priceFilter === '20to35' ? 'active' : ''}`}
                onClick={() => setPriceFilter((p) => (p === '20to35' ? 'all' : '20to35'))}
              >
                $21 – $35
              </button>
              <button
                type="button"
                className={`filter-pill ${priceFilter === 'over35' ? 'active' : ''}`}
                onClick={() => setPriceFilter((p) => (p === 'over35' ? 'all' : 'over35'))}
              >
                $36+ VIP
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="filter-pill"
                  style={{ borderColor: '#ef4444', color: '#fca5a5' }}
                  onClick={resetAllFilters}
                >
                  <X size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />Limpiar filtros
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>
            Cargando colección de MAPLE STYLE...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '56px 20px',
              background: 'var(--bg-elevated)',
              borderRadius: 20,
              border: '1px solid var(--border-subtle)',
            }}
          >
            <p style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px' }}>
              No encontramos artículos con esos filtros
            </p>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '0 0 16px' }}>
              Prueba limpiando los filtros o escríbenos por WhatsApp para buscar tu talla.
            </p>
            <button type="button" className="btn-maple" onClick={resetAllFilters}>
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <>
            <div className="product-grid">
              {filteredProducts.slice(0, visibleCount).map((prod) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  settings={settings}
                  currencyView={currencyView}
                  isFavorite={favorites.includes(prod.id)}
                  onToggleFavorite={toggleFavorite}
                  onOpenProduct={setActiveProduct}
                  onQuickAdd={(p, sz) => addToCart(p, sz)}
                />
              ))}
            </div>

            {visibleCount < filteredProducts.length && (
              <div style={{ textAlign: 'center', marginTop: 28 }}>
                <button
                  type="button"
                  className="btn-outline-glow"
                  onClick={() => setVisibleCount((c) => c + 36)}
                >
                  <span>
                    Ver más modelos ({filteredProducts.length - visibleCount} restantes)
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <div style={{ height: 48, flexShrink: 0 }} aria-hidden="true" />
      {/* Footer */}
      <footer
        style={{
          marginTop: 'auto',
          borderTop: '1px solid var(--border-subtle)',
          background: '#050508',
          padding: '34px 16px',
        }}
      >
        <div
          style={{
            maxWidth: 1400,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src="/logo-square.webp"
              alt={settings.store_name}
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                border: '1.5px solid var(--maple-500)',
              }}
            />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
                <MapleIcon size={17} color="var(--maple-500)" />
                {settings.store_name} | {settings.store_subtitle}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {settings.slogan}
              </div>
              <div className="footer-studio-credit">
                <span>Tienda online hecha por</span>
                <a
                  href="https://studiolexair.ddns.net/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-studio-link"
                >
                  Studio Lexair
                </a>
                <span className="footer-studio-dot">·</span>
                <span className="footer-studio-place">Cuba</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12.5, color: 'var(--text-muted)' }}>
            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
            >
              Seguir pedido
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Navegación móvil">
        <button
          type="button"
          className={`mobile-nav-btn ${!onlyFavorites && !cartOpen ? 'active' : ''}`}
          onClick={() => {
            resetAllFilters();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <Home size={19} />
          <span>Inicio</span>
        </button>

        <button
          type="button"
          className="mobile-nav-btn"
          onClick={() => setStylistOpen(true)}
        >
          <Sparkles size={19} />
          <span>Estilista</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${onlyFavorites ? 'active' : ''}`}
          onClick={() => {
            setOnlyFavorites((v) => !v);
            scrollToCatalog();
          }}
        >
          <Heart size={19} />
          <span>Favoritos</span>
        </button>

        <button
          type="button"
          className="mobile-nav-btn"
          onClick={() => setTrackerOpen(true)}
        >
          <PackageSearch size={19} />
          <span>Pedido</span>
        </button>

        <button
          type="button"
          className="mobile-nav-btn"
          style={{ color: 'var(--maple-400)' }}
          onClick={() => setCartOpen(true)}
        >
          <ShoppingBag size={19} />
          <span>Bolsa ({totalBagItems})</span>
        </button>
      </nav>

      {/* Modals & Drawers */}
      {activeProduct && (
        <ProductModal
          product={activeProduct}
          settings={settings}
          currencyView={currencyView}
          isFavorite={favorites.includes(activeProduct.id)}
          onToggleFavorite={toggleFavorite}
          onAddToCart={(prod, sz, col) => addToCart(prod, sz, col)}
          onClose={() => setActiveProduct(null)}
        />
      )}

      {cartOpen && (
        <CartDrawer
          items={cart}
          settings={settings}
          onUpdateQty={updateCartQty}
          onRemoveItem={removeCartItem}
          onClearCart={() => setCart([])}
          onClose={() => setCartOpen(false)}
          onOrderCreated={(code) => {
            setLastOrderCode(code);
            setCartOpen(false);
            showToast(`Pedido ${code} registrado y listo en WhatsApp`);
          }}
        />
      )}

      {trackerOpen && (
        <OrderTrackerModal
          initialCode={lastOrderCode}
          onClose={() => setTrackerOpen(false)}
        />
      )}

      {stylistOpen && (
        <StylistModal
          products={publicProducts}
          settings={settings}
          onSelectProduct={setActiveProduct}
          onClose={() => setStylistOpen(false)}
        />
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
};
