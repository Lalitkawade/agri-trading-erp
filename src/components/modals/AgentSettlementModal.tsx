"use client";

import { useState, useEffect } from "react";
import { useStore } from "@/store/StoreContext";
import Modal from "../Modal";

interface AgentSettlementModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement: any;
}

export default function AgentSettlementModal({ isOpen, onClose, requirement }: AgentSettlementModalProps) {
  const { agents, purchases, addAgentSettlement, commodities } = useStore() as any;
  
  const [totalProcurementCost, setTotalProcurementCost] = useState(0);
  const [totalAdvances, setTotalAdvances] = useState(0);
  const [commissionAmount, setCommissionAmount] = useState(0);
  const [notes, setNotes] = useState("");

  const agent = agents.find((a: any) => a.id === requirement?.agent_id);

  useEffect(() => {
    if (isOpen && requirement) {
      // Calculate total procurement cost from purchases linked to this requirement
      const linkedPurchases = purchases.filter((p: any) => p.agent_requirement_id === requirement.id);
      const totalCost = linkedPurchases.reduce((sum: any, p: any) => sum + (Number(p.net_purchase_amount) || Number(p.total_amount)), 0);
      
      setTotalProcurementCost(totalCost);
      
      // Default commission: 1% of total cost
      setCommissionAmount(totalCost * 0.01);

      // Total Advances from agent balance if negative
      if (agent && agent.balance < 0) {
        setTotalAdvances(Math.abs(agent.balance));
      } else {
        setTotalAdvances(0);
      }
    }
  }, [isOpen, requirement, purchases, agent]);

  const netPayable = totalProcurementCost + commissionAmount - totalAdvances;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requirement) return;

    const payload = {
      date: new Date().toISOString().split('T')[0],
      agent_id: requirement.agent_id,
      agent_requirement_id: requirement.id,
      total_procurement_cost: totalProcurementCost,
      total_advances: totalAdvances,
      commission_amount: commissionAmount,
      net_payable: netPayable,
      notes,
      status: "Completed"
    };

    await addAgentSettlement(payload);
    onClose();
  };

  if (!requirement || !agent) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Settle Agent Requirement" maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <p className="text-sm text-slate-600 font-semibold mb-2">Requirement Details</p>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-slate-500">Agent:</span> <span className="font-bold">{agent.name}</span></div>
            <div><span className="text-slate-500">Commodity:</span> <span className="font-bold">{requirement.commodity}</span></div>
            <div><span className="text-slate-500">Req Qty:</span> <span className="font-bold">{requirement.required_quantity} {requirement.unit || commodities?.find((c: any) => c.name === requirement.commodity)?.unit || 'Qtl'}</span></div>
            <div><span className="text-slate-500">Procured:</span> <span className="font-bold">{purchases.filter((p: any) => p.agent_requirement_id === requirement.id).reduce((sum: any, p: any) => sum + p.gross_weight, 0)} {purchases.find((p: any) => p.agent_requirement_id === requirement.id)?.unit || commodities?.find((c: any) => c.name === requirement.commodity)?.unit || 'Qtl'}</span></div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Total Procurement Cost (₹)</label>
            <input
              type="number"
              value={totalProcurementCost}
              onChange={(e) => setTotalProcurementCost(Number(e.target.value))}
              className="w-full bg-white border border-slate-200 focus:bg-white rounded-lg px-4 py-2 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500"
            />
            <p className="text-xs text-slate-500 mt-1">Includes purchases, transport, hamali, etc.</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Our Commission (₹)</label>
            <input
              type="number"
              value={commissionAmount}
              onChange={(e) => setCommissionAmount(Number(e.target.value))}
              className="w-full bg-white border border-slate-200 focus:bg-white rounded-lg px-4 py-2 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Advances to Deduct (₹)</label>
            <input
              type="number"
              value={totalAdvances}
              onChange={(e) => setTotalAdvances(Number(e.target.value))}
              className="w-full bg-white border border-slate-200 focus:bg-white rounded-lg px-4 py-2 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-rose-600 font-bold"
            />
          </div>

          <div className="bg-slate-900 text-white p-4 rounded-xl flex justify-between items-center shadow-inner mt-4">
            <span className="font-semibold text-slate-300">Net Receivable from Agent</span>
            <span className="font-black text-2xl">₹ {netPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-4 py-2 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 min-h-[60px]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button type="button" onClick={onClose} className="px-5 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">
            Cancel
          </button>
          <button type="submit" className="px-5 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-md transition-all">
            Confirm Settlement
          </button>
        </div>
      </form>
    </Modal>
  );
}
