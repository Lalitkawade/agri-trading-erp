"use client";

import { useState } from "react";
import { useStore } from "@/store/StoreContext";
import Modal from "../Modal";
import CustomDropdown from "../CustomDropdown";

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddExpenseModal({ isOpen, onClose }: AddExpenseModalProps) {
  const { addExpense } = useStore();
  const todayStr = new Date().toISOString().split("T")[0];

  const [newExpense, setNewExpense] = useState({
    category: "Transport",
    amount: "",
    description: "",
    date: todayStr,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSave = async () => {
    if (!newExpense.amount || Number(newExpense.amount) <= 0) {
      alert("Please enter a valid expense amount");
      return;
    }

    if (!newExpense.date) {
      alert("Please select a date for the expense");
      return;
    }

    try {
      setIsSubmitting(true);
      await addExpense({
        category: newExpense.category,
        amount: Number(newExpense.amount),
        description: newExpense.description.trim(),
        date: newExpense.date,
      });

      setNewExpense({
        category: "Transport",
        amount: "",
        description: "",
        date: todayStr,
      });
      onClose();
    } catch (err) {
      console.error("Failed to save expense:", err);
      alert("Error saving expense. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Log Operating Expense" maxWidth="max-w-md">
      <div className="space-y-4 pt-1">
        {/* Category */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Expense Category
          </label>
          <CustomDropdown
            value={newExpense.category}
            onChange={(val) => setNewExpense({ ...newExpense, category: val })}
            options={[
              { value: "Transport", label: "🚚 Transport / Logistics / Freight" },
              { value: "Labour", label: "👷 Labour / Hamali Charges" },
              { value: "Packaging", label: "📦 Packaging / Gunny Bags" },
              { value: "Maintenance", label: "🔧 Maintenance & Repairs" },
              { value: "Electricity", label: "⚡ Electricity & Utilities" },
              { value: "Tea & Snacks", label: "☕ Tea & Refreshments" },
              { value: "Office", label: "📑 Office & Stationery" },
              { value: "Misc", label: "🏷️ Miscellaneous / Petty Cash" },
            ]}
          />
        </div>

        {/* Amount */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Amount (₹) <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">₹</span>
            <input
              type="number"
              step="any"
              value={newExpense.amount}
              onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
              placeholder="e.g. 1500"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl pl-8 pr-4 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Date */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Date <span className="text-rose-500">*</span>
          </label>
          <input
            type="date"
            value={newExpense.date}
            onChange={(e) => setNewExpense({ ...newExpense, date: e.target.value })}
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-slate-900 cursor-pointer"
          />
        </div>

        {/* Description / Notes */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Description / Notes <span className="text-slate-400 font-normal lowercase">(optional)</span>
          </label>
          <textarea
            value={newExpense.description}
            onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
            placeholder="e.g. Tempo freight to APMC yard, 25 gunny bags purchased, diesel..."
            rows={2}
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all resize-none text-slate-900 placeholder:text-slate-400"
          />
        </div>

        {/* Action Buttons */}
        <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100 mt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSubmitting}
            className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs hover:shadow transition-all flex items-center gap-1.5 disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>Saving...</span>
            ) : (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                Save Expense
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
