"use client";

import React, { useState, useEffect } from "react";
import Modal from "../Modal";
import { supabase } from "@/utils/supabase/client";
import { useStore } from "@/store/StoreContext";

interface PartnerStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  partner: any;
  type: "Farmer" | "Agent" | "Customer";
}

export default function PartnerStatementModal({ isOpen, onClose, partner, type }: PartnerStatementModalProps) {
  const { agentRequirements, purchases, agentDispatches } = useStore();
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"Ledger" | "Orders">("Ledger");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const agentReqs = type === "Agent" ? agentRequirements.filter((r: any) => r.agent_id === partner?.id) : [];

  const getProcuredQuantity = (reqId: string) => {
    const linkedPurchases = purchases.filter((p: any) => p.agent_requirement_id === reqId);
    return linkedPurchases.reduce((sum: number, p: any) => sum + p.gross_weight, 0);
  };

  const getDispatchedQuantity = (reqId: string) => {
    const linkedDispatches = agentDispatches.filter((d: any) => d.agent_requirement_id === reqId);
    return linkedDispatches.reduce((sum: number, d: any) => sum + d.quantity, 0);
  };

  const getWasteQuantity = (reqId: string) => {
    const linkedDispatches = agentDispatches.filter((d: any) => d.agent_requirement_id === reqId);
    return linkedDispatches.reduce((sum: number, d: any) => sum + (Number(d.waste_kg) || 0), 0);
  };

  useEffect(() => {
    async function fetchLedger() {
      if (!partner) return;
      setLoading(true);
      
      const { data, error } = await supabase
        .from("ledger_entries")
        .select("*")
        .eq("entity_id", partner.id)
        .order("created_at", { ascending: true }); // Chronological for running balance
        
      if (error) {
        console.error("Error fetching ledger:", error);
      } else {
        // Calculate running balance
        let balance = 0;
        const processedEntries = (data || []).map((entry: any) => {
          let billAmount = 0;
          let paidAmount = 0;
          const amt = Number(entry.amount);

          if (type === "Farmer") {
            // We owe farmer for Purchases
            // We pay farmer (Payment/Advance)
            if (entry.type === "Purchase") {
              billAmount = amt;
              balance += amt;
            } else {
              paidAmount = amt;
              balance -= amt;
            }
          } else if (type === "Customer") {
            // Customer owes us for Sales
            if (entry.type === "Sale") {
              billAmount = amt;
              balance += amt;
            } else {
              paidAmount = amt;
              balance -= amt;
            }
          } else if (type === "Agent") {
            // Agent owes us for Settlement/Consignment/Sale
            if (entry.type === "Settlement" || entry.type === "Consignment" || entry.type === "Sale") {
              billAmount = amt;
              balance += amt;
            } else {
              paidAmount = amt;
              balance -= amt;
            }
          }

          return {
            ...entry,
            billAmount,
            paidAmount,
            runningBalance: balance
          };
        });

        // Reverse for display (newest first)
        setEntries(processedEntries.reverse());
      }
      setLoading(false);
    }
    
    if (isOpen) {
      fetchLedger();
    }
  }, [partner, isOpen, type]);

  if (!partner) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${partner.name} - Account Statement`} maxWidth="max-w-4xl">
      <div className="flex flex-col h-[70vh]">
        {/* Header Summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shrink-0 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-slate-800 text-lg">{partner.name}</h3>
            <p className="text-slate-500 text-sm">{partner.phone} {partner.village || partner.location ? `| ${partner.village || partner.location}` : ""}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-1">Current Balance</p>
            {partner.balance > 0 ? (
              <span className={`text-xl font-black ${type === "Farmer" ? "text-green-600" : type === "Customer" ? "text-orange-600" : "text-green-600"}`}>
                ₹ {partner.balance.toLocaleString()} 
                <span className="text-sm font-semibold ml-1">
                  {type === "Farmer" ? "(Payable)" : type === "Customer" ? "(Receivable)" : "(Received)"}
                </span>
              </span>
            ) : partner.balance < 0 ? (
              <span className="text-xl font-black text-red-600">
                ₹ {Math.abs(partner.balance).toLocaleString()} 
                <span className="text-sm font-semibold ml-1">
                  {type === "Farmer" ? "(Advance)" : "(Overpaid)"}
                </span>
              </span>
            ) : (
              <span className="text-xl font-black text-slate-700">Settled (₹ 0)</span>
            )}
          </div>
        </div>

        {type === "Agent" && (
          <div className="flex border-b border-[#E7EAF0] px-2 shrink-0 mt-2">
            <button
              onClick={() => setActiveTab("Ledger")}
              className={`px-4 py-3 text-[13px] font-semibold border-b-2 transition-colors ${activeTab === "Ledger" ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              Financial Ledger
            </button>
            <button
              onClick={() => setActiveTab("Orders")}
              className={`px-4 py-3 text-[13px] font-semibold border-b-2 transition-colors ${activeTab === "Orders" ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              Orders & Stock
            </button>
          </div>
        )}

        {/* Dynamic Content */}
        <div className="flex-1 mt-4 border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-sm bg-[#FFFFFF] flex flex-col">
          {activeTab === "Ledger" ? (
          <>
            {/* Filter Bar */}
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-slate-500 uppercase text-[10px] tracking-wider">Date Period:</span>
                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md px-2 py-1 shadow-sm">
                  <span className="text-slate-400 text-[10px]">From</span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="font-semibold text-slate-800 bg-transparent outline-none text-xs"
                  />
                </div>
                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md px-2 py-1 shadow-sm">
                  <span className="text-slate-400 text-[10px]">To</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="font-semibold text-slate-800 bg-transparent outline-none text-xs"
                  />
                </div>
                {(fromDate || toDate) && (
                  <button
                    onClick={() => { setFromDate(""); setToDate(""); }}
                    className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded text-[10px] transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="text-[11px] font-bold text-slate-400">
                {entries.filter((e: any) => (!fromDate || e.date >= fromDate) && (!toDate || e.date <= toDate)).length} entries found
              </div>
            </div>

            <div className="overflow-y-auto flex-1">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0] sticky top-0 z-10">
                  <tr>
                    <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[15%]">Date</th>
                    <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[35%]">Description</th>
                    <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">
                      {type === "Farmer" ? "Purchase Bill" : "Bill Amount"}
                    </th>
                    <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">
                      {type === "Farmer" ? "Amount Paid" : "Amount Received"}
                    </th>
                    <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[20%]">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAF0]">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-slate-500 font-medium">Loading statement...</td>
                    </tr>
                  ) : entries.filter((e: any) => (!fromDate || e.date >= fromDate) && (!toDate || e.date <= toDate)).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-slate-500 font-medium">No transactions found for this date range.</td>
                    </tr>
                  ) : (
                    entries
                      .filter((e: any) => (!fromDate || e.date >= fromDate) && (!toDate || e.date <= toDate))
                      .map((entry, index) => (
                      <tr key={entry.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-3 text-[13px] font-medium text-slate-700">
                        <div>{entry.date}</div>
                        {entry.created_at && (
                          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                            {new Date(entry.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-[13px] text-slate-700">
                        <span className="font-bold">{entry.type}</span>
                        {entry.description && <span className="text-slate-500 ml-2 text-xs">- {entry.description}</span>}
                      </td>
                      <td className="px-5 py-3 text-[13px] font-semibold text-slate-700 text-right">
                        {entry.billAmount > 0 ? `₹ ${entry.billAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}` : "-"}
                      </td>
                      <td className="px-5 py-3 text-[13px] font-semibold text-emerald-600 text-right">
                        {entry.paidAmount > 0 ? `₹ ${entry.paidAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}` : "-"}
                      </td>
                      <td className="px-5 py-3 text-[13px] font-bold text-slate-900 text-right bg-slate-50/50">
                        ₹ {Math.abs(entry.runningBalance).toLocaleString(undefined, {minimumFractionDigits: 2})}
                        <span className="text-[10px] text-slate-500 ml-1 font-normal">
                          {entry.runningBalance > 0 
                            ? (type === "Farmer" ? "(Payable)" : "(Receivable)") 
                            : entry.runningBalance < 0 
                              ? (type === "Farmer" ? "(Advance)" : "(Overpaid)") 
                              : ""}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </>
          ) : (
            <div className="overflow-y-auto flex-1 p-4 bg-slate-50/30">
              {agentReqs.length === 0 ? (
                <div className="text-center text-slate-500 py-10 font-medium">No orders found for this agent.</div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {agentReqs.map((req: any) => {
                    const procured = getProcuredQuantity(req.id);
                    const dispatched = getDispatchedQuantity(req.id);
                    const waste = getWasteQuantity(req.id);
                    const available = procured - dispatched - waste;
                    return (
                      <div key={req.id} className="border border-slate-200 rounded-xl p-4 bg-white shadow-sm flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-bold text-slate-800 text-[15px]">{req.commodity}</span>
                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${req.status === 'Completed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{req.status}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium">Date: {req.date} | Order ID: {req.id.substring(0,8)}</div>
                        </div>
                        
                        <div className="flex gap-4 sm:gap-6 items-center">
                          <div className="text-center">
                            <div className="text-[10px] uppercase font-bold text-slate-500 mb-1">Target</div>
                            <div className="font-black text-slate-700">{req.required_quantity} <span className="text-[10px] font-semibold">{req.unit}</span></div>
                          </div>
                          <div className="text-center">
                            <div className="text-[10px] uppercase font-bold text-blue-500 mb-1">Purchased</div>
                            <div className="font-black text-blue-700">{procured} <span className="text-[10px] font-semibold">{req.unit}</span></div>
                          </div>
                          <div className="text-center">
                            <div className="text-[10px] uppercase font-bold text-emerald-500 mb-1">Dispatched</div>
                            <div className="font-black text-emerald-700">{dispatched} <span className="text-[10px] font-semibold">{req.unit}</span></div>
                          </div>
                          <div className="text-center bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100">
                            <div className="text-[10px] uppercase font-black text-indigo-500 mb-0.5">Avail. Stock</div>
                            <div className="font-black text-indigo-700 text-[15px]">{available > 0 ? available : 0} <span className="text-[10px] font-bold uppercase">{req.unit}</span></div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Footer Actions */}
        <div className="pt-4 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 text-sm font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl transition-all shadow-md"
          >
            Close Statement
          </button>
        </div>
      </div>
    </Modal>
  );
}
