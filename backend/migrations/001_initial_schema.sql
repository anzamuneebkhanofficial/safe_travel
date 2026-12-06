CREATE TABLE IF NOT EXISTS schema_migrations (
  filename TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS advisory_sources (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  website_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS advisories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_id BIGINT NOT NULL REFERENCES advisory_sources(id) ON DELETE RESTRICT,
  country_code CHAR(2) NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('closure','construction','restriction','event','flood','fog','snow','landslide','wildfire','hazard')),
  severity TEXT NOT NULL CHECK (severity IN ('low','medium','high')),
  full_closure BOOLEAN NOT NULL DEFAULT false,
  title VARCHAR(120) NOT NULL,
  details VARCHAR(500),
  source_url TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
  radius_m INTEGER NOT NULL CHECK (radius_m BETWEEN 50 AND 20000),
  starts_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL CHECK (expires_at > starts_at),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source_url, lat, lng, starts_at)
);

CREATE INDEX IF NOT EXISTS advisories_active_idx ON advisories (country_code, expires_at);
CREATE INDEX IF NOT EXISTS advisories_area_idx ON advisories (lat, lng);

CREATE TABLE IF NOT EXISTS api_usage_daily (
  day DATE NOT NULL,
  service TEXT NOT NULL CHECK (service IN ('routes','places','photos','weather','air','incidents')),
  calls INTEGER NOT NULL DEFAULT 0 CHECK (calls >= 0),
  PRIMARY KEY (day, service)
);

CREATE TABLE IF NOT EXISTS trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash CHAR(64) NOT NULL,
  title VARCHAR(120) NOT NULL,
  vehicle TEXT NOT NULL CHECK (vehicle IN ('car','motorcycle')),
  departure_at TIMESTAMPTZ,
  preferences JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS trips_expiry_idx ON trips (expires_at);

CREATE TABLE IF NOT EXISTS trip_stops (
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  position SMALLINT NOT NULL CHECK (position BETWEEN 0 AND 11),
  place_id TEXT,
  own_lat DOUBLE PRECISION CHECK (own_lat BETWEEN -90 AND 90),
  own_lng DOUBLE PRECISION CHECK (own_lng BETWEEN -180 AND 180),
  label VARCHAR(80),
  stay_min SMALLINT NOT NULL DEFAULT 0 CHECK (stay_min BETWEEN 0 AND 1440),
  preferred_arrival TIMESTAMPTZ,
  is_optional BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (trip_id, position),
  CHECK (place_id IS NOT NULL OR (own_lat IS NOT NULL AND own_lng IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS road_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('accident','traffic_block','road_closed','flood','fog','snow','damaged_road','breakdown','danger','other')),
  description VARCHAR(200),
  description_approved BOOLEAN NOT NULL DEFAULT false,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
  device_hash CHAR(64) NOT NULL,
  status TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified','confirmed','removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS road_reports_active_idx ON road_reports (expires_at) WHERE status <> 'removed';
CREATE INDEX IF NOT EXISTS road_reports_area_idx ON road_reports (lat, lng);
CREATE INDEX IF NOT EXISTS road_reports_device_idx ON road_reports (device_hash, created_at);

CREATE TABLE IF NOT EXISTS report_votes (
  report_id UUID NOT NULL REFERENCES road_reports(id) ON DELETE CASCADE,
  device_hash CHAR(64) NOT NULL,
  vote TEXT NOT NULL CHECK (vote IN ('still_there','gone')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (report_id, device_hash)
);

CREATE TABLE IF NOT EXISTS trip_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  view_token_hash CHAR(64) NOT NULL UNIQUE,
  owner_token_hash CHAR(64) NOT NULL,
  destination_label VARCHAR(80) NOT NULL,
  last_lat DOUBLE PRECISION CHECK (last_lat BETWEEN -90 AND 90),
  last_lng DOUBLE PRECISION CHECK (last_lng BETWEEN -180 AND 180),
  last_seen_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS trip_shares_expiry_idx ON trip_shares (expires_at);
