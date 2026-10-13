"use client";

import { useStore } from "@/store/StoreContext";
import { useState, useMemo } from "react";
import Link from "next/link";

export default function MarketFeesPage() {
  const { agentDispatches, agents, agentRequirements, updateAgentDispatchMarketFee, loading } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPercent, setEditPercent] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "paid">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const currentDate = new Date();
  const currentMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Compute commission dispatches for the selected month
  const rawCommissionDispatches = useMemo(() => {
    return agentDispatches
      .filter((d: any) => {
        if (!d.agent_commission || Number(d.agent_commission) <= 0) return false;
        if (!d.date) return false;
        const dispatchMonth = new Date(d.date).toISOString().slice(0, 7);
        return dispatchMonth === selectedMonth;
      })
      .map((d: any) => {
        const req = agentRequirements.find((r: any) => r.id === d.agent_requirement_id);
        const agent = agents.find((a: any) => a.id === req?.agent_id);
        const feePercent = Number(d.market_fee_percent || 0);
        const commission = Number(d.agent_commission || 0);
        const marketFeeAmount = (commission * feePercent) / 100;
        return {
          ...d,
          agentName: agent?.name || "Unknown Agent",
          commodity: req?.commodity || "Unknown Commodity",
          feePercent,
          marketFeeAmount,
          isPaid: Boolean(d.is_market_fee_paid)
        };
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [agentDispatches, agentRequirements, agents, selectedMonth]);

  // Totals for the entire month
  const totalCommission = useMemo(() => rawCommissionDispatches.reduce((sum, d) => sum + Number(d.agent_commission || 0), 0), [rawCommissionDispatches]);
  const totalMarketFees = useMemo(() => rawCommissionDispatches.reduce((sum, d) => sum + d.marketFeeAmount, 0), [rawCommissionDispatches]);
  const totalPaid = useMemo(() => rawCommissionDispatches.filter(d => d.isPaid).reduce((sum, d) => sum + d.marketFeeAmount, 0), [rawCommissionDispatches]);
  const totalPending = totalMarketFees - totalPaid;
  const pendingCount = useMemo(() => rawCommissionDispatches.filter(d => !d.isPaid && d.feePercent > 0).length, [rawCommissionDispatches]);
  const zeroPercentCount = useMemo(() => rawCommissionDispatches.filter(d => !d.feePercent || d.feePercent === 0).length, [rawCommissionDispatches]);

  // Filtered dispatches based on status and search query
  const filteredDispatches = useMemo(() => {
    return rawCommissionDispatches.filter((d) => {
      // Status filter
      if (statusFilter === "pending" && d.isPaid) return false;
      if (statusFilter === "paid" && !d.isPaid) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesAgent = d.agentName.toLowerCase().includes(q);
        const matchesCommodity = d.commodity.toLowerCase().includes(q);
        const matchesId = (d.id || "").toLowerCase().includes(q);
        const matchesVehicle = (d.vehicle_no || "").toLowerCase().includes(q);
        if (!matchesAgent && !matchesCommodity && !matchesId && !matchesVehicle) {
          return false;
        }
      }

      return true;
    });
  }, [rawCommissionDispatches, statusFilter, searchQuery]);

  const totalPages = Math.ceil(filteredDispatches.length / itemsPerPage);
  const paginatedDispatches = useMemo(() => {
    return filteredDispatches.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  }, [filteredDispatches, currentPage, itemsPerPage]);

  const handleMonthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedMonth(e.target.value);
    setCurrentPage(1);
  };

  const handleStartEdit = (id: string, currentPercent: number) => {
    setEditingId(id);
    setEditPercent(currentPercent > 0 ? String(currentPercent) : "");
  };

  const handleSavePercent = async (id: string, isPaid: boolean = false) => {
    const dispatch = agentDispatches.find((d: any) => d.id === id);
    if (!dispatch) return;
    const percentToSave = Number(editPercent) || 0;
    await updateAgentDispatchMarketFee(id, percentToSave, isPaid);
    setEditingId(null);
    setEditPercent("");
  };

  const handleQuickSetPercent = async (id: string, percent: number, isPaid: boolean) => {
    await updateAgentDispatchMarketFee(id, percent, isPaid);
    setEditingId(null);
  };

  const handleTogglePaid = async (id: string, currentIsPaid: boolean, currentPercent: number) => {
    await updateAgentDispatchMarketFee(id, currentPercent || 0, !currentIsPaid);
  };

  const handleBatchSetDefaultRate = async (rate: number) => {
    if (!confirm(`Apply ${rate}% APMC fee to all ${zeroPercentCount} dispatches with 0% fee this month?`)) return;
    const targets = rawCommissionDispatches.filter(d => !d.feePercent || d.feePercent === 0);
    for (const d of targets) {
      await updateAgentDispatchMarketFee(d.id, rate, d.isPaid);
    }
  };

  if (loading) {
    return (
      <div className="w-full flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="w-full pb-12 space-y-5 animate-in fade-in duration-200">
      
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 min-h-[58px]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[26px] font-black text-slate-900 tracking-tight">Market APMC Fees</h1>
            <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Mandi Cess
            </span>
          </div>
          <p className="text-[13px] text-slate-500 font-medium mt-0.5">
            Manage statutory Krushi Utpanna Bazar Samiti cess payable from agent commissions.
          </p>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2 self-stretch sm:self-auto justify-between sm:justify-start bg-white border border-slate-200/90 rounded-xl px-3 py-1.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-slate-500">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
            <span className="text-xs font-semibold text-slate-600">Month:</span>
          </div>
          <input 
            type="month"
            value={selectedMonth}
            onChange={handleMonthChange}
            className="text-xs font-bold text-slate-800 bg-transparent outline-none cursor-pointer"
          />
        </div>
      </div>

      {/* 2. Responsive KPI Metrics Grid (2x2 on Mobile, 4-col on Desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Commission */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Total Commission</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
              ₹ {totalCommission.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Earned this month</p>
          </div>
        </div>

        {/* Total Market Fees */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Total APMC Cess</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
              ₹ {totalMarketFees.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Calculated fee pool</p>
          </div>
        </div>

        {/* Fees Paid */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider truncate">Fees Settled</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-emerald-600 tracking-tight block truncate">
              ₹ {totalPaid.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-emerald-600/70 font-semibold mt-0.5 truncate">Paid to Mandi</p>
          </div>
        </div>

        {/* Fees Pending */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider truncate">Fees Pending</span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-rose-600 tracking-tight block truncate">
              ₹ {totalPending.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-rose-600/70 font-semibold mt-0.5 truncate">
              {pendingCount} dispatches unpaid
            </p>
          </div>
        </div>
      </div>

      {/* 3. Batch Helper Notice (if unassigned dispatches exist) */}
      {zeroPercentCount > 0 && (
        <div className="bg-amber-50/80 border border-amber-200/90 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>
            <p className="text-xs text-amber-900 font-medium">
              <strong className="font-bold">{zeroPercentCount} dispatches</strong> have 0% APMC fee set this month.
            </p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => handleBatchSetDefaultRate(1.05)}
              className="text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2.5 py-1 rounded-lg transition-colors"
            >
              Set all to 1.05%
            </button>
            <button
              onClick={() => handleBatchSetDefaultRate(1.0)}
              className="text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2.5 py-1 rounded-lg transition-colors"
            >
              Set all to 1.00%
            </button>
          </div>
        </div>
      )}

      {/* 4. Controls Bar: Search & Status Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white border border-slate-200/90 rounded-xl p-2.5 sm:p-3 shadow-xs">
        {/* Search Input */}
        <div className="relative flex-1">
          <svg className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input 
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search by Agent, Commodity, ID, or Vehicle..."
            className="w-full pl-9 pr-4 py-1.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-indigo-500 focus:bg-white transition-all"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg self-center sm:self-auto w-full sm:w-auto justify-between sm:justify-start">
          <button
            onClick={() => { setStatusFilter("all"); setCurrentPage(1); }}
            className={`text-xs font-bold px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
              statusFilter === "all" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            All
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
              {rawCommissionDispatches.length}
            </span>
          </button>
          <button
            onClick={() => { setStatusFilter("pending"); setCurrentPage(1); }}
            className={`text-xs font-bold px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
              statusFilter === "pending" ? "bg-white text-rose-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Pending
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700">
              {rawCommissionDispatches.filter(d => !d.isPaid).length}
            </span>
          </button>
          <button
            onClick={() => { setStatusFilter("paid"); setCurrentPage(1); }}
            className={`text-xs font-bold px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
              statusFilter === "paid" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Paid
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-700">
              {rawCommissionDispatches.filter(d => d.isPaid).length}
            </span>
          </button>
        </div>
      </div>

      {/* 5. Main Content: Dual Mobile Cards + Desktop Table */}
      
      {/* 5A. Mobile Cards View (< md) */}
      <div className="md:hidden space-y-3">
        {paginatedDispatches.length === 0 ? (
          <div className="bg-white border border-slate-200/90 rounded-xl p-8 text-center text-slate-400 text-xs italic">
            No dispatches found matching your search and filter criteria.
          </div>
        ) : (
          paginatedDispatches.map((dispatch) => (
            <div key={dispatch.id} className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs space-y-3">
              {/* Card Top: Date & Status */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    {new Date(dispatch.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded uppercase">
                    ID: {dispatch.id.substring(0, 6)}
                  </span>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  dispatch.isPaid 
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}>
                  {dispatch.isPaid ? "Paid" : "Pending"}
                </span>
              </div>

              {/* Agent & Commodity */}
              <div>
                <div className="text-sm font-black text-slate-900">{dispatch.agentName}</div>
                <div className="text-[11px] text-slate-500 font-medium mt-0.5 flex items-center gap-1.5">
                  <span className="text-slate-700 font-bold">{dispatch.commodity}</span>
                  <span>•</span>
                  <span>{Number(dispatch.quantity || 0).toLocaleString()} Kg</span>
                  {dispatch.vehicle_no && (
                    <>
                      <span>•</span>
                      <span className="text-slate-400 font-mono text-[10px]">{dispatch.vehicle_no}</span>
                    </>
                  )}
                </div>
              </div>

              {/* 3-Column Metrics Row */}
              <div className="grid grid-cols-3 gap-2 bg-slate-50/80 p-2.5 rounded-lg border border-slate-100 text-center">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Commission</span>
                  <span className="text-xs font-bold text-indigo-700 block mt-0.5">
                    ₹ {Number(dispatch.agent_commission || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Fee Rate</span>
                  {editingId === dispatch.id ? (
                    <div className="flex items-center justify-center gap-1 mt-0.5">
                      <input
                        type="number"
                        value={editPercent}
                        onChange={(e) => setEditPercent(e.target.value)}
                        className="w-12 px-1 py-0.5 text-xs border border-indigo-300 rounded text-center outline-none bg-white font-bold"
                        placeholder="%"
                        step="0.01"
                      />
                      <button
                        onClick={() => handleSavePercent(dispatch.id, dispatch.isPaid)}
                        className="text-[10px] font-bold text-white bg-indigo-600 px-1.5 py-0.5 rounded"
                      >
                        ✓
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleStartEdit(dispatch.id, dispatch.feePercent)}
                      className="text-xs font-bold text-slate-800 hover:text-indigo-600 underline decoration-dashed underline-offset-2 mt-0.5 block mx-auto"
                    >
                      {dispatch.feePercent > 0 ? `${dispatch.feePercent}%` : "Set %"}
                    </button>
                  )}
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">APMC Due</span>
                  <span className={`text-xs font-black block mt-0.5 ${dispatch.isPaid ? 'text-emerald-700' : 'text-slate-900'}`}>
                    ₹ {dispatch.marketFeeAmount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>

              {/* Quick Percentage Presets on Mobile (if editing) */}
              {editingId === dispatch.id && (
                <div className="flex items-center justify-center gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold text-slate-400">Presets:</span>
                  {[1.0, 1.05, 1.5, 2.0].map((rate) => (
                    <button
                      key={rate}
                      onClick={() => handleQuickSetPercent(dispatch.id, rate, dispatch.isPaid)}
                      className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 px-1.5 py-0.5 rounded"
                    >
                      {rate}%
                    </button>
                  ))}
                  <button
                    onClick={() => setEditingId(null)}
                    className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Bottom Card Action Button */}
              <div className="pt-1">
                {dispatch.isPaid ? (
                  <button
                    onClick={() => handleTogglePaid(dispatch.id, dispatch.isPaid, dispatch.feePercent)}
                    className="w-full py-2 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                    Settled • Tap to Mark Unpaid
                  </button>
                ) : (
                  <button
                    onClick={() => handleTogglePaid(dispatch.id, dispatch.isPaid, dispatch.feePercent)}
                    disabled={!dispatch.feePercent || dispatch.feePercent <= 0}
                    className="w-full py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50 disabled:bg-slate-300 disabled:cursor-not-allowed"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    Mark Paid (₹{dispatch.marketFeeAmount.toLocaleString("en-IN", { maximumFractionDigits: 0 })})
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* 5B. Desktop Table View (>= md) */}
      <div className="hidden md:block bg-white rounded-xl shadow-xs border border-slate-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-200/90 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="px-5 py-3">Date & Dispatch ID</th>
                <th className="px-5 py-3">Agent & Commodity</th>
                <th className="px-5 py-3 text-right">Commission Earned</th>
                <th className="px-5 py-3 text-center">APMC Fee Rate (%)</th>
                <th className="px-5 py-3 text-right">Fee Payable (₹)</th>
                <th className="px-5 py-3 text-center">Status / Payment Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedDispatches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400 italic">
                    No dispatches found matching your search and filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedDispatches.map((dispatch) => (
                  <tr key={dispatch.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Date & ID */}
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">
                        {new Date(dispatch.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 uppercase mt-0.5">
                        ID: {dispatch.id.substring(0, 8)}
                        {dispatch.vehicle_no && ` • ${dispatch.vehicle_no}`}
                      </div>
                    </td>

                    {/* Agent & Commodity */}
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-800">{dispatch.agentName}</div>
                      <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                        {dispatch.commodity} • {Number(dispatch.quantity || 0).toLocaleString()} Kg
                      </div>
                    </td>

                    {/* Commission Earned */}
                    <td className="px-5 py-3.5 text-right font-bold text-indigo-700">
                      ₹ {Number(dispatch.agent_commission || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </td>

                    {/* APMC Fee % */}
                    <td className="px-5 py-3.5 text-center">
                      {editingId === dispatch.id ? (
                        <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-indigo-300 rounded-lg p-1">
                          <input
                            type="number"
                            value={editPercent}
                            onChange={(e) => setEditPercent(e.target.value)}
                            className="w-14 px-1.5 py-0.5 text-xs font-bold border border-slate-200 rounded text-center outline-none bg-white focus:border-indigo-500"
                            placeholder="%"
                            step="0.01"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSavePercent(dispatch.id, dispatch.isPaid)}
                            className="text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-2 py-0.5 rounded transition-colors"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="text-xs font-medium text-slate-500 hover:text-slate-700 px-1"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button 
                            onClick={() => handleStartEdit(dispatch.id, dispatch.feePercent)}
                            className="font-bold text-slate-700 hover:text-indigo-600 px-2 py-1 rounded hover:bg-slate-100 transition-colors inline-flex items-center gap-1 group"
                          >
                            <span>{dispatch.feePercent > 0 ? `${dispatch.feePercent}%` : "0.00%"}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 group-hover:text-indigo-600 transition-colors"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                          </button>
                        </div>
                      )}
                    </td>

                    {/* Fee Payable */}
                    <td className="px-5 py-3.5 text-right font-black text-slate-900">
                      ₹ {dispatch.marketFeeAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </td>

                    {/* Status & Action */}
                    <td className="px-5 py-3.5 text-center">
                      {dispatch.isPaid ? (
                        <button
                          onClick={() => handleTogglePaid(dispatch.id, dispatch.isPaid, dispatch.feePercent)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                          title="Click to toggle status"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                          Paid
                        </button>
                      ) : (
                        <button
                          onClick={() => handleTogglePaid(dispatch.id, dispatch.isPaid, dispatch.feePercent)}
                          disabled={!dispatch.feePercent || dispatch.feePercent <= 0}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title={!dispatch.feePercent || dispatch.feePercent <= 0 ? "Set fee % first" : "Click to mark as paid"}
                        >
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Desktop Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">
              Showing <span className="font-bold text-slate-800">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-bold text-slate-800">{Math.min(currentPage * itemsPerPage, filteredDispatches.length)}</span> of <span className="font-bold text-slate-800">{filteredDispatches.length}</span> entries
            </p>
            <div className="flex gap-1.5">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-700 font-bold text-xs disabled:opacity-40 transition-colors"
              >
                Previous
              </button>
              <div className="flex items-center px-2 text-xs font-bold text-slate-600">
                {currentPage} / {totalPages}
              </div>
              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-700 font-bold text-xs disabled:opacity-40 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 6. Mobile Pagination (< md) */}
      {totalPages > 1 && (
        <div className="md:hidden flex items-center justify-between bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs">
          <button 
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="text-xs font-bold text-slate-600">
            Page {currentPage} of {totalPages}
          </span>
          <button 
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}

    </div>
  );
}
