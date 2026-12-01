export type Department =
  | 'mujer'
  | 'calzado_mujer'
  | 'hombre'
  | 'calzado_hombre'
  | 'relojes_accesorios';

export type CurrencyCode = 'USD' | 'MN';
export type CurrencyView = 'USD' | 'MN' | 'BOTH';
export type ProductStatus = 'active' | 'sold_out' | 'hidden';
export type OrderStatus = 'nuevo' | 'confirmado' | 'en_camino' | 'entregado' | 'cancelado';

export interface StoreSettings {
  id: string;
  store_name: string;
  store_subtitle: string;
  slogan: string;
  welcome_banner: string;
  announcement_bar: string;
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  whatsapp_number: string;
  schedule_text: string;
  open_hour: number;
  close_hour: number;
  delivery_info: string;
  payment_info: string;
  usd_to_mn_rate: number;
  delivery_fee_usd: number;
  default_markup_usd: number;
  partner_catalog_label: string;
  partner_catalog_url: string;
  show_partner_banner: boolean;
  show_sold_out_public: boolean;
  instagram_url: string;
  whatsapp_group_url: string;
  updated_at?: string;
}

export interface Category {
  id: string;
  name: string;
  department: Department;
  icon: string;
  sort_order: number;
  image_url?: string | null;
}

export interface PricePreset {
  id: string;
  name: string;
  department: Department;
  currency: CurrencyCode;
  cost_price: number;
  price: number;
  sort_order: number;
}

export interface Product {
  id: string;
  sku: string;
  title: string;
  brand: string;
  department: Department;
  category_id: string;
  price_preset_id: string | null;
  currency: CurrencyCode;
  cost_price?: number | null;
  price: number;
  compare_at_price?: number | null;
  sizes: string[];
  sold_out_sizes: string[];
  colors: string[];
  fit_note: string;
  description: string;
  image_url: string;
  image_path: string;
  extra_images: string[];
  status: ProductStatus;
  featured: boolean;
  is_new: boolean;
  badge_text: string;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface CartItem {
  key: string;
  product: Product;
  size: string;
  color: string;
  quantity: number;
  note?: string;
}

export interface OrderItemPayload {
  sku: string;
  title: string;
  size: string;
  color: string;
  quantity: number;
  unit_price_usd: number;
  image_url: string;
}

export interface OrderRecord {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  municipality: string;
  payment_currency: CurrencyCode;
  payment_method: 'efectivo' | 'transferencia';
  items: OrderItemPayload[];
  subtotal_usd: number;
  subtotal_mn: number;
  notes: string;
  status: OrderStatus;
  created_at: string;
  updated_at?: string;
}

export const DEPARTMENT_LABELS: Record<Department, string> = {
  mujer: 'Moda Mujer',
  calzado_mujer: 'Calzado Mujer',
  hombre: 'Moda Hombre',
  calzado_hombre: 'Calzado Hombre',
  relojes_accesorios: 'Relojes & Carteras',
};

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 'default',
  store_name: 'MAPLE STYLE',
  store_subtitle: 'Fashion Store',
  slogan: 'Tu estilo, tu mejor versión.',
  welcome_banner: '¡BIENVENIDOS A MAPLE STYLE | FASHION STORE!',
  announcement_bar:
    'Entregas exclusivamente a domicilio · Pagos en USD o MN · Todos los días 8:00 AM – 6:00 PM',
  hero_badge: 'COLECCIÓN OFICIAL · TENDENCIAS ACTUALES',
  hero_title: 'Moda que te define. Tu estilo, tu mejor versión.',
  hero_subtitle:
    'Ropa Shein seleccionada, calzado en tendencia, conjuntos urbanos, carteras y relojes originales con entrega directa hasta la puerta de tu casa.',
  whatsapp_number: '5359631685',
  schedule_text: 'Todos los días · 8:00 AM – 6:00 PM',
  open_hour: 8,
  close_hour: 18,
  delivery_info: 'Trabajamos exclusivamente con servicio a domicilio.',
  payment_info: 'Puedes pagar en USD o MN, como prefieras.',
  usd_to_mn_rate: 350,
  delivery_fee_usd: 0,
  default_markup_usd: 2,
  partner_catalog_label: 'Mira nuestro catálogo completo de Tenis, Moda Shein, Motos y Equipos Solares',
  partner_catalog_url: 'https://yoleshop.ddns.net/?g=MARCELIS',
  show_partner_banner: true,
  show_sold_out_public: true,
  instagram_url: '',
  whatsapp_group_url: '',
};
