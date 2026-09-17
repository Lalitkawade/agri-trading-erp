"use client";

import React, { useState } from "react";
import Modal from "../Modal";
import { useStore } from "@/store/StoreContext";
import { supabase } from "@/utils/supabase/client";

interface SettlePurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchase: any;
  onSuccess: () => void;
}

export default function SettlePurchaseModal({ isOpen, onClose, purchase, onSuccess }: SettlePurchaseModalProps) {
  const { updateFarmerBalance, addTransaction, farmers } = useStore();
  const [amount, setAmount] = useState<number | "">("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!purchase) return null;

  const farmer = farmers.find(f => f.name === purchase.farmer);

  const handleSettle = async () => {
    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      alert("Please enter a valid amount to pay.");
      return;
    }

    if (payAmount > purchase.netPayable) {
      alert("You cannot pay more than the remaining payable amount for this bill.");
      return;
    }

    if (!farmer) {
      alert("Farmer not found in records.");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Update purchase net_payable
      const newNetPayable = purchase.netPayable - payAmount;
      const { error: purchaseError } = await supabase
        .from('purchases')
        .update({ net_payable: newNetPayable })
        .eq('receipt_no', purchase.id);

      if (purchaseError) throw purchaseError;

      // 2. Update farmer balance
      await updateFarmerBalance(farmer.id, -payAmount);

      // 3. Log payment transaction
      await addTransaction({
        type: "Payment",
        entity: farmer.name,
        entity_id: farmer.id,
        reference_id: purchase.id,
        amount: `₹ ${payAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        date: new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' }),
        status: "Completed"
      });

      alert("Payment recorded successfully!");
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      alert("Error recording payment: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Record Payment - ${purchase.id}`} maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="bg-blue-50 text-blue-800 p-4 rounded-lg text-sm mb-4">
          <p><strong>Farmer:</strong> {purchase.farmer}</p>
          <p><strong>Total Bill Amount:</strong> ₹ {purchase.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          <p><strong>Remaining Payable:</strong> ₹ {purchase.netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Amount to Pay Now (₹)</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))}
            placeholder="0.00"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 focus:ring-2 transition-all shadow-sm focus:ring-green-500 focus:border-green-500 outline-none transition-shadow text-gray-900"
          />
        </div>

        <div className="pt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSettle}
            disabled={isSubmitting}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-2.5 rounded-xl font-bold shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 disabled:opacity-50 disabled:transform-none"
          >
            {isSubmitting ? "Processing..." : "Confirm Payment"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
