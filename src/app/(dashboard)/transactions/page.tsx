"use client";

import { useState, useEffect, useMemo, useCallback, useTransition } from "react";
import Link from "next/link";
import { supabase } from "@/utils/supabase/client";
import { useStore } from "@/store/StoreContext";
import NewPurchaseModal from "@/components/modals/NewPurchaseModal";
import EditPurchaseModal from "@/components/modals/EditPurchaseModal";

type TabType = "Purchases";

export default function TransactionsPage() {
  const { farmers, purchases: pData } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>("Purchases");
  const [isPending, startTransition] = useTransition();

  // Modals
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);

  // Purchase State
  const [showBill, setShowBill] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<any>(null);
  
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedRawPurchase, setSelectedRawPurchase] = useState<any>(null);

  const { deletePurchase } = useStore();

  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Helper to filter dates
  const filterByMonth = useCallback((dateStr: string, filterYYYYMM: string) => {
    if (!filterYYYYMM || filterYYYYMM === "All Months") return true;
    if (!dateStr) return false;

    if (dateStr === "Today" || dateStr === "Yesterday") {
      return filterYYYYMM === "2026-08"; // Mock logic
    }

    if (dateStr.length >= 7) {
      const prefix = dateStr.substring(0, 7);
      if (/^\d{4}-\d{2}$/.test(prefix)) {
        return prefix === filterYYYYMM;
      }
    }

    const dateObj = new Date(dateStr);
    if (isNaN(dateObj.getTime())) return true;
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}` === filterYYYYMM;
  }, []);

  const farmerMap = useMemo(() => new Map((farmers || []).map(f => [f.id, f.name])), [farmers]);

  const extractTime = (isoString?: string) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const purchases = useMemo(() => {
    return (pData || []).map(p => {
      const grossAmt = p.total_amount || 0;
      const hamali = p.hamali !== undefined ? p.hamali : (p.gross_weight * 0.07);
      const tolai = p.tolai !== undefined ? p.tolai : (p.gross_weight * 0.03);
      const netAmount = grossAmt - hamali - tolai;

      return {
        id: p.receipt_no,
        date: p.date,
        time: extractTime(p.created_at),
        farmer: farmerMap.get(p.farmer_id) || "Unknown",
        commodity: p.commodity,
        gross: p.gross_weight,
        unit: p.unit || "Kgs",
        waste: p.expected_waste,
        rate: p.unit_price || 0,
        amount: grossAmt,
        hamali: hamali,
        tolai: tolai,
        netAmount: netAmount,
        netPayable: p.net_payable !== undefined ? p.net_payable : netAmount
      };
    });
  }, [pData, farmerMap]);

  const filteredPurchases = useMemo(() =>
    purchases.filter(p => filterByMonth(p.date, selectedMonth)),
    [purchases, selectedMonth, filterByMonth]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewId = params.get("viewId");
    if (!viewId) return;

    if (purchases.length > 0) {
      const p = purchases.find(p => p.id === viewId);
      if (p && !showBill && selectedPurchase?.id !== p.id) {
        setSelectedPurchase(p);
        setShowBill(true);
      }
    }
  }, [purchases, showBill, selectedPurchase]);

  return (
    <div className="w-full">
      {/* Title & Actions Row */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 mb-6 min-h-[58px]">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-black tracking-tight text-[#0F172A]">Purchases</h1>
          <p className="text-[#64748B] text-[13px] font-medium mt-1">Manage and audit farmer procurement purchases.</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-[13px] font-semibold text-[#64748B] whitespace-nowrap">Filter Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="border border-[#E2E8F0] rounded-[8px] px-3 py-1.5 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-shadow text-[13px] text-[#0F172A] bg-white h-[36px]"
            />
          </div>
          {activeTab === "Purchases" && (
            <button onClick={() => setIsPurchaseModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2 whitespace-nowrap">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              New Purchase
            </button>
          )}
        </div>
      </div>


      {/* Transactions Content */}
      {activeTab === "Purchases" && (
        <div className="w-full overflow-x-auto border border-[#E7EAF0] rounded-[14px] bg-[#FFFFFF] shadow-[0_2px_8px_rgba(15,23,42,0.04)] mb-8">
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-[800px]">
            <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
              <tr className="h-[44px]">
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Receipt No.</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Date & Time</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[20%]">Farmer & Commodity</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Weight</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Total Amount</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[10%]">Status</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {filteredPurchases.map((purchase) => (
                <tr key={purchase.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-5 py-4 text-center">
                    <span className="font-bold text-[#0F172A] block text-[13px]">{purchase.id}</span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="text-[#0F172A] font-semibold block text-[13px] flex items-center justify-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                      {purchase.date}
                    </span>
                    <span className="text-[#64748B] text-[11px] mt-0.5 flex items-center justify-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                      {purchase.time}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="font-medium text-[#0F172A] block text-[13px]">{purchase.farmer}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F0FDF4] text-[#16A34A] border border-[#DCFCE7] mt-1">
                      {purchase.commodity}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="font-semibold text-[#0F172A] block text-[13px]">{purchase.gross.toLocaleString()} <span className="font-normal text-[12px] text-[#64748B]">{purchase.unit}</span></span>
                    {purchase.waste > 0 && (
                      <span className="text-[11px] font-medium text-amber-600 mt-0.5 flex items-center justify-center gap-1">
                        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                        {purchase.waste.toLocaleString()} {purchase.unit} waste
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="font-bold text-[#0F172A] text-[14px]">₹ {purchase.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    {purchase.netPayable === 0 && purchase.netAmount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-[#F0FDF4] text-[#16A34A] border border-[#DCFCE7]">
                        Paid
                      </span>
                    ) : purchase.netPayable < purchase.netAmount ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-[#FEF9C3] text-[#A16207] border border-[#FEF08A]">
                          Partial
                        </span>
                        <span className="text-[10px] font-bold text-red-600">
                          ₹ {purchase.netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FEE2E2]">
                        Unpaid
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button
                        onClick={() => { setSelectedPurchase(purchase); setShowBill(true); }}
                        className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm"
                      >
                        View
                      </button>
                      <button
                        onClick={() => {
                          const raw = pData?.find(p => p.receipt_no === purchase.id);
                          if (raw) {
                            setSelectedRawPurchase(raw);
                            setIsEditModalOpen(true);
                          }
                        }}
                        className="bg-white border border-slate-200 hover:bg-blue-50 text-blue-600 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm"
                      >
                        Edit
                      </button>
                      <button
                        onClick={async () => {
                          if (confirm(`Are you sure you want to delete purchase ${purchase.id}? This will also delete related ledger entries.`)) {
                            const raw = pData?.find(p => p.receipt_no === purchase.id);
                            if (raw) {
                              await deletePurchase(raw.id);
                              alert("Purchase deleted successfully.");
                            }
                          }
                        }}
                        className="bg-white border border-slate-200 hover:bg-red-50 text-red-600 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredPurchases.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-[#64748B] text-[13px]">
                    No purchases found for this month.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Bill Preview Modal (Purchases) */}
      {showBill && selectedPurchase && (
        <div className="fixed inset-0 bg-slate-800/95 z-[60] overflow-y-auto print:overflow-visible print:bg-white">
          <div className="min-h-screen flex flex-col items-center py-4 sm:py-8 print:py-0">
            <div className="w-full max-w-4xl flex flex-col print-modal print:max-w-none">
              {/* Toolbar */}
              <div className="bg-gray-900 text-white p-4 flex justify-between items-center rounded-t-xl print:hidden sticky top-0 z-20 shadow-2xl border-b border-gray-700">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                  Farmer Bill Preview
                </h3>
                <div className="flex gap-3">
                  <button onClick={() => window.print()} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors shadow-lg">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                    Print / प्रिंट
                  </button>
                  <button onClick={() => setShowBill(false)} className="bg-gray-700 hover:bg-gray-600 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors">
                    Close
                  </button>
                </div>
              </div>

              {/* Document */}
              <div className="w-full flex bg-gray-300 p-4 sm:p-8 rounded-b-xl print:bg-white print:p-0 print:rounded-none overflow-x-auto print:overflow-visible">
                <div className="flex flex-col gap-4 print:gap-0 w-fit shrink-0 items-center mx-auto">

                  {/* Original Copy */}
                  <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[140mm] relative text-black flex flex-col">
                    <div className="absolute top-1 right-2 text-[10px] font-bold border border-black px-1.5 py-0.5 rounded uppercase bg-slate-100">शेतकरी प्रत (Original)</div>
                    <div className="font-sans text-xs flex-grow flex flex-col mt-1">
                      <div className="text-center border-b-2 border-black pb-1 mb-1 flex items-center justify-between">
                        <div className="w-[45px] h-[45px] shrink-0 ml-2">
                          <img src="/Images/dtc-logo.jpeg" alt="Logo" className="w-full h-full object-contain grayscale" />
                        </div>
                        <div className="flex-1">
                          <p className="text-[9px] font-bold mb-0">|| श्री ||</p>
                          <h2 className="text-lg font-bold">दुर्वालक्ष्मी ट्रेडिंग कंपनी</h2>
                          <p className="text-[11px] font-semibold">शेतमाल खरेदी पावती / पट्टी</p>
                        </div>
                        <div className="w-[45px] shrink-0 mr-2"></div>
                      </div>

                      <div className="flex justify-between font-bold text-[11px] mb-2 px-1">
                        <span>पावती क्र. (Receipt No): {selectedPurchase.id}</span>
                        <span>दिनांक (Date): {selectedPurchase.date}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-2 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {selectedPurchase.farmer}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {selectedPurchase.commodity}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {selectedPurchase.gross.toLocaleString()} {selectedPurchase.unit || 'Kgs'}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {selectedPurchase.rate} / {selectedPurchase.unit || 'Kgs'}</p>
                        </div>
                      </div>

                      <table className="w-full border-collapse border-2 border-black text-[11px] font-bold mb-1">
                        <thead>
                          <tr className="border-b-2 border-black bg-slate-200">
                            <th className="border-r-2 border-black p-1.5 text-left">तपशील (Particulars)</th>
                            <th className="p-1.5 text-right w-1/3">रक्कम (Amount)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b-2 border-black bg-green-50">
                            <td className="border-r-2 border-black p-1 text-[12px]">एकूण रक्कम (Gross Amount)</td>
                            <td className="p-1 text-right text-[12px]">₹ {selectedPurchase.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(selectedPurchase.hamali > 0 || selectedPurchase.tolai > 0) && (
                            <tr>
                              <td className="border-r-2 border-black p-1 border-b border-black bg-slate-100 text-center" colSpan={2}>
                                कपाती (Deductions)
                              </td>
                            </tr>
                          )}

                          {selectedPurchase.hamali > 0 && (
                            <tr className="border-b border-gray-400 border-dashed">
                              <td className="border-r-2 border-black p-1 pl-4">हमाली (Hamali)</td>
                              <td className="p-1 text-right text-red-700">- ₹ {selectedPurchase.hamali.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {selectedPurchase.tolai > 0 && (
                            <tr className="border-b-2 border-black">
                              <td className="border-r-2 border-black p-1 pl-4">तोलाई (Tolai )</td>
                              <td className="p-1 text-right text-red-700">- ₹ {selectedPurchase.tolai.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {(selectedPurchase.hamali > 0 || selectedPurchase.tolai > 0) && (
                            <tr className="border-b-2 border-black bg-slate-50 text-[11px]">
                              <td className="border-r-2 border-black p-1 font-bold text-right text-slate-800">एकूण खर्च (Total Expenses):</td>
                              <td className="p-1 text-right font-bold text-red-700">- ₹ {(selectedPurchase.hamali + selectedPurchase.tolai).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="border-b-2 border-black bg-blue-50 text-[12px]">
                            <td className="border-r-2 border-black p-1 font-black text-right text-blue-900">निव्वळ देय रक्कम (Net Payable):</td>
                            <td className="p-1 text-right font-black text-blue-900">₹ {selectedPurchase.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
                          
                          {(selectedPurchase.netAmount > selectedPurchase.netPayable) && (
                            <tr className="border-b border-gray-400 border-dashed bg-green-50">
                              <td className="border-r-2 border-black p-1 font-bold text-right text-green-800">उचल कपात / दिलेली रक्कम (Deducted/Paid):</td>
                              <td className="p-1 text-right font-bold text-green-800">₹ {(selectedPurchase.netAmount - selectedPurchase.netPayable).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="bg-rose-50">
                            <td className="border-r-2 border-black p-1 font-bold text-right text-rose-800">उर्वरित रक्कम (Remaining):</td>
                            <td className="p-1 text-right font-bold text-rose-800">₹ {selectedPurchase.netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                        </tbody>
                      </table>

                      <div className="mt-auto flex justify-between text-[11px] font-bold pt-3 shrink-0 px-2">
                        <div className="text-center w-32 border-t-2 border-black pt-1">
                          शेतकऱ्याची सही<br />(Farmer Sign)
                        </div>
                        <div className="text-center w-32 border-t-2 border-black pt-1">
                          व्यापाऱ्याची सही<br />(Auth. Signatory)
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Separation Line */}
                  <div className="w-full flex items-center justify-center my-1 print:my-0 text-black font-bold text-[10px]">
                    <span className="px-2">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - ✂</span>
                  </div>

                  {/* Duplicate Copy */}
                  <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[140mm] relative text-black flex flex-col font-sans">
                    <div className="absolute top-1 right-2 text-[10px] font-bold border border-black px-1.5 py-0.5 rounded uppercase bg-slate-100">कार्यालयीन प्रत (For Office)</div>
                    <div className="font-sans text-xs flex-grow flex flex-col mt-1">
                      <div className="text-center border-b-2 border-black pb-1 mb-1 flex items-center justify-between">
                        <div className="w-[45px] h-[45px] shrink-0 ml-2">
                          <img src="/Images/dtc-logo.jpeg" alt="Logo" className="w-full h-full object-contain grayscale" />
                        </div>
                        <div className="flex-1">
                          <p className="text-[9px] font-bold mb-0">|| श्री ||</p>
                          <h2 className="text-lg font-bold">दुर्वालक्ष्मी ट्रेडिंग कंपनी</h2>
                          <p className="text-[11px] font-semibold">शेतमाल खरेदी पावती / पट्टी</p>
                        </div>
                        <div className="w-[45px] shrink-0 mr-2"></div>
                      </div>

                      <div className="flex justify-between font-bold text-[11px] mb-2 px-1">
                        <span>पावती क्र. (Receipt No): {selectedPurchase.id}</span>
                        <span>दिनांक (Date): {selectedPurchase.date}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-2 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {selectedPurchase.farmer}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {selectedPurchase.commodity}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {selectedPurchase.gross.toLocaleString()} {selectedPurchase.unit || 'Kgs'}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {selectedPurchase.rate} / {selectedPurchase.unit || 'Kgs'}</p>
                        </div>
                      </div>

                      <table className="w-full border-collapse border-2 border-black text-[11px] font-bold mb-1">
                        <thead>
                          <tr className="border-b-2 border-black bg-slate-200">
                            <th className="border-r-2 border-black p-1.5 text-left">तपशील (Particulars)</th>
                            <th className="p-1.5 text-right w-1/3">रक्कम (Amount)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b-2 border-black bg-green-50">
                            <td className="border-r-2 border-black p-1 text-[12px]">एकूण रक्कम (Gross Amount)</td>
                            <td className="p-1 text-right text-[12px]">₹ {selectedPurchase.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(selectedPurchase.hamali > 0 || selectedPurchase.tolai > 0) && (
                            <tr>
                              <td className="border-r-2 border-black p-1 border-b border-black bg-slate-100 text-center" colSpan={2}>
                                कपाती (Deductions)
                              </td>
                            </tr>
                          )}

                          {selectedPurchase.hamali > 0 && (
                            <tr className="border-b border-gray-400 border-dashed">
                              <td className="border-r-2 border-black p-1 pl-4">हमाली (Hamali)</td>
                              <td className="p-1 text-right text-red-700">- ₹ {selectedPurchase.hamali.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {selectedPurchase.tolai > 0 && (
                            <tr className="border-b-2 border-black">
                              <td className="border-r-2 border-black p-1 pl-4">तोलाई (Tolai )</td>
                              <td className="p-1 text-right text-red-700">- ₹ {selectedPurchase.tolai.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {(selectedPurchase.hamali > 0 || selectedPurchase.tolai > 0) && (
                            <tr className="border-b-2 border-black bg-slate-50 text-[11px]">
                              <td className="border-r-2 border-black p-1 font-bold text-right text-slate-800">एकूण खर्च (Total Expenses):</td>
                              <td className="p-1 text-right font-bold text-red-700">- ₹ {(selectedPurchase.hamali + selectedPurchase.tolai).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="border-b-2 border-black bg-blue-50 text-[12px]">
                            <td className="border-r-2 border-black p-1.5 font-black text-right text-blue-900">निव्वळ देय रक्कम (Net Payable):</td>
                            <td className="p-1.5 text-right font-black text-blue-900">₹ {selectedPurchase.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
                          
                          {(selectedPurchase.netAmount > selectedPurchase.netPayable) && (
                            <tr className="border-b border-gray-400 border-dashed bg-green-50">
                              <td className="border-r-2 border-black p-1.5 font-bold text-right text-green-800">उचल कपात / दिलेली रक्कम (Deducted/Paid):</td>
                              <td className="p-1.5 text-right font-bold text-green-800">₹ {(selectedPurchase.netAmount - selectedPurchase.netPayable).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="bg-rose-50">
                            <td className="border-r-2 border-black p-1 font-bold text-right text-rose-800">उर्वरित रक्कम (Remaining):</td>
                            <td className="p-1 text-right font-bold text-rose-800">₹ {selectedPurchase.netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                        </tbody>
                      </table>

                      <div className="mt-auto flex justify-between text-[11px] font-bold pt-3 shrink-0 px-2">
                        <div className="text-center w-32 border-t-2 border-black pt-1">
                          शेतकऱ्याची सही<br />(Farmer Sign)
                        </div>
                        <div className="text-center w-32 border-t-2 border-black pt-1">
                          व्यापाऱ्याची सही<br />(Auth. Signatory)
                        </div>
                      </div>
                    </div>
                  </div>
                  
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Add modals */}
      <NewPurchaseModal isOpen={isPurchaseModalOpen} onClose={() => setIsPurchaseModalOpen(false)} />
      <EditPurchaseModal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} rawPurchase={selectedRawPurchase} />
    </div>
  );
}
