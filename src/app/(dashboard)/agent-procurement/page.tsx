"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/store/StoreContext";
import AddAgentRequirementModal from "@/components/modals/AddAgentRequirementModal";
import DispatchOrderModal from "@/components/modals/DispatchOrderModal";
import ViewDispatchesModal from "@/components/modals/ViewDispatchesModal";
import ViewPurchasesModal from "@/components/modals/ViewPurchasesModal";

export default function AgentProcurementPage() {
  const router = useRouter();
  const { agentRequirements, agents, purchases, agentDispatches, commodities } = useStore();
  
  const [isAddReqModalOpen, setIsAddReqModalOpen] = useState(false);
  const [reqToEdit, setReqToEdit] = useState<any>(null);

  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [isViewDispatchesModalOpen, setIsViewDispatchesModalOpen] = useState(false);
  const [isViewPurchasesModalOpen, setIsViewPurchasesModalOpen] = useState(false);
  const [selectedReq, setSelectedReq] = useState<any>(null);

  const handleCloseReqModal = () => {
    setIsAddReqModalOpen(false);
    setReqToEdit(null);
  };

  const getAgentName = (agentId: string) => agents.find(a => a.id === agentId)?.name || "Unknown Agent";

  const getProcuredQuantity = (req: any) => {
    const linkedPurchases = purchases.filter(p => p.agent_requirement_id === req.id);
    return linkedPurchases.reduce((sum, p) => {
      let wasteInUnit = Number(p.expected_waste) || 0;
      const commData = commodities.find(c => c.name === req.commodity);
      const reqUnit = commData ? commData.unit : 'Qtl';
      if (reqUnit === 'Qtl' || reqUnit === 'Quintal') wasteInUnit /= 100;
      else if (reqUnit === 'Tonn') wasteInUnit /= 1000;
      return sum + (Number(p.gross_weight) || 0) - wasteInUnit;
    }, 0);
  };

  const getDispatchedQuantity = (reqId: string) => {
    const linkedDispatches = agentDispatches.filter(d => d.agent_requirement_id === reqId);
    return linkedDispatches.reduce((sum, d) => sum + d.quantity, 0);
  };

  const getWasteQuantity = (req: any) => {
    const linkedDispatches = agentDispatches.filter(d => d.agent_requirement_id === req.id);
    return linkedDispatches.reduce((sum, d) => {
      let wasteInUnit = Number(d.waste_kg) || 0;
      const commData = commodities.find(c => c.name === req.commodity);
      const reqUnit = commData ? commData.unit : 'Qtl';
      if (reqUnit === 'Qtl' || reqUnit === 'Quintal') wasteInUnit /= 100;
      else if (reqUnit === 'Tonn') wasteInUnit /= 1000;
      return sum + wasteInUnit;
    }, 0);
  };

  const getTotalCost = (reqId: string) => {
    const linkedPurchases = purchases.filter(p => p.agent_requirement_id === reqId);
    return linkedPurchases.reduce((sum, p) => sum + (Number(p.net_purchase_amount) || Number(p.total_amount) || 0), 0);
  };

  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#0F172A] tracking-tight">Agent Orders & Live Tracking</h1>
          <p className="text-[14px] text-[#64748B] mt-0.5">Track live procurement and dispatch progress against Agent orders.</p>
        </div>
        <div className="flex items-center min-h-[40px]">
          <button 
            onClick={() => setIsAddReqModalOpen(true)} 
            className="bg-green-600 hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2"
          >
            + New Order
          </button>
        </div>
      </div>

      <AddAgentRequirementModal isOpen={isAddReqModalOpen} onClose={handleCloseReqModal} initialData={reqToEdit} />
      
      <DispatchOrderModal 
        isOpen={isDispatchModalOpen} 
        onClose={() => { setIsDispatchModalOpen(false); setSelectedReq(null); }} 
        requirement={selectedReq}
        availableQty={selectedReq ? getProcuredQuantity(selectedReq.id) : 0}
      />
      
      <ViewDispatchesModal 
        isOpen={isViewDispatchesModalOpen}
        onClose={() => { setIsViewDispatchesModalOpen(false); setSelectedReq(null); }}
        requirement={selectedReq}
      />
      
      <ViewPurchasesModal 
        isOpen={isViewPurchasesModalOpen}
        onClose={() => { setIsViewPurchasesModalOpen(false); setSelectedReq(null); }}
        requirement={selectedReq}
      />

      <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF] mt-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-[1000px]">
            <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
              <tr>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Agent</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Commodity</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Order vs Purchase vs Dispatch</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Available Stock</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Live Cost</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {Object.values(
                agentRequirements.reduce((acc: any, req) => {
                  const agent = agents.find(a => a.id === req.agent_id);
                  if (!agent) return acc;
                  const key = `${req.agent_id}_${req.commodity}`;
                  
                  const commData = commodities.find(c => c.name === req.commodity);
                  const reqUnit = commData ? commData.unit : 'Qtl';

                  if (!acc[key]) {
                    acc[key] = {
                      agent,
                      commodity: req.commodity,
                      unit: reqUnit,
                      required_quantity: 0,
                      reqs: []
                    };
                  }
                  
                  acc[key].required_quantity += req.required_quantity;
                  acc[key].reqs.push(req);
                  return acc;
                }, {})
              ).map((group: any, idx: number) => {
                
                // Aggregate metrics for this Agent + Commodity group
                let procured = 0;
                let dispatched = 0;
                let waste = 0;
                let cost = 0;

                group.reqs.forEach((req: any) => {
                  procured += getProcuredQuantity(req);
                  dispatched += getDispatchedQuantity(req.id);
                  waste += getWasteQuantity(req);
                  cost += getTotalCost(req.id);
                });

                const available = procured - dispatched - waste;
                const procurePercent = group.required_quantity > 0 ? Math.min(100, Math.round((procured / group.required_quantity) * 100)) : 0;
                const dispatchPercent = group.required_quantity > 0 ? Math.min(100, Math.round((dispatched / group.required_quantity) * 100)) : 0;

                return (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-0 group cursor-pointer" onClick={() => router.push(`/partners/agent/${group.agent.id}`)}>
                    <td className="px-5 py-4">
                      <div className="font-bold text-slate-800">{group.agent.name}</div>
                      <div className="text-[11px] text-slate-500">{group.agent.location}</div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700">
                        {group.commodity}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1">
                        <span>O: {group.required_quantity}</span>
                        <span className="text-blue-600">P: {procured}</span>
                        <span className="text-emerald-600">D: {dispatched}</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2 relative">
                        <div className="bg-blue-400 h-2 rounded-full absolute top-0 left-0" style={{ width: `${procurePercent}%` }}></div>
                        <div className="bg-green-500 h-2 rounded-full absolute top-0 left-0" style={{ width: `${dispatchPercent}%` }}></div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-1.5 inline-flex items-center gap-2">
                        <span className="font-black text-indigo-700 text-[15px]">{available > 0 ? available.toLocaleString() : '0'}</span>
                        <span className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider">{group.unit || 'Qtl'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-bold text-slate-700">
                      ₹ {cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-4">
                      {available > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-700 uppercase tracking-wider">
                          In Stock
                        </span>
                      ) : procured >= group.required_quantity ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700 uppercase tracking-wider">
                          Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 uppercase tracking-wider">
                          Procuring
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right flex gap-2 justify-end">
                      <button title="Go to Agent Dashboard" className="bg-slate-800 text-white hover:bg-slate-900 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shadow-sm flex items-center gap-2">
                        Manage Agent
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {agentRequirements.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-500 text-sm">No agent orders found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
