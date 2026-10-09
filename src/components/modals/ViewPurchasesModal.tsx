"use client";

import Modal from "../Modal";
import { useStore } from "@/store/StoreContext";

interface ViewPurchasesModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement: any;
}

export default function ViewPurchasesModal({ isOpen, onClose, requirement }: ViewPurchasesModalProps) {
  const { purchases, farmers, commodities } = useStore();
  
  if (!requirement) return null;

  const linkedPurchases = purchases.filter(p => p.agent_requirement_id === requirement.id);

  const getFarmerName = (farmerId: string) => {
    return farmers.find(f => f.id === farmerId)?.name || "Unknown Farmer";
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Procurement History" maxWidth="max-w-4xl">
      <div className="p-6">
        <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <p className="text-sm text-slate-700 font-semibold mb-1">Order Summary</p>
          <div className="flex justify-between items-center text-xs text-slate-600">
            <span>Item: <strong>{requirement.commodity}</strong></span>
            <span>Total Procured: <strong className="text-blue-600">
              {linkedPurchases.reduce((sum, p) => sum + p.gross_weight, 0)} {requirement.unit || commodities.find(c => c.name === requirement.commodity)?.unit || 'Qtl'}
            </strong></span>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase">Date</th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase">Farmer</th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase text-right">Qty</th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase text-right">Rate</th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase text-right">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {linkedPurchases.map((purchase) => (
                <tr key={purchase.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm text-slate-700">{new Date(purchase.date).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-slate-900">{getFarmerName(purchase.farmer_id)}</td>
                  <td className="px-4 py-3 text-sm font-bold text-slate-900 text-right">{purchase.gross_weight}</td>
                  <td className="px-4 py-3 text-sm text-slate-700 text-right">₹ {purchase.unit_price}</td>
                  <td className="px-4 py-3 text-sm text-slate-700 text-right">
                    ₹ {(Number(purchase.net_purchase_amount) || Number(purchase.total_amount) || 0).toLocaleString()}
                  </td>
                </tr>
              ))}
              {linkedPurchases.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500 text-sm">
                    No purchases recorded for this order yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
