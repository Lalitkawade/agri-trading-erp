"use client";

import React, { useState, useEffect } from "react";
import Modal from "../Modal";
import { supabase } from "@/utils/supabase/client";

interface PartnerStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  partner: any;
  type: "Farmer" | "Agent" | "Customer";
}

export default function PartnerStatementModal({ isOpen, onClose, partner, type }: PartnerStatementModalProps) {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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
          let debit = 0;
          let credit = 0;
          const amt = Number(entry.amount);

          if (type === "Farmer") {
            // We owe farmer for Purchases (Credit)
            // We pay farmer (Payment/Advance) (Debit)
            if (entry.type === "Purchase") {
              credit = amt;
              balance += amt;
            } else {
              debit = amt;
              balance -= amt;
            }
          } else if (type === "Customer") {
            // Customer owes us for Sales (Debit)
            // Customer pays us (Payment) (Credit)
            if (entry.type === "Sale") {
              debit = amt;
              balance += amt;
            } else {
              credit = amt;
              balance -= amt;
            }
          } else if (type === "Agent") {
            // Agent owes us for Settlement/Consignment (Debit)
            if (entry.type === "Settlement" || entry.type === "Consignment") {
              debit = amt;
              balance += amt;
            } else {
              credit = amt;
              balance -= amt;
            }
          }

          return {
            ...entry,
            debit,
            credit,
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
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-4 shrink-0 flex justify-between items-center">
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

        {/* Ledger Table */}
        <div className="flex-1 border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-sm bg-[#FFFFFF] flex flex-col">
          <div className="overflow-y-auto flex-1">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0] sticky top-0 z-10">
                <tr>
                  <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[15%]">Date</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[35%]">Description</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">Debit (Dr)</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">Credit (Cr)</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[20%]">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500 font-medium">Loading statement...</td>
                  </tr>
                ) : entries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500 font-medium">No transactions found for this partner.</td>
                  </tr>
                ) : (
                  entries.map((entry, index) => (
                    <tr key={entry.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-3 text-[13px] font-medium text-slate-700">{entry.date}</td>
                      <td className="px-5 py-3 text-[13px] text-slate-700">
                        <span className="font-bold">{entry.type}</span>
                        {entry.description && <span className="text-slate-500 ml-2 text-xs">- {entry.description}</span>}
                      </td>
                      <td className="px-5 py-3 text-[13px] font-semibold text-red-600 text-right">
                        {entry.debit > 0 ? `₹ ${entry.debit.toLocaleString(undefined, {minimumFractionDigits: 2})}` : "-"}
                      </td>
                      <td className="px-5 py-3 text-[13px] font-semibold text-green-600 text-right">
                        {entry.credit > 0 ? `₹ ${entry.credit.toLocaleString(undefined, {minimumFractionDigits: 2})}` : "-"}
                      </td>
                      <td className="px-5 py-3 text-[13px] font-bold text-slate-900 text-right bg-slate-50/50">
                        ₹ {Math.abs(entry.runningBalance).toLocaleString(undefined, {minimumFractionDigits: 2})}
                        <span className="text-[10px] text-slate-500 ml-1 font-normal">
                          {entry.runningBalance > 0 ? (type === "Farmer" ? "Cr" : "Dr") : entry.runningBalance < 0 ? (type === "Farmer" ? "Dr" : "Cr") : ""}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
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
