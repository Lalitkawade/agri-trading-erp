CREATE TABLE public.agent_dispatches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agent_requirement_id UUID REFERENCES public.agent_requirements(id) NOT NULL,
    date DATE NOT NULL,
    quantity NUMERIC NOT NULL,
    vehicle_no TEXT,
    driver_name TEXT,
    freight_cost NUMERIC DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

ALTER TABLE public.agent_dispatches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for public on agent_dispatches" ON public.agent_dispatches FOR ALL USING (true);
