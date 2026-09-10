"use client";

import { useStore } from "@/store/StoreContext";
import { useState } from "react";
import AddExpenseModal from "@/components/modals/AddExpenseModal";

export default function ExpensesPage() {
  const { expenses } = useStore();
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#0F172A] tracking-tight">Expenses</h1>
          <p className="text-[14px] text-[#64748B] mt-0.5">Track all operational costs, transport, and labour expenses.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)} 
          className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
          Record Expense
        </button>
      </div>

      <AddExpenseModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
              <tr>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Date</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Category</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Description</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {expenses.map((expense) => (
                <tr key={expense.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-5 py-4 text-[#0F172A] text-[14px] font-medium">{expense.date}</td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                      {expense.category}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-[#64748B] text-[13px] max-w-[300px] truncate">
                    {expense.description || "—"}
                  </td>
                  <td className="px-5 py-4 text-right text-[14px] font-bold text-[#EF4444]">
                    - ₹ {expense.amount.toLocaleString()}
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-[#64748B] text-[14px]">
                    No expenses recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
