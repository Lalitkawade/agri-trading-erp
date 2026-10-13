"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/store/StoreContext";
import AddAgentRequirementModal from "@/components/modals/AddAgentRequirementModal";
import DispatchOrderModal from "@/components/modals/DispatchOrderModal";
import ViewDispatchesModal from "@/components/modals/ViewDispatchesModal";
import ViewPurchasesModal from "@/components/modals/ViewPurchasesModal";

type ViewMode = "grouped_agent" | "month_summary";

export default function AgentProcurementPage() {
  const router = useRouter();
  const { 
    agentRequirements, 
    agents, 
    purchases, 
    agentDispatches, 
    commodities 
  } = useStore();
  
  // Modals state
  const [isAddReqModalOpen, setIsAddReqModalOpen] = useState(false);
  const [reqToEdit, setReqToEdit] = useState<any>(null);
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [isViewDispatchesModalOpen, setIsViewDispatchesModalOpen] = useState(false);
  const [isViewPurchasesModalOpen, setIsViewPurchasesModalOpen] = useState(false);
  const [selectedReq, setSelectedReq] = useState<any>(null);

  // Simplified Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("grouped_agent");

  const handleCloseReqModal = () => {
    setIsAddReqModalOpen(false);
    setReqToEdit(null);
  };

  // Helper date functions
  const normalizeDateStr = useCallback((dateVal?: string): string => {
    if (!dateVal) return "";
    if (dateVal.includes("T")) return dateVal.split("T")[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) return dateVal;
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "";
    return d.toISOString().split("T")[0];
  }, []);

  const formatMonthName = useCallback((monthKey: string): string => {
    if (!monthKey || monthKey === "all") return "All Months";
    const parts = monthKey.split("-");
    if (parts.length < 2) return monthKey;
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const d = new Date(year, month - 1, 1);
    if (isNaN(d.getTime())) return monthKey;
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }, []);

  // Standard unit is Kg across all agricultural operations
  const getDisplayUnit = useCallback((reqUnit?: string, commodityName?: string) => {
    if (!reqUnit || reqUnit === 'Qtl' || reqUnit === 'Quintal' || reqUnit === 'Unit') {
      const comm = commodities.find(c => c.name === commodityName);
      if (comm?.unit && comm.unit !== 'Qtl' && comm.unit !== 'Quintal') {
        return comm.unit;
      }
      return 'Kg';
    }
    return reqUnit;
  }, [commodities]);

  // Procurement & Dispatch calculations (all operations tracked in Kg)
  const getProcuredQuantity = useCallback((reqOrId: any) => {
    const reqId = typeof reqOrId === 'string' ? reqOrId : reqOrId?.id;
    const linkedPurchases = purchases.filter(p => p.agent_requirement_id === reqId);
    return linkedPurchases.reduce((sum, p) => {
      const gross = Number(p.gross_weight) || 0;
      const waste = Number(p.expected_waste) || 0;
      return sum + gross - waste;
    }, 0);
  }, [purchases]);

  const getDispatchedQuantity = useCallback((reqId: string) => {
    const linkedDispatches = agentDispatches.filter(d => d.agent_requirement_id === reqId);
    return linkedDispatches.reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);
  }, [agentDispatches]);

  const getWasteQuantity = useCallback((reqOrId: any) => {
    const reqId = typeof reqOrId === 'string' ? reqOrId : reqOrId?.id;
    const linkedDispatches = agentDispatches.filter(d => d.agent_requirement_id === reqId);
    return linkedDispatches.reduce((sum, d) => sum + (Number(d.waste_kg) || 0), 0);
  }, [agentDispatches]);

  const getTotalCost = useCallback((reqId: string) => {
    const linkedPurchases = purchases.filter(p => p.agent_requirement_id === reqId);
    return linkedPurchases.reduce((sum, p) => sum + (Number(p.net_purchase_amount) || Number(p.total_amount) || 0), 0);
  }, [purchases]);

  // Determine status for requirement
  const getRequirementStatus = useCallback((req: any) => {
    const procured = getProcuredQuantity(req);
    const dispatched = getDispatchedQuantity(req.id);
    const waste = getWasteQuantity(req);
    const available = procured - dispatched - waste;

    if (available > 0.01) return "In Stock";
    if (procured >= req.required_quantity && req.required_quantity > 0) return "Completed";
    if (procured > 0) return "Procuring";
    return "Pending";
  }, [getProcuredQuantity, getDispatchedQuantity, getWasteQuantity]);

  // Filter requirements based on search, month, and status
  const filteredRequirements = useMemo(() => {
    return agentRequirements.filter(req => {
      const reqDate = normalizeDateStr(req.date || req.created_at);
      
      // 1. Month Filter (if set from month view)
      if (selectedMonth && selectedMonth !== "all") {
        if (!reqDate || !reqDate.startsWith(selectedMonth)) return false;
      }

      // 2. Status Filter
      if (statusFilter !== "all") {
        const status = getRequirementStatus(req);
        if (statusFilter === "in_stock" && status !== "In Stock") return false;
        if (statusFilter === "procuring" && status !== "Procuring") return false;
        if (statusFilter === "completed" && status !== "Completed") return false;
      }

      // 3. Search Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const agent = agents.find(a => a.id === req.agent_id);
        const agentName = (agent?.name || "").toLowerCase();
        const agentLocation = (agent?.location || "").toLowerCase();
        const commodity = (req.commodity || "").toLowerCase();
        const id = (req.id || "").toLowerCase();

        const matches = agentName.includes(q) ||
                        agentLocation.includes(q) ||
                        commodity.includes(q) ||
                        id.includes(q);

        if (!matches) return false;
      }

      return true;
    });
  }, [
    agentRequirements, 
    agents, 
    selectedMonth, 
    statusFilter, 
    searchQuery, 
    normalizeDateStr, 
    getRequirementStatus
  ]);

  // Grouped by Month for Month-wise Tracking Tab
  const monthWiseGroups = useMemo(() => {
    const groups: { [key: string]: {
      monthKey: string;
      monthName: string;
      orderCount: number;
      target: number;
      procured: number;
      dispatched: number;
      stock: number;
      cost: number;
      commodities: Set<string>;
      agentsCount: Set<string>;
    }} = {};

    agentRequirements.forEach(req => {
      const d = normalizeDateStr(req.date || req.created_at);
      const mKey = d && d.length >= 7 ? d.slice(0, 7) : "Unknown";
      
      if (!groups[mKey]) {
        groups[mKey] = {
          monthKey: mKey,
          monthName: formatMonthName(mKey),
          orderCount: 0,
          target: 0,
          procured: 0,
          dispatched: 0,
          stock: 0,
          cost: 0,
          commodities: new Set(),
          agentsCount: new Set()
        };
      }

      const g = groups[mKey];
      g.orderCount += 1;
      g.target += Number(req.required_quantity) || 0;
      
      const p = getProcuredQuantity(req);
      const disp = getDispatchedQuantity(req.id);
      const w = getWasteQuantity(req);
      const avail = Math.max(0, p - disp - w);

      g.procured += p;
      g.dispatched += disp;
      g.stock += avail;
      g.cost += getTotalCost(req.id);
      if (req.commodity) g.commodities.add(req.commodity);
      if (req.agent_id) g.agentsCount.add(req.agent_id);
    });

    return Object.values(groups).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [agentRequirements, normalizeDateStr, formatMonthName, getProcuredQuantity, getDispatchedQuantity, getWasteQuantity, getTotalCost]);

  // Grouped by Agent & Commodity for "By Agent" view
  const agentGroups = useMemo(() => {
    const groupedMap = filteredRequirements.reduce((acc: any, req) => {
      const agent = agents.find(a => a.id === req.agent_id);
      if (!agent) return acc;
      const key = `${req.agent_id}_${req.commodity}`;
      const unit = getDisplayUnit(req.unit, req.commodity);

      if (!acc[key]) {
        acc[key] = {
          key,
          agent,
          commodity: req.commodity,
          unit,
          required_quantity: 0,
          reqs: []
        };
      }
      
      acc[key].required_quantity += (Number(req.required_quantity) || 0);
      acc[key].reqs.push(req);
      return acc;
    }, {});

    return Object.values(groupedMap).map((group: any) => {
      let procured = 0;
      let dispatched = 0;
      let waste = 0;
      let cost = 0;

      group.reqs.forEach((req: any) => {
        procured += getProcuredQuantity(req);
        dispatched += getDispatchedQuantity(req.id);
        waste += getWasteQuantity(req);
        cost += getTotalCost(req.id);
      });

      const available = Math.max(0, procured - dispatched - waste);
      const procurePercent = group.required_quantity > 0 ? Math.min(100, Math.round((procured / group.required_quantity) * 100)) : 0;
      const dispatchPercent = group.required_quantity > 0 ? Math.min(100, Math.round((dispatched / group.required_quantity) * 100)) : 0;

      let status = "Procuring";
      let statusColor = "bg-amber-50 text-amber-700 border-amber-200";
      if (available > 0.01) {
        status = "In Stock";
        statusColor = "bg-indigo-50 text-indigo-700 border-indigo-200";
      } else if (procured >= group.required_quantity && group.required_quantity > 0) {
        status = "Completed";
        statusColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
      }

      return {
        ...group,
        procured,
        dispatched,
        waste,
        cost,
        available,
        procurePercent,
        dispatchPercent,
        status,
        statusColor
      };
    });
  }, [filteredRequirements, agents, getDisplayUnit, getProcuredQuantity, getDispatchedQuantity, getWasteQuantity, getTotalCost]);

  return (
    <div className="w-full space-y-4 pb-12 animate-in fade-in duration-200">
      
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 min-h-[58px]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[26px] font-black text-slate-900 tracking-tight">Agent Orders</h1>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Procurement & Dispatch
            </span>
          </div>
          <p className="text-[13px] text-slate-500 font-medium mt-0.5">
            Track customer agent requirements, procurement progress, and fulfillment.
          </p>
        </div>
        
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button 
            onClick={() => setIsAddReqModalOpen(true)} 
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 hover:shadow"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            + New Order
          </button>
        </div>
      </div>

      {/* 2. Simplified, Clean Controls Toolbar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 sm:p-3 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        
        {/* Quick Search Input */}
        <div className="relative flex-1">
          <svg className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            placeholder="Search by Agent name, location, or commodity..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-emerald-500 focus:bg-white transition-all text-slate-800 placeholder:text-slate-400"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery("")} 
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-md text-xs"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Quick Status Filter Pills */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto self-stretch md:self-auto justify-between md:justify-start">
          {[
            { id: "all", label: "All" },
            { id: "in_stock", label: "In Stock" },
            { id: "procuring", label: "Procuring" },
            { id: "completed", label: "Completed" },
          ].map((status) => (
            <button
              key={status.id}
              onClick={() => setStatusFilter(status.id)}
              className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap transition-all ${
                statusFilter === status.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {status.label}
            </button>
          ))}
        </div>

        {/* View Switcher: By Agent vs Month-wise Tracking */}
        <div className="flex items-center bg-slate-100 p-1 rounded-lg self-stretch md:self-auto justify-between md:justify-start">
          <button
            onClick={() => setViewMode("grouped_agent")}
            className={`flex-1 md:flex-initial px-3 py-1 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1.5 ${
              viewMode === "grouped_agent"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            By Agent
          </button>
          <button
            onClick={() => setViewMode("month_summary")}
            className={`flex-1 md:flex-initial px-3 py-1 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1.5 ${
              viewMode === "month_summary"
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            Month Tracking ({monthWiseGroups.length})
          </button>
        </div>

      </div>

      {/* Month Filter Active Indicator (if drilled down from Month view) */}
      {selectedMonth !== "all" && (
        <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 text-xs">
          <span className="font-semibold text-emerald-800">
            Showing orders for: <strong>{formatMonthName(selectedMonth)}</strong>
          </span>
          <button
            onClick={() => setSelectedMonth("all")}
            className="text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 text-[11px]"
          >
            Clear Month Filter ✕
          </button>
        </div>
      )}

      {/* Modals */}
      <AddAgentRequirementModal isOpen={isAddReqModalOpen} onClose={handleCloseReqModal} initialData={reqToEdit} />
      
      <DispatchOrderModal 
        isOpen={isDispatchModalOpen} 
        onClose={() => { setIsDispatchModalOpen(false); setSelectedReq(null); }} 
        requirement={selectedReq}
        availableQty={selectedReq ? Math.max(0, getProcuredQuantity(selectedReq) - getDispatchedQuantity(selectedReq.id) - getWasteQuantity(selectedReq)) : 0}
      />
      
      <ViewDispatchesModal 
        isOpen={isViewDispatchesModalOpen}
        onClose={() => { setIsViewDispatchesModalOpen(false); setSelectedReq(null); }}
        requirement={selectedReq}
      />
      
      <ViewPurchasesModal 
        isOpen={isViewPurchasesModalOpen}
        onClose={() => { setIsViewPurchasesModalOpen(false); setSelectedReq(null); }}
        requirement={selectedReq}
      />

      {/* 3. VIEW 1: BY AGENT */}
      {viewMode === "grouped_agent" && (
        <>
          {/* 3A. Mobile Cards View (< md) */}
          <div className="md:hidden space-y-3">
            {agentGroups.length === 0 ? (
              <div className="bg-white border border-slate-200/90 rounded-xl p-8 text-center text-slate-400 text-xs italic">
                No agent orders match your filters.
              </div>
            ) : (
              agentGroups.map((group) => (
                <div 
                  key={group.key}
                  onClick={() => router.push(`/partners/agent/${group.agent.id}`)}
                  className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs space-y-3 hover:border-slate-300 transition-all cursor-pointer"
                >
                  {/* Card Header: Agent & Status */}
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <div className="text-sm font-black text-slate-900">{group.agent.name}</div>
                      <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                        {group.agent.location ? `${group.agent.location} • ` : ""}{group.reqs.length} {group.reqs.length === 1 ? "order" : "orders"}
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${group.statusColor}`}>
                      {group.status}
                    </span>
                  </div>

                  {/* Commodity & Target Row */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                      {group.commodity}
                    </span>
                    <span className="font-semibold text-slate-500">
                      Target: <strong className="text-slate-900">{group.required_quantity.toLocaleString()} {group.unit}</strong>
                    </span>
                  </div>

                  {/* Procurement & Dispatch Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span className="text-blue-600">Procured: {group.procured.toLocaleString()} ({group.procurePercent}%)</span>
                      <span className="text-emerald-600">Dispatched: {group.dispatched.toLocaleString()} ({group.dispatchPercent}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 relative overflow-hidden">
                      <div className="bg-blue-400 h-full absolute top-0 left-0 rounded-full" style={{ width: `${group.procurePercent}%` }}></div>
                      <div className="bg-emerald-500 h-full absolute top-0 left-0 rounded-full" style={{ width: `${group.dispatchPercent}%` }}></div>
                    </div>
                  </div>

                  {/* 2-Stat Bottom Grid: Ready Stock & Live Cost */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded-lg border border-slate-100 text-center">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Ready Stock</span>
                      <span className="text-xs font-black text-indigo-700 block mt-0.5">
                        {group.available > 0 ? `${group.available.toLocaleString()} ${group.unit}` : `0 ${group.unit}`}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Live Cost</span>
                      <span className="text-xs font-black text-slate-900 block mt-0.5">
                        ₹{group.cost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                  </div>

                  {/* Mobile Action Footer */}
                  <div className="pt-0.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/partners/agent/${group.agent.id}`);
                      }}
                      className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <span>Manage Agent</span>
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* 3B. Desktop Table View (>= md) */}
          <div className="hidden md:block bg-white rounded-xl shadow-xs border border-slate-200/90 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-200/90 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-4 py-3">Agent</th>
                    <th className="px-4 py-3">Commodity</th>
                    <th className="px-4 py-3">Order vs Procured vs Dispatched</th>
                    <th className="px-4 py-3 text-center">Ready Stock</th>
                    <th className="px-4 py-3 text-right">Live Cost</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {agentGroups.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-400 italic">
                        No agent orders match your filters.
                      </td>
                    </tr>
                  ) : (
                    agentGroups.map((group) => (
                      <tr 
                        key={group.key}
                        onClick={() => router.push(`/partners/agent/${group.agent.id}`)}
                        className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{group.agent.name}</div>
                          <div className="text-[10px] text-slate-400 font-medium">
                            {group.agent.location ? `${group.agent.location} • ` : ""}{group.reqs.length} {group.reqs.length === 1 ? "order" : "orders"}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-700">
                            {group.commodity}
                          </span>
                        </td>
                        <td className="px-4 py-3 min-w-[220px]">
                          <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                            <span>Req: {group.required_quantity.toLocaleString()} {group.unit}</span>
                            <span className="text-blue-600">P: {group.procured.toLocaleString()}</span>
                            <span className="text-emerald-600">D: {group.dispatched.toLocaleString()}</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 relative overflow-hidden">
                            <div className="bg-blue-400 h-1.5 rounded-full absolute top-0 left-0" style={{ width: `${group.procurePercent}%` }}></div>
                            <div className="bg-emerald-500 h-1.5 rounded-full absolute top-0 left-0" style={{ width: `${group.dispatchPercent}%` }}></div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="bg-indigo-50 border border-indigo-100 rounded-lg px-2 py-1 text-xs font-black text-indigo-700">
                            {group.available > 0 ? `${group.available.toLocaleString()} ${group.unit}` : `0 ${group.unit}`}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-black text-slate-900">
                          ₹{group.cost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${group.statusColor}`}>
                            {group.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/partners/agent/${group.agent.id}`);
                            }}
                            className="bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1 rounded-lg text-xs font-bold transition-colors shadow-xs inline-flex items-center gap-1"
                          >
                            <span>Manage</span>
                            <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 4. VIEW 2: MONTH-WISE TRACKING */}
      {viewMode === "month_summary" && (
        <div className="space-y-3">
          {/* Mobile Cards for Month-wise Tracking (< md) */}
          <div className="md:hidden space-y-3">
            {monthWiseGroups.length === 0 ? (
              <div className="bg-white border border-slate-200/90 rounded-xl p-8 text-center text-slate-400 text-xs italic">
                No monthly tracking data available.
              </div>
            ) : (
              monthWiseGroups.map((group) => {
                const isCurrent = group.monthKey === new Date().toISOString().slice(0, 7);
                const procPct = group.target > 0 ? Math.min(100, Math.round((group.procured / group.target) * 100)) : 0;
                const dispPct = group.target > 0 ? Math.min(100, Math.round((group.dispatched / group.target) * 100)) : 0;

                return (
                  <div key={group.monthKey} className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-900">{group.monthName}</span>
                        {isCurrent && (
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase">
                            Current
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold text-slate-500">
                        {group.orderCount} {group.orderCount === 1 ? "Order" : "Orders"}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-bold">
                        <span className="text-slate-500">Target: {group.target.toLocaleString()} Kg</span>
                        <span className="text-blue-600">P: {group.procured.toLocaleString()} ({procPct}%)</span>
                        <span className="text-emerald-600">D: {group.dispatched.toLocaleString()} ({dispPct}%)</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 relative overflow-hidden">
                        <div className="bg-blue-400 h-full absolute top-0 left-0 rounded-full" style={{ width: `${procPct}%` }}></div>
                        <div className="bg-emerald-500 h-full absolute top-0 left-0 rounded-full" style={{ width: `${dispPct}%` }}></div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded-lg border border-slate-100 text-center">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stock Available</span>
                        <span className="text-xs font-black text-indigo-700 block mt-0.5">
                          {group.stock.toLocaleString()} Kg
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Live Spend</span>
                        <span className="text-xs font-black text-slate-900 block mt-0.5">
                          ₹{group.cost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                    </div>

                    <div className="pt-0.5">
                      <button
                        onClick={() => {
                          setSelectedMonth(group.monthKey);
                          setViewMode("grouped_agent");
                        }}
                        className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <span>View Orders for {group.monthName}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table for Month-wise Tracking (>= md) */}
          <div className="hidden md:block bg-white rounded-xl shadow-xs border border-slate-200/90 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-200/90 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3">Orders & Agents</th>
                    <th className="px-4 py-3">Target vs Procured vs Dispatched</th>
                    <th className="px-4 py-3 text-center">Stock</th>
                    <th className="px-4 py-3 text-right">Live Cost</th>
                    <th className="px-4 py-3">Commodities</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {monthWiseGroups.map((group) => {
                    const isCurrent = group.monthKey === new Date().toISOString().slice(0, 7);
                    const procPct = group.target > 0 ? Math.min(100, Math.round((group.procured / group.target) * 100)) : 0;
                    const dispPct = group.target > 0 ? Math.min(100, Math.round((group.dispatched / group.target) * 100)) : 0;

                    return (
                      <tr key={group.monthKey} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-slate-900 text-sm">{group.monthName}</span>
                            {isCurrent && (
                              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">{group.monthKey}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800">{group.orderCount} Orders</div>
                          <div className="text-[10px] text-slate-400">across {group.agentsCount.size} agents</div>
                        </td>
                        <td className="px-4 py-3 min-w-[220px]">
                          <div className="flex justify-between text-[10px] font-bold mb-1">
                            <span className="text-slate-500">T: {group.target.toLocaleString()} Kg</span>
                            <span className="text-blue-600">P: {group.procured.toLocaleString()} ({procPct}%)</span>
                            <span className="text-emerald-600">D: {group.dispatched.toLocaleString()} ({dispPct}%)</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 relative overflow-hidden">
                            <div className="bg-blue-400 h-1.5 rounded-full absolute top-0 left-0" style={{ width: `${procPct}%` }}></div>
                            <div className="bg-emerald-500 h-1.5 rounded-full absolute top-0 left-0" style={{ width: `${dispPct}%` }}></div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="bg-indigo-50 border border-indigo-100 rounded-lg px-2 py-1 text-xs font-black text-indigo-700">
                            {group.stock.toLocaleString()} Kg
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-black text-slate-900">
                          ₹{group.cost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {Array.from(group.commodities).map(c => (
                              <span key={c} className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">
                                {c}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              setSelectedMonth(group.monthKey);
                              setViewMode("grouped_agent");
                            }}
                            className="bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1 rounded-lg text-xs font-bold transition-colors shadow-xs inline-flex items-center gap-1"
                          >
                            <span>View</span>
                            <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {monthWiseGroups.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-400 italic">
                        No monthly tracking data available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
