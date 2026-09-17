"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { supabase } from "@/utils/supabase/client";

export interface Farmer {
  id: string;
  name: string;
  village: string;
  phone: string;
  balance: number;
}

export interface Agent {
  id: string;
  name: string;
  location: string;
  phone: string;
  balance: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  balance: number;
  address?: string;
  state?: string;
  state_code?: string;
  gstin?: string;
}

export interface Transaction {
  id: string;
  type: "Purchase" | "Sale" | "Consignment" | "Advance" | "Payment" | "Settlement" | "Expense";
  entity: string;
  entity_id?: string;
  reference_id?: string;
  display_id?: string;
  amount: string;
  date: string;
  status: "Completed" | "Pending";
}

export interface Expense {
  id: string;
  category: string;
  amount: number;
  description: string;
  date: string;
}

export interface Commodity {
  id: string;
  name: string;
  unit: string;
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
  manager: string;
  capacity: string;
}

interface StoreState {
  farmers: Farmer[];
  addFarmer: (farmer: Omit<Farmer, "id">) => Promise<void>;
  updateFarmer: (farmer: Farmer) => Promise<void>;
  updateFarmerBalance: (id: string, amountToAdd: number) => Promise<void>;
  agents: Agent[];
  addAgent: (agent: Omit<Agent, "id">) => Promise<void>;
  updateAgent: (agent: Agent) => Promise<void>;
  customers: Customer[];
  addCustomer: (customer: Omit<Customer, "id">) => Promise<void>;
  updateCustomer: (customer: Customer) => Promise<void>;
  updateCustomerBalance: (id: string, amountToAdd: number) => Promise<void>;
  transactions: Transaction[];
  addTransaction: (tx: Omit<Transaction, "id"> & { display_id?: string }) => Promise<void>;
  expenses: Expense[];
  addExpense: (expense: Omit<Expense, "id">) => Promise<void>;
  commodities: Commodity[];
  addCommodity: (commodity: Commodity) => void;
  warehouses: Warehouse[];
  addWarehouse: (warehouse: Warehouse) => void;
  purchases: any[];
  addPurchase: (purchase: any) => void;
  sales: any[];
  addSale: (sale: any) => void;
  consignments: any[];
  addConsignment: (consignment: any) => void;
  settleConsignment: (id: string, grossSale: number, commissionPercent: number, netRealization: number, agentId: string) => Promise<void>;
  loading: boolean;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (isOpen: boolean) => void;
}

const StoreContext = createContext<StoreState | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [consignments, setConsignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Fetch initial data
  useEffect(() => {
    async function loadData() {
      try {
        const [
          { data: farmersData },
          { data: agentsData },
          { data: customersData },
          { data: ledgerData },
          { data: commoditiesData },
          { data: warehousesData },
          { data: purchasesData },
          { data: salesData },
          { data: consignmentsData }
        ] = await Promise.all([
          supabase.from("farmers").select("*").order("created_at", { ascending: false }),
          supabase.from("agents").select("*").order("created_at", { ascending: false }),
          supabase.from("customers").select("*").order("created_at", { ascending: false }),
          supabase.from("ledger_entries").select("*").order("created_at", { ascending: false }),
          supabase.from("commodities").select("*").order("name", { ascending: true }),
          supabase.from("warehouses").select("*").order("name", { ascending: true }),
          supabase.from("purchases").select("*").order("date", { ascending: false }),
          supabase.from("sales").select("*").order("date", { ascending: false }),
          supabase.from("consignments").select("*").order("date", { ascending: false })
        ]);

        if (farmersData) setFarmers(farmersData);
        if (agentsData) setAgents(agentsData);
        if (customersData) setCustomers(customersData);
        if (commoditiesData) setCommodities(commoditiesData);
        if (warehousesData) {
          setWarehouses(warehousesData.map((w: any) => ({
            id: w.code,
            name: w.name,
            location: w.location,
            manager: w.manager,
            capacity: `${w.max_capacity} Qtl`
          })));
        }
        
        if (purchasesData) setPurchases(purchasesData);
        if (salesData) setSales(salesData);
        if (consignmentsData) setConsignments(consignmentsData);

        if (ledgerData) {
          // Map ledger to transactions
          const mappedTxs = ledgerData.map((row: any) => {
            // Find Entity Name
            let entityName = row.entity_type;
            if (row.entity_type === 'farmer' && farmersData) {
              const f = farmersData.find(f => f.id === row.entity_id);
              if (f) entityName = f.name;
            } else if (row.entity_type === 'agent' && agentsData) {
              const a = agentsData.find(a => a.id === row.entity_id);
              if (a) entityName = a.name;
            } else if (row.entity_type === 'customer' && customersData) {
              const c = customersData.find(c => c.id === row.entity_id);
              if (c) entityName = c.name;
            } else if (row.type === 'Expense') {
              entityName = row.expense_category || 'Expense';
            }

            // Find Display ID
            let displayId = row.id.substring(0, 8);
            if (row.type === 'Purchase' && purchasesData) {
              const p = purchasesData.find(p => p.id === row.reference_id || (p.date === row.date && Number(p.total_amount) === Number(row.amount)));
              if (p) displayId = p.receipt_no;
            } else if (row.type === 'Sale' && salesData) {
              const s = salesData.find(s => s.id === row.reference_id || (s.date === row.date && Number(s.total_amount) === Number(row.amount)));
              if (s) displayId = s.invoice_no;
            } else if (row.type === 'Consignment' && consignmentsData) {
              // Consignment amount is 0 in ledger, so just match by date and agent if possible, or fallback
              const c = consignmentsData.find(c => c.id === row.reference_id || (c.date === row.date && c.agent_id === row.entity_id));
              if (c) displayId = c.dispatch_no;
            } else if (row.type === 'Expense') {
              if (row.description && row.description.includes('dispatch ')) {
                displayId = row.description.split('dispatch ')[1];
              } else {
                displayId = `EXP-${row.id.substring(0, 5).toUpperCase()}`;
              }
            } else if (row.type === 'Settlement') {
              if (row.description && row.description.includes('Consignment ')) {
                displayId = row.description.split('Consignment ')[1];
              } else {
                displayId = `SET-${row.id.substring(0, 5).toUpperCase()}`;
              }
            } else if (row.type === 'Advance' || row.type === 'Payment') {
              displayId = `PAY-${row.id.substring(0, 5).toUpperCase()}`;
            }

            return {
              id: row.id,
              display_id: displayId,
              type: row.type,
              entity: entityName,
              amount: `₹ ${Number(row.amount).toLocaleString()}`,
              date: row.date,
              status: row.status
            };
          });
          setTransactions(mappedTxs);
          
          // Map expenses
          const mappedExpenses = ledgerData
            .filter((row: any) => row.type === "Expense")
            .map((row: any) => ({
              id: row.id,
              category: row.expense_category || "General",
              amount: Number(row.amount),
              description: row.description || "",
              date: row.date
            }));
          setExpenses(mappedExpenses);
        }
      } catch (error) {
        console.error("Error loading data from Supabase:", error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const addFarmer = async (farmer: Omit<Farmer, "id">) => {
    const { data, error } = await supabase.from("farmers").insert([farmer]).select().single();
    if (error) {
      console.error(error);
      return;
    }
    setFarmers((prev) => [data, ...prev]);

    // Track advance given if balance is negative
    if (farmer.balance < 0) {
      const advanceEntry = {
        type: "Advance",
        entity_id: data.id,
        entity_type: "farmer",
        amount: Math.abs(farmer.balance),
        date: new Date().toISOString().split('T')[0],
        status: "Completed",
        description: "Initial Balance Advance"
      };
      await supabase.from("ledger_entries").insert([advanceEntry]);
    }
  };

  const updateFarmerBalance = async (id: string, amountToAdd: number) => {
    const farmer = farmers.find(f => f.id === id);
    if (!farmer) return;
    const newBalance = Number(farmer.balance) + amountToAdd;
    
    const { error } = await supabase.from("farmers").update({ balance: newBalance }).eq("id", id);
    if (!error) {
      setFarmers(prev => prev.map(f => f.id === id ? { ...f, balance: newBalance } : f));
    }
  };

  const updateFarmer = async (farmer: Farmer) => {
    const { error } = await supabase.from("farmers").update(farmer).eq("id", farmer.id);
    if (!error) {
      setFarmers(prev => prev.map(f => f.id === farmer.id ? farmer : f));
    }
  };

  const updateCustomerBalance = async (id: string, amountToAdd: number) => {
    const customer = customers.find(c => c.id === id);
    if (!customer) return;
    const newBalance = Number(customer.balance) + amountToAdd;
    
    const { error } = await supabase.from("customers").update({ balance: newBalance }).eq("id", id);
    if (!error) {
      setCustomers(prev => prev.map(c => c.id === id ? { ...c, balance: newBalance } : c));
    }
  };

  const addAgent = async (agent: Omit<Agent, "id">) => {
    const { data, error } = await supabase.from("agents").insert([agent]).select().single();
    if (!error && data) {
      setAgents((prev) => [data, ...prev]);
    }
  };

  const updateAgent = async (agent: Agent) => {
    const { error } = await supabase.from("agents").update(agent).eq("id", agent.id);
    if (!error) {
      setAgents(prev => prev.map(a => a.id === agent.id ? agent : a));
    }
  };

  const addCustomer = async (customer: Omit<Customer, "id">) => {
    const { data, error } = await supabase.from("customers").insert([customer]).select().single();
    if (!error && data) {
      setCustomers((prev) => [data, ...prev]);
    }
  };

  const updateCustomer = async (customer: Customer) => {
    const { error } = await supabase.from("customers").update(customer).eq("id", customer.id);
    if (!error) {
      setCustomers(prev => prev.map(c => c.id === customer.id ? customer : c));
    }
  };

  const addTransaction = async (tx: Omit<Transaction, "id"> & { display_id?: string }) => {
    // For local UI immediately
    let prefix = "TXN";
    if (tx.type === "Purchase") prefix = "RCPT";
    else if (tx.type === "Sale") prefix = "INV";
    else if (tx.type === "Consignment") prefix = "DSP";
    else if (tx.type === "Expense") prefix = "EXP";
    else if (tx.type === "Settlement") prefix = "SET";
    
    // For local UI we can use the passed reference_id or generate a temp one
    let tempId = tx.display_id || `${prefix}-${Date.now().toString().slice(-6)}`;
    
    // For Purchases, Sales, Consignments we map to the exact document ID on load. 
    // Here we can just use tempId because reload will fix it.
    
    setTransactions(prev => [{ ...tx, id: tempId }, ...prev]);
    
    // In a real app we would map tx to the ledger_entries schema completely
    const amountNum = Number(tx.amount.replace(/[^0-9.-]+/g,""));
    
    // Determine entity type for the DB enum (farmer, agent, customer)
    let dbEntityType = "farmer";
    if (tx.type === "Sale") dbEntityType = "customer";
    if (tx.type === "Consignment" || tx.type === "Settlement" && tx.entity?.toLowerCase().includes("agent")) dbEntityType = "agent";
    
    await supabase.from("ledger_entries").insert([{
      type: tx.type,
      entity_type: dbEntityType,
      entity_id: tx.entity_id || null,
      reference_id: tx.reference_id || null,
      amount: amountNum,
      date: new Date().toISOString().split('T')[0],
      status: tx.status
    }]);
  };

  const addExpense = async (expense: Omit<Expense, "id">) => {
    const tempId = `EXP-TEMP-${Date.now()}`;
    setExpenses((prev) => [{ ...expense, id: tempId }, ...prev]);
    
    const entry = {
      type: "Expense",
      amount: expense.amount,
      expense_category: expense.category,
      description: expense.description,
      date: expense.date,
      status: "Completed"
    };
    
    await supabase.from("ledger_entries").insert([entry]);
    
    addTransaction({
      type: "Expense",
      entity: expense.category,
      amount: `₹ ${expense.amount.toLocaleString()}`,
      date: expense.date,
      status: "Completed"
    });
  };

  const addWarehouse = (warehouse: Warehouse) => {
    setWarehouses(prev => [...prev, warehouse]);
  };

  const addCommodity = (commodity: Commodity) => {
    setCommodities(prev => [...prev, commodity]);
  };

  const addPurchase = (purchase: any) => {
    setPurchases(prev => [purchase, ...prev]);
  };

  const addSale = (sale: any) => {
    setSales(prev => [sale, ...prev]);
  };

  const addConsignment = (consignment: any) => {
    setConsignments(prev => [consignment, ...prev]);
  };

  const settleConsignment = async (id: string, grossSale: number, commissionPercent: number, netRealization: number, agentId: string) => {
    // 1. Update Consignment in Supabase
    const { error: consignmentError } = await supabase.from("consignments")
      .update({
        status: "Settled",
        gross_sale: grossSale,
        commission_percent: commissionPercent,
        net_realization: netRealization,
        net_pl: netRealization // default since cost_basis is 0
      })
      .eq("dispatch_no", id);

    if (consignmentError) {
      console.error("Failed to settle consignment:", consignmentError);
      return;
    }

    // 2. Create Ledger Entry for Settlement
    const entry = {
      type: "Settlement",
      entity_id: agentId,
      entity_type: "agent",
      amount: netRealization,
      date: new Date().toISOString().split('T')[0],
      status: "Completed",
      description: `Settlement for Consignment ${id}`
    };

    const { error: ledgerError } = await supabase.from("ledger_entries").insert([entry]);
    if (ledgerError) {
      console.error("Failed to create ledger entry for settlement:", ledgerError);
    }

    // 3. Update agent balance locally and in DB
    const agent = agents.find(a => a.id === agentId);
    if (agent) {
      const newBalance = Number(agent.balance) + netRealization;
      await supabase.from("agents").update({ balance: newBalance }).eq("id", agentId);
      setAgents(prev => prev.map(a => a.id === agentId ? { ...a, balance: newBalance } : a));
    }

    // Optional: We can add a transaction to visually show the settlement in the generic ledger view
    addTransaction({
      type: "Settlement",
      entity: agent?.name || "Agent",
      amount: `₹ ${netRealization.toLocaleString()}`,
      date: new Date().toISOString().split('T')[0],
      status: "Completed"
    });
  };

  return (
    <StoreContext.Provider value={{ farmers, addFarmer, updateFarmer, updateFarmerBalance, agents, addAgent, updateAgent, customers, addCustomer, updateCustomer, updateCustomerBalance, transactions, addTransaction, expenses, addExpense,
        commodities,
        addCommodity,
        warehouses,
        addWarehouse,
        purchases,
        addPurchase,
        sales,
        addSale,
        consignments,
        addConsignment,
        settleConsignment,
        loading,
        isMobileMenuOpen,
        setIsMobileMenuOpen,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used within StoreProvider");
  return context;
}
