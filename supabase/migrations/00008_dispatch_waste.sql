-- Migration: Add waste_kg to agent_dispatches
ALTER TABLE public.agent_dispatches ADD COLUMN IF NOT EXISTS waste_kg NUMERIC DEFAULT 0;
