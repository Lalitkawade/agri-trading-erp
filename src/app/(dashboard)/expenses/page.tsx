"use client";

import { useStore } from "@/store/StoreContext";
import { useState, useMemo, useCallback } from "react";
import AddExpenseModal from "@/components/modals/AddExpenseModal";

export default function ExpensesPage() {
  const { expenses, deleteExpense } = useStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  const filterByMonth = useCallback((dateStr: string, filterYYYYMM: string) => {
    if (!filterYYYYMM || filterYYYYMM === "All Months") return true;
    if (!dateStr) return false;

    if (dateStr.length >= 7) {
      const prefix = dateStr.substring(0, 7);
      if (/^\d{4}-\d{2}$/.test(prefix)) {
        return prefix === filterYYYYMM;
      }
    }

    const dateObj = new Date(dateStr);
    if (isNaN(dateObj.getTime())) return true;
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}` === filterYYYYMM;
  }, []);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(expense => 
      filterByMonth(expense.date, selectedMonth) &&
      (expense.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      expense.description.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [expenses, searchQuery, selectedMonth, filterByMonth]);

  const { totalExpenses, categoryBreakdown } = useMemo(() => {
    let total = 0;
    const catMap = new Map<string, number>();
    filteredExpenses.forEach(e => {
      total += e.amount;
      catMap.set(e.category, (catMap.get(e.category) || 0) + e.amount);
    });

    const breakdown = Array.from(catMap.entries()).map(([cat, amt]) => ({
      category: cat,
      amount: amt,
      percentage: total > 0 ? Math.round((amt / total) * 100) : 0
    })).sort((a, b) => b.amount - a.amount);

    return { totalExpenses: total, categoryBreakdown: breakdown };
  }, [filteredExpenses]);

  const handleDelete = async (id: string) => {
    const confirmation = window.prompt("Type 'Delete this item' to confirm deletion:");
    if (confirmation === "Delete this item") {
      await deleteExpense(id);
    }
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 mb-6 min-h-[58px]">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-black text-[#0F172A] tracking-tight">Shop Operating Expenses</h1>
          <p className="text-[#64748B] text-[13px] font-medium mt-1">Audit daily store operational costs and administrative cash outflows.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)} 
          className="bg-green-600 hover:bg-green-700 text-white text-[13px] sm:text-[14px] px-4 py-2.5 rounded-xl font-bold transition-all shadow-sm flex items-center gap-2 hover:shadow shrink-0"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
          + Log Expense Entry
        </button>
      </div>

      <AddExpenseModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* Search Bar & Filters */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-96">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
          </div>
          <input 
            type="text" 
            placeholder="Search expenses by category or description..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm text-sm"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <label className="text-[13px] font-semibold text-[#64748B] whitespace-nowrap">Filter Month:</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="border border-[#E2E8F0] rounded-[8px] px-3 py-1.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-shadow text-[13px] text-[#0F172A] bg-white h-[36px]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* Left Column: Table */}
        <div className="xl:col-span-8">
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white h-full">
            <div className="px-6 py-5 border-b border-slate-200 bg-white">
              <h3 className="font-extrabold text-slate-900 text-lg tracking-tight">Expense Logs</h3>
              <p className="text-xs font-medium text-slate-500 mt-0.5">Detailed view of all recorded expenses</p>
            </div>
            <div className="p-4 sm:p-6 bg-slate-50/50 h-[calc(100%-76px)] overflow-y-auto">
              {filteredExpenses.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-12 text-center">
                  <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-slate-200 flex items-center justify-center mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-300"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>
                  </div>
                  <h3 className="text-slate-700 font-bold text-lg">{searchQuery ? "No matching expenses" : "No expenses recorded"}</h3>
                  <p className="text-slate-500 text-sm mt-1">{searchQuery ? "Try a different search term" : "Click 'Log New Expense' to get started"}</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredExpenses.map((expense) => {
                    const isFreight = expense.category.toLowerCase().includes('freight');
                    return (
                      <div key={expense.id} className="group relative bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all duration-300">
                        <div className="flex items-start sm:items-center gap-4 w-full sm:w-auto overflow-hidden">
                          <div className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 border shadow-sm ${isFreight ? 'bg-amber-50 border-amber-100 text-amber-600' : 'bg-indigo-50 border-indigo-100 text-indigo-600'}`}>
                            {isFreight ? (
                              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
                            ) : (
                              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="M7 15h0M2 9.5h20"></path></svg>
                            )}
                          </div>
                          
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-bold text-slate-800 truncate text-[15px]">{expense.category}</h4>
                              <span className="hidden sm:inline-flex items-center text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded-full">
                                {formatDate(expense.date)}
                              </span>
                            </div>
                            <p className="text-sm text-slate-500 truncate leading-snug">
                              {expense.description || "No description provided"}
                            </p>
                            <span className="sm:hidden inline-flex items-center text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-2">
                              {formatDate(expense.date)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4 pl-16 sm:pl-0 border-t border-slate-50 sm:border-t-0 pt-3 sm:pt-0">
                          <div className="text-left sm:text-right">
                            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 sm:hidden">Amount</div>
                            <div className="font-black text-rose-500 text-lg">
                              -₹{expense.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                          </div>
                          
                          <button 
                            onClick={() => handleDelete(expense.id)}
                            className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-400 flex items-center justify-center hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors shadow-sm sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                            title="Delete entry"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Analysis */}
        <div className="xl:col-span-4">
          {filteredExpenses.length > 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] h-full">
              <h2 className="text-lg font-bold text-slate-900 mb-2">Operational Outflow Analysis</h2>
              <p className="text-sm font-semibold text-slate-500 mb-6">Total Expenses: <span className="text-rose-500 font-bold">₹{totalExpenses.toLocaleString()}</span></p>
              <div className="flex flex-col gap-4">
                {categoryBreakdown.map((item) => (
                  <div key={item.category} className="flex flex-col gap-2 p-4 bg-slate-50 rounded-lg border border-slate-100">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-bold text-slate-700">{item.category}</span>
                      <span className="text-xs font-bold text-slate-500 bg-slate-200 px-2 py-0.5 rounded-full">{item.percentage}%</span>
                    </div>
                    <div className="text-xl font-black text-rose-500">
                      ₹{item.amount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </div>
                    {/* Progress bar visual */}
                    <div className="w-full bg-slate-200 rounded-full h-1.5 mt-1 overflow-hidden">
                      <div className="bg-rose-400 h-1.5 rounded-full" style={{ width: `${item.percentage}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 shadow-sm h-full flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 bg-slate-200 rounded-full flex items-center justify-center mb-3">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"></path></svg>
              </div>
              <p className="text-sm font-bold text-slate-700">No Analysis Available</p>
              <p className="text-xs text-slate-500 mt-1">Add expenses to see breakdown</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
