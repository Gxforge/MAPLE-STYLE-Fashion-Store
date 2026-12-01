import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_STORE_SETTINGS,
  type Category,
  type PricePreset,
  type Product,
  type StoreSettings,
} from './types';
import { supabase } from './lib/supabase';
import { StorefrontView } from './components/StorefrontView';
import { AdminPanel } from './components/AdminPanel';
import { trackStoreEvent } from './lib/analytics';

const CACHE_KEY = 'maple_public_catalog_v1';
function readPublicCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { return null; }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<'store' | 'admin'>(() =>
    window.location.pathname.toLowerCase().startsWith('/admin') ? 'admin' : 'store'
  );

  const [cached] = useState(() => window.location.pathname.toLowerCase().startsWith('/admin') ? null : readPublicCache());
  const [offline, setOffline] = useState(!navigator.onLine);
  const [settings, setSettings] = useState<StoreSettings>(() => cached?.settings ? { ...DEFAULT_STORE_SETTINGS, ...cached.settings } : DEFAULT_STORE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(() => cached?.categories || []);
  const [presets, setPresets] = useState<PricePreset[]>([]);
  const [products, setProducts] = useState<Product[]>(() => cached?.products || []);
  const [loading, setLoading] = useState(!cached);
  const lastTrackedRoute = useRef<'store' | 'admin' | null>(null);
  useEffect(() => {
    if (route === 'store' && lastTrackedRoute.current !== 'store') void trackStoreEvent('page_view');
    lastTrackedRoute.current = route;
  }, [route]);

  const navigate = (path: '/' | '/admin') => {
    window.history.pushState({}, '', path);
    setRoute(path === '/admin' ? 'admin' : 'store');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  useEffect(() => {
    const onPop = () => {
      setRoute(window.location.pathname.toLowerCase().startsWith('/admin') ? 'admin' : 'store');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const fetchAllData = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const adminRequest = window.location.pathname.toLowerCase().startsWith('/admin') && !!session;
    const [settingsRes, catsRes, presetsRes, prodsRes] = await Promise.all([
      supabase.from('store_settings').select('*').eq('id', 'default').maybeSingle(),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      adminRequest ? supabase.from('price_presets').select('*').order('sort_order', { ascending: true }) : Promise.resolve({ data: null }),
      adminRequest ? supabase.rpc('get_admin_products') : supabase
        .from('products')
        .select('id,sku,title,brand,department,category_id,price_preset_id,currency,price,compare_at_price,sizes,sold_out_sizes,colors,fit_note,description,image_url,image_path,extra_images,status,featured,is_new,badge_text,sort_order,created_at,updated_at')
        .order('sort_order', { ascending: true })
        .limit(1000),
    ]);

    if (settingsRes.data) {
      setSettings({ ...DEFAULT_STORE_SETTINGS, ...(settingsRes.data as StoreSettings) });
    }
    if (catsRes.data) {
      setCategories(catsRes.data as Category[]);
    }
    if (presetsRes.data) {
      setPresets(presetsRes.data as PricePreset[]);
    }
    if (prodsRes.data) {
      setProducts(prodsRes.data as Product[]);
    }
    // Only the publicly visible storefront snapshot is retained; no orders,
    // admin credentials, internal costs or hidden products are stored here.
    if (window.location.pathname === '/' && settingsRes.data && catsRes.data && prodsRes.data) {
      const { partner_catalog_url, partner_catalog_label, show_partner_banner, default_markup_usd, ...publicSettings } = settingsRes.data as StoreSettings;
      void partner_catalog_url; void partner_catalog_label; void show_partner_banner; void default_markup_usd;
      const publicProducts = (prodsRes.data as Product[]).filter(p => p.status !== 'hidden').map(({ cost_price, ...product }) => { void cost_price; return product; });
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ settings: publicSettings, categories: catsRes.data, products: publicProducts })); } catch { /* storage may be unavailable */ }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  useEffect(() => {
    const online = () => { setOffline(false); fetchAllData(); };
    const offlineHandler = () => setOffline(true);
    window.addEventListener('online', online);
    window.addEventListener('offline', offlineHandler);
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offlineHandler); };
  }, [fetchAllData]);

  if (route === 'admin') {
    return (
      <AdminPanel
        settings={settings}
        categories={categories}
        presets={presets}
        products={products}
        onRefreshAll={fetchAllData}
        onBackToStore={() => navigate('/')}
      />
    );
  }

  return (
    <>
    {offline && <div className="offline-notice" role="status">Sin conexión: estás viendo el catálogo guardado. Los precios y la disponibilidad pueden haber cambiado. Para hacer pedidos necesitas internet.</div>}
    <StorefrontView
      settings={settings}
      categories={categories}
      products={products}
      loading={loading}
    />
    </>
  );
};

export default App;
