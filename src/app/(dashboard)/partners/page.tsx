"use client";

import { useStore, Farmer, Agent } from "@/store/StoreContext";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import AddFarmerModal from "@/components/modals/AddFarmerModal";
import AddAgentModal from "@/components/modals/AddAgentModal";
import PartnerStatementModal from "@/components/modals/PartnerStatementModal";
import RecordFarmerPaymentModal from "@/components/modals/RecordFarmerPaymentModal";

type TabType = "Farmers" | "Agents";

export default function PartnersPage() {
  const router = useRouter();
  const { farmers, agents } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>("Farmers");

  // Query parameter sync
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");
    if (type === "agent") setActiveTab("Agents");
    else if (type === "farmer") setActiveTab("Farmers");
  }, []);

  // Modals state
  const [isFarmerModalOpen, setIsFarmerModalOpen] = useState(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  const [farmerToEdit, setFarmerToEdit] = useState<Farmer | null>(null);
  const [agentToEdit, setAgentToEdit] = useState<Agent | null>(null);
  const [statementPartner, setStatementPartner] = useState<{ partner: any; type: "Farmer" | "Agent" } | null>(null);
  const [farmerToPay, setFarmerToPay] = useState<Farmer | null>(null);
  const [isFarmerPaymentModalOpen, setIsFarmerPaymentModalOpen] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [balanceFilter, setBalanceFilter] = useState<"all" | "payable" | "advance" | "settled">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Farmers KPI Calculations
  const farmerStats = useMemo(() => {
    let totalPayable = 0;
    let totalAdvance = 0;
    let settledCount = 0;

    (farmers || []).forEach(f => {
      if (f.balance > 0) {
        totalPayable += f.balance;
      } else if (f.balance < 0) {
        totalAdvance += Math.abs(f.balance);
      } else {
        settledCount += 1;
      }
    });

    return {
      totalCount: (farmers || []).length,
      totalPayable,
      totalAdvance,
      settledCount,
    };
  }, [farmers]);

  // Agents KPI Calculations
  const agentStats = useMemo(() => {
    let totalBalance = 0;
    let settledCount = 0;
    const locations = new Set<string>();

    (agents || []).forEach(a => {
      totalBalance += Number(a.balance) || 0;
      if (!a.balance || a.balance === 0) settledCount += 1;
      if (a.location) locations.add(a.location.trim().toLowerCase());
    });

    return {
      totalCount: (agents || []).length,
      totalBalance,
      settledCount,
      uniqueLocations: locations.size,
    };
  }, [agents]);

  // Filtered Farmers
  const filteredFarmers = useMemo(() => {
    return (farmers || []).filter(f => {
      // Balance Filter
      if (balanceFilter === "payable" && f.balance <= 0) return false;
      if (balanceFilter === "advance" && f.balance >= 0) return false;
      if (balanceFilter === "settled" && f.balance !== 0) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = f.name.toLowerCase().includes(q);
        const matchesPhone = (f.phone || "").toLowerCase().includes(q);
        const matchesVillage = (f.village || "").toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesVillage) return false;
      }

      return true;
    }).sort((a, b) => b.balance - a.balance); // High payable first
  }, [farmers, balanceFilter, searchQuery]);

  // Filtered Agents
  const filteredAgents = useMemo(() => {
    return (agents || []).filter(a => {
      // Balance Filter
      if (balanceFilter === "payable" && (a.balance || 0) <= 0) return false;
      if (balanceFilter === "settled" && (a.balance || 0) !== 0) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = a.name.toLowerCase().includes(q);
        const matchesPhone = (a.phone || "").toLowerCase().includes(q);
        const matchesLoc = (a.location || "").toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesLoc) return false;
      }

      return true;
    }).sort((a, b) => (b.balance || 0) - (a.balance || 0));
  }, [agents, balanceFilter, searchQuery]);

  // Current active list
  const activeList = activeTab === "Farmers" ? filteredFarmers : filteredAgents;
  const totalPages = Math.ceil(activeList.length / itemsPerPage);
  const paginatedList = useMemo(() => {
    return activeList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  }, [activeList, currentPage, itemsPerPage]);

  const handleCloseFarmerModal = () => {
    setIsFarmerModalOpen(false);
    setFarmerToEdit(null);
  };

  const handleCloseAgentModal = () => {
    setIsAgentModalOpen(false);
    setAgentToEdit(null);
  };

  return (
    <div className="w-full space-y-5 pb-12 animate-in fade-in duration-200">
      
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 min-h-[58px]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[26px] font-black text-slate-900 tracking-tight">Partners</h1>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Directory & Ledgers
            </span>
          </div>
          <p className="text-[13px] text-slate-500 font-medium mt-0.5">
            Manage farmer procurement accounts, commission agents, and ledger balances.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {activeTab === "Farmers" ? (
            <button 
              onClick={() => { setFarmerToEdit(null); setIsFarmerModalOpen(true); }} 
              className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 hover:shadow"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              + Add Farmer
            </button>
          ) : (
            <button 
              onClick={() => { setAgentToEdit(null); setIsAgentModalOpen(true); }} 
              className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 hover:shadow"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              + Add Agent
            </button>
          )}
        </div>
      </div>

      {/* Modals */}
      <AddFarmerModal isOpen={isFarmerModalOpen} onClose={handleCloseFarmerModal} initialData={farmerToEdit || undefined} />
      <AddAgentModal isOpen={isAgentModalOpen} onClose={handleCloseAgentModal} initialData={agentToEdit || undefined} />
      <RecordFarmerPaymentModal 
        isOpen={isFarmerPaymentModalOpen} 
        onClose={() => {
          setIsFarmerPaymentModalOpen(false);
          setFarmerToPay(null);
        }} 
        farmerId={farmerToPay?.id || ""} 
      />
      
      <PartnerStatementModal 
        isOpen={!!statementPartner} 
        onClose={() => setStatementPartner(null)} 
        partner={statementPartner?.partner} 
        type={statementPartner?.type as "Farmer" | "Agent" | "Customer"} 
      />

      {/* 2. Responsive 4-KPI Metric Strip */}
      {activeTab === "Farmers" ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Total Farmers */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Total Farmers</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              </div>
            </div>
            <div>
              <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
                {farmerStats.totalCount} Farmers
              </span>
              <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Registered suppliers</p>
            </div>
          </div>

          {/* Total Net Payable */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider truncate">Total Payable</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
            </div>
            <div>
              <span className="text-[18px] sm:text-[20px] font-black text-emerald-600 tracking-tight block truncate">
                ₹ {farmerStats.totalPayable.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </span>
              <p className="text-[10px] text-emerald-600/70 font-semibold mt-0.5 truncate">Procurement dues owed</p>
            </div>
          </div>

          {/* Advances Outstanding */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider truncate">Advance Given</span>
              <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>
              </div>
            </div>
            <div>
              <span className="text-[18px] sm:text-[20px] font-black text-rose-600 tracking-tight block truncate">
                ₹ {farmerStats.totalAdvance.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </span>
              <p className="text-[10px] text-rose-600/70 font-semibold mt-0.5 truncate">Pre-season crop advance</p>
            </div>
          </div>

          {/* Settled Accounts */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Settled (₹ 0)</span>
              <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
            </div>
            <div>
              <span className="text-[18px] sm:text-[20px] font-black text-slate-800 tracking-tight block truncate">
                {farmerStats.settledCount} Accounts
              </span>
              <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Zero outstanding balance</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Total Agents */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Commission Agents</span>
              <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
              </div>
            </div>
            <div>
              <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
                {agentStats.totalCount} Agents
              </span>
              <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Active APMC buyers</p>
            </div>
          </div>

          {/* Net Agent Balances */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider truncate">Net Ledger Balance</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
              </div>
            </div>
            <div>
              <span className="text-[18px] sm:text-[20px] font-black text-emerald-600 tracking-tight block truncate">
                ₹ {agentStats.totalBalance.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </span>
              <p className="text-[10px] text-emerald-600/70 font-semibold mt-0.5 truncate">Recorded collections</p>
            </div>
          </div>

          {/* Active Mandis */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider truncate">Trading Markets</span>
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
              </div>
            </div>
            <div>
              <span className="text-[18px] sm:text-[20px] font-black text-blue-600 tracking-tight block truncate">
                {agentStats.uniqueLocations} Locations
              </span>
              <p className="text-[10px] text-blue-600/70 font-semibold mt-0.5 truncate">Across cities & yards</p>
            </div>
          </div>

          {/* Settled Accounts */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Settled (₹ 0)</span>
              <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
            </div>
            <div>
              <span className="text-[18px] sm:text-[20px] font-black text-slate-800 tracking-tight block truncate">
                {agentStats.settledCount} Accounts
              </span>
              <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Zero balance</p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Tab Switcher & Search/Filter Toolbar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 sm:p-3 shadow-xs space-y-2.5">
        
        {/* Top line: Tabs & Search */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          
          {/* Segmented Tab Control */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              onClick={() => { setActiveTab("Farmers"); setCurrentPage(1); setBalanceFilter("all"); }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                activeTab === "Farmers"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>👨‍🌾 Farmers</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeTab === "Farmers" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
              }`}>
                {(farmers || []).length}
              </span>
            </button>
            <button
              onClick={() => { setActiveTab("Agents"); setCurrentPage(1); setBalanceFilter("all"); }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                activeTab === "Agents"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>🏢 Commission Agents</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeTab === "Agents" ? "bg-purple-100 text-purple-800" : "bg-slate-200 text-slate-600"
              }`}>
                {(agents || []).length}
              </span>
            </button>
          </div>

          {/* Quick Search */}
          <div className="relative flex-1">
            <svg className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              placeholder={`Search ${activeTab.toLowerCase()} by name, phone, or ${activeTab === 'Farmers' ? 'village' : 'location'}...`}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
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

        </div>

        {/* Balance Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-0.5 no-scrollbar">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
            Filter Balance:
          </span>
          <button
            onClick={() => { setBalanceFilter("all"); setCurrentPage(1); }}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-all ${
              balanceFilter === "all"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Accounts
          </button>
          <button
            onClick={() => { setBalanceFilter("payable"); setCurrentPage(1); }}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-all flex items-center gap-1.5 ${
              balanceFilter === "payable"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
            }`}
          >
            <span>💰 Payable Dues</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              balanceFilter === "payable" ? "bg-white/20 text-white" : "bg-emerald-200/70 text-emerald-800"
            }`}>
              {activeTab === "Farmers" ? farmers.filter(f => f.balance > 0).length : agents.filter(a => (a.balance || 0) > 0).length}
            </span>
          </button>
          {activeTab === "Farmers" && (
            <button
              onClick={() => { setBalanceFilter("advance"); setCurrentPage(1); }}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-all flex items-center gap-1.5 ${
                balanceFilter === "advance"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200"
              }`}
            >
              <span>⏳ Advance Given</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                balanceFilter === "advance" ? "bg-white/20 text-white" : "bg-rose-200/70 text-rose-800"
              }`}>
                {farmers.filter(f => f.balance < 0).length}
              </span>
            </button>
          )}
          <button
            onClick={() => { setBalanceFilter("settled"); setCurrentPage(1); }}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-all flex items-center gap-1.5 ${
              balanceFilter === "settled"
                ? "bg-slate-700 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <span>✓ Settled (₹ 0)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              balanceFilter === "settled" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
            }`}>
              {activeTab === "Farmers" ? farmers.filter(f => f.balance === 0).length : agents.filter(a => !a.balance || a.balance === 0).length}
            </span>
          </button>
        </div>

      </div>

      {/* 4. Partners Directory Content */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        
        {/* Table / List Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-800">
              {activeTab === "Farmers" ? "Farmer Records" : "Commission Agent Records"}
            </h2>
            <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
              {activeList.length} total
            </span>
          </div>
          <span className="text-[11px] font-medium text-slate-400">
            {activeTab === "Farmers" ? "Sorted by highest payable" : "Sorted by balance"}
          </span>
        </div>

        {/* 4A. Mobile Card View (< md) */}
        <div className="md:hidden divide-y divide-slate-100">
          {paginatedList.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400 text-xl">
                {activeTab === "Farmers" ? "👨‍🌾" : "🏢"}
              </div>
              <p className="text-xs font-bold text-slate-700">No {activeTab.toLowerCase()} found</p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                {searchQuery ? "No entries match your search query." : `No ${activeTab.toLowerCase()} in this category.`}
              </p>
              <button
                onClick={() => activeTab === "Farmers" ? setIsFarmerModalOpen(true) : setIsAgentModalOpen(true)}
                className="inline-flex items-center gap-1 bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-xs"
              >
                + Add {activeTab === "Farmers" ? "Farmer" : "Agent"}
              </button>
            </div>
          ) : (
            paginatedList.map((partner: any) => {
              const isFarmer = activeTab === "Farmers";
              const balance = Number(partner.balance) || 0;

              return (
                <div key={partner.id} className="p-3.5 space-y-3">
                  
                  {/* Top: Avatar, Name, Location & Balance */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border shadow-xs ${
                        isFarmer 
                          ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                          : "bg-purple-50 text-purple-700 border-purple-100"
                      }`}>
                        {(partner.name || "P").charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm leading-snug">
                          {partner.name}
                        </h4>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium mt-0.5">
                          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                          <span>{isFarmer ? partner.village || "No Village" : partner.location || "No Location"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Balance Badge */}
                    <div className="text-right shrink-0">
                      {isFarmer ? (
                        balance > 0 ? (
                          <div className="text-right">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ₹ {balance.toLocaleString()} Payable
                            </span>
                          </div>
                        ) : balance < 0 ? (
                          <div className="text-right">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              ₹ {Math.abs(balance).toLocaleString()} Advance
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            Settled (₹ 0)
                          </span>
                        )
                      ) : (
                        balance > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            ₹ {balance.toLocaleString()} Received
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            Settled
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  {/* Contact Info (Click-to-call) */}
                  <div className="flex items-center justify-between text-xs bg-slate-50/75 px-3 py-1.5 rounded-lg border border-slate-100">
                    <span className="text-[11px] font-medium text-slate-500">Phone:</span>
                    {partner.phone ? (
                      <a 
                        href={`tel:${partner.phone}`}
                        className="font-bold text-slate-800 hover:text-emerald-600 flex items-center gap-1.5 transition-colors"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-600"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                        <span>{partner.phone}</span>
                      </a>
                    ) : (
                      <span className="text-slate-400 italic">No phone added</span>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    {isFarmer ? (
                      <>
                        <button
                          onClick={() => { setFarmerToPay(partner); setIsFarmerPaymentModalOpen(true); }}
                          className="flex-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold py-2 rounded-xl transition-colors border border-emerald-200/80 flex items-center justify-center gap-1.5"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                          Payment
                        </button>
                        <button
                          onClick={() => setStatementPartner({ partner, type: "Farmer" })}
                          className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2 rounded-xl transition-colors border border-slate-200 flex items-center justify-center gap-1.5"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                          Ledger
                        </button>
                        <button
                          onClick={() => { setFarmerToEdit(partner); setIsFarmerModalOpen(true); }}
                          className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition-colors border border-blue-200"
                          title="Edit Profile"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => router.push(`/partners/agent/${partner.id}`)}
                          className="flex-1 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold py-2 rounded-xl transition-colors border border-purple-200 flex items-center justify-center gap-1.5"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="10" r="3"/></svg>
                          View Orders
                        </button>
                        <button
                          onClick={() => setStatementPartner({ partner, type: "Agent" })}
                          className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2 rounded-xl transition-colors border border-slate-200 flex items-center justify-center gap-1.5"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                          Ledger
                        </button>
                        <button
                          onClick={() => { setAgentToEdit(partner); setIsAgentModalOpen(true); }}
                          className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition-colors border border-blue-200"
                          title="Edit Agent"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                        </button>
                      </>
                    )}
                  </div>

                </div>
              );
            })
          )}
        </div>

        {/* 4B. Desktop Table (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-4 w-[28%]">{activeTab === "Farmers" ? "Farmer Name" : "Agency Name"}</th>
                <th className="py-2.5 px-4 w-[26%]">Contact & Village / Yard</th>
                <th className="py-2.5 px-4 w-[24%]">Ledger Balance</th>
                <th className="py-2.5 px-4 text-right w-[22%]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
              {paginatedList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 text-lg">
                        {activeTab === "Farmers" ? "👨‍🌾" : "🏢"}
                      </div>
                      <span className="font-bold text-slate-700 text-sm">No {activeTab.toLowerCase()} found</span>
                      <span className="text-xs text-slate-400">
                        {searchQuery ? "Try modifying your search query or clear the filter." : `Add your first ${activeTab.toLowerCase()} to get started.`}
                      </span>
                      <button
                        onClick={() => activeTab === "Farmers" ? setIsFarmerModalOpen(true) : setIsAgentModalOpen(true)}
                        className="mt-1 inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all shadow-xs"
                      >
                        + Add {activeTab === "Farmers" ? "Farmer" : "Agent"}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedList.map((partner: any) => {
                  const isFarmer = activeTab === "Farmers";
                  const balance = Number(partner.balance) || 0;

                  return (
                    <tr 
                      key={partner.id} 
                      className={`hover:bg-slate-50/80 transition-colors group ${!isFarmer ? "cursor-pointer" : ""}`}
                      onClick={() => {
                        if (!isFarmer) router.push(`/partners/agent/${partner.id}`);
                      }}
                    >
                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border shadow-xs ${
                            isFarmer 
                              ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                              : "bg-purple-50 text-purple-700 border-purple-100 group-hover:bg-purple-600 group-hover:text-white transition-colors"
                          }`}>
                            {(partner.name || "P").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 text-sm block">
                              {partner.name}
                            </span>
                            <span className="text-[10px] text-slate-400 font-semibold">
                              ID: {partner.id?.substring(0, 8)}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Contact & Village */}
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          {partner.phone ? (
                            <a 
                              href={`tel:${partner.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-bold text-slate-800 hover:text-emerald-600 flex items-center gap-1.5 transition-colors"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-600"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                              <span>{partner.phone}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400 text-xs italic">No phone</span>
                          )}
                          <p className="text-slate-500 text-[11px] font-medium flex items-center gap-1">
                            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                            <span>{isFarmer ? partner.village || "No Village" : partner.location || "No Location"}</span>
                          </p>
                        </div>
                      </td>

                      {/* Ledger Balance */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isFarmer ? (
                          balance > 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              <span>₹ {balance.toLocaleString()}</span>
                              <span className="text-[10px] text-emerald-600/80 uppercase font-semibold">(Payable)</span>
                            </span>
                          ) : balance < 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                              <span>₹ {Math.abs(balance).toLocaleString()}</span>
                              <span className="text-[10px] text-rose-600/80 uppercase font-semibold">(Advance)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                              <span>Settled (₹ 0)</span>
                            </span>
                          )
                        ) : (
                          balance > 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              <span>₹ {balance.toLocaleString()}</span>
                              <span className="text-[10px] text-emerald-600/80 uppercase font-semibold">(Received)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                              <span>Settled</span>
                            </span>
                          )
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {isFarmer ? (
                            <>
                              <button 
                                onClick={() => { setFarmerToPay(partner); setIsFarmerPaymentModalOpen(true); }} 
                                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors border border-emerald-200 flex items-center gap-1"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                                <span>Payment</span>
                              </button>
                              <button 
                                onClick={() => setStatementPartner({ partner, type: "Farmer" })} 
                                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors border border-slate-200 flex items-center gap-1"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                <span>Ledger</span>
                              </button>
                              <button 
                                onClick={() => { setFarmerToEdit(partner); setIsFarmerModalOpen(true); }} 
                                className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors border border-blue-200"
                                title="Edit Farmer"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                              </button>
                            </>
                          ) : (
                            <>
                              <button 
                                onClick={() => router.push(`/partners/agent/${partner.id}`)} 
                                className="bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors border border-purple-200 flex items-center gap-1"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="10" r="3"/></svg>
                                <span>Profile & Orders</span>
                              </button>
                              <button 
                                onClick={() => setStatementPartner({ partner, type: "Agent" })} 
                                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors border border-slate-200 flex items-center gap-1"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                <span>Ledger</span>
                              </button>
                              <button 
                                onClick={() => { setAgentToEdit(partner); setIsAgentModalOpen(true); }} 
                                className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors border border-blue-200"
                                title="Edit Agent"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
            <span>
              Showing <strong className="text-slate-800">{(currentPage - 1) * itemsPerPage + 1}</strong> to{" "}
              <strong className="text-slate-800">{Math.min(currentPage * itemsPerPage, activeList.length)}</strong> of{" "}
              <strong className="text-slate-800">{activeList.length}</strong> {activeTab.toLowerCase()}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
              >
                Previous
              </button>
              <span className="font-bold text-slate-800 px-1">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}

      </div>

    </div>
  );
}
