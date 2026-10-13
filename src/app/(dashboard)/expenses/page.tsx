"use client";

import { useStore, Expense } from "@/store/StoreContext";
import { useState, useMemo, useCallback } from "react";
import AddExpenseModal from "@/components/modals/AddExpenseModal";

// Category visual styling & metadata
const CATEGORY_STYLES: Record<string, { label: string; bg: string; text: string; border: string; bar: string; icon: string }> = {
  Transport: { label: "Transport / Logistics", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", bar: "bg-amber-500", icon: "🚚" },
  Freight: { label: "Freight / Haulage", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", bar: "bg-amber-500", icon: "🚚" },
  Labour: { label: "Labour / Hamali", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", bar: "bg-blue-500", icon: "👷" },
  Packaging: { label: "Packaging / Bags", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", bar: "bg-emerald-500", icon: "📦" },
  Maintenance: { label: "Maintenance & Repair", bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", bar: "bg-purple-500", icon: "🔧" },
  Electricity: { label: "Electricity & Utilities", bg: "bg-yellow-50", text: "text-yellow-700", border: "border-yellow-200", bar: "bg-yellow-500", icon: "⚡" },
  "Tea & Snacks": { label: "Tea & Refreshments", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200", bar: "bg-rose-500", icon: "☕" },
  Office: { label: "Office & Admin", bg: "bg-cyan-50", text: "text-cyan-700", border: "border-cyan-200", bar: "bg-cyan-500", icon: "📑" },
  Misc: { label: "Miscellaneous", bg: "bg-slate-100", text: "text-slate-700", border: "border-slate-200", bar: "bg-slate-500", icon: "🏷️" },
};

function getCategoryConfig(category: string) {
  const norm = Object.keys(CATEGORY_STYLES).find(k => k.toLowerCase() === category.toLowerCase());
  if (norm) return CATEGORY_STYLES[norm];
  if (category.toLowerCase().includes("freight") || category.toLowerCase().includes("truck") || category.toLowerCase().includes("transport")) {
    return CATEGORY_STYLES.Transport;
  }
  if (category.toLowerCase().includes("labour") || category.toLowerCase().includes("hamali")) {
    return CATEGORY_STYLES.Labour;
  }
  return {
    label: category,
    bg: "bg-slate-100",
    text: "text-slate-700",
    border: "border-slate-200",
    bar: "bg-slate-500",
    icon: "🏷️",
  };
}

export default function ExpensesPage() {
  const { expenses, deleteExpense } = useStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Month filter utility
  const filterByMonth = useCallback((dateStr: string, filterYYYYMM: string) => {
    if (!filterYYYYMM || filterYYYYMM === "all" || filterYYYYMM === "All") return true;
    if (!dateStr) return false;

    if (dateStr.length >= 7 && /^\d{4}-\d{2}/.test(dateStr)) {
      return dateStr.substring(0, 7) === filterYYYYMM;
    }

    const dateObj = new Date(dateStr);
    if (isNaN(dateObj.getTime())) return true;
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}` === filterYYYYMM;
  }, []);

  // Filtered expenses list
  const filteredExpenses = useMemo(() => {
    return (expenses || []).filter(expense => {
      // Month
      if (!filterByMonth(expense.date, selectedMonth)) return false;

      // Category Pill
      if (selectedCategory !== "all") {
        if (!expense.category.toLowerCase().includes(selectedCategory.toLowerCase())) {
          return false;
        }
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesCat = expense.category.toLowerCase().includes(q);
        const matchesDesc = (expense.description || "").toLowerCase().includes(q);
        const matchesDate = (expense.date || "").toLowerCase().includes(q);
        if (!matchesCat && !matchesDesc && !matchesDate) return false;
      }

      return true;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [expenses, selectedMonth, selectedCategory, searchQuery, filterByMonth]);

  // Overall Month Statistics (ignoring category/search filters)
  const monthStats = useMemo(() => {
    const list = (expenses || []).filter(e => filterByMonth(e.date, selectedMonth));
    let total = 0;
    let labourTotal = 0;
    let transportTotal = 0;
    const catMap = new Map<string, number>();

    list.forEach(e => {
      total += e.amount;
      const cat = e.category || "General";
      catMap.set(cat, (catMap.get(cat) || 0) + e.amount);

      if (cat.toLowerCase().includes("labour") || cat.toLowerCase().includes("hamali")) {
        labourTotal += e.amount;
      }
      if (cat.toLowerCase().includes("transport") || cat.toLowerCase().includes("freight")) {
        transportTotal += e.amount;
      }
    });

    const breakdown = Array.from(catMap.entries()).map(([cat, amt]) => ({
      category: cat,
      amount: amt,
      percentage: total > 0 ? Math.round((amt / total) * 100) : 0,
      config: getCategoryConfig(cat)
    })).sort((a, b) => b.amount - a.amount);

    const topCategory = breakdown.length > 0 ? breakdown[0] : null;

    // Daily Average
    const now = new Date();
    const isCurrentMonth = selectedMonth === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const daysInCount = isCurrentMonth ? Math.max(1, now.getDate()) : 30;
    const dailyAverage = Math.round(total / daysInCount);

    return {
      count: list.length,
      totalExpenses: total,
      dailyAverage,
      topCategory,
      labourTotal,
      transportTotal,
      categoryBreakdown: breakdown,
    };
  }, [expenses, selectedMonth, filterByMonth]);

  // Pagination slice
  const totalPages = Math.ceil(filteredExpenses.length / itemsPerPage);
  const paginatedExpenses = useMemo(() => {
    return filteredExpenses.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  }, [filteredExpenses, currentPage, itemsPerPage]);

  // Handle Delete Confirmation
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await deleteExpense(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      console.error("Failed to delete expense:", err);
      alert("Error deleting expense. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="w-full space-y-5 pb-12 animate-in fade-in duration-200">
      
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 min-h-[58px]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[26px] font-black text-slate-900 tracking-tight">Shop Operating Expenses</h1>
            <span className="bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Cash Outflows
            </span>
          </div>
          <p className="text-[13px] text-slate-500 font-medium mt-0.5">
            Audit store operational overheads, logistics, labour costs, and administrative cash outflows.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button 
            onClick={() => setIsModalOpen(true)} 
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 hover:shadow"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            + Log Expense Entry
          </button>
        </div>
      </div>

      {/* Add Expense Modal */}
      <AddExpenseModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* 2. Responsive 4-KPI Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Expenses */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Total Expenses</span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-rose-600 tracking-tight block truncate">
              ₹ {monthStats.totalExpenses.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">{monthStats.count} entries this month</p>
          </div>
        </div>

        {/* Daily Burn Rate */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Daily Burn Rate</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
              ₹ {monthStats.dailyAverage.toLocaleString("en-IN", { maximumFractionDigits: 0 })} / day
            </span>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Average daily outflow</p>
          </div>
        </div>

        {/* Top Spend Category */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Top Cost Driver</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
              {monthStats.topCategory ? monthStats.topCategory.category : "None"}
            </span>
            <p className="text-[10px] text-purple-600/80 font-semibold mt-0.5 truncate">
              {monthStats.topCategory ? `${monthStats.topCategory.percentage}% of monthly costs (₹${monthStats.topCategory.amount.toLocaleString()})` : "No costs recorded"}
            </p>
          </div>
        </div>

        {/* Labour & Hamali */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Labour & Handling</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-blue-600 tracking-tight block truncate">
              ₹ {monthStats.labourTotal.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-blue-600/70 font-semibold mt-0.5 truncate">Hamali & worker spend</p>
          </div>
        </div>
      </div>

      {/* 3. Controls Toolbar: Search, Month Picker, and Category Pills */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 sm:p-3 shadow-xs space-y-2.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          {/* Quick Search */}
          <div className="relative flex-1">
            <svg className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              placeholder="Search expenses by category, description, or notes..."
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

          {/* Month Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 self-stretch md:self-auto">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => { setSelectedMonth(e.target.value); setCurrentPage(1); }}
              className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer w-full md:w-auto"
            />
            {selectedMonth && (
              <button
                onClick={() => { setSelectedMonth(""); setCurrentPage(1); }}
                className="text-[10px] font-bold text-slate-400 hover:text-slate-700 bg-white border border-slate-200 px-1.5 py-0.5 rounded ml-1 whitespace-nowrap"
                title="Show all time"
              >
                All
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5 no-scrollbar">
          <button
            onClick={() => { setSelectedCategory("all"); setCurrentPage(1); }}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-all shrink-0 ${
              selectedCategory === "all"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Categories
          </button>
          {[
            { id: "Transport", label: "🚚 Transport", count: expenses.filter(e => filterByMonth(e.date, selectedMonth) && e.category.toLowerCase().includes("transport")).length },
            { id: "Labour", label: "👷 Labour", count: expenses.filter(e => filterByMonth(e.date, selectedMonth) && e.category.toLowerCase().includes("labour")).length },
            { id: "Packaging", label: "📦 Packaging", count: expenses.filter(e => filterByMonth(e.date, selectedMonth) && e.category.toLowerCase().includes("packaging")).length },
            { id: "Maintenance", label: "🔧 Maintenance", count: expenses.filter(e => filterByMonth(e.date, selectedMonth) && e.category.toLowerCase().includes("maintenance")).length },
            { id: "Electricity", label: "⚡ Electricity", count: expenses.filter(e => filterByMonth(e.date, selectedMonth) && e.category.toLowerCase().includes("electricity")).length },
            { id: "Tea & Snacks", label: "☕ Tea/Snacks", count: expenses.filter(e => filterByMonth(e.date, selectedMonth) && (e.category.toLowerCase().includes("tea") || e.category.toLowerCase().includes("snack"))).length },
            { id: "Office", label: "📑 Office", count: expenses.filter(e => filterByMonth(e.date, selectedMonth) && e.category.toLowerCase().includes("office")).length },
            { id: "Misc", label: "🏷️ Misc", count: expenses.filter(e => filterByMonth(e.date, selectedMonth) && e.category.toLowerCase().includes("misc")).length },
          ].map(cat => (
            <button
              key={cat.id}
              onClick={() => { setSelectedCategory(cat.id); setCurrentPage(1); }}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-all shrink-0 flex items-center gap-1.5 ${
                selectedCategory === cat.id
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <span>{cat.label}</span>
              {cat.count > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  selectedCategory === cat.id ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                }`}>
                  {cat.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Main Section: 2-Column Grid (Logs on Left, Analytics Breakdown on Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        
        {/* Left Column: Expense Transactions List & Table (8 Cols) */}
        <div className="xl:col-span-8 space-y-3">
          
          <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-800">Expense Logs</h2>
                <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {filteredExpenses.length} entries
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                Sorted by most recent
              </span>
            </div>

            {/* Mobile Card View (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {paginatedExpenses.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400 text-xl">
                    🧾
                  </div>
                  <p className="text-xs font-bold text-slate-700">No expenses found</p>
                  <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                    {searchQuery ? "No entries match your search query." : "No operating expenses recorded for this selection."}
                  </p>
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="inline-flex items-center gap-1 bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-xs"
                  >
                    + Log Expense
                  </button>
                </div>
              ) : (
                paginatedExpenses.map((expense) => {
                  const cfg = getCategoryConfig(expense.category);
                  return (
                    <div key={expense.id} className="p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                            <span>{cfg.icon}</span>
                            <span>{expense.category}</span>
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">
                            {formatDate(expense.date)}
                          </span>
                        </div>
                        <span className="text-sm font-black text-rose-600 tracking-tight">
                          -₹ {expense.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-0.5">
                        <p className="text-xs text-slate-600 line-clamp-2 font-medium">
                          {expense.description || <span className="text-slate-400 italic">No notes provided</span>}
                        </p>
                        <button
                          onClick={() => setDeleteTarget(expense)}
                          className="shrink-0 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                          title="Delete entry"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Description / Purpose</th>
                    <th className="py-2.5 px-4 text-right">Amount (₹)</th>
                    <th className="py-2.5 px-3 text-center w-16">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                  {paginatedExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center space-y-2">
                          <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 text-lg">
                            🧾
                          </div>
                          <span className="font-bold text-slate-700 text-sm">No expenses found</span>
                          <span className="text-xs text-slate-400">
                            {searchQuery ? "Try refining your search query." : "No expenses recorded for the selected month."}
                          </span>
                          <button
                            onClick={() => setIsModalOpen(true)}
                            className="mt-1 inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all shadow-xs"
                          >
                            + Log Expense
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedExpenses.map((expense) => {
                      const cfg = getCategoryConfig(expense.category);
                      return (
                        <tr key={expense.id} className="hover:bg-slate-50/80 transition-colors group">
                          {/* Category */}
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                              <span>{cfg.icon}</span>
                              <span>{expense.category}</span>
                            </span>
                          </td>

                          {/* Date */}
                          <td className="py-3 px-3 text-slate-600 font-semibold whitespace-nowrap">
                            {formatDate(expense.date)}
                          </td>

                          {/* Description */}
                          <td className="py-3 px-3 max-w-xs">
                            <p className="text-slate-700 truncate font-medium">
                              {expense.description || <span className="text-slate-400 italic">No notes</span>}
                            </p>
                          </td>

                          {/* Amount */}
                          <td className="py-3 px-4 text-right whitespace-nowrap font-black text-rose-600 text-sm">
                            -₹ {expense.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>

                          {/* Action */}
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <button
                              onClick={() => setDeleteTarget(expense)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all opacity-80 group-hover:opacity-100 border border-transparent hover:border-rose-100"
                              title="Delete Expense"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                            </button>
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
                  <strong className="text-slate-800">{Math.min(currentPage * itemsPerPage, filteredExpenses.length)}</strong> of{" "}
                  <strong className="text-slate-800">{filteredExpenses.length}</strong>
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

        {/* Right Column: Category Breakdown & Operational Analysis (4 Cols) */}
        <div className="xl:col-span-4 space-y-4">
          
          <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-xs">
                  %
                </div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">Outflow Breakdown</h3>
              </div>
              <span className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-full">
                ₹ {monthStats.totalExpenses.toLocaleString("en-IN")}
              </span>
            </div>

            {monthStats.categoryBreakdown.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400 text-lg">
                  📊
                </div>
                <p className="text-xs font-bold text-slate-700">No Analysis Available</p>
                <p className="text-[11px] text-slate-400 max-w-[200px] mx-auto">
                  Log operational expenses to see breakdown and visual spending distribution.
                </p>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="mt-1 text-xs font-bold text-emerald-600 hover:text-emerald-700 underline"
                >
                  + Log first expense
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {monthStats.categoryBreakdown.map((item) => (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800">
                        <span>{item.config.icon}</span>
                        <span>{item.category}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-slate-900">
                          ₹ {item.amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded-md">
                          {item.percentage}%
                        </span>
                      </div>
                    </div>
                    {/* Visual Progress Bar */}
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-2 rounded-full ${item.config.bar} transition-all duration-500`}
                        style={{ width: `${Math.max(item.percentage, 3)}%` }}
                      />
                    </div>
                  </div>
                ))}

                {/* Insight footer box */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 mt-4 text-[11px] space-y-1 text-slate-600 font-medium">
                  <div className="flex items-center gap-1.5 text-slate-800 font-bold">
                    <span>💡</span>
                    <span>Cost Distribution Insight</span>
                  </div>
                  <p>
                    {monthStats.topCategory ? (
                      <>
                        <strong className="text-slate-900">{monthStats.topCategory.category}</strong> accounts for{" "}
                        <strong className="text-slate-900">{monthStats.topCategory.percentage}%</strong> of total operational overhead this period.
                      </>
                    ) : (
                      "Track daily expenses regularly to monitor operational burn."
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Quick Actions Card */}
          <div className="bg-gradient-to-br from-emerald-500 to-teal-700 rounded-xl p-4 text-white shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-100">Quick Record</span>
              <span className="text-lg">⚡</span>
            </div>
            <h4 className="text-sm font-black leading-snug">Log Mandi Overheads</h4>
            <p className="text-[11px] text-emerald-100 leading-normal">
              Keep truck freight, hamali weighing charges, and gunny bag expenses up to date for precise net profit audits.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-1 w-full bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-bold py-2 rounded-lg transition-colors shadow-xs"
            >
              + Log New Entry
            </button>
          </div>

        </div>

      </div>

      {/* 5. Safe Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-lg shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Delete Expense Entry?</h3>
                <p className="text-[11px] text-slate-500 font-medium">This will remove the entry from your ledger.</p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1.5 border border-slate-200/80">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Category:</span>
                <span className="font-bold text-slate-800">{deleteTarget.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Date:</span>
                <span className="font-bold text-slate-800">{formatDate(deleteTarget.date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Amount:</span>
                <span className="font-black text-rose-600">₹ {deleteTarget.amount.toLocaleString("en-IN")}</span>
              </div>
              {deleteTarget.description && (
                <div className="pt-1 border-t border-slate-200 text-slate-600 italic truncate">
                  "{deleteTarget.description}"
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="px-3.5 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs hover:shadow transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
