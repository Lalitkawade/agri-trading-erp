"use client";

import { useState, useEffect } from "react";
import { useStore } from "@/store/StoreContext";
import Modal from "../Modal";

interface EditPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  rawPurchase: any;
}

export default function EditPurchaseModal({ isOpen, onClose, rawPurchase }: EditPurchaseModalProps) {
  const { updatePurchase, updateFarmerBalance, transactions, expenses, purchases } = useStore();
  const [grossWeight, setGrossWeight] = useState<number | "">("");
  const [unitPrice, setUnitPrice] = useState<number | "">("");
  const [unit, setUnit] = useState("Kg");

  useEffect(() => {
    if (rawPurchase) {
      setGrossWeight(rawPurchase.gross_weight);
      setUnitPrice(rawPurchase.unit_price);
      setUnit(rawPurchase.unit || "Kg");
    }
  }, [rawPurchase]);

  const handleUpdate = async () => {
    if (grossWeight === "" || Number(grossWeight) <= 0 || unitPrice === "" || Number(unitPrice) <= 0) {
      alert("Please enter valid weight and unit price.");
      return;
    }

    const gWeight = Number(grossWeight);
    const uPrice = Number(unitPrice);
    const totalAmount = gWeight * uPrice;
    
    // Using current UI deduction logic: 7% on weight for hamali, 3% on weight for tolai
    const hamali = (gWeight * 0.07) * uPrice;
    const tolai = (gWeight * 0.03) * uPrice;
    const amountAfterCharges = totalAmount - hamali - tolai;
    
    // Original values
    const origGrossWeight = rawPurchase.gross_weight || 0;
    const origUnitPrice = rawPurchase.unit_price || 0;
    const origTotalAmount = rawPurchase.total_amount || 0;
    const origHamali = rawPurchase.hamali !== undefined ? rawPurchase.hamali : (origGrossWeight * 0.07) * origUnitPrice;
    const origTolai = rawPurchase.tolai !== undefined ? rawPurchase.tolai : (origGrossWeight * 0.03) * origUnitPrice;
    const origAmountAfterCharges = origTotalAmount - origHamali - origTolai;
    
    // Difference in final net amount
    const diff = amountAfterCharges - origAmountAfterCharges;
    const newNetPayable = (rawPurchase.net_payable || 0) + diff;

    await updatePurchase({
      id: rawPurchase.id,
      gross_weight: gWeight,
      unit_price: uPrice,
      unit: unit,
      total_amount: totalAmount,
      hamali: hamali,
      tolai: tolai,
      net_payable: newNetPayable
    });

    // Update the farmer balance live without refreshing
    if (rawPurchase.farmer_id) {
      await updateFarmerBalance(rawPurchase.farmer_id, diff);
    }

    alert("Purchase updated successfully.");
    onClose();
  };

  if (!rawPurchase) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Edit Purchase (${rawPurchase.receipt_no})`} maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="bg-slate-50 p-3 rounded-lg text-sm mb-4 border border-slate-200">
          <p><span className="font-semibold">Commodity:</span> {rawPurchase.commodity}</p>
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Gross Weight</label>
          <div className="flex shadow-sm rounded-lg border border-slate-200 bg-white">
            <input
              type="number"
              value={grossWeight}
              onChange={(e) => setGrossWeight(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full bg-transparent text-slate-900 rounded-l-lg px-3 py-2 text-sm outline-none"
            />
            <div className="w-16 border-l border-slate-200 shrink-0 bg-slate-50 flex items-center justify-center font-semibold text-slate-700 rounded-r-lg">
              {unit}
            </div>
          </div>
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Unit Price (₹ / {unit})</label>
          <input
            type="number"
            value={unitPrice}
            onChange={(e) => setUnitPrice(e.target.value === "" ? "" : Number(e.target.value))}
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500"
          />
        </div>
        <div className="pt-4 flex justify-end gap-3">
          <button onClick={onClose} className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
            Cancel
          </button>
          <button onClick={handleUpdate} className="px-6 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md hover:shadow-lg transition-all">
            Save Changes
          </button>
        </div>
      </div>
    </Modal>
  );
}
