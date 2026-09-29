ALTER TABLE public.agent_dispatches ADD COLUMN extra_charges JSONB DEFAULT '[]'::jsonb;
