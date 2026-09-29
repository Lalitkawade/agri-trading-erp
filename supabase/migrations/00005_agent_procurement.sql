-- 1. Create Agent Requirements Table
CREATE TABLE public.agent_requirements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date DATE NOT NULL,
    agent_id UUID REFERENCES public.agents(id) NOT NULL,
    commodity TEXT NOT NULL,
    required_quantity NUMERIC NOT NULL,
    expected_rate NUMERIC,
    destination TEXT,
    notes TEXT,
    status TEXT DEFAULT 'Pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 2. Modify Purchases Table
-- We add agent_requirement_id and expense fields.
ALTER TABLE public.purchases
ADD COLUMN agent_requirement_id UUID REFERENCES public.agent_requirements(id),
ADD COLUMN hamali NUMERIC DEFAULT 0,
ADD COLUMN tolai NUMERIC DEFAULT 0,
ADD COLUMN transport NUMERIC DEFAULT 0,
ADD COLUMN other_charges NUMERIC DEFAULT 0,
ADD COLUMN net_purchase_amount NUMERIC DEFAULT 0;

-- Note: We will use the existing ledger_entries table to record advances and final agent debits.

-- RLS
ALTER TABLE public.agent_requirements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations for public on agent_requirements" ON public.agent_requirements FOR ALL USING (true);
