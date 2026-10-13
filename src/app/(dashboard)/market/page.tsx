"use client";

import { useStore } from "@/store/StoreContext";
import { useState } from "react";
import Link from "next/link";

export default function MarketFeesPage() {
  const { agentDispatches, agents, agentRequirements, commodities, updateAgentDispatchMarketFee, loading } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPercent, setEditPercent] = useState<number | "">("");

  const currentDate = new Date();
  const currentMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Filter dispatches that have agent commission and match the selected month
  const commissionDispatches = agentDispatches
    .filter((d: any) => {
      if (!d.agent_commission || Number(d.agent_commission) <= 0) return false;
      const dispatchMonth = new Date(d.date).toISOString().slice(0, 7);
      return dispatchMonth === selectedMonth;
    })
    .map((d: any) => {
      const req = agentRequirements.find((r: any) => r.id === d.agent_requirement_id);
      const agent = agents.find((a: any) => a.id === req?.agent_id);
      return {
        ...d,
        agentName: agent?.name || "Unknown Agent",
        commodity: req?.commodity || "Unknown",
        marketFeeAmount: ((d.agent_commission || 0) * (d.market_fee_percent || 0)) / 100
      };
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const totalCommission = commissionDispatches.reduce((sum: number, d: any) => sum + Number(d.agent_commission || 0), 0);
  const totalMarketFees = commissionDispatches.reduce((sum: number, d: any) => sum + Number(d.marketFeeAmount || 0), 0);
  const totalPaid = commissionDispatches.filter((d: any) => d.is_market_fee_paid).reduce((sum: number, d: any) => sum + Number(d.marketFeeAmount || 0), 0);
  const totalPending = totalMarketFees - totalPaid;

  const totalPages = Math.ceil(commissionDispatches.length / itemsPerPage);
  const paginatedDispatches = commissionDispatches.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleMonthChange = (e: any) => {
    setSelectedMonth(e.target.value);
    setCurrentPage(1); // Reset to first page
  };

  const handleSavePercent = async (id: string, isPaid: boolean = false) => {
    const dispatch = agentDispatches.find((d: any) => d.id === id);
    if (!dispatch) return;
    
    // If not editing percent, just toggle/save the existing percent
    const percentToSave = editingId === id ? Number(editPercent) || 0 : (dispatch.market_fee_percent || 0);
    
    await updateAgentDispatchMarketFee(id, percentToSave, isPaid);
    
    if (editingId === id) {
      setEditingId(null);
      setEditPercent("");
    }
  };

  const handleTogglePaid = async (id: string, currentIsPaid: boolean, currentPercent: number) => {
    await updateAgentDispatchMarketFee(id, currentPercent || 0, !currentIsPaid);
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 mb-6 min-h-[58px]">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-black text-[#0F172A] tracking-tight">Market APMC Fees</h1>
          <p className="text-[#64748B] text-[13px] font-medium mt-1">Manage and pay Krushi Utpanna Bazar Samiti fees from Agent Commissions.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[13px] font-semibold text-[#64748B] whitespace-nowrap">Filter Month:</label>
          <input 
            type="month"
            value={selectedMonth}
            onChange={handleMonthChange}
            className="border border-[#E2E8F0] rounded-[8px] px-3 py-1.5 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-shadow text-[13px] text-[#0F172A] bg-white h-[36px]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Commission Earned</div>
          <div className="text-2xl font-black text-slate-800">₹ {totalCommission.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Market Fees Generated</div>
          <div className="text-2xl font-black text-slate-800">₹ {totalMarketFees.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-2xl shadow-sm flex flex-col justify-center">
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-widest mb-1">Fees Paid</div>
          <div className="text-2xl font-black text-emerald-700">₹ {totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
        <div className="bg-rose-50 border border-rose-200 p-5 rounded-2xl shadow-sm flex flex-col justify-center">
          <div className="text-[11px] font-bold text-rose-700 uppercase tracking-widest mb-1">Fees Pending</div>
          <div className="text-2xl font-black text-rose-700">₹ {totalPending.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-50/50">
          <h3 className="font-bold text-slate-800">Dispatches with Commission</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Date & Dispatch ID</th>
                <th className="px-6 py-4">Agent & Commodity</th>
                <th className="px-6 py-4 text-right">Commission Earned</th>
                <th className="px-6 py-4 text-center">Market Fee %</th>
                <th className="px-6 py-4 text-right">Fee Value</th>
                <th className="px-6 py-4 text-center">Status / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedDispatches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    No dispatches with commission found for this month.
                  </td>
                </tr>
              ) : (
                paginatedDispatches.map((dispatch: any) => (
                  <tr key={dispatch.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800 text-sm">{new Date(dispatch.date).toLocaleDateString("en-GB")}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 uppercase">ID: {dispatch.id.substring(0,8)}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800 text-sm">{dispatch.agentName}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{dispatch.commodity} • {dispatch.quantity} Kg</div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="font-black text-indigo-700">₹ {Number(dispatch.agent_commission).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {editingId === dispatch.id ? (
                        <div className="flex items-center justify-center gap-2">
                          <input
                            type="number"
                            value={editPercent}
                            onChange={(e) => setEditPercent(Number(e.target.value))}
                            className="w-20 px-2 py-1 text-sm border border-slate-300 rounded text-center outline-none focus:border-indigo-500"
                            placeholder="%"
                            step="0.01"
                          />
                          <button
                            onClick={() => handleSavePercent(dispatch.id, dispatch.is_market_fee_paid)}
                            className="text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-2 py-1.5 rounded transition-colors"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div 
                          className="font-bold text-slate-700 cursor-pointer hover:text-indigo-600 flex items-center justify-center gap-1 group"
                          onClick={() => {
                            setEditingId(dispatch.id);
                            setEditPercent(dispatch.market_fee_percent || 0);
                          }}
                        >
                          {dispatch.market_fee_percent || 0} %
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-0 group-hover:opacity-100 transition-opacity"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="font-black text-slate-800">
                        ₹ {dispatch.marketFeeAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {dispatch.is_market_fee_paid ? (
                        <button
                          onClick={() => handleTogglePaid(dispatch.id, dispatch.is_market_fee_paid, dispatch.market_fee_percent)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                          Paid
                        </button>
                      ) : (
                        <button
                          onClick={() => handleTogglePaid(dispatch.id, dispatch.is_market_fee_paid, dispatch.market_fee_percent)}
                          disabled={!dispatch.market_fee_percent || dispatch.market_fee_percent <= 0}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
            <p className="text-xs font-bold text-slate-500">
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, commissionDispatches.length)} of {commissionDispatches.length} entries
            </p>
            <div className="flex gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 rounded-md text-slate-700 font-bold text-xs disabled:opacity-50 transition-colors"
              >
                Prev
              </button>
              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 rounded-md text-slate-700 font-bold text-xs disabled:opacity-50 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
