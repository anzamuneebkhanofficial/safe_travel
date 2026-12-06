ALTER TABLE trips
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '24 hours');

CREATE OR REPLACE FUNCTION cleanup_expired_rows()
RETURNS trigger AS $$
BEGIN
  DELETE FROM trips WHERE expires_at <= now();
  DELETE FROM road_reports WHERE expires_at <= now();
  DELETE FROM trip_shares WHERE expires_at <= now();
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cleanup_trips ON trips;
CREATE TRIGGER trg_cleanup_trips
  AFTER INSERT ON trips
  FOR EACH STATEMENT
  EXECUTE FUNCTION cleanup_expired_rows();

DROP TRIGGER IF EXISTS trg_cleanup_reports ON road_reports;
CREATE TRIGGER trg_cleanup_reports
  AFTER INSERT ON road_reports
  FOR EACH STATEMENT
  EXECUTE FUNCTION cleanup_expired_rows();

DROP TRIGGER IF EXISTS trg_cleanup_shares ON trip_shares;
CREATE TRIGGER trg_cleanup_shares
  AFTER INSERT ON trip_shares
  FOR EACH STATEMENT
  EXECUTE FUNCTION cleanup_expired_rows();
