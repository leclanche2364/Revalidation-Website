-- Review before applying. Extends the existing worker event table.
ALTER TABLE public.website_events
  ADD COLUMN IF NOT EXISTS first_page text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_source text NOT NULL DEFAULT '';
ALTER TABLE public.website_events DROP CONSTRAINT IF EXISTS website_events_event_type_check;
ALTER TABLE public.website_events ADD CONSTRAINT website_events_event_type_check
  CHECK (event_type IN ('pageview', 'download_click', 'qr_impression', 'go_click'));
CREATE INDEX IF NOT EXISTS website_events_go_campaign_idx
  ON public.website_events (campaign, created_at DESC) WHERE event_type = 'go_click';
