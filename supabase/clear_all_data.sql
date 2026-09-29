-- Script to clear all data for a fresh test.
-- This uses CASCADE to automatically handle foreign key dependencies (e.g. sales relying on customers).

TRUNCATE TABLE 
    public.purchases,
    public.sales,
    public.agent_dispatches,
    public.agent_requirements,
    public.ledger_entries,
    public.commodities,
    public.farmers,
    public.agents,
    public.customers
CASCADE;

-- Optional: If you want to reset sequences (though UUIDs don't use sequences, it's good practice if you had auto-incrementing integers anywhere).
