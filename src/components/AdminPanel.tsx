import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Camera,
  Check,
  Database,
  DollarSign,
  HardDrive,
  Edit3,
  Eye,
  EyeOff,
  FolderKanban,
  ImagePlus,
  Layers,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type {
  Category,
  Department,
  OrderRecord,
  OrderStatus,
  PricePreset,
  Product,
  ProductStatus,
  StoreSettings,
} from '../types';
import { DEPARTMENT_LABELS } from '../types';
import {
  loginAdminWithUsernameOrEmail,
  optimizeImageToWebP,
  supabase,
  uploadProductImage,
} from '../lib/supabase';
import { cleanWhatsAppPhone, formatMn, formatUsd } from '../lib/formatters';
import { SmartImage } from './SmartImage';

interface AdminPanelProps {
  settings: StoreSettings;
  categories: Category[];
  presets: PricePreset[];
  products: Product[];
  onRefreshAll: () => Promise<void>;
  onBackToStore: () => void;
}

type AdminTab = 'dashboard' | 'products' | 'presets' | 'orders' | 'categories' | 'settings';

const COMMON_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '32', '36', '37', '38', '39', '40', '41', '42', '43', 'Única'];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  settings,
  categories,
  presets,
  products,
  onRefreshAll,
  onBackToStore,
}) => {
  const [sessionChecked, setSessionChecked] = useState(false);
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [adminUsername, setAdminUsername] = useState('Admin');

  // Login form
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Active tab & toast
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Estado de base de datos y almacenamiento (pestaña Panel)
  const [dashStats, setDashStats] = useState<{
    ordersCount: number;
    ordersNew: number;
    storageFiles: number;
    storageBytes: number;
    latencyMs: number;
    checkedAt: string;
  } | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Products state
  const [prodSearch, setProdSearch] = useState('');
  const [prodDeptFilter, setProdDeptFilter] = useState<'all' | Department>('all');
  const [prodCatFilter, setProdCatFilter] = useState<string>('all');
  const [prodStatusFilter, setProdStatusFilter] = useState<'all' | ProductStatus>('all');
  const [inlinePrices, setInlinePrices] = useState<Record<string, string>>({});
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Bulk photo upload modal
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [bulkCatId, setBulkCatId] = useState<string>(categories[0]?.id || 'vestidos-largos');
  const [bulkPresetId, setBulkPresetId] = useState<string>(presets[0]?.id || '');
  const [bulkSizes, setBulkSizes] = useState<string>('S, M');
  const [bulkBrand, setBulkBrand] = useState<string>('SHEIN');
  const [bulkUploading, setBulkUploading] = useState(false);

  // Presets editing state
  const [presetEdits, setPresetEdits] = useState<
    Record<string, { cost_price: string; price: string; name: string }>
  >({});
  const [newPresetModal, setNewPresetModal] = useState(false);
  const [newPresetForm, setNewPresetForm] = useState({
    name: '',
    department: 'mujer' as Department,
    cost_price: '20',
    price: '22',
  });
  const [globalDeltaUsd, setGlobalDeltaUsd] = useState('0');
  const [globalDeltaDept, setGlobalDeltaDept] = useState<'all' | Department>('all');

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Category form
  const [newCatForm, setNewCatForm] = useState({
    id: '',
    name: '',
    department: 'mujer' as Department,
    sort_order: 180,
    file: null as File | null,
    preview: '',
  });

  // Sube una foto de portada de categoría al bucket y devuelve la URL pública
  const uploadCategoryImage = async (file: File, catId: string): Promise<string> => {
    const blob = await optimizeImageToWebP(file, 900, 0.85);
    const path = `categories/${catId}-${Date.now()}.webp`;
    const { error } = await supabase.storage.from('maple-products').upload(path, blob, {
      contentType: 'image/webp',
      upsert: true,
    });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from('maple-products').getPublicUrl(path);
    return data.publicUrl;
  };

  // Settings form
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(settings);
  const [newPassword, setNewPassword] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  // Verify existing admin session on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        const { data: adm } = await supabase
          .from('admin_users')
          .select('username')
          .eq('user_id', data.session.user.id)
          .maybeSingle();
        if (mounted && adm) {
          setIsAdminAuth(true);
          setAdminUsername(adm.username || 'Admin');
        }
      }
      if (mounted) setSessionChecked(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const loadOrders = async () => {
    setOrdersLoading(true);
    const { data } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);
    setOrders((data as OrderRecord[]) || []);
    setOrdersLoading(false);
  };

  useEffect(() => {
    if (isAdminAuth && activeTab === 'orders') {
      loadOrders();
    }
  }, [isAdminAuth, activeTab]);

  // Vitalidad: conteos de BD + uso del bucket + latencia de conexión
  const loadDashboard = async () => {
    setDashLoading(true);
    const t0 = performance.now();
    try {
      const [ordersRes, productsCountRes, rootList, catalogList, uploadsList] = await Promise.all([
        supabase.from('orders').select('status', { count: 'exact' }),
        supabase
          .from('products')
          .select('id', { count: 'exact', head: true }),
        supabase.storage.from('maple-products').list('', { limit: 1000 }),
        supabase.storage.from('maple-products').list('catalog', { limit: 1000 }),
        supabase.storage.from('maple-products').list('uploads', { limit: 1000 }),
      ]);
      const latencyMs = Math.max(1, Math.round(performance.now() - t0));

      let storageFiles = 0;
      let storageBytes = 0;
      for (const list of [rootList.data, catalogList.data, uploadsList.data]) {
        (list || []).forEach((f) => {
          const meta = f.metadata as { size?: number } | null;
          if (f.id && meta?.size) {
            storageFiles += 1;
            storageBytes += meta.size;
          }
        });
      }

      const rows = (ordersRes.data || []) as Array<{ status: string }>;
      setDashStats({
        ordersCount: ordersRes.count ?? rows.length,
        ordersNew: rows.filter((o) => o.status === 'nuevo').length,
        storageFiles,
        storageBytes,
        latencyMs,
        checkedAt: new Date().toLocaleTimeString('es-CU'),
      });
      if (productsCountRes.error) console.warn(productsCountRes.error);
    } finally {
      setDashLoading(false);
    }
  };

  useEffect(() => {
    if (isAdminAuth && activeTab === 'dashboard') {
      loadDashboard();
    }
  }, [isAdminAuth, activeTab]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await loginAdminWithUsernameOrEmail(loginUser, loginPass);
      setAdminUsername(res.admin.username || 'Admin');
      setIsAdminAuth(true);
      await onRefreshAll();
      notify(`Sesión iniciada · ${res.admin.username || 'Admin'}`);
    } catch (err: any) {
      setLoginError(err?.message || 'Error al iniciar sesión');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsAdminAuth(false);
    setLoginPass('');
  };

  // Generate next SKU automatically
  const nextSku = useMemo(() => {
    let maxNum = 0;
    for (const p of products) {
      const m = p.sku.match(/(\d+)/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
    return `MAP-${String(maxNum + 1).padStart(3, '0')}`;
  }, [products]);

  const filteredAdminProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (prodDeptFilter !== 'all' && p.department !== prodDeptFilter) return false;
      if (prodCatFilter !== 'all' && p.category_id !== prodCatFilter) return false;
      if (prodStatusFilter !== 'all' && p.status !== prodStatusFilter) return false;
      if (q) {
        const hay = `${p.sku} ${p.title} ${p.brand} ${p.category_id} ${(p.sizes || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, prodSearch, prodDeptFilter, prodCatFilter, prodStatusFilter]);

  // Save inline price quickly
  const saveInlinePrice = async (prod: Product) => {
    const raw = inlinePrices[prod.id];
    if (raw === undefined) return;
    const val = Number(raw);
    if (!Number.isFinite(val) || val <= 0) {
      notify('Ingresa un precio válido mayor a 0');
      return;
    }
    const { error } = await supabase
      .from('products')
      .update({ price: val })
      .eq('id', prod.id);
    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }
    await onRefreshAll();
    notify(`Precio de ${prod.sku} actualizado a $${val} USD`);
  };

  const toggleProductStatus = async (prod: Product, nextStatus: ProductStatus) => {
    const { error } = await supabase
      .from('products')
      .update({ status: nextStatus })
      .eq('id', prod.id);
    if (!error) {
      await onRefreshAll();
      notify(`${prod.sku} marcado como ${nextStatus}`);
    }
  };

  const toggleProductFeatured = async (prod: Product) => {
    const { error } = await supabase
      .from('products')
      .update({ featured: !prod.featured })
      .eq('id', prod.id);
    if (!error) {
      await onRefreshAll();
      notify(prod.featured ? 'Quitado de destacados' : 'Destacado en portada');
    }
  };

  const deleteProduct = async (prod: Product) => {
    if (!window.confirm(`¿Seguro que deseas eliminar "${prod.title}" (${prod.sku})?`)) return;
    const { error } = await supabase.from('products').delete().eq('id', prod.id);
    if (!error) {
      await onRefreshAll();
      notify(`Producto ${prod.sku} eliminado`);
    }
  };

  const openCreateProductModal = () => {
    const defaultCat = categories[0];
    const defaultPreset = presets[0];
    setIsCreatingProduct(true);
    setEditingProduct({
      sku: nextSku,
      title: '',
      brand: 'SHEIN',
      department: defaultCat?.department || 'mujer',
      category_id: defaultCat?.id || 'vestidos-largos',
      price_preset_id: defaultPreset?.id || null,
      currency: 'USD',
      cost_price: defaultPreset?.cost_price ?? 25,
      price: defaultPreset?.price ?? 27,
      compare_at_price: null,
      sizes: ['S', 'M'],
      sold_out_sizes: [],
      colors: [],
      fit_note: '',
      description: '',
      image_url: '',
      image_path: '',
      extra_images: [],
      status: 'active',
      featured: false,
      is_new: true,
      badge_text: 'NUEVO',
      sort_order: (products.length + 1) * 10,
    });
  };

  const handleSaveProductModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (!editingProduct.title?.trim()) {
      notify('Escribe el nombre del producto');
      return;
    }
    if (!editingProduct.image_url?.trim()) {
      notify('Sube una foto del producto primero');
      return;
    }

    const payload = {
      sku: (editingProduct.sku || nextSku).trim().toUpperCase(),
      title: editingProduct.title.trim(),
      brand: (editingProduct.brand || 'SHEIN').trim(),
      department: editingProduct.department || 'mujer',
      category_id: editingProduct.category_id || categories[0]?.id,
      price_preset_id: editingProduct.price_preset_id || null,
      currency: editingProduct.currency || 'USD',
      cost_price:
        editingProduct.cost_price !== undefined && editingProduct.cost_price !== null
          ? Number(editingProduct.cost_price)
          : null,
      price: Number(editingProduct.price || 0),
      compare_at_price: editingProduct.compare_at_price
        ? Number(editingProduct.compare_at_price)
        : null,
      sizes: editingProduct.sizes || [],
      sold_out_sizes: editingProduct.sold_out_sizes || [],
      colors: editingProduct.colors || [],
      fit_note: editingProduct.fit_note || '',
      description: editingProduct.description || '',
      image_url: editingProduct.image_url,
      image_path: editingProduct.image_path || '',
      extra_images: editingProduct.extra_images || [],
      status: editingProduct.status || 'active',
      featured: Boolean(editingProduct.featured),
      is_new: Boolean(editingProduct.is_new),
      badge_text: editingProduct.badge_text || '',
      sort_order: Number(editingProduct.sort_order || 100),
    };

    if (isCreatingProduct) {
      const { error } = await supabase.from('products').insert(payload);
      if (error) {
        notify(`Error al crear: ${error.message}`);
        return;
      }
      notify(`Producto ${payload.sku} creado exitosamente`);
    } else if (editingProduct.id) {
      const { error } = await supabase
        .from('products')
        .update(payload)
        .eq('id', editingProduct.id);
      if (error) {
        notify(`Error al guardar: ${error.message}`);
        return;
      }
      notify(`Producto ${payload.sku} actualizado`);
    }

    setEditingProduct(null);
    await onRefreshAll();
  };

  // Bulk Upload Handler
  const handleBulkUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkFiles.length) {
      notify('Selecciona al menos una foto');
      return;
    }
    setBulkUploading(true);
    try {
      const cat = categories.find((c) => c.id === bulkCatId) || categories[0];
      const preset = presets.find((pr) => pr.id === bulkPresetId);
      const parsedSizes = bulkSizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      let maxNum = 0;
      for (const p of products) {
        const m = p.sku.match(/(\d+)/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      }

      const newRows = [];
      for (let i = 0; i < bulkFiles.length; i++) {
        const f = bulkFiles[i];
        const sku = `MAP-${String(maxNum + i + 1).padStart(3, '0')}`;
        const uploaded = await uploadProductImage(f, sku);
        newRows.push({
          sku,
          title: `${cat.name} Modelo ${maxNum + i + 1}`,
          brand: bulkBrand || 'SHEIN',
          department: cat.department,
          category_id: cat.id,
          price_preset_id: preset?.id || null,
          currency: 'USD',
          cost_price: preset?.cost_price ?? 20,
          price: preset?.price ?? 22,
          sizes: parsedSizes.length ? parsedSizes : ['S', 'M'],
          sold_out_sizes: [],
          colors: [],
          fit_note: '',
          description: '',
          image_url: uploaded.publicUrl,
          image_path: uploaded.storagePath,
          extra_images: [],
          status: 'active',
          featured: false,
          is_new: true,
          badge_text: 'NUEVO',
          sort_order: (products.length + i + 1) * 10,
        });
      }

      const { error } = await supabase.from('products').insert(newRows);
      if (error) throw error;

      setBulkModalOpen(false);
      setBulkFiles([]);
      await onRefreshAll();
      notify(`${newRows.length} productos subidos y publicados`);
    } catch (err: any) {
      notify(`Error en subida masiva: ${err?.message || 'Error'}`);
    } finally {
      setBulkUploading(false);
    }
  };

  // Preset Save & Apply to All Products in Preset
  const savePresetAndSyncProducts = async (preset: PricePreset, syncProducts: boolean) => {
    const edit = presetEdits[preset.id];
    const nextCost = edit?.cost_price !== undefined ? Number(edit.cost_price) : preset.cost_price;
    const nextPrice = edit?.price !== undefined ? Number(edit.price) : preset.price;
    const nextName = edit?.name !== undefined ? edit.name.trim() : preset.name;

    const { error } = await supabase
      .from('price_presets')
      .update({
        name: nextName || preset.name,
        cost_price: nextCost,
        price: nextPrice,
      })
      .eq('id', preset.id);

    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }

    if (syncProducts) {
      await supabase
        .from('products')
        .update({ cost_price: nextCost, price: nextPrice })
        .eq('price_preset_id', preset.id);
    }

    await onRefreshAll();
    notify(
      syncProducts
        ? `Tarifa "${nextName}" ($${nextPrice} USD) aplicada a todos sus productos`
        : `Tarifa "${nextName}" guardada`
    );
  };

  const handleGlobalDeltaApply = async () => {
    const delta = Number(globalDeltaUsd);
    if (!Number.isFinite(delta) || delta === 0) {
      notify('Ingresa un ajuste distinto de 0 (ej: 2 o -1)');
      return;
    }
    const targetList =
      globalDeltaDept === 'all'
        ? products
        : products.filter((p) => p.department === globalDeltaDept);

    if (
      !window.confirm(
        `¿Aplicar ${delta > 0 ? `+${delta}` : delta} USD a ${targetList.length} productos?`
      )
    ) {
      return;
    }

    for (const p of targetList) {
      const updatedPrice = Math.max(1, Math.round((Number(p.price) + delta) * 100) / 100);
      await supabase.from('products').update({ price: updatedPrice }).eq('id', p.id);
    }
    await onRefreshAll();
    notify(`Precios actualizados en ${targetList.length} productos`);
  };

  // Save Store Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase
      .from('store_settings')
      .update({
        store_name: settingsForm.store_name,
        store_subtitle: settingsForm.store_subtitle,
        slogan: settingsForm.slogan,
        welcome_banner: settingsForm.welcome_banner,
        announcement_bar: settingsForm.announcement_bar,
        hero_badge: settingsForm.hero_badge,
        hero_title: settingsForm.hero_title,
        hero_subtitle: settingsForm.hero_subtitle,
        whatsapp_number: settingsForm.whatsapp_number,
        schedule_text: settingsForm.schedule_text,
        open_hour: Number(settingsForm.open_hour),
        close_hour: Number(settingsForm.close_hour),
        delivery_info: settingsForm.delivery_info,
        payment_info: settingsForm.payment_info,
        usd_to_mn_rate: Number(settingsForm.usd_to_mn_rate),
        default_markup_usd: Number(settingsForm.default_markup_usd),
        partner_catalog_label: settingsForm.partner_catalog_label,
        partner_catalog_url: settingsForm.partner_catalog_url,
        show_partner_banner: Boolean(settingsForm.show_partner_banner),
        show_sold_out_public: Boolean(settingsForm.show_sold_out_public),
      })
      .eq('id', 'default');

    if (error) {
      notify(`Error al guardar configuración: ${error.message}`);
      return;
    }

    if (newPassword.trim()) {
      if (newPassword.trim().length < 6) {
        notify('La nueva contraseña debe tener al menos 6 caracteres');
        return;
      }
      const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword.trim() });
      if (pwErr) {
        notify(`Error al cambiar contraseña: ${pwErr.message}`);
        return;
      }
      setNewPassword('');
    }

    await onRefreshAll();
    notify('Configuración de MAPLE STYLE guardada en vivo');
  };

  if (!sessionChecked) {
    return (
      <div className="admin-shell" style={{ display: 'grid', placeItems: 'center' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Verificando acceso a MAPLE STYLE Admin...</p>
      </div>
    );
  }

  // LOGIN SCREEN
  if (!isAdminAuth) {
    return (
      <div
        className="admin-shell"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          background:
            'radial-gradient(circle at 50% 15%, rgba(255,106,0,0.22), transparent 55%), #07070a',
        }}
      >
        <div
          className="admin-card"
          style={{
            width: '100%',
            maxWidth: 420,
            padding: '32px 26px',
            border: '1px solid var(--maple-border)',
            boxShadow: '0 24px 70px rgba(0,0,0,0.75)',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <img
              src="/logo-square.webp"
              alt="MAPLE STYLE"
              style={{
                width: 82,
                height: 82,
                borderRadius: '50%',
                border: '2px solid var(--maple-500)',
                boxShadow: '0 0 26px rgba(255,106,0,0.45)',
                marginBottom: 12,
              }}
            />
            <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 900 }}>
              MAPLE <span style={{ color: 'var(--maple-500)' }}>STYLE</span>
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Panel Administrativo Oficial · Control Total
            </p>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                Usuario Administrador
              </label>
              <input
                className="admin-input"
                style={{ marginTop: 5 }}
                placeholder="Tu usuario de administración"
                autoComplete="username"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                Contraseña
              </label>
              <div style={{ position: 'relative', marginTop: 5 }}>
                <input
                  type={showPass ? 'text' : 'password'}
                  className="admin-input"
                  style={{ paddingRight: 42 }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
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
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {loginError && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid rgba(239,68,68,0.4)',
                  color: '#fca5a5',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="btn-maple"
              style={{ width: '100%', marginTop: 4 }}
            >
              <span>{loginLoading ? 'Entrando...' : 'Acceder al Panel Admin'}</span>
            </button>

            <button
              type="button"
              onClick={onBackToStore}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: 13,
                cursor: 'pointer',
                marginTop: 4,
              }}
            >
              ← Volver a la tienda pública
            </button>
          </form>

          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 16 }}>
            Desarrollado por{' '}
            <a
              href="https://studiolexair.ddns.net/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--maple-400)', fontWeight: 700, textDecoration: 'none' }}
            >
              Studio Lexair
            </a>{' '}
            · Cuba
          </div>
        </div>
      </div>
    );
  }

  // AUTHENTICATED ADMIN DASHBOARD
  const activeCount = products.filter((p) => p.status === 'active').length;
  const soldOutCount = products.filter((p) => p.status === 'sold_out').length;
  const featuredCount = products.filter((p) => p.featured).length;

  return (
    <div className="admin-shell">
      {/* Top Bar */}
      <header className="admin-topbar">
        <div
          style={{
            maxWidth: 1400,
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src="/logo-square.webp"
              alt="Logo"
              style={{ width: 40, height: 40, borderRadius: '50%', border: '1.5px solid var(--maple-500)' }}
            />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 16 }}>
                MAPLE <span style={{ color: 'var(--maple-500)' }}>STYLE</span> · Admin
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                Sesión activa: <strong>{adminUsername}</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" className="icon-btn" onClick={onBackToStore}>
              <ArrowLeft size={15} />
              <span>Ver Tienda</span>
            </button>
            <button type="button" className="icon-btn" onClick={onRefreshAll} title="Recargar datos">
              <RefreshCw size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={handleLogout}
              style={{ color: '#fca5a5' }}
            >
              <LogOut size={15} />
              <span className="hide-mobile">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div style={{ maxWidth: 1400, margin: '0 auto', padding: '18px 16px 48px' }}>
        <div className="pill-scroll no-scrollbar" style={{ marginBottom: 20 }}>
          <button
            type="button"
            className={`filter-pill ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
            style={{ padding: '9px 16px', fontSize: 13.5 }}
          >
            <Activity size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            Panel
          </button>

          <button
            type="button"
            className={`filter-pill ${activeTab === 'products' ? 'active' : ''}`}
            onClick={() => setActiveTab('products')}
            style={{ padding: '9px 16px', fontSize: 13.5 }}
          >
            <Package size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            Productos ({products.length})
          </button>

          <button
            type="button"
            className={`filter-pill ${activeTab === 'presets' ? 'active' : ''}`}
            onClick={() => setActiveTab('presets')}
            style={{ padding: '9px 16px', fontSize: 13.5 }}
          >
            <DollarSign size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            Tarifas & Precios ({presets.length})
          </button>

          <button
            type="button"
            className={`filter-pill ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab('orders')}
            style={{ padding: '9px 16px', fontSize: 13.5 }}
          >
            <ShoppingBag size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            Pedidos a Domicilio
          </button>

          <button
            type="button"
            className={`filter-pill ${activeTab === 'categories' ? 'active' : ''}`}
            onClick={() => setActiveTab('categories')}
            style={{ padding: '9px 16px', fontSize: 13.5 }}
          >
            <FolderKanban size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            Categorías ({categories.length})
          </button>

          <button
            type="button"
            className={`filter-pill ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
            style={{ padding: '9px 16px', fontSize: 13.5 }}
          >
            <Settings size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            Ajustes de Tienda
          </button>
        </div>

        {/* ==================== TAB 0: PANEL / ESTADO ==================== */}
        {activeTab === 'dashboard' && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div
              className="admin-card"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
            >
              <div>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Activity size={19} color="var(--maple-500)" />
                  Estado de la Tienda · Base de datos y Almacenamiento
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                  Vitalidad en vivo de Supabase (PostgreSQL + Storage). Última revisión:{' '}
                  {dashStats ? dashStats.checkedAt : '—'}
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={loadDashboard} disabled={dashLoading}>
                <RefreshCw size={15} className={dashLoading ? 'spinning' : ''} />
                <span>{dashLoading ? 'Actualizando…' : 'Actualizar'}</span>
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                gap: 14,
              }}
            >
              <div className="admin-card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--maple-400)', fontWeight: 800, fontSize: 13 }}>
                  <Package size={16} /> Productos
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, marginTop: 8 }}>
                  {products.length}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.7 }}>
                  {products.filter((p) => p.status === 'active').length} activos ·{' '}
                  {products.filter((p) => p.status === 'sold_out').length} agotados ·{' '}
                  {products.filter((p) => p.status === 'hidden').length} ocultos
                  <br />
                  {products.filter((p) => p.featured).length} destacados en portada
                </div>
              </div>

              <div className="admin-card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--maple-400)', fontWeight: 800, fontSize: 13 }}>
                  <FolderKanban size={16} /> Catálogo
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, marginTop: 8 }}>
                  {categories.length}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.7 }}>
                  categorías en 5 departamentos
                  <br />
                  {presets.length} tarifas de precios guardadas
                </div>
              </div>

              <div className="admin-card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--maple-400)', fontWeight: 800, fontSize: 13 }}>
                  <ShoppingBag size={16} /> Pedidos
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, marginTop: 8 }}>
                  {dashStats ? dashStats.ordersCount : '—'}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.7 }}>
                  {dashStats ? `${dashStats.ordersNew} nuevos por confirmar` : 'Cargando…'}
                  <br />
                  entrega exclusivamente a domicilio
                </div>
              </div>

              <div className="admin-card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--maple-400)', fontWeight: 800, fontSize: 13 }}>
                  <HardDrive size={16} /> Almacenamiento
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, marginTop: 8 }}>
                  {dashStats ? `${(dashStats.storageBytes / (1024 * 1024)).toFixed(1)} MB` : '—'}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.7 }}>
                  {dashStats ? `${dashStats.storageFiles} archivos WebP` : 'Cargando…'}
                  <br />
                  bucket público <code>maple-products</code>
                </div>
              </div>
            </div>

            <div
              className="admin-card"
              style={{ padding: 18, display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'center' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <Database size={17} color="#22c55e" />
                <div>
                  <strong style={{ fontSize: 13.5 }}>Supabase PostgreSQL</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Proyecto <code>qnbtcoygumfibkdfxhdl</code>
                  </div>
                </div>
              </div>
              <div>
                <strong style={{ fontSize: 13.5, color: '#22c55e' }}>Conexión estable</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  latencia {dashStats ? `${dashStats.latencyMs} ms` : '…'} · RLS activo · Auth admin
                  activa
                </div>
              </div>
              <div>
                <strong style={{ fontSize: 13.5 }}>Alimentación en vivo</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  cualquier cambio aquí se publica al instante en la tienda
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 1: PRODUCTOS ==================== */}
        {activeTab === 'products' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Stats + Create Actions */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: 12,
              }}
            >
              <div className="admin-card">
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Total en Catálogo</div>
                <div style={{ fontSize: 26, fontWeight: 900, marginTop: 4 }}>{products.length}</div>
              </div>
              <div className="admin-card">
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Disponibles</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: '#4ade80', marginTop: 4 }}>
                  {activeCount}
                </div>
              </div>
              <div className="admin-card">
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Agotados</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: '#f59e0b', marginTop: 4 }}>
                  {soldOutCount}
                </div>
              </div>
              <div className="admin-card">
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Destacados VIP</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--maple-400)', marginTop: 4 }}>
                  {featuredCount}
                </div>
              </div>
            </div>

            {/* Action Toolbar */}
            <div
              className="admin-card"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="btn-maple" onClick={openCreateProductModal}>
                  <Plus size={17} />
                  <span>Subir Nuevo Producto</span>
                </button>

                <button
                  type="button"
                  className="btn-outline-glow"
                  onClick={() => setBulkModalOpen(true)}
                >
                  <ImagePlus size={17} color="var(--maple-400)" />
                  <span>Subida Múltiple de Fotos</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: 1, maxWidth: 640 }}>
                <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                  <Search
                    size={15}
                    color="var(--text-muted)"
                    style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    className="admin-input"
                    style={{ paddingLeft: 34 }}
                    placeholder="Buscar por código, título o talla..."
                    value={prodSearch}
                    onChange={(e) => setProdSearch(e.target.value)}
                  />
                </div>

                <select
                  className="admin-select"
                  style={{ width: 'auto' }}
                  value={prodDeptFilter}
                  onChange={(e) => {
                    setProdDeptFilter(e.target.value as any);
                    setProdCatFilter('all');
                  }}
                >
                  <option value="all">Todos los deptos.</option>
                  {(Object.keys(DEPARTMENT_LABELS) as Department[]).map((d) => (
                    <option key={d} value={d}>
                      {DEPARTMENT_LABELS[d]}
                    </option>
                  ))}
                </select>

                <select
                  className="admin-select"
                  style={{ width: 'auto' }}
                  value={prodStatusFilter}
                  onChange={(e) => setProdStatusFilter(e.target.value as any)}
                >
                  <option value="all">Todos los estados</option>
                  <option value="active">Activos</option>
                  <option value="sold_out">Agotados</option>
                  <option value="hidden">Ocultos</option>
                </select>
              </div>
            </div>

            {/* Product Rows */}
            <div style={{ display: 'grid', gap: 10 }}>
              {filteredAdminProducts.map((prod) => {
                const inlineVal =
                  inlinePrices[prod.id] !== undefined ? inlinePrices[prod.id] : String(prod.price);
                return (
                  <div
                    key={prod.id}
                    className="admin-card"
                    style={{
                      padding: 12,
                      display: 'grid',
                      gridTemplateColumns: '64px 1fr auto',
                      alignItems: 'center',
                      gap: 14,
                    }}
                  >
                    <div
                      style={{
                        width: 64,
                        height: 82,
                        borderRadius: 10,
                        overflow: 'hidden',
                        position: 'relative',
                        background: '#14141c',
                      }}
                    >
                      <SmartImage
                        src={prod.image_url}
                        alt={prod.title}
                        variant="thumb"
                        wrapperClassName="fill"
                      />
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--maple-400)' }}>
                          {prod.sku}
                        </span>
                        <strong style={{ fontSize: 14 }}>{prod.title}</strong>
                        {prod.featured && (
                          <span className="maple-badge" style={{ fontSize: 9.5 }}>
                            DESTACADO
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                        {DEPARTMENT_LABELS[prod.department]} · Tallas:{' '}
                        {(prod.sizes || []).join(', ') || 'Única'} · Equivalente:{' '}
                        {formatMn(prod.price * settings.usd_to_mn_rate)}
                      </div>
                    </div>

                    {/* Inline Price + Quick Controls */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        justifyContent: 'flex-end',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>$</span>
                        <input
                          type="number"
                          step="0.5"
                          className="admin-input"
                          style={{ width: 76, padding: '6px 8px', fontWeight: 800 }}
                          value={inlineVal}
                          onChange={(e) =>
                            setInlinePrices((prev) => ({ ...prev, [prod.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveInlinePrice(prod);
                          }}
                        />
                        {inlinePrices[prod.id] !== undefined &&
                          Number(inlinePrices[prod.id]) !== Number(prod.price) && (
                            <button
                              type="button"
                              className="btn-maple"
                              style={{ padding: '6px 10px', fontSize: 12 }}
                              onClick={() => saveInlinePrice(prod)}
                              title="Guardar nuevo precio"
                            >
                              <Check size={14} />
                            </button>
                          )}
                      </div>

                      <select
                        className="admin-select"
                        style={{ width: 'auto', padding: '6px 10px', fontSize: 12 }}
                        value={prod.status}
                        onChange={(e) => toggleProductStatus(prod, e.target.value as ProductStatus)}
                      >
                         <option value="active">Disponible</option>
                         <option value="sold_out">Agotado</option>
                         <option value="hidden">Oculto</option>
                      </select>

                      <button
                        type="button"
                        className="icon-btn"
                        style={{
                          padding: 7,
                          color: prod.featured ? '#fbbf24' : 'var(--text-muted)',
                        }}
                        onClick={() => toggleProductFeatured(prod)}
                        title="Marcar/Quitar Destacado"
                      >
                        <Star size={15} fill={prod.featured ? 'currentColor' : 'none'} />
                      </button>

                      <button
                        type="button"
                        className="icon-btn"
                        style={{ padding: '7px 11px' }}
                        onClick={() => {
                          setIsCreatingProduct(false);
                          setEditingProduct({ ...prod });
                        }}
                      >
                        <Edit3 size={14} />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        className="icon-btn"
                        style={{ padding: 7, color: '#f87171' }}
                        onClick={() => deleteProduct(prod)}
                        title="Eliminar producto"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: TARIFAS & PRECIOS MASIVOS ==================== */}
        {activeTab === 'presets' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              className="admin-card"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 18 }}>
                  <DollarSign
                    size={18}
                    style={{ verticalAlign: "-3px", marginRight: 7, color: "var(--maple-500)" }}
                  />
                  Plantillas de Precios Oficiales (+$2 USD ya incluidos)
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                  Cambia el precio de cualquier categoría aquí y pulsa{' '}
                  <strong>"Aplicar a productos"</strong> para actualizar todos los modelos de ese grupo al instante.
                </p>
              </div>
              <button
                type="button"
                className="btn-maple"
                onClick={() => setNewPresetModal(true)}
              >
                <Plus size={16} />
                <span>Nueva Tarifa</span>
              </button>
            </div>

            {/* Global Delta Adjuster */}
            <div
              className="admin-card"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 10,
                background: 'rgba(255,106,0,0.07)',
                borderColor: 'var(--maple-border)',
              }}
            >
              <strong style={{ fontSize: 13.5 }}>
                <Zap
                  size={14}
                  style={{ verticalAlign: "-2px", marginRight: 5, color: "var(--maple-500)" }}
                />
                Ajuste Rápido Masivo (+/- USD):
              </strong>
              <select
                className="admin-select"
                style={{ width: 'auto' }}
                value={globalDeltaDept}
                onChange={(e) => setGlobalDeltaDept(e.target.value as any)}
              >
                <option value="all">Toda la tienda ({products.length} productos)</option>
                {(Object.keys(DEPARTMENT_LABELS) as Department[]).map((d) => (
                  <option key={d} value={d}>
                    Solo {DEPARTMENT_LABELS[d]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.5"
                className="admin-input"
                style={{ width: 100 }}
                placeholder="Ej: 1 o -1"
                value={globalDeltaUsd}
                onChange={(e) => setGlobalDeltaUsd(e.target.value)}
              />
              <button type="button" className="btn-outline-glow" onClick={handleGlobalDeltaApply}>
                Aplicar Ajuste USD
              </button>
            </div>

            {/* Presets Table */}
            <div style={{ display: 'grid', gap: 10 }}>
              {presets.map((pr) => {
                const count = products.filter((p) => p.price_preset_id === pr.id).length;
                const edit = presetEdits[pr.id] || {
                  name: pr.name,
                  cost_price: String(pr.cost_price),
                  price: String(pr.price),
                };
                const profit = Number(edit.price || 0) - Number(edit.cost_price || 0);
                return (
                  <div
                    key={pr.id}
                    className="admin-card"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                      alignItems: 'center',
                      gap: 12,
                      padding: 14,
                    }}
                  >
                    <div>
                      <input
                        className="admin-input"
                        value={edit.name}
                        onChange={(e) =>
                          setPresetEdits((prev) => ({
                            ...prev,
                            [pr.id]: { ...edit, name: e.target.value },
                          }))
                        }
                      />
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {count} productos vinculados
                      </span>
                    </div>

                    <div>
                      <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        Costo Base (USD)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        className="admin-input"
                        value={edit.cost_price}
                        onChange={(e) =>
                          setPresetEdits((prev) => ({
                            ...prev,
                            [pr.id]: { ...edit, cost_price: e.target.value },
                          }))
                        }
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: 11, color: 'var(--maple-300)', fontWeight: 700 }}>
                        Precio Venta Público (USD)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        className="admin-input"
                        style={{ fontWeight: 800, borderColor: 'var(--maple-border)' }}
                        value={edit.price}
                        onChange={(e) =>
                          setPresetEdits((prev) => ({
                            ...prev,
                            [pr.id]: { ...edit, price: e.target.value },
                          }))
                        }
                      />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 800,
                          color: profit >= 0 ? '#4ade80' : '#f87171',
                        }}
                      >
                        Margen: {profit >= 0 ? `+$${profit}` : `-$${Math.abs(profit)}`}
                      </span>
                      <button
                        type="button"
                        className="btn-maple"
                        style={{ padding: '8px 14px', fontSize: 12 }}
                        onClick={() => savePresetAndSyncProducts(pr, true)}
                      >
                        <Save size={14} />
                        <span>Guardar y Aplicar ({count})</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: PEDIDOS ==================== */}
        {activeTab === 'orders' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="admin-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Truck size={19} color="var(--maple-500)" />
                  Pedidos a Domicilio Recibidos
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                  Cambia el estado para que el cliente pueda rastrearlo en vivo con su código MS-XXXX.
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={loadOrders}>
                <RefreshCw size={15} />
                <span>Actualizar</span>
              </button>
            </div>

            {ordersLoading ? (
              <p style={{ color: 'var(--text-secondary)' }}>Cargando pedidos...</p>
            ) : orders.length === 0 ? (
              <div className="admin-card" style={{ textAlign: 'center', padding: 40 }}>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                  Aún no hay pedidos registrados desde la bolsa web.
                </p>
              </div>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong style={{ fontSize: 16, color: 'var(--maple-400)' }}>
                        {ord.order_code}
                      </strong>{' '}
                      · <strong>{ord.customer_name}</strong>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {ord.delivery_address} {ord.municipality ? `(${ord.municipality})` : ''} · {' '}
                        {ord.payment_currency} ({ord.payment_method})
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <select
                        className="admin-select"
                        style={{ width: 'auto' }}
                        value={ord.status}
                        onChange={async (e) => {
                          const nextSt = e.target.value as OrderStatus;
                          await supabase.from('orders').update({ status: nextSt }).eq('id', ord.id);
                          loadOrders();
                          notify(`Estado de ${ord.order_code} actualizado a ${nextSt}`);
                        }}
                      >
                        <option value="nuevo">Nuevo</option>
                        <option value="confirmado">Confirmado</option>
                        <option value="en_camino">En camino</option>
                        <option value="entregado">Entregado</option>
                        <option value="cancelado">Cancelado</option>
                      </select>

                      {ord.customer_phone && (
                        <a
                          href={`https://wa.me/${cleanWhatsAppPhone(ord.customer_phone)}?text=${encodeURIComponent(
                            `Hola ${ord.customer_name}, te escribimos de MAPLE STYLE sobre tu pedido ${ord.order_code}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-card-wa"
                        >
                          <MessageCircle size={16} />
                        </a>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {(ord.items || []).map((it, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          background: '#0b0b11',
                          padding: '6px 10px',
                          borderRadius: 10,
                          fontSize: 12.5,
                        }}
                      >
                        <img
                          src={it.image_url}
                          alt=""
                          style={{ width: 32, height: 40, objectFit: 'cover', borderRadius: 5 }}
                        />
                        <div>
                          <div>
                            <strong>{it.title}</strong> ({it.sku})
                          </div>
                          <div style={{ color: 'var(--maple-300)' }}>
                            Talla {it.size} · x{it.quantity} · ${it.unit_price_usd * it.quantity}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {new Date(ord.created_at).toLocaleString('es-ES')}
                    </span>
                    <strong>
                      Total: {formatUsd(Number(ord.subtotal_usd))} ({formatMn(Number(ord.subtotal_mn))})
                    </strong>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ==================== TAB 4: CATEGORÍAS ==================== */}
        {activeTab === 'categories' && (
          <div style={{ display: 'grid', gap: 16 }}>
            <form
              className="admin-card"
              onSubmit={async (e) => {
                e.preventDefault();
                const slug =
                  newCatForm.id.trim() ||
                  newCatForm.name
                    .toLowerCase()
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .replace(/[^a-z0-9]+/g, '-');
                if (!slug || !newCatForm.name.trim()) return;
                try {
                  const payload: Record<string, unknown> = {
                    id: slug,
                    name: newCatForm.name.trim(),
                    department: newCatForm.department,
                    icon: 'sparkles',
                    sort_order: Number(newCatForm.sort_order || 180),
                  };
                  if (newCatForm.file) {
                    notify('Subiendo foto de categoría…');
                    payload.image_url = await uploadCategoryImage(newCatForm.file, slug);
                  }
                  const { error } = await supabase.from('categories').upsert(payload);
                  if (error) throw new Error(error.message);
                  setNewCatForm({
                    id: '',
                    name: '',
                    department: 'mujer',
                    sort_order: 180,
                    file: null,
                    preview: '',
                  });
                  await onRefreshAll();
                  notify('Categoría guardada');
                } catch (err: any) {
                  notify(`Error al guardar: ${err?.message || 'intenta de nuevo'}`);
                }
              }}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}
            >
              <input
                className="admin-input"
                placeholder="Nombre de nueva categoría *"
                value={newCatForm.name}
                onChange={(e) => setNewCatForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
              <select
                className="admin-select"
                value={newCatForm.department}
                onChange={(e) => setNewCatForm((f) => ({ ...f, department: e.target.value as Department }))}
              >
                {(Object.keys(DEPARTMENT_LABELS) as Department[]).map((d) => (
                  <option key={d} value={d}>
                    {DEPARTMENT_LABELS[d]}
                  </option>
                ))}
              </select>
              <label
                className="admin-input"
                style={{ cursor: 'pointer', paddingTop: 7, color: 'var(--text-secondary)' }}
              >
                {newCatForm.file ? `Foto: ${newCatForm.file.name.slice(0, 22)}` : 'Foto de portada (opcional)'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setNewCatForm((prev) => ({
                      ...prev,
                      file: f,
                      preview: f ? URL.createObjectURL(f) : '',
                    }));
                  }}
                />
              </label>
              <button type="submit" className="btn-maple">
                <Plus size={16} />
                <span>Crear Categoría</span>
              </button>
            </form>

            <div style={{ display: 'grid', gap: 8 }}>
              {categories.map((cat) => {
                const count = products.filter((p) => p.category_id === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className="admin-card"
                    style={{
                      padding: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <div
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 11,
                          overflow: 'hidden',
                          position: 'relative',
                          background: '#14141c',
                          border: '1px solid var(--border-subtle)',
                          flexShrink: 0,
                        }}
                      >
                        <SmartImage
                          src={
                            cat.image_url ||
                            products.find((p) => p.category_id === cat.id)?.image_url ||
                            '/logo-square.webp'
                          }
                          alt={cat.name}
                          variant="thumb"
                          wrapperClassName="fill"
                        />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <strong>{cat.name}</strong>{' '}
                        <span style={{ fontSize: 12, color: 'var(--maple-400)' }}>
                          ({DEPARTMENT_LABELS[cat.department]})
                        </span>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          ID: {cat.id} · {count} productos
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label
                        className="icon-btn"
                        style={{ cursor: 'pointer', color: 'var(--maple-400)' }}
                        title="Subir foto de portada"
                      >
                        <Camera size={15} />
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              notify('Subiendo foto…');
                              const url = await uploadCategoryImage(f, cat.id);
                              const { error } = await supabase
                                .from('categories')
                                .update({ image_url: url })
                                .eq('id', cat.id);
                              if (error) throw new Error(error.message);
                              await onRefreshAll();
                              notify('Foto de categoría actualizada');
                            } catch (err: any) {
                              notify(`Error: ${err?.message || 'no se pudo subir'}`);
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {count === 0 && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ color: '#f87171' }}
                          onClick={async () => {
                            await supabase.from('categories').delete().eq('id', cat.id);
                            await onRefreshAll();
                            notify('Categoría eliminada');
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 5: AJUSTES DE TIENDA ==================== */}
        {activeTab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="admin-card" style={{ display: 'grid', gap: 16 }}>
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
              <Settings size={19} color="var(--maple-500)" />
              Configuración General de MAPLE STYLE
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Nombre de la Tienda
                </label>
                <input
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.store_name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, store_name: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Subtítulo
                </label>
                <input
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.store_subtitle}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, store_subtitle: e.target.value })
                  }
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--maple-300)' }}>
                  WhatsApp Oficial de Pedidos (con código país 53)
                </label>
                <input
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.whatsapp_number}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })
                  }
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--maple-300)' }}>
                  Tasa de Cambio: 1 USD = ? MN (CUP)
                </label>
                <input
                  type="number"
                  step="1"
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.usd_to_mn_rate}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, usd_to_mn_rate: Number(e.target.value) })
                  }
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Slogan Principal
                </label>
                <input
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.slogan}
                  onChange={(e) => setSettingsForm({ ...settingsForm, slogan: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Horario de Atención
                </label>
                <input
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.schedule_text}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, schedule_text: e.target.value })
                  }
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                Mensaje de Bienvenida (Portada)
              </label>
              <input
                className="admin-input"
                style={{ marginTop: 4 }}
                value={settingsForm.welcome_banner}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, welcome_banner: e.target.value })
                }
              />
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                Descripción de Portada (Hero)
              </label>
              <textarea
                rows={2}
                className="admin-textarea"
                style={{ marginTop: 4 }}
                value={settingsForm.hero_subtitle}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, hero_subtitle: e.target.value })
                }
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Política de Entregas
                </label>
                <input
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.delivery_info}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, delivery_info: e.target.value })
                  }
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Métodos de Pago
                </label>
                <input
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.payment_info}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, payment_info: e.target.value })
                  }
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Enlace Catálogo Aliado (Yole Shop / Marcelis)
                </label>
                <input
                  className="admin-input"
                  style={{ marginTop: 4 }}
                  value={settingsForm.partner_catalog_url}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, partner_catalog_url: e.target.value })
                  }
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18, paddingTop: 22 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settingsForm.show_partner_banner}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, show_partner_banner: e.target.checked })
                    }
                  />
                  Mostrar banner catálogo aliado
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settingsForm.show_sold_out_public}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, show_sold_out_public: e.target.checked })
                    }
                  />
                  Mostrar agotados en tienda
                </label>
              </div>
            </div>

            <div
              style={{
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                maxWidth: 380,
              }}
            >
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                Cambiar Contraseña de Admin (dejar en blanco para mantener la actual)
              </label>
              <input
                type="password"
                className="admin-input"
                style={{ marginTop: 4 }}
                placeholder="Nueva contraseña opcional"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div>
              <button type="submit" className="btn-maple">
                <Save size={17} />
                <span>Guardar Todos los Ajustes</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* ==================== MODAL: CREAR / EDITAR PRODUCTO ==================== */}
      {editingProduct && (
        <div className="modal-backdrop" onClick={() => setEditingProduct(null)}>
          <form
            className="modal-panel"
            style={{ maxWidth: 680, padding: 24, display: 'grid', gap: 14 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveProductModal}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20 }}>
                {isCreatingProduct ? 'Subir Nuevo Producto' : `Editar ${editingProduct.sku}`}
              </h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setEditingProduct(null)}
                style={{ padding: 7 }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Image Upload */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              {editingProduct.image_url ? (
                <img
                  src={editingProduct.image_url}
                  alt="Preview"
                  style={{ width: 92, height: 118, objectFit: 'cover', borderRadius: 12 }}
                />
              ) : (
                <div
                  style={{
                    width: 92,
                    height: 118,
                    borderRadius: 12,
                    background: '#181824',
                    border: '1px dashed var(--maple-border)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 11,
                    color: 'var(--text-muted)',
                  }}
                >
                  Sin foto
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label className="btn-outline-glow" style={{ cursor: 'pointer', padding: '9px 16px' }}>
                  <Upload size={15} />
                  <span>{uploadingImg ? 'Optimizando WebP...' : 'Subir Foto Principal'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingImg(true);
                      try {
                        const res = await uploadProductImage(file, editingProduct.sku || nextSku);
                        setEditingProduct((prev) =>
                          prev
                            ? { ...prev, image_url: res.publicUrl, image_path: res.storagePath }
                            : prev
                        );
                        notify('Foto optimizada y subida');
                      } catch (err: any) {
                        notify(err?.message || 'Error al subir');
                      } finally {
                        setUploadingImg(false);
                      }
                    }}
                  />
                </label>

                <label
                  style={{
                    fontSize: 12,
                    color: 'var(--maple-300)',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  + Añadir foto extra a la galería ({(editingProduct.extra_images || []).length})
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingImg(true);
                      try {
                        const res = await uploadProductImage(file, editingProduct.sku || nextSku);
                        setEditingProduct((prev) =>
                          prev
                            ? {
                                ...prev,
                                extra_images: [...(prev.extra_images || []), res.publicUrl],
                              }
                            : prev
                        );
                        notify('Foto extra añadida');
                      } finally {
                        setUploadingImg(false);
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Título *</label>
                <input
                  className="admin-input"
                  value={editingProduct.title || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
                  required
                />
              </div>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Código SKU</label>
                <input
                  className="admin-input"
                  value={editingProduct.sku || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Marca</label>
                <input
                  className="admin-input"
                  value={editingProduct.brand || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, brand: e.target.value })}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Categoría</label>
                <select
                  className="admin-select"
                  value={editingProduct.category_id || ''}
                  onChange={(e) => {
                    const cat = categories.find((c) => c.id === e.target.value);
                    setEditingProduct({
                      ...editingProduct,
                      category_id: e.target.value,
                      department: cat?.department || editingProduct.department,
                    });
                  }}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({DEPARTMENT_LABELS[c.department]})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Plantilla de Precio (opcional)
                </label>
                <select
                  className="admin-select"
                  value={editingProduct.price_preset_id || ''}
                  onChange={(e) => {
                    const pr = presets.find((p) => p.id === e.target.value);
                    setEditingProduct({
                      ...editingProduct,
                      price_preset_id: e.target.value || null,
                      price: pr ? pr.price : editingProduct.price,
                      cost_price: pr ? pr.cost_price : editingProduct.cost_price,
                    });
                  }}
                >
                  <option value="">Precio manual personalizado</option>
                  {presets.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name} (${pr.price} USD)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--maple-300)', fontWeight: 700 }}>
                  Precio Venta (USD) *
                </label>
                <input
                  type="number"
                  step="0.5"
                  className="admin-input"
                  value={editingProduct.price ?? 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                  }
                  required
                />
              </div>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Precio Anterior / Tachado (opcional)
                </label>
                <input
                  type="number"
                  step="0.5"
                  className="admin-input"
                  placeholder="Ej: 35"
                  value={editingProduct.compare_at_price ?? ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      compare_at_price: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </div>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Etiqueta Especial
                </label>
                <input
                  className="admin-input"
                  placeholder="Ej: TOP, NUEVO, VIP"
                  value={editingProduct.badge_text || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, badge_text: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Sizes selector */}
            <div>
              <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                Tallas Disponibles (toca para activar/desactivar):
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {COMMON_SIZES.map((sz) => {
                  const active = (editingProduct.sizes || []).includes(sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      className={`size-pill ${active ? 'active' : ''}`}
                      onClick={() => {
                        const curr = editingProduct.sizes || [];
                        const next = active ? curr.filter((x) => x !== sz) : [...curr, sz];
                        setEditingProduct({ ...editingProduct, sizes: next });
                      }}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Colores (separados por coma)
                </label>
                <input
                  className="admin-input"
                  placeholder="Ej: Vino, Negro"
                  value={(editingProduct.colors || []).join(', ')}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      colors: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Nota de talla / detalle
                </label>
                <input
                  className="admin-input"
                  placeholder="Ej: Tela elástica, talla exacta"
                  value={editingProduct.fit_note || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, fit_note: e.target.value })
                  }
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.featured)}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, featured: e.target.checked })
                  }
                />
                <Star
                  size={14}
                  style={{ verticalAlign: "-2px", marginRight: 5, color: "#f59e0b" }}
                />
                Destacar en "Lo Más Pedido"
              </label>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn-outline-glow"
                  onClick={() => setEditingProduct(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-maple">
                  <Save size={16} />
                  <span>Guardar Producto</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: SUBIDA MÚLTIPLE ==================== */}
      {bulkModalOpen && (
        <div className="modal-backdrop" onClick={() => setBulkModalOpen(false)}>
          <form
            className="modal-panel"
            style={{ maxWidth: 520, padding: 24, display: 'grid', gap: 14 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleBulkUploadSubmit}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                <Camera size={19} color="var(--maple-500)" />
                Subida Múltiple de Fotos
              </h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setBulkModalOpen(false)}
                style={{ padding: 7 }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
              Selecciona varias fotos a la vez desde tu galería o PC. Se optimizarán automáticamente a WebP y se publicarán con la categoría y tarifa que elijas.
            </p>

            <input
              type="file"
              accept="image/*"
              multiple
              className="admin-input"
              onChange={(e) => setBulkFiles(Array.from(e.target.files || []))}
              required
            />

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Categoría</label>
              <select
                className="admin-select"
                value={bulkCatId}
                onChange={(e) => setBulkCatId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Tarifa de Precio</label>
              <select
                className="admin-select"
                value={bulkPresetId}
                onChange={(e) => setBulkPresetId(e.target.value)}
              >
                {presets.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name} — ${pr.price} USD
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Tallas iniciales</label>
                <input
                  className="admin-input"
                  value={bulkSizes}
                  onChange={(e) => setBulkSizes(e.target.value)}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Marca</label>
                <input
                  className="admin-input"
                  value={bulkBrand}
                  onChange={(e) => setBulkBrand(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" disabled={bulkUploading} className="btn-maple">
              <Layers size={16} />
              <span>
                {bulkUploading
                  ? 'Subiendo y optimizando...'
                  : `Publicar ${bulkFiles.length} Productos`}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* ==================== MODAL: NUEVA TARIFA ==================== */}
      {newPresetModal && (
        <div className="modal-backdrop" onClick={() => setNewPresetModal(false)}>
          <form
            className="modal-panel"
            style={{ maxWidth: 440, padding: 24, display: 'grid', gap: 12 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const slug = newPresetForm.name
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-z0-9]+/g, '-');
              if (!slug) return;
              const { error } = await supabase.from('price_presets').upsert({
                id: `${slug}-${Date.now().toString().slice(-3)}`,
                name: newPresetForm.name.trim(),
                department: newPresetForm.department,
                currency: 'USD',
                cost_price: Number(newPresetForm.cost_price),
                price: Number(newPresetForm.price),
                sort_order: 200,
              });
              if (!error) {
                setNewPresetModal(false);
                await onRefreshAll();
                notify('Nueva tarifa creada');
              }
            }}
          >
            <h3 style={{ margin: 0 }}>Nueva Tarifa de Precio</h3>
            <input
              className="admin-input"
              placeholder="Ej: Mujer · Tenis Deportivos"
              value={newPresetForm.name}
              onChange={(e) => setNewPresetForm({ ...newPresetForm, name: e.target.value })}
              required
            />
            <select
              className="admin-select"
              value={newPresetForm.department}
              onChange={(e) =>
                setNewPresetForm({ ...newPresetForm, department: e.target.value as Department })
              }
            >
              {(Object.keys(DEPARTMENT_LABELS) as Department[]).map((d) => (
                <option key={d} value={d}>
                  {DEPARTMENT_LABELS[d]}
                </option>
              ))}
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Costo Base ($)</label>
                <input
                  type="number"
                  step="0.5"
                  className="admin-input"
                  value={newPresetForm.cost_price}
                  onChange={(e) =>
                    setNewPresetForm({ ...newPresetForm, cost_price: e.target.value })
                  }
                />
              </div>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--maple-300)' }}>Precio Venta ($)</label>
                <input
                  type="number"
                  step="0.5"
                  className="admin-input"
                  value={newPresetForm.price}
                  onChange={(e) => setNewPresetForm({ ...newPresetForm, price: e.target.value })}
                />
              </div>
            </div>
            <button type="submit" className="btn-maple">
              Crear Tarifa
            </button>
          </form>
        </div>
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
};
