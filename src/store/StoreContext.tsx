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


export interface Transaction {
  id: string;
  type: "Purchase" | "Sale" | "Advance" | "Payment" | "Settlement" | "Expense";
  entity: string;
  entity_id?: string;
  reference_id?: string;
  display_id?: string;
  amount: string;
  date: string;
  created_at?: string;
  status: "Completed" | "Pending";
  description?: string;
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



interface StoreState {
  farmers: Farmer[];
  addFarmer: (farmer: Omit<Farmer, "id">) => Promise<void>;
  updateFarmer: (farmer: Farmer) => Promise<void>;
  updateFarmerBalance: (id: string, amountToAdd: number) => Promise<void>;
  recordFarmerPayment: (farmerId: string, amount: number, type: "Advance" | "Payment" | "Settlement", mode: string, referenceNo?: string, notes?: string, date?: string) => Promise<void>;
  agents: Agent[];
  addAgent: (agent: Omit<Agent, "id">) => Promise<Agent | undefined>;
  updateAgent: (agent: Agent) => Promise<void>;
  updateAgentBalance: (id: string, amountToAdd: number) => Promise<void>;
  recordAgentPayment: (agentId: string, amount: number, type: "Advance" | "Payment" | "Settlement", mode: string, referenceNo?: string, notes?: string, date?: string) => Promise<void>;
  transactions: Transaction[];
  addTransaction: (tx: Omit<Transaction, "id"> & { display_id?: string }) => Promise<void>;
  expenses: Expense[];
  addExpense: (expense: Omit<Expense, "id">) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  commodities: Commodity[];
  addCommodity: (commodity: Commodity) => void;
  updateCommodity: (commodity: Commodity, options?: { mergeIntoId?: string }) => Promise<{ merged: boolean }>;
  deleteCommodity: (id: string) => Promise<void>;

  purchases: any[];
  addPurchase: (purchase: any) => void;
  updatePurchase: (purchase: any) => Promise<void>;
  deletePurchase: (id: string) => Promise<void>;
  sales: any[];
  addSale: (sale: any) => void;
  agentRequirements: any[];
  addAgentRequirement: (req: any) => Promise<void>;
  updateAgentRequirement: (req: any) => Promise<void>;
  deleteAgentRequirement: (id: string) => Promise<void>;
  
  agentDispatches: any[];
  addAgentDispatch: (dispatch: any) => Promise<any>;
  updateAgentDispatchMarketFee: (id: string, percent: number, is_paid: boolean) => Promise<void>;
  deleteAgentDispatch: (id: string) => Promise<void>;

  loading: boolean;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (isOpen: boolean) => void;
}

const StoreContext = createContext<StoreState | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);

  const [purchases, setPurchases] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [agentRequirements, setAgentRequirements] = useState<any[]>([]);
  const [agentDispatches, setAgentDispatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Fetch initial data
  useEffect(() => {
    async function loadData() {
      try {
        const [
          { data: farmersData },
          { data: agentsData },
          { data: ledgerData },
          { data: commoditiesData },

          { data: purchasesData },
          { data: salesData },
          { data: reqsData },
          { data: dispatchesData }
        ] = await Promise.all([
          supabase.from("farmers").select("*").order("created_at", { ascending: false }),
          supabase.from("agents").select("*").order("created_at", { ascending: false }),
          supabase.from("ledger_entries").select("*").order("created_at", { ascending: false }),
          supabase.from("commodities").select("*").order("name", { ascending: true }),

          supabase.from("purchases").select("*").order("date", { ascending: false }),
          supabase.from("sales").select("*").order("date", { ascending: false }),
          supabase.from("agent_requirements").select("*").order("date", { ascending: false }),
          supabase.from("agent_dispatches").select("*").order("date", { ascending: false })
        ]);

        if (farmersData) setFarmers(farmersData);
        if (agentsData) setAgents(agentsData);
        if (commoditiesData) setCommodities(commoditiesData);
        if (reqsData) setAgentRequirements(reqsData);
        if (dispatchesData) setAgentDispatches(dispatchesData);

        
        if (purchasesData) setPurchases(purchasesData);
        if (salesData) setSales(salesData);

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
            } else if (row.type === 'Expense') {
              entityName = row.expense_category || 'Expense';
            }

            // Find Display ID
            let displayId = row.id.substring(0, 8);
            if (row.type === 'Purchase' && purchasesData) {
              const p = purchasesData.find(p => p.id === row.reference_id || (p.date === row.date && Number(p.total_amount) === Number(row.amount)));
              if (p) displayId = p.receipt_no;
            } else if (row.type === 'Sale') {
              if (salesData) {
                const s = salesData.find(s => s.id === row.reference_id || (s.date === row.date && Number(s.total_amount) === Number(row.amount)));
                if (s) displayId = s.invoice_no;
              }
              if (displayId === row.id.substring(0, 8) && dispatchesData) {
                const d = dispatchesData.find(d => d.id === row.reference_id);
                if (d) displayId = `DSP-${d.id.substring(0, 5).toUpperCase()}`;
              }
            } else if (row.type === 'Expense') {
              if (row.description && row.description.includes('dispatch ')) {
                displayId = row.description.split('dispatch ')[1];
              } else {
                displayId = `EXP-${row.id.substring(0, 5).toUpperCase()}`;
              }
            } else if (row.type === 'Settlement') {
              displayId = `SET-${row.id.substring(0, 5).toUpperCase()}`;
            } else if (row.type === 'Advance' || row.type === 'Payment') {
              displayId = `PAY-${row.id.substring(0, 5).toUpperCase()}`;
            }

            return {
              id: row.id,
              display_id: displayId,
              type: row.type,
              entity: entityName,
              entity_id: row.entity_id,
              amount: `₹ ${Number(row.amount).toLocaleString()}`,
              date: row.date,
              created_at: row.created_at,
              status: row.status,
              description: row.description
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

  const recordFarmerPayment = async (farmerId: string, amount: number, type: "Advance" | "Payment" | "Settlement", mode: string, referenceNo?: string, notes?: string, date?: string) => {
    const farmer = farmers.find(f => f.id === farmerId);
    if (!farmer) return;
    
    // Determine balance adjustment. If we pay the farmer (Advance or Settlement), the balance goes down (we owe them less, or they owe us more).
    let balanceChange = -Math.abs(amount);
    
    const newBalance = Number(farmer.balance) + balanceChange;
    
    const paymentEntry = {
      type: type,
      entity_id: farmerId,
      entity_type: "farmer",
      amount: amount,
      date: date || new Date().toISOString().split('T')[0],
      status: "Completed",
      description: `[${mode}] ${referenceNo ? 'Ref: '+referenceNo : ''} ${notes || ''}`.trim()
    };
    
    // Update DB
    const { error: insertError } = await supabase.from("ledger_entries").insert([paymentEntry]);
    if (insertError) {
      console.error("Failed to insert payment entry:", insertError);
      return;
    }

    const { error: updateError } = await supabase.from("farmers").update({ balance: newBalance }).eq("id", farmerId);
    if (updateError) {
      console.error("Failed to update farmer balance:", updateError);
      return;
    }
    
    setFarmers(prev => prev.map(f => f.id === farmerId ? { ...f, balance: newBalance } : f));
    
    if (type === "Payment" || type === "Settlement" || type === "Advance") {
      let remainingPayment = amount;
      const { data: unpaidPurchases } = await supabase
        .from("purchases")
        .select("*")
        .eq("farmer_id", farmerId)
        .gt("net_payable", 0)
        .order("date", { ascending: true })
        .order("created_at", { ascending: true });

      if (unpaidPurchases && unpaidPurchases.length > 0) {
        const updates = [];
        const updatedLocalPurchases: any[] = [];

        for (const p of unpaidPurchases) {
          if (remainingPayment <= 0) break;

          let newNetPayable = p.net_payable;
          if (p.net_payable <= remainingPayment) {
            remainingPayment -= p.net_payable;
            newNetPayable = 0;
          } else {
            newNetPayable -= remainingPayment;
            remainingPayment = 0;
          }

          updates.push({ id: p.id, net_payable: newNetPayable });
          updatedLocalPurchases.push({ id: p.id, net_payable: newNetPayable });
        }

        if (updates.length > 0) {
          for (const update of updates) {
            await supabase.from("purchases").update({ net_payable: update.net_payable }).eq("id", update.id);
          }
          
          setPurchases(prev => prev.map(p => {
            const matched = updatedLocalPurchases.find(up => up.id === p.id);
            return matched ? { ...p, net_payable: matched.net_payable } : p;
          }));
        }
      }
    }

    // Create local transaction object to immediately show in UI
    const newTx: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      type: type,
      entity: farmer.name,
      entity_id: farmerId,
      amount: `₹ ${amount.toLocaleString()}`,
      date: paymentEntry.date,
      created_at: new Date().toISOString(),
      status: "Completed",
      description: paymentEntry.description
    };
    setTransactions(prev => [newTx, ...prev]);
  };

  const updateFarmer = async (farmer: Farmer) => {
    const { error } = await supabase.from("farmers").update(farmer).eq("id", farmer.id);
    if (!error) {
      setFarmers(prev => prev.map(f => f.id === farmer.id ? farmer : f));
    }
  };

  const addAgent = async (agent: Omit<Agent, "id">) => {
    const { data, error } = await supabase.from("agents").insert([agent]).select().single();
    if (!error && data) {
      setAgents((prev) => [data, ...prev]);
      return data;
    }
  };

  const updateAgent = async (agent: Agent) => {
    const { error } = await supabase.from("agents").update(agent).eq("id", agent.id);
    if (!error) {
      setAgents(prev => prev.map(a => a.id === agent.id ? agent : a));
    }
  };

  const updateAgentBalance = async (id: string, amountToAdd: number) => {
    const agent = agents.find(a => a.id === id);
    if (!agent) return;
    const newBalance = Number(agent.balance) + amountToAdd;
    
    const { error } = await supabase.from("agents").update({ balance: newBalance }).eq("id", id);
    if (!error) {
      setAgents(prev => prev.map(a => a.id === id ? { ...a, balance: newBalance } : a));
    }
  };

  const recordAgentPayment = async (agentId: string, amount: number, type: "Advance" | "Payment" | "Settlement", mode: string, referenceNo?: string, notes?: string, date?: string) => {
    const agent = agents.find(a => a.id === agentId);
    if (!agent) return;
    
    // Determine balance adjustment. 
    // Advance / Payment (Received) -> Agent pays us -> Increases balance (positive means they gave us advance).
    // Settlement (Paid) -> We pay Agent -> Decreases balance.
    let balanceChange = type === "Settlement" ? -Math.abs(amount) : Math.abs(amount);
    
    const newBalance = Number(agent.balance) + balanceChange;
    
    const paymentEntry = {
      type: type,
      entity_id: agentId,
      entity_type: "agent",
      amount: amount,
      date: date || new Date().toISOString().split('T')[0],
      status: "Completed",
      description: `[${mode}] ${referenceNo ? 'Ref: '+referenceNo : ''} ${notes || ''}`.trim()
    };
    
    // Update DB
    const { error: insertError } = await supabase.from("ledger_entries").insert([paymentEntry]);
    if (insertError) {
      console.error("Failed to insert payment entry:", insertError);
      return;
    }
    
    const { error: updateError } = await supabase.from("agents").update({ balance: newBalance }).eq("id", agentId);
    if (updateError) {
      console.error("Failed to update agent balance:", updateError);
      return;
    }
    
    // Update local state
    setAgents(prev => prev.map(a => a.id === agentId ? { ...a, balance: newBalance } : a));
    
    // Add to local transactions so it reflects in the modal immediately
    const newTx: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      type: type,
      entity: agent.name,
      entity_id: agentId,
      amount: `₹ ${amount.toLocaleString()}`,
      date: paymentEntry.date,
      created_at: new Date().toISOString(),
      status: "Completed",
      description: paymentEntry.description
    };
    setTransactions(prev => [newTx, ...prev]);
  };


  const addTransaction = async (tx: Omit<Transaction, "id"> & { display_id?: string }) => {
    // For local UI immediately
    let prefix = "TXN";
    if (tx.type === "Purchase") prefix = "RCPT";
    else if (tx.type === "Sale") prefix = "INV";
    else if (tx.type === "Expense") prefix = "EXP";
    else if (tx.type === "Settlement") prefix = "SET";
    
    // For local UI we can use the passed reference_id or generate a temp one
    let tempId = tx.display_id || `${prefix}-${Date.now().toString().slice(-6)}`;
    
    // For Purchases, Sales we map to the exact document ID on load. 
    // Here we can just use tempId because reload will fix it.
    
    setTransactions(prev => [{ ...tx, id: tempId }, ...prev]);
    
    // In a real app we would map tx to the ledger_entries schema completely
    const amountNum = Number(tx.amount.replace(/[^0-9.-]+/g,""));
    
    // Determine entity type for the DB enum (farmer, agent)
    let dbEntityType = "farmer";
    if (tx.type === "Settlement" && tx.entity?.toLowerCase().includes("agent")) dbEntityType = "agent";
    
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

  const deleteExpense = async (id: string) => {
    const { error } = await supabase.from("ledger_entries").delete().eq("id", id);
    if (!error) {
      setExpenses(prev => prev.filter(e => e.id !== id));
      setTransactions(prev => prev.filter(tx => tx.id !== id));
    } else {
      console.error("Failed to delete expense:", error);
    }
  };

  const addCommodity = (commodity: Commodity) => {
    setCommodities(prev => [...prev, commodity]);
  };

  const updateCommodity = async (commodity: Commodity, options?: { mergeIntoId?: string }): Promise<{ merged: boolean }> => {
    const existing = commodities.find(c => c.id === commodity.id);
    const oldName = (existing?.name || "").trim();
    const oldUpper = oldName.toUpperCase();
    const newName = commodity.name.trim().toUpperCase();
    const escapedOldPattern = oldName.replace(/[%_\\]/g, "\\$&");

    const duplicateTarget = options?.mergeIntoId
      ? commodities.find(c => c.id === options.mergeIntoId)
      : commodities.find(c => c.id !== commodity.id && c.name.trim().toUpperCase() === newName);

    const cascadeNameChange = async (targetName: string) => {
      if (!oldName || oldUpper === targetName.trim().toUpperCase()) return;

      const [purchasesRes, salesRes, reqsRes] = await Promise.all([
        supabase.from("purchases").update({ commodity: targetName }).ilike("commodity", escapedOldPattern),
        supabase.from("sales").update({ commodity: targetName }).ilike("commodity", escapedOldPattern),
        supabase.from("agent_requirements").update({ commodity: targetName }).ilike("commodity", escapedOldPattern)
      ]);

      if (purchasesRes.error) throw new Error(`Failed to update purchases: ${purchasesRes.error.message}`);
      if (salesRes.error) throw new Error(`Failed to update sales: ${salesRes.error.message}`);
      if (reqsRes.error) throw new Error(`Failed to update agent orders: ${reqsRes.error.message}`);

      setPurchases(prev => prev.map(p => (p.commodity || "").trim().toUpperCase() === oldUpper ? { ...p, commodity: targetName } : p));
      setSales(prev => prev.map(s => (s.commodity || "").trim().toUpperCase() === oldUpper ? { ...s, commodity: targetName } : s));
      setAgentRequirements(prev => prev.map(r => (r.commodity || "").trim().toUpperCase() === oldUpper ? { ...r, commodity: targetName } : r));
    };

    if (duplicateTarget) {
      // Merge: move all records to existing commodity first, then remove duplicate row
      const targetName = duplicateTarget.name.trim().toUpperCase();
      await cascadeNameChange(targetName);

      const { error: deleteError } = await supabase.from("commodities").delete().eq("id", commodity.id);
      if (deleteError) {
        console.error("Failed to delete merged commodity:", deleteError);
        throw new Error(deleteError.message);
      }

      setCommodities(prev => prev.filter(c => c.id !== commodity.id));
      return { merged: true };
    }

    // Rename / update commodity row
    const { error } = await supabase.from("commodities").update({
      name: newName,
      unit: commodity.unit
    }).eq("id", commodity.id);

    if (error) {
      console.error("Failed to update commodity:", error);
      throw new Error(error.message);
    }

    // Cascade renamed commodity across all dependent tables & local state
    await cascadeNameChange(newName);

    setCommodities(prev => prev.map(c => c.id === commodity.id ? { ...commodity, name: newName } : c));
    return { merged: false };
  };

  const deleteCommodity = async (id: string) => {
    const { error } = await supabase.from("commodities").delete().eq("id", id);
    if (!error) {
      setCommodities(prev => prev.filter(c => c.id !== id));
    } else {
      console.error("Failed to delete commodity:", error);
    }
  };

  const addPurchase = (purchase: any) => {
    setPurchases(prev => [purchase, ...prev]);
  };

  const updatePurchase = async (purchase: any) => {
    const { error } = await supabase.from("purchases").update(purchase).eq("id", purchase.id);
    if (!error) {
      setPurchases(prev => prev.map(p => p.id === purchase.id ? { ...p, ...purchase } : p));
    } else {
      console.error("Failed to update purchase:", error);
    }
  };

  const deletePurchase = async (id: string) => {
    // Find the purchase first
    const purchase = purchases.find(p => p.id === id);
    
    // Delete from purchases
    const { error: pError } = await supabase.from("purchases").delete().eq("id", id);
    if (!pError) {
      setPurchases(prev => prev.filter(p => p.id !== id));
      // Delete associated ledger entries (Purchase & Payment)
      await supabase.from("ledger_entries").delete().eq("reference_id", id);
      setTransactions(prev => prev.filter(tx => tx.reference_id !== id));
      
      // Update farmer balance
      if (purchase && purchase.farmer_id && purchase.net_payable) {
         await updateFarmerBalance(purchase.farmer_id, -purchase.net_payable);
      }
    } else {
      console.error("Failed to delete purchase:", pError);
    }
  };

  const addSale = (sale: any) => {
    setSales(prev => [sale, ...prev]);
  };


  const addAgentRequirement = async (req: any) => {
    const { data, error } = await supabase.from("agent_requirements").insert([req]).select().single();
    if (!error && data) {
      setAgentRequirements(prev => [data, ...prev]);
    } else {
      console.error("Failed to add agent requirement", error);
    }
  };

  const updateAgentRequirement = async (req: any) => {
    const { error } = await supabase.from("agent_requirements").update(req).eq("id", req.id);
    if (!error) {
      setAgentRequirements(prev => prev.map(r => r.id === req.id ? req : r));
    } else {
      console.error("Failed to update agent requirement", error);
    }
  };

  const deleteAgentRequirement = async (id: string) => {
    const { error } = await supabase.from("agent_requirements").delete().eq("id", id);
    if (!error) {
      setAgentRequirements(prev => prev.filter(r => r.id !== id));
    } else {
      console.error("Failed to delete agent requirement", error);
    }
  };

  const addAgentDispatch = async (dispatch: any) => {
    try {
      const { data, error } = await supabase
        .from("agent_dispatches")
        .insert([{
          agent_requirement_id: dispatch.agent_requirement_id,
          date: dispatch.date,
          quantity: dispatch.quantity,
          rate: dispatch.rate,
          vehicle_no: dispatch.vehicle_no,
          driver_name: dispatch.driver_name,
          freight_cost: dispatch.freight_cost,
          waste_kg: dispatch.waste_kg || 0,
          extra_charges: dispatch.extra_charges,
          bags: dispatch.bags,
          broker_name: dispatch.broker_name,
          vehicle_owner: dispatch.vehicle_owner,
          transport_name: dispatch.transport_name,
          driver_mobile: dispatch.driver_mobile,
          license_no: dispatch.license_no,
          agent_commission: dispatch.agent_commission,
          total_amount: dispatch.total_amount
        }])
        .select()
        .single();
      if (!error && data) {
        setAgentDispatches(prev => [data, ...prev]);

        // Debit the Agent's ledger instantly for the complete dispatch cost
        const req = agentRequirements.find((r: any) => r.id === dispatch.agent_requirement_id);
        if (req && dispatch.total_amount > 0) {
          const agentId = req.agent_id;
          
          const agentLedgerEntry = {
            type: "Sale", // Represents a sale/dispatch to the agent
            entity_id: agentId,
            entity_type: "agent",
            reference_id: data.id,
            amount: dispatch.total_amount,
            date: dispatch.date,
            status: "Completed",
            description: `Dispatch against Req ${req.id.substring(0,6)}`
          };
          
          await supabase.from("ledger_entries").insert([agentLedgerEntry]);
          
          // Update Agent Balance in DB and local state
          // Subtracting means Agent owes us (Receivable) -> balance gets smaller (more negative)
          await updateAgentBalance(agentId, -dispatch.total_amount);
        }

        return data;
      } else {
        console.error("Failed to add agent dispatch", error);
        return null;
      }
    } catch (error) {
      console.error("Failed to add agent dispatch", error);
      return null;
    }
  };

  const updateAgentDispatchMarketFee = async (id: string, market_fee_percent: number, is_market_fee_paid: boolean) => {
    try {
      const { data, error } = await supabase
        .from("agent_dispatches")
        .update({ market_fee_percent, is_market_fee_paid })
        .eq("id", id)
        .select()
        .single();
      
      if (!error && data) {
        setAgentDispatches(prev => prev.map(d => d.id === id ? data : d));
      } else {
        console.error("Failed to update market fee", error);
      }
    } catch (error) {
      console.error("Failed to update market fee", error);
    }
  };

  const deleteAgentDispatch = async (id: string) => {
    const dispatch = agentDispatches.find(d => d.id === id);
    if (!dispatch) return;

    const { error } = await supabase.from("agent_dispatches").delete().eq("id", id);
    if (!error) {
      setAgentDispatches(prev => prev.filter(d => d.id !== id));
      
      // Reverse the ledger entry and update local transactions
      await supabase.from("ledger_entries").delete().eq("reference_id", id);
      setTransactions(prev => prev.filter(tx => tx.reference_id !== id));

      // Restore any packing stock deductions linked to this dispatch
      const dispatchRef = `Ref:${id.slice(0, 8).toUpperCase()}`;
      await supabase.from("packing_stock_logs").delete().ilike("notes", `%${dispatchRef}%`);
      
      // Reverse the balance impact (we subtracted total_amount during dispatch, so add it back)
      const req = agentRequirements.find((r: any) => r.id === dispatch.agent_requirement_id);
      if (req && dispatch.total_amount > 0) {
         await updateAgentBalance(req.agent_id, dispatch.total_amount);
      }
    } else {
      console.error("Failed to delete dispatch:", error);
    }
  };

  return (
    <StoreContext.Provider value={{ farmers, addFarmer, updateFarmer, updateFarmerBalance, recordFarmerPayment, agents, addAgent, updateAgent, updateAgentBalance, recordAgentPayment, transactions, addTransaction, expenses, addExpense, deleteExpense,
        commodities,
        addCommodity,
        updateCommodity,
        deleteCommodity,

        purchases,
        addPurchase,
        updatePurchase,
        deletePurchase,
        sales,
        addSale,
        agentRequirements,
        addAgentRequirement,
        updateAgentRequirement,
        deleteAgentRequirement,
        agentDispatches,
        addAgentDispatch,
        deleteAgentDispatch,
        updateAgentDispatchMarketFee,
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
