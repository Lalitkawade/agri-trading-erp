"use client";

import { useState } from "react";
import { useStore } from "@/store/StoreContext";
import Modal from "../Modal";

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddExpenseModal({ isOpen, onClose }: AddExpenseModalProps) {
  const { addExpense } = useStore();
  const [newExpense, setNewExpense] = useState({
    category: "Transport",
    amount: "",
    description: "",
    date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
  });

  const handleSave = () => {
    if (!newExpense.amount || Number(newExpense.amount) <= 0) {
      alert("Please enter a valid amount");
      return;
    }
    
    addExpense({
      ...newExpense,
      amount: Number(newExpense.amount)
    });
    
    setNewExpense({
      category: "Transport",
      amount: "",
      description: "",
      date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Expense" maxWidth="max-w-md">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Expense Category</label>
          <select
            value={newExpense.category}
            onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 bg-white"
          >
            <option value="Transport">Transport / Logistics</option>
            <option value="Labour">Labour / Hamali</option>
            <option value="Maintenance">Maintenance & Repairs</option>
            <option value="Office">Office & Admin</option>
            <option value="Electricity">Electricity</option>
            <option value="Misc">Miscellaneous</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Amount (₹)</label>
          <input
            type="number"
            value={newExpense.amount}
            onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
            placeholder="e.g. 1500"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Date</label>
          <input
            type="text"
            value={newExpense.date}
            onChange={(e) => setNewExpense({ ...newExpense, date: e.target.value })}
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Description <span className="text-gray-400 font-normal">(Optional)</span></label>
          <textarea
            value={newExpense.description}
            onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
            placeholder="e.g. Truck rent to APMC"
            rows={2}
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 resize-none"
          />
        </div>
        <div className="pt-4 flex justify-end gap-3 border-t border-slate-100/80 mt-6">
          <button onClick={onClose} className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2.5 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5"
          >
            Save Expense
          </button>
        </div>
      </div>
    </Modal>
  );
}
