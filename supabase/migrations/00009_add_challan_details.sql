ALTER TABLE public.agent_dispatches 
ADD COLUMN bags NUMERIC DEFAULT 0,
ADD COLUMN broker_name TEXT,
ADD COLUMN vehicle_owner TEXT,
ADD COLUMN transport_name TEXT,
ADD COLUMN driver_mobile TEXT,
ADD COLUMN license_no TEXT;
