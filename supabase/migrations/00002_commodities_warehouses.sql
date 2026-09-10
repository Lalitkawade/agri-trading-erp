-- 8. Commodities
CREATE TABLE public.commodities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    unit TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 9. Warehouses
CREATE TABLE public.warehouses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    location TEXT,
    manager TEXT,
    max_capacity NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Note: In a full ERP, you would track stock per warehouse using a ledger, 
-- but we will use the purchases and sales tables to derive stock for now.

ALTER TABLE public.commodities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations for public on commodities" ON public.commodities FOR ALL USING (true);
CREATE POLICY "Allow all operations for public on warehouses" ON public.warehouses FOR ALL USING (true);
