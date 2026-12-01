import React, { useCallback, useEffect, useState } from 'react';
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

export const App: React.FC = () => {
  const [route, setRoute] = useState<'store' | 'admin'>(() =>
    window.location.pathname.toLowerCase().startsWith('/admin') ? 'admin' : 'store'
  );

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [presets, setPresets] = useState<PricePreset[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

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
    const [settingsRes, catsRes, presetsRes, prodsRes] = await Promise.all([
      supabase.from('store_settings').select('*').eq('id', 'default').maybeSingle(),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('price_presets').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('products')
        .select('*')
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
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAllData();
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
    <StorefrontView
      settings={settings}
      categories={categories}
      products={products}
      loading={loading}
      onNavigateAdmin={() => navigate('/admin')}
    />
  );
};

export default App;
