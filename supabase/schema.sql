-- ============================================================================
-- MAPLE STYLE | Fashion Store · Esquema Completo en Supabase (PostgreSQL + RLS + Storage)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Administradores autorizados
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
  );
$$;

DROP POLICY IF EXISTS "admin_users_self_read" ON public.admin_users;
CREATE POLICY "admin_users_self_read" ON public.admin_users
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- Permite iniciar sesión escribiendo "Salet" (usuario) o el correo electrónico
CREATE OR REPLACE FUNCTION public.resolve_admin_login_email(p_login TEXT)
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email
  FROM public.admin_users
  WHERE lower(username) = lower(trim(p_login))
     OR lower(email) = lower(trim(p_login))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_admin_login_email(TEXT) TO anon, authenticated;

-- 2. Configuración global de la tienda (100% editable desde /admin)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  store_name TEXT NOT NULL DEFAULT 'MAPLE STYLE',
  store_subtitle TEXT NOT NULL DEFAULT 'Fashion Store',
  slogan TEXT NOT NULL DEFAULT 'Tu estilo, tu mejor versión.',
  welcome_banner TEXT NOT NULL DEFAULT '¡BIENVENIDOS A MAPLE STYLE | FASHION STORE!',
  announcement_bar TEXT NOT NULL DEFAULT 'Entregas exclusivamente a domicilio · Pagos en USD o MN · Todos los días 8:00 AM – 6:00 PM',
  hero_badge TEXT NOT NULL DEFAULT 'COLECCIÓN OFICIAL · TENDENCIAS ACTUALES',
  hero_title TEXT NOT NULL DEFAULT 'Moda que te define. Tu estilo, tu mejor versión.',
  hero_subtitle TEXT NOT NULL DEFAULT 'Ropa Shein seleccionada, calzado en tendencia, conjuntos urbanos, carteras y relojes originales con entrega directa hasta la puerta de tu casa.',
  whatsapp_number TEXT NOT NULL DEFAULT '5359631685',
  schedule_text TEXT NOT NULL DEFAULT 'Todos los días · 8:00 AM – 6:00 PM',
  open_hour INTEGER NOT NULL DEFAULT 8,
  close_hour INTEGER NOT NULL DEFAULT 18,
  delivery_info TEXT NOT NULL DEFAULT 'Trabajamos exclusivamente con servicio a domicilio.',
  payment_info TEXT NOT NULL DEFAULT 'Puedes pagar en USD o MN, como prefieras.',
  usd_to_mn_rate NUMERIC(10,2) NOT NULL DEFAULT 350,
  delivery_fee_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  default_markup_usd NUMERIC(10,2) NOT NULL DEFAULT 2,
  partner_catalog_label TEXT NOT NULL DEFAULT '',
  partner_catalog_url TEXT NOT NULL DEFAULT '',
  show_partner_banner BOOLEAN NOT NULL DEFAULT FALSE,
  show_sold_out_public BOOLEAN NOT NULL DEFAULT TRUE,
  instagram_url TEXT NOT NULL DEFAULT '',
  whatsapp_group_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "store_settings_public_read" ON public.store_settings;
CREATE POLICY "store_settings_public_read" ON public.store_settings
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "store_settings_admin_write" ON public.store_settings;
CREATE POLICY "store_settings_admin_write" ON public.store_settings
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.store_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 3. Categorías
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('mujer', 'calzado_mujer', 'hombre', 'calzado_hombre', 'relojes_accesorios')),
  icon TEXT NOT NULL DEFAULT 'sparkles',
  sort_order INTEGER NOT NULL DEFAULT 0,
  image_url TEXT
);
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "categories_admin_write" ON public.categories;
CREATE POLICY "categories_admin_write" ON public.categories
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.categories (id, name, department, icon, sort_order) VALUES
  ('vestidos-largos', 'Vestidos Largos', 'mujer', 'sparkles', 10),
  ('vestidos-cortos', 'Vestidos Cortos', 'mujer', 'flame', 20),
  ('blusas-corsets', 'Blusas & Corsets', 'mujer', 'heart', 30),
  ('conjuntos-mujer', 'Conjuntos Mujer', 'mujer', 'layers', 40),
  ('deportivo-monos', 'Monos & Sets Deportivos', 'mujer', 'zap', 50),
  ('licras-shorts', 'Licras & Shorts', 'mujer', 'activity', 60),
  ('jeans-abrigos-mujer', 'Mezclilla & Abrigos Mujer', 'mujer', 'shirt', 70),
  ('tacones-plataformas', 'Tacones & Plataformas', 'calzado_mujer', 'crown', 80),
  ('sandalias-mujer', 'Sandalias Mujer', 'calzado_mujer', 'sun', 90),
  ('suecas-mujer', 'Suecas Mujer', 'calzado_mujer', 'footprints', 100),
  ('carteras', 'Carteras & Bolsos', 'relojes_accesorios', 'shopping-bag', 110),
  ('relojes', 'Relojes Casio & Olevs', 'relojes_accesorios', 'watch', 120),
  ('pullovers-camisas', 'Pullovers, Desmangadas & Camisas', 'hombre', 'shirt', 130),
  ('abrigos-hoodies-hombre', 'Abrigos & Hoodies Hombre', 'hombre', 'flame', 140),
  ('conjuntos-hombre', 'Conjuntos Hombre', 'hombre', 'layers', 150),
  ('pantalones-shorpetas-hombre', 'Mezclilla, Shorpetas & Vestir', 'hombre', 'scissors', 160),
  ('calzado-hombre', 'Suecas & Sandalias Hombre', 'calzado_hombre', 'footprints', 170)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  department = EXCLUDED.department,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order;

-- 4. Plantillas de Precios Oficiales (+2 USD aplicado sobre costo base)
CREATE TABLE IF NOT EXISTS public.price_presets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('mujer', 'calzado_mujer', 'hombre', 'calzado_hombre', 'relojes_accesorios')),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'MN')),
  cost_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  price NUMERIC(12,2) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.price_presets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "price_presets_public_read" ON public.price_presets;
CREATE POLICY "price_presets_public_read" ON public.price_presets
  FOR SELECT TO anon, authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "price_presets_admin_write" ON public.price_presets;
CREATE POLICY "price_presets_admin_write" ON public.price_presets
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.price_presets (id, name, department, currency, cost_price, price, sort_order) VALUES
  -- Mujer Calzado
  ('m-suecas-rosa-palo', 'Mujer · Suecas color rosa palo', 'calzado_mujer', 'USD', 35, 37, 10),
  ('m-suecas', 'Mujer · Suecas', 'calzado_mujer', 'USD', 30, 32, 15),
  ('m-sandalias', 'Mujer · Sandalias', 'calzado_mujer', 'USD', 25, 27, 20),
  ('m-plataformas-negras', 'Mujer · Plataformas negras', 'calzado_mujer', 'USD', 35, 37, 25),
  ('m-tacones', 'Mujer · Tacones', 'calzado_mujer', 'USD', 30, 32, 30),
  -- Mujer Carteras
  ('m-carteras', 'Mujer · Carteras', 'relojes_accesorios', 'USD', 20, 22, 35),
  -- Mujer Ropa
  ('m-abrigos', 'Mujer · Abrigos', 'mujer', 'USD', 30, 32, 40),
  ('m-vestidos-largos', 'Mujer · Vestidos largos', 'mujer', 'USD', 27, 29, 45),
  ('m-vestidos-cortos', 'Mujer · Vestidos cortos', 'mujer', 'USD', 25, 27, 50),
  ('m-pantalon-mezclilla', 'Mujer · Pantalón de mezclilla', 'mujer', 'USD', 35, 37, 55),
  ('m-conjuntos', 'Mujer · Conjuntos', 'mujer', 'USD', 30, 32, 60),
  ('m-monos-dep-cortos', 'Mujer · Monos deportivos cortos', 'mujer', 'USD', 18, 20, 65),
  ('m-monos-dep-largos', 'Mujer · Monos deportivos largos', 'mujer', 'USD', 20, 22, 70),
  ('m-conjuntos-dep', 'Mujer · Conjuntos deportivos', 'mujer', 'USD', 20, 22, 75),
  ('m-licras', 'Mujer · Licras', 'mujer', 'USD', 10, 12, 80),
  ('m-enguatada-azul', 'Mujer · Enguatada de camisa azul', 'mujer', 'USD', 25, 27, 85),
  ('m-blusas', 'Mujer · Blusas & Tops', 'mujer', 'USD', 15, 17, 90),
  ('m-short-negro', 'Mujer · Short negro', 'mujer', 'USD', 10, 12, 95),
  -- Hombre Ropa & Calzado
  ('h-pullover-nuevos', 'Hombre · Pullover y desmangadas nuevas', 'hombre', 'USD', 25, 27, 100),
  ('h-pullover-demas', 'Hombre · Pullover y desmangadas clásicas', 'hombre', 'USD', 22, 24, 105),
  ('h-camisa-azul', 'Hombre · Camisa azul', 'hombre', 'USD', 22, 24, 110),
  ('h-suecas', 'Hombre · Suecas', 'calzado_hombre', 'USD', 30, 32, 115),
  ('h-sandalias-negras', 'Hombre · Sandalias negras', 'calzado_hombre', 'USD', 30, 32, 120),
  ('h-abrigos', 'Hombre · Abrigos / Hoodies', 'hombre', 'USD', 35, 37, 125),
  ('h-mono', 'Hombre · Mono', 'hombre', 'USD', 30, 32, 130),
  ('h-shorpetas', 'Hombre · Shorpetas', 'hombre', 'USD', 35, 37, 135),
  ('h-conjunto-abrigo-mono', 'Hombre · Conjuntos de abrigo y mono', 'hombre', 'USD', 50, 52, 140),
  ('h-conjunto-short', 'Hombre · Conjuntos de short', 'hombre', 'USD', 40, 42, 145),
  ('h-pantalon-mezclilla', 'Hombre · Pantalones mezclilla', 'hombre', 'USD', 45, 47, 150),
  ('h-pantalon-vestir', 'Hombre · Pantalones de vestir', 'hombre', 'USD', 40, 42, 155),
  -- Relojes
  ('r-casio-cuadrado', 'Relojes · Casio cuadrado', 'relojes_accesorios', 'USD', 60, 62, 160),
  ('r-casio-redondo-olevs', 'Relojes · Casio redondo y Olevs', 'relojes_accesorios', 'USD', 80, 82, 165)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  department = EXCLUDED.department,
  cost_price = EXCLUDED.cost_price,
  price = EXCLUDED.price,
  sort_order = EXCLUDED.sort_order;

-- 5. Productos
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT 'SHEIN',
  department TEXT NOT NULL CHECK (department IN ('mujer', 'calzado_mujer', 'hombre', 'calzado_hombre', 'relojes_accesorios')),
  category_id TEXT NOT NULL REFERENCES public.categories(id) ON UPDATE CASCADE,
  price_preset_id TEXT REFERENCES public.price_presets(id) ON DELETE SET NULL,
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'MN')),
  cost_price NUMERIC(12,2),
  price NUMERIC(12,2) NOT NULL,
  compare_at_price NUMERIC(12,2),
  sizes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  sold_out_sizes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  colors TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  fit_note TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  image_path TEXT NOT NULL DEFAULT '',
  extra_images TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sold_out', 'hidden')),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_new BOOLEAN NOT NULL DEFAULT TRUE,
  badge_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_maple_products_dept ON public.products(department);
CREATE INDEX IF NOT EXISTS idx_maple_products_cat ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_maple_products_preset ON public.products(price_preset_id);
CREATE INDEX IF NOT EXISTS idx_maple_products_status ON public.products(status);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read" ON public.products
  FOR SELECT TO anon, authenticated
  USING (status <> 'hidden' OR public.is_admin());

DROP POLICY IF EXISTS "products_admin_write" ON public.products;
CREATE POLICY "products_admin_write" ON public.products
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. Pedidos a Domicilio (conectados con WhatsApp + panel /admin + seguimiento público)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  delivery_address TEXT NOT NULL DEFAULT '',
  municipality TEXT NOT NULL DEFAULT '',
  payment_currency TEXT NOT NULL DEFAULT 'USD' CHECK (payment_currency IN ('USD', 'MN')),
  payment_method TEXT NOT NULL DEFAULT 'efectivo' CHECK (payment_method IN ('efectivo', 'transferencia')),
  items JSONB NOT NULL DEFAULT '[]'::JSONB,
  subtotal_usd NUMERIC(12,2) NOT NULL DEFAULT 0,
  subtotal_mn NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'nuevo' CHECK (status IN ('nuevo', 'confirmado', 'en_camino', 'entregado', 'cancelado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "orders_public_insert" ON public.orders;
CREATE POLICY "orders_public_insert" ON public.orders
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(trim(customer_name)) >= 2
    AND jsonb_typeof(items) = 'array'
    AND jsonb_array_length(items) > 0
  );

DROP POLICY IF EXISTS "orders_admin_all" ON public.orders;
CREATE POLICY "orders_admin_all" ON public.orders
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Seguimiento seguro de pedido por código sin exponer toda la tabla
CREATE OR REPLACE FUNCTION public.track_order_by_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec RECORD;
BEGIN
  SELECT order_code, status, created_at, updated_at
  INTO rec
  FROM public.orders
  WHERE upper(trim(order_code)) = upper(trim(p_code))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'order_code', rec.order_code,
    'status', rec.status,
    'created_at', rec.created_at,
    'updated_at', rec.updated_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_order_by_code(TEXT) TO anon, authenticated;

-- 7. Storage Bucket maple-products (lectura pública, escritura exclusiva admin)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'maple-products',
  'maple-products',
  TRUE,
  8388608,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = TRUE,
  file_size_limit = 8388608,
  allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png'];

DROP POLICY IF EXISTS "maple_products_public_select" ON storage.objects;
CREATE POLICY "maple_products_public_select" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'maple-products');

DROP POLICY IF EXISTS "maple_products_admin_insert" ON storage.objects;
CREATE POLICY "maple_products_admin_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'maple-products' AND public.is_admin());

DROP POLICY IF EXISTS "maple_products_admin_update" ON storage.objects;
CREATE POLICY "maple_products_admin_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'maple-products' AND public.is_admin())
  WITH CHECK (bucket_id = 'maple-products' AND public.is_admin());

DROP POLICY IF EXISTS "maple_products_admin_delete" ON storage.objects;
CREATE POLICY "maple_products_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'maple-products' AND public.is_admin());

-- Triggers updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_maple_products_updated_at ON public.products;
CREATE TRIGGER trg_maple_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_maple_settings_updated_at ON public.store_settings;
CREATE TRIGGER trg_maple_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_maple_presets_updated_at ON public.price_presets;
CREATE TRIGGER trg_maple_presets_updated_at
  BEFORE UPDATE ON public.price_presets
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_maple_orders_updated_at ON public.orders;
CREATE TRIGGER trg_maple_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- El precio de costo es privado. El catálogo público solo puede leer las demás columnas.
REVOKE SELECT ON public.products FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, sku, title, brand, department, category_id, price_preset_id, currency, price, compare_at_price, sizes, sold_out_sizes, colors, fit_note, description, image_url, image_path, extra_images, status, featured, is_new, badge_text, sort_order, created_at, updated_at) ON public.products TO anon, authenticated;
CREATE OR REPLACE FUNCTION public.get_admin_products() RETURNS SETOF public.products LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.products WHERE public.is_admin() ORDER BY sort_order LIMIT 1000;
$$;
REVOKE ALL ON FUNCTION public.get_admin_products() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_products() TO authenticated;
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Analytics installation (also available separately as supabase/analytics.sql).
-- Private analytics: only anonymous session IDs, event type, product ID and timestamp.
-- No customer contact, address, query string or order data is stored in this table.
CREATE TABLE IF NOT EXISTS public.store_analytics_events (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('page_view', 'product_view')),
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_store_events_created_kind ON public.store_analytics_events (created_at DESC, kind);
CREATE INDEX IF NOT EXISTS idx_store_events_session_created ON public.store_analytics_events (session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_events_product_created ON public.store_analytics_events (product_id, created_at DESC) WHERE kind = 'product_view';
ALTER TABLE public.store_analytics_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.store_analytics_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.track_store_event(p_event_id UUID, p_session_id UUID, p_kind TEXT, p_product_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_event_id IS NULL OR p_session_id IS NULL OR p_kind NOT IN ('page_view', 'product_view') OR p_kind IS NULL THEN RETURN FALSE; END IF;
  IF (p_kind = 'page_view' AND p_product_id IS NOT NULL) OR (p_kind = 'product_view' AND p_product_id IS NULL) THEN RETURN FALSE; END IF;
  IF p_kind = 'product_view' AND NOT EXISTS (SELECT 1 FROM public.products WHERE id = p_product_id AND status = 'active') THEN RETURN FALSE; END IF;
  IF (SELECT count(*) FROM public.store_analytics_events WHERE session_id = p_session_id AND created_at >= now() - interval '1 day') >= 200 THEN RETURN FALSE; END IF;
  INSERT INTO public.store_analytics_events (id, session_id, kind, product_id)
    VALUES (p_event_id, p_session_id, p_kind, p_product_id) ON CONFLICT (id) DO NOTHING;
  RETURN TRUE;
END;
$$;
REVOKE ALL ON FUNCTION public.track_store_event(UUID, UUID, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_store_event(UUID, UUID, TEXT, UUID) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_store_analytics()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  today DATE := (now() AT TIME ZONE 'America/Havana')::date;
  result JSONB;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE = '42501'; END IF;
  SELECT jsonb_build_object(
    'today', (SELECT count(*) FROM public.store_analytics_events e WHERE e.kind='page_view' AND e.created_at >= (today::timestamp AT TIME ZONE 'America/Havana') AND e.created_at < ((today + 1)::timestamp AT TIME ZONE 'America/Havana')),
    'last_7_days', (SELECT count(*) FROM public.store_analytics_events e WHERE e.kind='page_view' AND e.created_at >= ((today - 6)::timestamp AT TIME ZONE 'America/Havana')),
    'last_30_days', (SELECT count(*) FROM public.store_analytics_events e WHERE e.kind='page_view' AND e.created_at >= ((today - 29)::timestamp AT TIME ZONE 'America/Havana')),
    'total', (SELECT count(*) FROM public.store_analytics_events e WHERE e.kind='page_view'),
    'sessions_30_days', (SELECT count(DISTINCT e.session_id) FROM public.store_analytics_events e WHERE e.created_at >= ((today - 29)::timestamp AT TIME ZONE 'America/Havana')),
    'product_views_30_days', (SELECT count(*) FROM public.store_analytics_events e WHERE e.kind='product_view' AND e.created_at >= ((today - 29)::timestamp AT TIME ZONE 'America/Havana')),
    'daily', (SELECT jsonb_agg(jsonb_build_object('date', days.d::date, 'views', (SELECT count(*) FROM public.store_analytics_events e WHERE e.kind='page_view' AND e.created_at >= (days.d::date::timestamp AT TIME ZONE 'America/Havana') AND e.created_at < ((days.d::date + 1)::timestamp AT TIME ZONE 'America/Havana'))) ORDER BY days.d) FROM generate_series(today - 6, today, interval '1 day') days(d)),
    'top_products', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'sku', r.sku, 'views', r.views) ORDER BY r.views DESC, r.title) FROM (SELECT p.id, p.title, p.sku, count(*) AS views FROM public.store_analytics_events e JOIN public.products p ON p.id=e.product_id WHERE e.kind='product_view' AND e.created_at >= ((today - 29)::timestamp AT TIME ZONE 'America/Havana') GROUP BY p.id, p.title, p.sku ORDER BY views DESC, p.title LIMIT 5) r), '[]'::jsonb)
  ) INTO result;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_store_analytics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_store_analytics() TO authenticated;
