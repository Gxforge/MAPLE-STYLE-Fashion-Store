// Cloudflare Pages Middleware: inyecta vista previa OpenGraph dinámica por producto (?p=MAP-XXX) en WhatsApp / Telegram
const SUPABASE_URL = 'https://qnbtcoygumfibkdfxhdl.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFuYnRjb3lndW1maWJrZGZ4aGRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMzg2NDcsImV4cCI6MjExMTcxNDY0N30.Qo13TCcNVAudQRQIbm0JzeFzdsy_eT-49p5eJyJS2Pc';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const onRequest = async (context: {
  request: Request;
  next: () => Promise<Response>;
}) => {
  const url = new URL(context.request.url);
  const sku = url.searchParams.get('p');
  const ua = (context.request.headers.get('user-agent') || '').toLowerCase();
  const isBot =
    ua.includes('whatsapp') ||
    ua.includes('telegram') ||
    ua.includes('facebookexternalhit') ||
    ua.includes('twitterbot') ||
    ua.includes('discordbot');

  const response = await context.next();
  if (!sku || !isBot) return response;

  try {
    const apiRes = await fetch(
      `${SUPABASE_URL}/rest/v1/products?sku=eq.${encodeURIComponent(sku)}&select=sku,title,price,sizes,image_url&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    if (!apiRes.ok) return response;
    const rows = (await apiRes.json()) as Array<{
      sku: string;
      title: string;
      price: number;
      sizes: string[];
      image_url: string;
    }>;
    if (!rows.length) return response;

    const prod = rows[0];
    const html = await response.text();
    const ogTitle = escapeHtml(`${prod.title} · $${prod.price} USD | MAPLE STYLE`);
    const sizesTxt = prod.sizes?.length ? `Tallas: ${prod.sizes.join(', ')} · ` : '';
    const ogDesc = escapeHtml(
      `${sizesTxt}Disponible para entrega a domicilio en MAPLE STYLE | Fashion Store. Pago en USD o MN.`
    );
    const ogImg = escapeHtml(prod.image_url);

    const patched = html
      .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${ogTitle}" />`)
      .replace(/<meta property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${ogDesc}" />`)
      .replace(/<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${ogImg}" />`);

    return new Response(patched, {
      status: response.status,
      headers: response.headers,
    });
  } catch {
    return response;
  }
};
