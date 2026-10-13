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

  // Filters & Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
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

  const formatDate = useCallback((dateStr?: string): string => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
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

  // Extract all available months from data
  const availableMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    
    // Add current month always
    const currentMonthKey = new Date().toISOString().slice(0, 7);
    monthsSet.add(currentMonthKey);
    
    agentRequirements.forEach(req => {
      const d = normalizeDateStr(req.date || req.created_at);
      if (d && d.length >= 7) monthsSet.add(d.slice(0, 7));
    });

    agentDispatches.forEach(disp => {
      const d = normalizeDateStr(disp.date || disp.created_at);
      if (d && d.length >= 7) monthsSet.add(d.slice(0, 7));
    });

    return Array.from(monthsSet).sort().reverse();
  }, [agentRequirements, agentDispatches, normalizeDateStr]);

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

  // Filter requirements based on search, month, date range, and status
  const filteredRequirements = useMemo(() => {
    return agentRequirements.filter(req => {
      const reqDate = normalizeDateStr(req.date || req.created_at);
      
      // 1. Month Filter
      if (selectedMonth && selectedMonth !== "all") {
        if (!reqDate || !reqDate.startsWith(selectedMonth)) return false;
      }

      // 2. Date Range Filter (From Date / To Date)
      if (fromDate && reqDate && reqDate < fromDate) return false;
      if (toDate && reqDate && reqDate > toDate) return false;

      // 3. Status Filter
      if (statusFilter !== "all") {
        const status = getRequirementStatus(req);
        if (statusFilter === "in_stock" && status !== "In Stock") return false;
        if (statusFilter === "procuring" && status !== "Procuring") return false;
        if (statusFilter === "completed" && status !== "Completed") return false;
        if (statusFilter === "pending" && status !== "Pending") return false;
      }

      // 4. Search Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const agent = agents.find(a => a.id === req.agent_id);
        const agentName = (agent?.name || "").toLowerCase();
        const agentLocation = (agent?.location || "").toLowerCase();
        const agentPhone = (agent?.phone || "").toLowerCase();
        const commodity = (req.commodity || "").toLowerCase();
        const destination = (req.destination || "").toLowerCase();
        const notes = (req.notes || "").toLowerCase();
        const id = (req.id || "").toLowerCase();

        const matches = agentName.includes(q) ||
                        agentLocation.includes(q) ||
                        agentPhone.includes(q) ||
                        commodity.includes(q) ||
                        destination.includes(q) ||
                        notes.includes(q) ||
                        id.includes(q);

        if (!matches) return false;
      }

      return true;
    });
  }, [
    agentRequirements, 
    agents, 
    selectedMonth, 
    fromDate, 
    toDate, 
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

  // Quick preset handlers
  const handlePreset = (preset: "this_month" | "last_month" | "last_30" | "all") => {
    const now = new Date();
    if (preset === "all") {
      setSelectedMonth("all");
      setFromDate("");
      setToDate("");
    } else if (preset === "this_month") {
      const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      setSelectedMonth(currentMonthKey);
      const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
      setFromDate(start);
      setToDate(end);
    } else if (preset === "last_month") {
      const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevMonthKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
      setSelectedMonth(prevMonthKey);
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
      const end = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];
      setFromDate(start);
      setToDate(end);
    } else if (preset === "last_30") {
      setSelectedMonth("all");
      const past30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const today = now.toISOString().split('T')[0];
      setFromDate(past30);
      setToDate(today);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedMonth("all");
    setFromDate("");
    setToDate("");
    setStatusFilter("all");
  };

  const isFilterActive = searchQuery !== "" || selectedMonth !== "all" || fromDate !== "" || toDate !== "" || statusFilter !== "all";

  return (
    <div className="w-full space-y-6 pb-12 animate-in fade-in duration-300">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 mb-6 min-h-[58px]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[26px] sm:text-[28px] font-black text-[#0F172A] tracking-tight">Agent Orders & Live Tracking</h1>
            <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Live Hub
            </span>
          </div>
          <p className="text-[13px] sm:text-[14px] text-[#64748B] mt-1 font-medium">
            Track live procurement, warehouse stock, and dispatches against Agent orders.
          </p>
        </div>
        
        <div className="flex items-center gap-2.5 flex-wrap">
          <button 
            onClick={() => setIsAddReqModalOpen(true)} 
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] sm:text-[14px] px-4 py-2.5 rounded-xl font-bold transition-all shadow-sm flex items-center gap-2 hover:shadow"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            + New Order
          </button>
        </div>
      </div>

      {/* Control Bar: Search, Month, Date Range, Status & View Toggle */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] space-y-3.5">
        
        {/* Row 1: Search & Month Selector */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          
          {/* Search Box */}
          <div className="relative flex-1">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              placeholder="Search by Agent name, location, commodity, destination, or Order ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 text-[13px] bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 rounded-xl outline-none transition-all placeholder:text-slate-400 font-medium text-slate-800"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery("")} 
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-md"
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {/* Month Selector & Presets */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <span className="text-[12px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                Month:
              </span>
              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  if (e.target.value !== "all") {
                    const [y, m] = e.target.value.split("-");
                    const start = new Date(Number(y), Number(m) - 1, 1).toISOString().split('T')[0];
                    const end = new Date(Number(y), Number(m), 0).toISOString().split('T')[0];
                    setFromDate(start);
                    setToDate(end);
                  } else {
                    setFromDate("");
                    setToDate("");
                  }
                }}
                className="bg-transparent text-[13px] font-bold text-slate-800 focus:outline-none cursor-pointer pr-1"
              >
                <option value="all">All Months</option>
                {availableMonths.map(m => (
                  <option key={m} value={m}>
                    {formatMonthName(m)}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Month / Date Range Presets */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => handlePreset("this_month")}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all ${
                  selectedMonth === new Date().toISOString().slice(0, 7) && fromDate !== ""
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => handlePreset("last_month")}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg text-slate-600 hover:text-slate-900 transition-all"
              >
                Last Month
              </button>
              <button
                type="button"
                onClick={() => handlePreset("last_30")}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg text-slate-600 hover:text-slate-900 transition-all"
              >
                Last 30 Days
              </button>
              <button
                type="button"
                onClick={() => handlePreset("all")}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all ${
                  selectedMonth === "all" && fromDate === "" && toDate === ""
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All Time
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Date From/To Inputs, Status Filter, View Tabs, Reset */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          
          {/* Date Range Inputs */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setSelectedMonth("all");
                }}
                className="bg-transparent text-[12px] font-semibold text-slate-800 focus:outline-none"
              />
            </div>
            
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setSelectedMonth("all");
                }}
                className="bg-transparent text-[12px] font-semibold text-slate-800 focus:outline-none"
              />
            </div>

            {/* Status Dropdown */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-[12px] font-bold text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="in_stock">In Stock (Ready)</option>
              <option value="procuring">Procuring (In Progress)</option>
              <option value="completed">Completed</option>
            </select>

            {/* Clear / Reset Filters Button */}
            {isFilterActive && (
              <button
                onClick={handleResetFilters}
                className="text-[12px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100/70 px-3 py-1.5 rounded-xl transition-all flex items-center gap-1"
                title="Reset all filters"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
                Reset Filters
              </button>
            )}
          </div>

          {/* View Toggle Tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl self-start md:self-auto">
            <button
              onClick={() => setViewMode("grouped_agent")}
              className={`px-3 py-1.5 text-[12px] font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                viewMode === "grouped_agent"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              By Agent
            </button>
            <button
              onClick={() => setViewMode("month_summary")}
              className={`px-3 py-1.5 text-[12px] font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                viewMode === "month_summary"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              Month-wise Tracking ({monthWiseGroups.length})
            </button>
          </div>
        </div>

      </div>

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



      {/* VIEW 2: MONTH-WISE TRACKING BREAKDOWN */}
      {viewMode === "month_summary" && (
        <div className="space-y-4">
          <div className="bg-emerald-50/60 border border-emerald-150 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-extrabold text-emerald-900 text-[16px] tracking-tight">Month-wise Procurement & Dispatch Tracking</h3>
              <p className="text-emerald-700 text-[12px] font-medium mt-0.5">
                Consolidated performance metrics by calendar month. Click on any month to filter orders.
              </p>
            </div>
            <button
              onClick={() => handlePreset("this_month")}
              className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-[12px] font-bold transition-all shadow-sm shrink-0"
            >
              Current Month: {formatMonthName(new Date().toISOString().slice(0, 7))}
            </button>
          </div>

          <div className="border border-[#E7EAF0] rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.04)] bg-[#FFFFFF] w-full">
            <div className="w-full">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-[#E7EAF0]">
                  <tr>
                    <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Month</th>
                    <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Orders & Agents</th>
                    <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Target vs Fulfilled vs Dispatched</th>
                    <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Stock</th>
                    <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Live Cost</th>
                    <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Commodities</th>
                    <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider text-right">Drilldown</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAF0]">
                  {monthWiseGroups.map((group) => {
                    const isCurrent = group.monthKey === new Date().toISOString().slice(0, 7);
                    const procPct = group.target > 0 ? Math.min(100, Math.round((group.procured / group.target) * 100)) : 0;
                    const dispPct = group.target > 0 ? Math.min(100, Math.round((group.dispatched / group.target) * 100)) : 0;

                    return (
                      <tr key={group.monthKey} className="hover:bg-slate-50/70 transition-colors">
                        
                        {/* Month Name */}
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-slate-900 text-sm">
                              {group.monthName}
                            </span>
                            {isCurrent && (
                              <span className="bg-emerald-100 text-emerald-800 text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-medium text-slate-400 mt-0.5">
                            {group.monthKey}
                          </div>
                        </td>

                        {/* Orders & Agents */}
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-slate-800 text-xs">
                            {group.orderCount} {group.orderCount === 1 ? "Order" : "Orders"}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium">
                            across {group.agentsCount.size} {group.agentsCount.size === 1 ? "Agent" : "Agents"}
                          </div>
                        </td>

                        {/* Target vs Fulfilled vs Dispatched */}
                        <td className="px-3.5 py-3">
                          <div className="flex justify-between text-[10px] font-bold mb-1">
                            <span className="text-slate-600">T: {group.target.toLocaleString()} Kg</span>
                            <span className="text-blue-600">P: {group.procured.toLocaleString()} ({procPct}%)</span>
                            <span className="text-emerald-600">D: {group.dispatched.toLocaleString()} ({dispPct}%)</span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-1.5 relative overflow-hidden">
                            <div 
                              className="bg-blue-400 h-1.5 rounded-full absolute top-0 left-0" 
                              style={{ width: `${procPct}%` }}
                            ></div>
                            <div 
                              className="bg-emerald-500 h-1.5 rounded-full absolute top-0 left-0 opacity-85" 
                              style={{ width: `${dispPct}%` }}
                            ></div>
                          </div>
                        </td>

                        {/* Remaining Stock */}
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className={`border rounded-lg px-2 py-1 inline-flex items-center gap-1 ${
                            group.stock > 0 
                              ? "bg-indigo-50/80 border-indigo-200 text-indigo-700" 
                              : "bg-slate-50 border-slate-200 text-slate-400"
                          }`}>
                            <span className="font-black text-xs">
                              {group.stock > 0 ? group.stock.toFixed(1) : "0.0"}
                            </span>
                            <span className="text-[9px] font-bold uppercase tracking-wider opacity-75">Kg</span>
                          </div>
                        </td>

                        {/* Total Cost */}
                        <td className="px-3.5 py-3 font-bold text-slate-800 text-xs whitespace-nowrap">
                          ₹{group.cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>

                        {/* Commodities */}
                        <td className="px-3.5 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {Array.from(group.commodities).map(c => (
                              <span key={c} className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">
                                {c}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Drilldown */}
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => {
                              setSelectedMonth(group.monthKey);
                              const [y, m] = group.monthKey.split("-");
                              const start = new Date(Number(y), Number(m) - 1, 1).toISOString().split('T')[0];
                              const end = new Date(Number(y), Number(m), 0).toISOString().split('T')[0];
                              setFromDate(start);
                              setToDate(end);
                              setViewMode("grouped_agent");
                            }}
                            className="bg-slate-800 hover:bg-slate-900 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all shadow-sm inline-flex items-center gap-1"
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
                      <td colSpan={7} className="px-5 py-8 text-center text-slate-500 text-sm">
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

      {/* VIEW 3: GROUPED BY AGENT */}
      {viewMode === "grouped_agent" && (
        <div className="border border-[#E7EAF0] rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.04)] bg-[#FFFFFF] w-full">
          <div className="w-full">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E7EAF0]">
                <tr>
                  <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Agent</th>
                  <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Commodity</th>
                  <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Order vs Purchase vs Dispatch</th>
                  <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Stock</th>
                  <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Live Cost</th>
                  <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Status</th>
                  <th className="px-3.5 py-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0]">
                {Object.values(
                  filteredRequirements.reduce((acc: any, req) => {
                    const agent = agents.find(a => a.id === req.agent_id);
                    if (!agent) return acc;
                    const key = `${req.agent_id}_${req.commodity}`;
                    
                    const unit = getDisplayUnit(req.unit, req.commodity);

                    if (!acc[key]) {
                      acc[key] = {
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
                  }, {})
                ).map((group: any, idx: number) => {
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

                  return (
                    <tr 
                      key={idx} 
                      className="hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-0 group cursor-pointer" 
                      onClick={() => router.push(`/partners/agent/${group.agent.id}`)}
                    >
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-slate-800 text-xs">{group.agent.name}</div>
                        <div className="text-[10px] text-slate-500 font-medium">{group.agent.location} • {group.reqs.length} orders</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-black bg-slate-100 text-slate-700">
                          {group.commodity}
                        </span>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                          <span>O: {group.required_quantity} {group.unit}</span>
                          <span className="text-blue-600">P: {procured}</span>
                          <span className="text-emerald-600">D: {dispatched}</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-1.5 relative">
                          <div className="bg-blue-400 h-1.5 rounded-full absolute top-0 left-0" style={{ width: `${procurePercent}%` }}></div>
                          <div className="bg-green-500 h-1.5 rounded-full absolute top-0 left-0" style={{ width: `${dispatchPercent}%` }}></div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-2 py-1 inline-flex items-center gap-1">
                          <span className="font-black text-indigo-700 text-xs">{available > 0 ? available.toFixed(1) : '0.0'}</span>
                          <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-wider">{group.unit || 'Kg'}</span>
                        </div>
                      </td>
                      <td className="px-3.5 py-3 font-bold text-slate-800 text-xs whitespace-nowrap">
                        ₹{cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        {available > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[9px] font-bold bg-indigo-100 text-indigo-700 uppercase tracking-wider">
                            In Stock
                          </span>
                        ) : procured >= group.required_quantity ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[9px] font-bold bg-green-100 text-green-700 uppercase tracking-wider">
                            Completed
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-700 uppercase tracking-wider">
                            Procuring
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right whitespace-nowrap">
                        <button 
                          title="Go to Agent Dashboard" 
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/partners/agent/${group.agent.id}`);
                          }}
                          className="bg-slate-800 text-white hover:bg-slate-900 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors shadow-sm inline-flex items-center gap-1"
                        >
                          Manage Agent
                          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredRequirements.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-slate-500 text-sm">
                      No agent orders match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
