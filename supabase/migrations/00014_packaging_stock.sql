-- 14. Packing & Yard Store Stock Maintenance (स्टॉक मेन्टेन करणे)
CREATE TABLE IF NOT EXISTS public.packing_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    unit TEXT NOT NULL DEFAULT 'Pcs',
    min_stock NUMERIC NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

CREATE TABLE IF NOT EXISTS public.packing_stock_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID REFERENCES public.packing_items(id) ON DELETE CASCADE NOT NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    type TEXT NOT NULL CHECK (type IN ('IN', 'OUT')),
    quantity NUMERIC NOT NULL CHECK (quantity > 0),
    rate NUMERIC NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Index for faster lookups by item and date
CREATE INDEX IF NOT EXISTS idx_packing_stock_logs_item_id ON public.packing_stock_logs(item_id);
CREATE INDEX IF NOT EXISTS idx_packing_stock_logs_date ON public.packing_stock_logs(date DESC);

-- RLS Policies
ALTER TABLE public.packing_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packing_stock_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all operations for public on packing_items" ON public.packing_items;
CREATE POLICY "Allow all operations for public on packing_items" ON public.packing_items FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow all operations for public on packing_stock_logs" ON public.packing_stock_logs;
CREATE POLICY "Allow all operations for public on packing_stock_logs" ON public.packing_stock_logs FOR ALL USING (true);

-- Seed default yard stock items
INSERT INTO public.packing_items (name, unit, min_stock)
VALUES
    ('Bardana', 'Pcs', 100),
    ('Red Bag', 'Pcs', 100),
    ('Brown Bag', 'Pcs', 100),
    ('Tangus', 'Roll', 10)
ON CONFLICT (name) DO NOTHING;
