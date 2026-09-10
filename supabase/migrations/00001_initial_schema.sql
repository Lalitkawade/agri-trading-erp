-- Initial Schema for Agri-Trading ERP

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Farmers
CREATE TABLE public.farmers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    village TEXT,
    phone TEXT,
    balance NUMERIC DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 2. Agents
CREATE TABLE public.agents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    location TEXT,
    phone TEXT,
    balance NUMERIC DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 3. Customers
CREATE TABLE public.customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    phone TEXT,
    balance NUMERIC DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 4. Ledger Entries (Replacing Generic Transactions Array)
CREATE TABLE public.ledger_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type TEXT NOT NULL, -- 'Purchase', 'Sale', 'Advance', 'Payment', 'Settlement', 'Expense'
    reference_id UUID, -- Links to purchases, sales, or consignments
    entity_id UUID, -- Links to farmer, agent, or customer
    entity_type TEXT, -- 'farmer', 'agent', 'customer'
    amount NUMERIC NOT NULL,
    date DATE NOT NULL,
    status TEXT DEFAULT 'Completed',
    description TEXT,
    expense_category TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 5. Purchases
CREATE TABLE public.purchases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    receipt_no TEXT NOT NULL UNIQUE,
    date DATE NOT NULL,
    farmer_id UUID REFERENCES public.farmers(id),
    commodity TEXT NOT NULL,
    godown TEXT,
    gross_weight NUMERIC NOT NULL,
    waste_percent NUMERIC DEFAULT 0,
    expected_waste NUMERIC DEFAULT 0,
    unit_price NUMERIC NOT NULL,
    total_amount NUMERIC NOT NULL,
    net_payable NUMERIC NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 6. Sales
CREATE TABLE public.sales (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_no TEXT NOT NULL UNIQUE,
    date DATE NOT NULL,
    customer_id UUID REFERENCES public.customers(id),
    commodity TEXT NOT NULL,
    quantity NUMERIC NOT NULL,
    unit TEXT DEFAULT 'Qtl',
    rate NUMERIC NOT NULL,
    loading_charge NUMERIC DEFAULT 0,
    total_amount NUMERIC NOT NULL,
    status TEXT DEFAULT 'Pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 7. Consignments
CREATE TABLE public.consignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    dispatch_no TEXT NOT NULL UNIQUE,
    date DATE NOT NULL,
    agent_id UUID REFERENCES public.agents(id),
    commodity TEXT NOT NULL,
    quantity NUMERIC NOT NULL,
    unit TEXT DEFAULT 'Qtl',
    vehicle_no TEXT,
    transporter TEXT,
    freight_cost NUMERIC DEFAULT 0,
    advance_paid NUMERIC DEFAULT 0,
    status TEXT DEFAULT 'In Transit',
    gross_sale NUMERIC,
    commission_percent NUMERIC,
    net_realization NUMERIC,
    cost_basis NUMERIC,
    net_pl NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Set up Row Level Security (RLS)
-- For development purposes, we will allow anonymous access.
-- WARNING: In production, you must update these policies to require authentication.

ALTER TABLE public.farmers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations for public on farmers" ON public.farmers FOR ALL USING (true);
CREATE POLICY "Allow all operations for public on agents" ON public.agents FOR ALL USING (true);
CREATE POLICY "Allow all operations for public on customers" ON public.customers FOR ALL USING (true);
CREATE POLICY "Allow all operations for public on ledger_entries" ON public.ledger_entries FOR ALL USING (true);
CREATE POLICY "Allow all operations for public on purchases" ON public.purchases FOR ALL USING (true);
CREATE POLICY "Allow all operations for public on sales" ON public.sales FOR ALL USING (true);
CREATE POLICY "Allow all operations for public on consignments" ON public.consignments FOR ALL USING (true);
