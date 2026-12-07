ALTER TABLE trips DROP CONSTRAINT IF EXISTS trips_vehicle_check;
ALTER TABLE trips ADD CONSTRAINT trips_vehicle_check CHECK (vehicle IN ('car', 'motorcycle', 'walking'));
