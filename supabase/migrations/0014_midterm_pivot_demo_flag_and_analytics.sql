-- 0014: Pivot a Media Estadía (1-6 meses), exclusión de propiedades demo en producción
-- y tabla liviana de telemetría Lean Startup (`analytics_events`).

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE public.properties
SET is_demo = TRUE
WHERE
  slug IN (
    'estudio-de-lujo-ideal-para-descansar',
    'departamento-de-prueba',
    'loft-luminoso-palermo-soho'
  )
  OR slug LIKE 'e4s%'
  OR LOWER(title) LIKE '%prueba%'
  OR LOWER(title) LIKE '%fixture%'
  OR LOWER(title) LIKE '%demostraci%'
  OR (base_currency = 'ARS' AND nightly_rate < 1000);

CREATE INDEX IF NOT EXISTS idx_properties_public_live_corridor
  ON public.properties (corridor, created_at DESC)
  WHERE is_published = TRUE
    AND estado_regulatorio = 'activo'
    AND is_demo = FALSE;

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL,
  corridor TEXT,
  property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  currency TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_name_created
  ON public.analytics_events (event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_corridor_created
  ON public.analytics_events (corridor, created_at DESC);

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "analytics_events_select_superadmin" ON public.analytics_events;
CREATE POLICY "analytics_events_select_superadmin"
  ON public.analytics_events
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles pr
      WHERE pr.id = (SELECT auth.uid())
        AND pr.role = 'SUPERADMIN'
    )
  );

GRANT SELECT, INSERT ON public.analytics_events TO service_role;
