-- Migration: Remove Obsolete Consignments Table
-- The 'consignments' table has been superseded by 'agent_requirements' and 'agent_dispatches'.

DROP TABLE IF EXISTS public.consignments;
