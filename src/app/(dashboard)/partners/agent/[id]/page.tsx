"use client";

import { useStore } from "@/store/StoreContext";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/utils/supabase/client";

import DispatchOrderModal from "@/components/modals/DispatchOrderModal";
import ViewPurchasesModal from "@/components/modals/ViewPurchasesModal";
import ViewDispatchesModal from "@/components/modals/ViewDispatchesModal";
import RecordPaymentModal from "@/components/modals/RecordPaymentModal";
import AgentReportModal from "@/components/modals/AgentReportModal";
import AddAgentRequirementModal from "@/components/modals/AddAgentRequirementModal";

export default function AgentProfilePage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  
  const { agents, agentRequirements, deleteAgentRequirement, purchases, agentDispatches, commodities, loading } = useStore();
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(true);

  const [selectedReq, setSelectedReq] = useState<any>(null);
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isViewPurchasesModalOpen, setIsViewPurchasesModalOpen] = useState(false);
  const [isViewDispatchesModalOpen, setIsViewDispatchesModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);

  const agent = agents.find((a) => a.id === id);

  useEffect(() => {
    async function fetchLedger() {
      if (!agent) return;
      setLoadingLedger(true);
      const { data, error } = await supabase
        .from("ledger_entries")
        .select("*")
        .eq("entity_id", agent.id)
        .order("created_at", { ascending: false })
        .limit(20);
      
      if (!error && data) {
        setLedgerEntries(data);
      }
      setLoadingLedger(false);
    }
    fetchLedger();
  }, [agent]);

  if (loading) {
    return (
      <div className="w-full h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium tracking-wide">Loading Agent Profile...</p>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="w-full h-[60vh] flex flex-col items-center justify-center">
        <div className="bg-red-50 text-red-600 p-6 rounded-2xl shadow-sm border border-red-100 flex flex-col items-center">
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mb-3"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
          <h2 className="text-lg font-bold">Agent Not Found</h2>
          <p className="text-sm mt-1 text-red-500 font-medium">The agent you are looking for does not exist or was deleted.</p>
          <button onClick={() => router.back()} className="mt-4 bg-white px-4 py-2 rounded-lg text-red-700 font-bold shadow-sm hover:bg-red-50 transition-colors border border-red-200">Go Back</button>
        </div>
      </div>
    );
  }

  // Calculate Metrics
  const agentReqs = agentRequirements.filter((r: any) => r.agent_id === agent.id);

  const normalizeWeight = (weight: number, fromUnit: string, toUnit: string) => {
    if (!weight) return 0;
    if (fromUnit === toUnit) return weight;
    let weightInKg = weight;
    if (fromUnit === 'Qtl' || fromUnit === 'Quintal') weightInKg = weight * 100;
    if (fromUnit === 'Tonn' || fromUnit === 'Ton') weightInKg = weight * 1000;
  
    if (toUnit === 'Qtl' || toUnit === 'Quintal') return weightInKg / 100;
    if (toUnit === 'Tonn' || toUnit === 'Ton') return weightInKg / 1000;
    return weightInKg;
  };
  
  const getProcuredQuantity = (reqId: string, targetUnit: string = 'Kg') => {
    const linkedPurchases = purchases.filter((p: any) => p.agent_requirement_id === reqId);
    return linkedPurchases.reduce((sum: number, p: any) => sum + normalizeWeight(p.gross_weight, p.unit || 'Kg', targetUnit), 0);
  };

  const getDispatchedQuantity = (reqId: string, targetUnit: string = 'Kg') => {
    const linkedDispatches = agentDispatches.filter((d: any) => d.agent_requirement_id === reqId);
    const req = agentRequirements.find((r:any) => r.id === reqId);
    const reqUnit = req ? (req.unit || commodities?.find((c: any) => c.name === req.commodity)?.unit || 'Kg') : 'Kg';
    return linkedDispatches.reduce((sum: number, d: any) => sum + normalizeWeight(d.quantity, reqUnit, targetUnit), 0);
  };

  const getWasteQuantity = (reqId: string, targetUnit: string = 'Kg') => {
    const linkedDispatches = agentDispatches.filter((d: any) => d.agent_requirement_id === reqId);
    return linkedDispatches.reduce((sum: number, d: any) => sum + normalizeWeight(Number(d.waste_kg) || 0, 'Kg', targetUnit), 0);
  };

  let totalTarget = 0;
  let totalProcured = 0;
  let totalDispatched = 0;
  let totalAvailableStock = 0;

  agentReqs.forEach((req: any) => {
    // For aggregate metrics, converting to 'Kg' to maintain standard unit
    totalTarget += normalizeWeight(req.required_quantity, req.unit || commodities?.find((c: any) => c.name === req.commodity)?.unit || 'Kg', 'Kg');
    const procured = getProcuredQuantity(req.id, 'Kg');
    const dispatched = getDispatchedQuantity(req.id, 'Kg');
    const waste = getWasteQuantity(req.id, 'Kg');
    
    totalProcured += procured;
    totalDispatched += dispatched;
    const available = procured - dispatched - waste;
    if (available > 0) totalAvailableStock += available;
  });

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      
      {/* Header Profile Section */}
      <div className="relative overflow-hidden bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-200 p-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-full blur-3xl -mr-20 -mt-20 opacity-70 pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start md:items-center gap-3 md:gap-6 w-full">
            <button onClick={() => router.back()} className="mt-1 md:mt-0 p-2 md:p-3 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 rounded-xl transition-all shadow-sm group shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500 group-hover:text-slate-800 transition-colors"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
            </button>
            <div className="flex flex-col sm:flex-row sm:items-center w-full">
              <div>
                <div className="flex flex-wrap items-center gap-2 md:gap-3">
                  <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {agent.name}
                  </h1>
                  <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-1 rounded-md uppercase tracking-widest border border-indigo-100">Agent Account</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 md:gap-4 mt-2 text-xs md:text-sm text-slate-500 font-medium">
                  <span className="flex items-center gap-1.5"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg> {agent.phone}</span>
                  <span className="w-1 h-1 bg-slate-300 rounded-full hidden sm:block"></span>
                  <span className="flex items-center gap-1.5"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> {agent.location}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-row w-full md:w-auto gap-2 sm:gap-3 mt-4 md:mt-0 flex-wrap md:flex-nowrap justify-end shrink-0">
             <button onClick={() => setIsReportModalOpen(true)} className="flex-1 sm:flex-none whitespace-nowrap px-2 sm:px-5 py-2 sm:py-2.5 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-all hover:-translate-y-0.5 text-center flex items-center justify-center gap-1.5">
               <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
               Report
             </button>
             <button onClick={() => setIsPaymentModalOpen(true)} className="flex-1 sm:flex-none whitespace-nowrap px-2 sm:px-5 py-2 sm:py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-all hover:-translate-y-0.5 text-center">
               + Record Payment
             </button>
             <button onClick={() => setIsNewOrderModalOpen(true)} className="flex-1 sm:flex-none whitespace-nowrap px-2 sm:px-5 py-2 sm:py-2.5 bg-green-600 hover:bg-green-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-[0_4px_14px_0_rgb(15,23,42,0.2)] transition-all hover:-translate-y-0.5 text-center">
               + New Order
             </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all hover:-translate-y-1 group relative overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-rose-50 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
          <div className="relative flex justify-between items-start mb-2">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Outstanding Balance</div>
            <div className="p-2 bg-white shadow-sm border border-slate-100 rounded-xl text-rose-500">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
            </div>
          </div>
          <div className="relative">
            <div className="text-2xl font-black text-slate-800">
              ₹ {Math.abs(agent.balance).toLocaleString()}
            </div>
            <div className={`text-xs font-bold mt-1 ${agent.balance > 0 ? "text-green-600" : agent.balance < 0 ? "text-rose-500" : "text-slate-400"}`}>
              {agent.balance > 0 ? "Advance Received" : agent.balance < 0 ? "Receivable from Agent" : "Settled"}
            </div>
          </div>
        </div>
        
        <div className="bg-gradient-to-b from-indigo-600 to-indigo-800 p-5 rounded-3xl border border-indigo-700 shadow-[0_8px_30px_rgb(79,70,229,0.2)] hover:-translate-y-1 transition-transform group relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-white opacity-5 rounded-full -mr-8 -mt-8 blur-md"></div>
          <div className="relative flex justify-between items-start mb-2">
            <div className="text-[11px] font-bold text-indigo-100 uppercase tracking-widest">Available Stock</div>
            <div className="p-2 bg-indigo-500/30 rounded-xl text-white">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
            </div>
          </div>
          <div className="relative">
            <div className="text-2xl font-black text-white">
              {totalAvailableStock.toLocaleString()} <span className="text-xs text-indigo-200 font-bold ml-1">Kg</span>
            </div>
            <div className="text-[11px] font-semibold text-indigo-200 mt-1">Aggregated across active orders</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all hover:-translate-y-1 group relative overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-blue-50 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
          <div className="relative flex justify-between items-start mb-2">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Total Procured</div>
            <div className="p-2 bg-white shadow-sm border border-slate-100 rounded-xl text-blue-500">
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
            </div>
          </div>
          <div className="relative">
            <div className="text-2xl font-black text-slate-800">
              {totalProcured.toLocaleString()} <span className="text-xs text-slate-400 font-bold ml-1">Kg</span>
            </div>
            <div className="text-[11px] font-bold text-slate-400 mt-1">Overall Target: <span className="text-slate-600">{totalTarget.toLocaleString()} Kg</span></div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all hover:-translate-y-1 group relative overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-50 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
          <div className="relative flex justify-between items-start mb-2">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Total Dispatched</div>
            <div className="p-2 bg-white shadow-sm border border-slate-100 rounded-xl text-emerald-500">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
            </div>
          </div>
          <div className="relative">
            <div className="text-2xl font-black text-slate-800">
              {totalDispatched.toLocaleString()} <span className="text-xs text-slate-400 font-bold ml-1">Kg</span>
            </div>
            <div className="text-[11px] font-bold text-slate-400 mt-1">Delivered to {agent.name}</div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* Left Column: Orders */}
        <div className="xl:col-span-8 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 bg-white flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg tracking-tight">Active Orders & Stock</h3>
                <p className="text-xs font-medium text-slate-500 mt-0.5">Manage live procurement and dispatches</p>
              </div>
            </div>
            <div className="p-0">
              {agentReqs.length === 0 ? (
                <div className="p-12 text-center flex flex-col items-center">
                  <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4 border border-slate-100">
                     <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>
                  </div>
                  <h4 className="text-slate-800 font-bold text-lg">No Active Orders</h4>
                  <p className="text-slate-500 text-sm mt-1 max-w-[250px]">This agent does not have any ongoing procurement orders.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-[#F8FAFC] border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest w-[20%]">Item & Date</th>
                        <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Procurement</th>
                        <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Logistics</th>
                        <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Financials</th>
                        <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {agentReqs.map((req: any) => {
                        const commData = commodities?.find((c: any) => c.name === req.commodity);
                        const reqUnit = (req.unit && req.unit !== 'Qtl' && req.unit !== 'Quintal') ? req.unit : (commData?.unit && commData.unit !== 'Qtl' && commData.unit !== 'Quintal' ? commData.unit : 'Kg');
                        const procured = getProcuredQuantity(req.id, reqUnit);
                        const dispatched = getDispatchedQuantity(req.id, reqUnit);
                        const waste = getWasteQuantity(req.id, reqUnit);
                        const available = procured - dispatched - waste;
                        const procPercent = req.required_quantity > 0 ? Math.min(100, (procured / req.required_quantity) * 100) : 0;
                        const dispPercent = req.required_quantity > 0 ? Math.min(100, (dispatched / req.required_quantity) * 100) : 0;

                        return (
                          <tr key={req.id} className="hover:bg-slate-50/50 transition-colors group">
                            {/* Item & Date */}
                            <td className="px-4 py-3">
                              <div className="font-extrabold text-slate-800 text-[14px]">{req.commodity}</div>
                              <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                                {new Date(req.date).toLocaleDateString()} <span className="mx-1">•</span> <span className="uppercase text-slate-300">ID:{req.id.substring(0,5)}</span>
                              </div>
                            </td>

                            {/* Procurement Metrics */}
                            <td className="px-4 py-3">
                              <div className="flex flex-col gap-1">
                                <div className="text-[12px] font-semibold text-slate-500">
                                  Target: <span className="text-slate-800 font-bold">{req.required_quantity} {reqUnit}</span>
                                </div>
                                <div className="text-[12px] font-semibold text-slate-500">
                                  Fulfilled: <span className="text-blue-600 font-bold">{procured} {reqUnit}</span>
                                </div>
                                {procured > req.required_quantity && (
                                  <div className="text-[11px] font-bold text-amber-500 bg-amber-50 px-2 py-0.5 rounded-md inline-block w-max mt-0.5 border border-amber-100">
                                    +{procured - req.required_quantity} Excess
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Logistics */}
                            <td className="px-4 py-3">
                              <div className="flex flex-col gap-1">
                                <div className="text-[12px] font-semibold text-slate-500">
                                  Dispatched: <span className="text-emerald-600 font-bold">{dispatched} {reqUnit}</span>
                                </div>
                                <div className="text-[12px] font-semibold text-slate-500 flex items-center gap-1.5">
                                  Available: 
                                  <span className={`font-black ${available > 0 ? "text-indigo-600 bg-indigo-50 px-1.5 rounded" : "text-slate-700"}`}>
                                    {available > 0 ? available.toFixed(2) : 0} {reqUnit}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Financials (Total Cost) */}
                            <td className="px-4 py-3">
                              <div className="text-[12px] font-semibold text-slate-500 mb-0.5">Total Cost</div>
                              <div className="font-black text-slate-800 text-[15px]">
                                ₹{purchases
                                  .filter(p => p.agent_requirement_id === req.id)
                                  .reduce((sum, p) => sum + Number(p.total_amount || 0), 0)
                                  .toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </td>

                            {/* Actions */}
                            <td className="px-4 py-3 text-center">
                              <div className="flex justify-center gap-2">
                                <button title="Dispatch" onClick={() => { setSelectedReq(req); setIsDispatchModalOpen(true); }} className="w-9 h-9 bg-emerald-50 hover:bg-emerald-500 text-emerald-600 hover:text-white rounded-xl flex items-center justify-center transition-all shadow-sm border border-emerald-100 hover:border-emerald-600">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
                                </button>
                                <button title="View Purchases" onClick={() => { setSelectedReq(req); setIsViewPurchasesModalOpen(true); }} className="w-9 h-9 bg-white hover:bg-slate-800 text-slate-600 hover:text-white border border-slate-200 hover:border-slate-800 rounded-xl flex items-center justify-center transition-all shadow-sm">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
                                </button>
                                <button title="View Dispatches" onClick={() => { setSelectedReq(req); setIsViewDispatchesModalOpen(true); }} className="w-9 h-9 bg-white hover:bg-slate-800 text-slate-600 hover:text-white border border-slate-200 hover:border-slate-800 rounded-xl flex items-center justify-center transition-all shadow-sm">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                                </button>
                                <button title="Delete Order" onClick={async () => {
                                  if (confirm(`Are you sure you want to delete order ${req.id.substring(0,5)}?`)) {
                                    if (procured > 0 || dispatched > 0) {
                                      alert("Cannot delete an order that already has active purchases or dispatches linked to it.");
                                      return;
                                    }
                                    await deleteAgentRequirement(req.id);
                                    alert("Order deleted successfully.");
                                  }
                                }} className="w-9 h-9 bg-rose-50 hover:bg-rose-500 text-rose-600 hover:text-white rounded-xl flex items-center justify-center transition-all shadow-sm border border-rose-100 hover:border-rose-600 ml-1">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Ledger Statement */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden flex flex-col h-[650px]">
            <div className="px-6 py-5 border-b border-slate-200 bg-white flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg tracking-tight">Ledger Timeline</h3>
                <p className="text-xs font-medium text-slate-500 mt-0.5">Recent financial activity</p>
              </div>
              <button onClick={() => router.push('/partners')} className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors border border-slate-200">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
              {loadingLedger ? (
                <div className="flex justify-center p-8">
                   <div className="w-6 h-6 border-2 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                </div>
              ) : ledgerEntries.length === 0 ? (
                <div className="p-8 text-center text-slate-400 font-medium text-sm">No recent transactions.</div>
              ) : (
                <table className="w-full text-left whitespace-nowrap">
                  <thead className="bg-[#F8FAFC] border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Date & Type</th>
                      <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Particulars</th>
                      <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledgerEntries.map((entry) => {
                      const isPositive = entry.type === "Settlement" || entry.type === "Payment";
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3">
                            <div className="text-[12px] font-bold text-slate-800">{new Date(entry.date).toLocaleDateString()}</div>
                            <div className="text-[11px] font-medium text-slate-500 mt-0.5 flex items-center gap-1.5">
                              <span>{entry.type}</span>
                              {entry.created_at && (
                                <span className="text-[10px] text-slate-400 font-semibold">
                                  • {new Date(entry.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-[12px] font-medium text-slate-600 whitespace-normal break-words max-w-[200px] leading-snug">
                              {entry.description || '-'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className={`inline-flex items-center gap-1 font-black text-[13px] ${isPositive ? "text-emerald-600" : "text-rose-500"}`}>
                              {isPositive ? (
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>
                              ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline></svg>
                              )}
                              ₹{Number(entry.amount).toLocaleString()}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

      </div>
      
      {/* Modals */}
      {selectedReq && (
        <DispatchOrderModal
          isOpen={isDispatchModalOpen}
          onClose={() => { setIsDispatchModalOpen(false); setSelectedReq(null); }}
          requirement={selectedReq}
          availableQty={
            (() => {
              const commData = commodities?.find((c: any) => c.name === selectedReq.commodity);
              const reqUnit = (selectedReq.unit && selectedReq.unit !== 'Qtl' && selectedReq.unit !== 'Quintal') ? selectedReq.unit : (commData?.unit && commData.unit !== 'Qtl' && commData.unit !== 'Quintal' ? commData.unit : 'Kg');
              return getProcuredQuantity(selectedReq.id, reqUnit) - 
                     getDispatchedQuantity(selectedReq.id, reqUnit) - 
                     getWasteQuantity(selectedReq.id, reqUnit);
            })()
          }
        />
      )}
      {selectedReq && (
        <ViewPurchasesModal
          isOpen={isViewPurchasesModalOpen}
          onClose={() => { setIsViewPurchasesModalOpen(false); setSelectedReq(null); }}
          requirement={selectedReq}
        />
      )}
      {selectedReq && (
        <ViewDispatchesModal
          isOpen={isViewDispatchesModalOpen}
          onClose={() => { setIsViewDispatchesModalOpen(false); setSelectedReq(null); }}
          requirement={selectedReq}
        />
      )}

      <AddAgentRequirementModal
        isOpen={isNewOrderModalOpen}
        onClose={() => setIsNewOrderModalOpen(false)}
        initialData={{ agent_id: agent.id }}
      />

      <RecordPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        agentId={agent.id}
      />
      {/* Report Modal */}
      <AgentReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        agentId={agent.id}
      />
    </div>
  );
}
