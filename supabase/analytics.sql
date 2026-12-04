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
