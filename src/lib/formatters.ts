import type { CartItem, CurrencyView, Product, StoreSettings } from '../types';

export function toUsdPrice(product: Pick<Product, 'price' | 'currency'>, usdToMnRate: number): number {
  const raw = Number(product.price || 0);
  if (product.currency === 'MN') {
    return usdToMnRate > 0 ? Math.round((raw / usdToMnRate) * 100) / 100 : raw;
  }
  return raw;
}

export function toMnPrice(product: Pick<Product, 'price' | 'currency'>, usdToMnRate: number): number {
  const raw = Number(product.price || 0);
  if (product.currency === 'MN') return Math.round(raw);
  return Math.round(raw * (usdToMnRate || 350));
}

export function formatUsd(amount: number): string {
  const rounded = Number.isInteger(amount) ? amount.toString() : amount.toFixed(2).replace(/\.00$/, '');
  return `$${rounded} USD`;
}

export function formatMn(amount: number): string {
  return `${Math.round(amount).toLocaleString('es-ES')} MN`;
}

export function formatProductPrice(
  product: Pick<Product, 'price' | 'currency'>,
  currencyView: CurrencyView,
  usdToMnRate: number
): { primary: string; secondary?: string } {
  const usd = toUsdPrice(product, usdToMnRate);
  const mn = toMnPrice(product, usdToMnRate);

  if (currencyView === 'MN') {
    return { primary: formatMn(mn), secondary: formatUsd(usd) };
  }
  if (currencyView === 'BOTH') {
    return { primary: formatUsd(usd), secondary: formatMn(mn) };
  }
  return { primary: formatUsd(usd), secondary: formatMn(mn) };
}

const SYNONYM_GROUPS: string[][] = [
  ['sueca', 'suecas', 'zueco', 'zuecos', 'boston', 'chancla'],
  ['pullover', 'pulover', 'camiseta', 'tshirt', 'polo', 'playera'],
  ['desmangada', 'camiseta sin mangas', 'tank', 'franela'],
  ['abrigo', 'abrigos', 'hoodie', 'sudadera', 'sueter', 'enguatada'],
  ['shorpeta', 'shorpetas', 'bermuda', 'short', 'shorts'],
  ['mono', 'monos', 'jogger', 'enterizo', 'romper', 'jumpsuit'],
  ['licra', 'licras', 'legging', 'leggings', 'malla'],
  ['mezclilla', 'jean', 'jeans', 'mezclillas', 'denim', 'vaquero'],
  ['cartera', 'carteras', 'bolso', 'bolsos', 'bag'],
  ['tacon', 'tacones', 'zapatilla', 'stiletto', 'mule', 'plataforma', 'plataformas'],
  ['sandalia', 'sandalias', 'plana', 'planas'],
  ['reloj', 'relojes', 'casio', 'olevs', 'cronografo'],
  ['vestido', 'vestidos', 'traje', 'gala', 'fiesta'],
  ['blusa', 'blusas', 'top', 'tops', 'corset', 'bustier'],
  ['conjunto', 'conjuntos', 'set', 'sets', 'dos piezas'],
];

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function matchesSmartSearch(product: Product, rawQuery: string): boolean {
  const q = normalizeText(rawQuery);
  if (!q) return true;

  const haystack = normalizeText(
    [
      product.sku,
      product.title,
      product.brand,
      product.category_id,
      product.department,
      product.fit_note,
      product.badge_text,
      ...(product.colors || []),
      ...(product.sizes || []),
    ].join(' ')
  );

  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((tok) => {
    if (haystack.includes(tok)) return true;
    const group = SYNONYM_GROUPS.find((g) => g.some((word) => word.includes(tok) || tok.includes(word)));
    if (group) {
      return group.some((syn) => haystack.includes(normalizeText(syn)));
    }
    return false;
  });
}

export function cleanWhatsAppPhone(phone: string): string {
  const digits = (phone || '').replace(/\D+/g, '');
  if (!digits) return '5359631685';
  if (digits.length === 8 && digits.startsWith('5')) return `53${digits}`;
  return digits;
}

export function buildProductShareUrl(sku: string): string {
  if (typeof window === 'undefined') return `https://maplestyle.ddns.net/?p=${encodeURIComponent(sku)}`;
  const origin = window.location.origin;
  return `${origin}/?p=${encodeURIComponent(sku)}`;
}

export function buildSingleProductWhatsAppUrl(
  product: Product,
  settings: StoreSettings,
  selectedSize: string,
  selectedColor: string
): string {
  const phone = cleanWhatsAppPhone(settings.whatsapp_number);
  const usd = toUsdPrice(product, settings.usd_to_mn_rate);
  const mn = toMnPrice(product, settings.usd_to_mn_rate);
  const link = buildProductShareUrl(product.sku);

  const lines = [
    `*Hola ${settings.store_name}!* Me interesa este artículo:`,
    ``,
    `• *Prenda:* ${product.title}`,
    `• *Código:* ${product.sku}`,
    selectedSize ? `• *Talla deseada:* ${selectedSize}` : `• *Talla:* Por confirmar`,
    selectedColor ? `• *Color:* ${selectedColor}` : null,
    `• *Precio:* ${formatUsd(usd)} (${formatMn(mn)})`,
    `• *Foto / Enlace:* ${link}`,
    ``,
    `¿Está disponible para entrega a domicilio?`,
  ].filter(Boolean);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildOrderWhatsAppUrl(params: {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  municipality: string;
  paymentCurrency: 'USD' | 'MN';
  paymentMethod: 'efectivo' | 'transferencia';
  notes: string;
  items: CartItem[];
  subtotalUsd: number;
  subtotalMn: number;
  settings: StoreSettings;
}): string {
  const phone = cleanWhatsAppPhone(params.settings.whatsapp_number);
  const itemLines = params.items.map((item, idx) => {
    const unitUsd = toUsdPrice(item.product, params.settings.usd_to_mn_rate);
    const link = buildProductShareUrl(item.product.sku);
    return `${idx + 1}. *${item.product.title}* (${item.product.sku})\n   Talla: *${item.size || 'Única'}*${
      item.color ? ` · Color: *${item.color}*` : ''
    } · Cant: *${item.quantity}* · Subtotal: *${formatUsd(unitUsd * item.quantity)}*\n    ${link}`;
  });

  const lines = [
    `*NUEVO PEDIDO · ${params.settings.store_name}*`,
    `*Código de Pedido:* ${params.orderCode}`,
    ``,
    `*Cliente:* ${params.customerName}`,
    params.customerPhone ? `*Teléfono:* ${params.customerPhone}` : null,
    `*Entrega a domicilio:* ${params.deliveryAddress}${params.municipality ? ` (${params.municipality})` : ''}`,
    `*Pago preferido:* ${params.paymentCurrency} (${
      params.paymentMethod === 'transferencia' ? 'Transferencia' : 'Efectivo'
    })`,
    ``,
    `*Artículos solicitados:*`,
    ...itemLines,
    ``,
    `*Total en USD:* ${formatUsd(params.subtotalUsd)}`,
    `*Equivalente en MN:* ${formatMn(params.subtotalMn)}`,
    params.notes ? `*Nota:* ${params.notes}` : null,
  ].filter(Boolean);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function isStoreOpenNow(openHour = 8, closeHour = 18): boolean {
  try {
    // Hora local de Cuba (America/Havana)
    const cubaHourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Havana',
      hour: 'numeric',
      hour12: false,
    }).format(new Date());
    const hr = Number(cubaHourStr);
    if (Number.isFinite(hr)) {
      return hr >= openHour && hr < closeHour;
    }
  } catch {
    // Fallback hora del dispositivo
  }
  const hr = new Date().getHours();
  return hr >= openHour && hr < closeHour;
}

export function generateOrderCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `MS-${Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
