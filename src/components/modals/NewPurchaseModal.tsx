"use client";

import { useState } from "react";
import { useStore } from "@/store/StoreContext";
import Modal from "../Modal";
import { supabase } from "@/utils/supabase/client";

interface NewPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NewPurchaseModal({ isOpen, onClose }: NewPurchaseModalProps) {
  const { farmers, addFarmer, commodities, warehouses, addTransaction, updateFarmerBalance, addPurchase } = useStore();
  const [grossWeight, setGrossWeight] = useState<number | "">("");
  const [wastePercent, setWastePercent] = useState<number | "">(0);
  const [unitPrice, setUnitPrice] = useState<number | "">("");
  const [unit, setUnit] = useState("Qtl");
  const [godown, setGodown] = useState<string>("");
  const [commodity, setCommodity] = useState<string>("");
  const [showBill, setShowBill] = useState(false);
  const [showAddFarmerModal, setShowAddFarmerModal] = useState(false);

  // Quick Add State
  const [newFarmer, setNewFarmer] = useState({ name: "", village: "", phone: "", balance: 0 });
  const [selectedFarmerId, setSelectedFarmerId] = useState("");

  const [amountPaid, setAmountPaid] = useState<number | "">("");

  const resetForm = () => {
    setSelectedFarmerId("");
    setGrossWeight("");
    setWastePercent(0);
    setUnitPrice("");
    setUnit("Qtl");
    setGodown("");
    setCommodity("");
    setAmountPaid("");
  };

  // Calculations
  const gWeight = Number(grossWeight) || 0;
  const wPercent = Number(wastePercent) || 0;
  const uPrice = Number(unitPrice) || 0;

  const expectedWasteWeight = gWeight * (wPercent / 100);
  const totalAmount = gWeight * uPrice; // Waste is not deducted from purchase payment

  const hamaliDeduction = totalAmount * 0.0173;
  const commissionDeduction = totalAmount * 0.0074;
  const totalDeductions = hamaliDeduction + commissionDeduction;
  const amountAfterCharges = totalAmount - totalDeductions;

  const selectedFarmer = farmers.find(f => f.id === selectedFarmerId);
  const advanceDeduction = selectedFarmer && selectedFarmer.balance < 0 ? Math.abs(selectedFarmer.balance) : 0;
  const appliedDeduction = Math.min(amountAfterCharges, advanceDeduction);
  const netPayable = amountAfterCharges - appliedDeduction;

  // Nested handlers
  const handleConfirmPurchase = async (shouldPrint: boolean = false) => {
    if (!selectedFarmerId || !grossWeight || !unitPrice || !commodity) {
      alert("Please fill out Farmer, Commodity, Gross Weight, and Unit Price.");
      return;
    }
    if (selectedFarmer) {
      const actualAmountPaid = Number(amountPaid) || 0;
      const finalNet = netPayable - actualAmountPaid;

      const purchaseRecord = {
        receipt_no: `PUR-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toISOString().split('T')[0],
        farmer_id: selectedFarmer.id,
        commodity: commodity,
        godown: godown,
        gross_weight: gWeight,
        unit: unit,
        waste_percent: wPercent,
        expected_waste: expectedWasteWeight,
        unit_price: uPrice,
        total_amount: totalAmount,
        net_payable: finalNet
      };

      const { data: insertedPurchase, error: purchaseError } = await supabase.from('purchases').insert([purchaseRecord]).select().single();
      if (purchaseError) {
        alert("Failed to save purchase to database: " + purchaseError.message);
        return;
      }

      addPurchase(insertedPurchase);

      addTransaction({
        type: "Purchase",
        entity: selectedFarmer.name,
        entity_id: selectedFarmer.id,
        reference_id: insertedPurchase.id,
        display_id: insertedPurchase.receipt_no,
        amount: `₹ ${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        date: new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' }),
        status: "Completed"
      });

      // Update farmer's ledger balance
      updateFarmerBalance(selectedFarmer.id, totalAmount - actualAmountPaid);

      if (actualAmountPaid > 0) {
        // Log payment in generic transactions/ledger
        addTransaction({
          type: "Payment",
          entity: selectedFarmer.name,
          entity_id: selectedFarmer.id,
          reference_id: insertedPurchase.id,
          amount: `₹ ${actualAmountPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          date: new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' }),
          status: "Completed"
        });
      }

      alert(`Purchase successfully recorded!\n${actualAmountPaid > 0 ? `Paid: ₹ ${actualAmountPaid}\n` : ''}Remaining Payable: ₹ ${finalNet.toLocaleString()}`);
      if (shouldPrint) {
        setShowBill(true);
      } else {
        resetForm();
        onClose(); // Close the modal instead of redirecting
      }
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New Purchase Entry" maxWidth="max-w-6xl">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-50/50 -m-6 p-6">

        {/* Left Col: Entry Form */}
        <div className="lg:col-span-8 space-y-5">

          {/* Section 1: Farmer & Godown */}
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                Farmer & Location
              </h2>
              <button
                type="button"
                onClick={() => setShowAddFarmerModal(true)}
                className="text-blue-600 hover:text-blue-700 text-xs font-bold flex items-center gap-1 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-md transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                Quick Add
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Select Farmer</label>
                <select
                  value={selectedFarmerId}
                  onChange={(e) => setSelectedFarmerId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-blue-500 outline-none"
                >
                  <option value="">-- Choose a Farmer --</option>
                  {farmers.map(f => (
                    <option key={f.id} value={f.id}>{f.name} ({f.village})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Destination Godown</label>
                <div className="flex flex-wrap gap-2">
                  {warehouses.length > 0 ? warehouses.map((wh) => (
                    <label key={wh.id} className={`cursor-pointer border rounded-lg px-3 py-1.5 flex items-center gap-2 transition-colors text-sm ${godown === wh.name ? 'bg-blue-50 border-blue-500 text-blue-900 font-semibold' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                      <input type="radio" name="godown" value={wh.name} checked={godown === wh.name} onChange={() => setGodown(wh.name)} className="w-3.5 h-3.5 text-blue-600 focus:ring-blue-500" />
                      <span>{wh.name}</span>
                    </label>
                  )) : (
                    <p className="text-xs text-slate-500 italic py-1">No warehouses found.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Commodity & Weights */}
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-500"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
              Item Details & Weight
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-1 lg:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Commodity</label>
                <select
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-emerald-500 outline-none"
                >
                  <option value="">-- Select --</option>
                  {commodities.map(c => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-1 lg:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Gross Weight</label>
                <div className="flex shadow-sm rounded-lg">
                  <input
                    type="number"
                    value={grossWeight}
                    onChange={(e) => setGrossWeight(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="0"
                    className="w-full bg-emerald-50/30 border border-slate-200 border-r-0 text-slate-900 focus:bg-white rounded-l-lg px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="border border-slate-200 rounded-r-lg px-2 bg-slate-50 text-slate-700 text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Kg">Kg</option>
                    <option value="Qtl">Quintal</option>
                    <option value="Tonn">Tonn</option>
                  </select>
                </div>
              </div>
              <div className="sm:col-span-1 lg:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Waste (%)</label>
                <input
                  type="number"
                  value={wastePercent}
                  onChange={(e) => setWastePercent(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0"
                  className="w-full bg-rose-50/30 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 shadow-sm focus:ring-rose-500 outline-none"
                />
              </div>
              <div className="sm:col-span-1 lg:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Exp. Waste</label>
                <div className="w-full border border-orange-200 bg-orange-50 rounded-lg px-3 py-2 text-sm text-orange-800 font-bold flex justify-between shadow-sm">
                  <span>{(expectedWasteWeight * (unit === 'Qtl' || unit === 'Quintal' ? 100 : unit === 'Tonn' ? 1000 : 1)).toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  <span className="text-xs font-bold opacity-80">Kg</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Summary & Actions */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5 sticky top-6">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-5 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-amber-500"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              Purchase Summary
            </h3>

            <div className="space-y-4 mb-5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Unit Price (₹ / {unit})</label>
                <input
                  type="number"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 shadow-sm focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="flex justify-between items-end border-b border-dashed border-slate-200 pb-4">
                <span className="font-bold text-slate-700 text-sm uppercase tracking-wider">Gross Total</span>
                <span className="font-black text-slate-900 text-xl leading-none">
                  ₹ {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>

              {(hamaliDeduction > 0 || commissionDeduction > 0) && (
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Hamali :</span>
                    <span className="text-sm font-bold text-rose-600">- ₹ {hamaliDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Tolai : </span>
                    <span className="text-sm font-bold text-rose-600">- ₹ {commissionDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>
              )}

              {advanceDeduction > 0 && (
                <div className="bg-orange-50/50 p-3 rounded-lg border border-orange-100 flex justify-between items-center">
                  <div>
                    <p className="text-[10px] font-bold text-orange-800 uppercase tracking-wider">Advance Deducted</p>
                    <p className="text-[9px] text-orange-600 mt-0.5">Bal: -₹{advanceDeduction.toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-rose-600">- ₹ {appliedDeduction.toLocaleString()}</p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider text-green-700">Amount Paid Now (₹)</label>
                <input
                  type="number"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full bg-green-50/50 border border-green-200 text-green-900 focus:bg-white rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 shadow-sm focus:ring-green-500 outline-none"
                />
              </div>
            </div>

            <div className="flex justify-between items-center mb-6 bg-slate-900 p-4 rounded-lg shadow-inner">
              <span className="font-bold text-slate-300 text-xs uppercase tracking-wider">Net Payable</span>
              <span className="font-black text-white text-xl leading-none">
                ₹ {(netPayable - (Number(amountPaid) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => handleConfirmPurchase(true)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                Save & Print Bill
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 py-3 rounded-lg font-bold transition-all shadow-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Farmer Bill Preview Modal */}
      {showBill && (
        <div className="fixed inset-0 bg-slate-800/95 z-[60] overflow-y-auto print:bg-white">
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
                  <button onClick={() => { setShowBill(false); resetForm(); onClose(); }} className="bg-gray-700 hover:bg-gray-600 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors">
                    Close
                  </button>
                </div>
              </div>

              {/* Document */}
              <div className="w-full flex bg-gray-300 p-4 sm:p-8 rounded-b-xl print:bg-white print:p-0 print:rounded-none overflow-x-auto">
                <div className="flex flex-col gap-4 print:gap-0 w-fit shrink-0 items-center mx-auto">

                  {/* Original Copy */}
                  <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[135mm] relative text-black flex flex-col">
                    <div className="absolute top-1 right-2 text-[10px] font-bold border border-black px-1.5 py-0.5 rounded uppercase bg-slate-100">शेतकरी प्रत (Original)</div>
                    <div className="font-sans text-xs flex-grow flex flex-col mt-3">
                      <div className="text-center border-b-2 border-black pb-2 mb-2 flex items-center justify-between">
                        <div className="w-[60px] h-[60px] shrink-0 ml-2">
                          <img src="/Images/dtc-logo.jpeg" alt="Logo" className="w-full h-full object-contain grayscale" />
                        </div>
                        <div className="flex-1">
                          <p className="text-[10px] font-bold mb-1">|| श्री ||</p>
                          <h2 className="text-xl font-bold">दुर्वालक्ष्मी ट्रेडिंग कंपनी</h2>
                          <p className="text-xs font-semibold">शेतमाल खरेदी पावती / पट्टी</p>
                        </div>
                        <div className="w-[60px] shrink-0 mr-2"></div>
                      </div>

                      <div className="flex justify-between font-bold text-[11px] mb-2 px-1">
                        <span>पावती क्र. (Receipt No): PUR-{Math.floor(1000 + Math.random() * 9000)}</span>
                        <span>दिनांक (Date): {new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-3 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {farmers.find(f => f.id === selectedFarmerId)?.name || "---"}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {commodity || "---"}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {gWeight.toFixed(2)} {unit}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {uPrice} / {unit}</p>
                        </div>
                      </div>

                      <table className="w-full border-collapse border-2 border-black text-xs font-bold mb-3">
                        <thead>
                          <tr className="border-b-2 border-black bg-slate-200">
                            <th className="border-r-2 border-black p-1.5 text-left">तपशील (Particulars)</th>
                            <th className="p-1.5 text-right w-1/3">रक्कम (Amount)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b-2 border-black bg-green-50">
                            <td className="border-r-2 border-black p-1.5 text-base">एकूण रक्कम (Gross Amount)</td>
                            <td className="p-1.5 text-right text-base">₹ {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(hamaliDeduction > 0 || commissionDeduction > 0) && (
                            <tr>
                              <td className="border-r-2 border-black p-1 border-b border-black bg-slate-100 text-center" colSpan={2}>
                                कपाती (Deductions)
                              </td>
                            </tr>
                          )}

                          {hamaliDeduction > 0 && (
                            <tr className="border-b border-gray-400 border-dashed">
                              <td className="border-r-2 border-black p-1.5 pl-4">हमाली (Hamali)</td>
                              <td className="p-1.5 text-right text-red-700">- ₹ {hamaliDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {commissionDeduction > 0 && (
                            <tr className="border-b-2 border-black">
                              <td className="border-r-2 border-black p-1.5 pl-4">तोलाई (Tolai )</td>
                              <td className="p-1.5 text-right text-red-700">- ₹ {commissionDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {appliedDeduction > 0 && (
                            <tr className="border-b-2 border-black bg-orange-50">
                              <td className="border-r-2 border-black p-1.5 pl-4 text-orange-800">उचल कपात (Advance Deducted)</td>
                              <td className="p-1.5 text-right text-orange-800">- ₹ {appliedDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="border-b-2 border-black bg-blue-50 text-sm">
                            <td className="border-r-2 border-black p-2 font-black text-right text-blue-900">निव्वळ देय रक्कम (Net Payable):</td>
                            <td className="p-2 text-right font-black text-blue-900">₹ {netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(Number(amountPaid) > 0) && (
                            <>
                              <tr className="border-b border-gray-400 border-dashed bg-green-50">
                                <td className="border-r-2 border-black p-1.5 font-bold text-right text-green-800">दिलेली रक्कम (Paid Now):</td>
                                <td className="p-1.5 text-right font-bold text-green-800">₹ {(Number(amountPaid) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              </tr>
                              <tr className="bg-rose-50">
                                <td className="border-r-2 border-black p-1.5 font-bold text-right text-rose-800">उर्वरित रक्कम (Remaining):</td>
                                <td className="p-1.5 text-right font-bold text-rose-800">₹ {(netPayable - (Number(amountPaid) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              </tr>
                            </>
                          )}
                        </tbody>
                      </table>

                      <div className="mt-auto flex justify-between text-[11px] font-bold pt-6 shrink-0 px-2">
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
                  <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[135mm] relative text-black flex flex-col font-sans">
                    <div className="absolute top-1 right-2 text-[10px] font-bold border border-black px-1.5 py-0.5 rounded uppercase bg-slate-100">कार्यालयीन प्रत (For Office)</div>
                    <div className="font-sans text-xs flex-grow flex flex-col mt-3">
                      <div className="text-center border-b-2 border-black pb-2 mb-2 flex items-center justify-between">
                        <div className="w-[60px] h-[60px] shrink-0 ml-2">
                          <img src="/Images/dtc-logo.jpeg" alt="Logo" className="w-full h-full object-contain grayscale" />
                        </div>
                        <div className="flex-1">
                          <p className="text-[10px] font-bold mb-1">|| श्री ||</p>
                          <h2 className="text-xl font-bold">दुर्वालक्ष्मी ट्रेडिंग कंपनी</h2>
                          <p className="text-xs font-semibold">शेतमाल खरेदी पावती / पट्टी</p>
                        </div>
                        <div className="w-[60px] shrink-0 mr-2"></div>
                      </div>

                      <div className="flex justify-between font-bold text-[11px] mb-2 px-1">
                        <span>पावती क्र. (Receipt No): PUR-{Math.floor(1000 + Math.random() * 9000)}</span>
                        <span>दिनांक (Date): {new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-3 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {farmers.find(f => f.id === selectedFarmerId)?.name || "---"}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {commodity || "---"}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {gWeight.toFixed(2)} {unit}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {uPrice} / {unit}</p>
                        </div>
                      </div>

                      <table className="w-full border-collapse border-2 border-black text-xs font-bold mb-3">
                        <thead>
                          <tr className="border-b-2 border-black bg-slate-200">
                            <th className="border-r-2 border-black p-1.5 text-left">तपशील (Particulars)</th>
                            <th className="p-1.5 text-right w-1/3">रक्कम (Amount)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b-2 border-black bg-green-50">
                            <td className="border-r-2 border-black p-1.5 text-base">एकूण रक्कम (Gross Amount)</td>
                            <td className="p-1.5 text-right text-base">₹ {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(hamaliDeduction > 0 || commissionDeduction > 0) && (
                            <tr>
                              <td className="border-r-2 border-black p-1 border-b border-black bg-slate-100 text-center" colSpan={2}>
                                कपाती (Deductions)
                              </td>
                            </tr>
                          )}

                          {hamaliDeduction > 0 && (
                            <tr className="border-b border-gray-400 border-dashed">
                              <td className="border-r-2 border-black p-1.5 pl-4">हमाली (Hamali)</td>
                              <td className="p-1.5 text-right text-red-700">- ₹ {hamaliDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {commissionDeduction > 0 && (
                            <tr className="border-b-2 border-black">
                              <td className="border-r-2 border-black p-1.5 pl-4">तोलाई (Tolai )</td>
                              <td className="p-1.5 text-right text-red-700">- ₹ {commissionDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {appliedDeduction > 0 && (
                            <tr className="border-b-2 border-black bg-orange-50">
                              <td className="border-r-2 border-black p-1.5 pl-4 text-orange-800">उचल कपात (Advance Deducted)</td>
                              <td className="p-1.5 text-right text-orange-800">- ₹ {appliedDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="border-b-2 border-black bg-blue-50 text-sm">
                            <td className="border-r-2 border-black p-2 font-black text-right text-blue-900">निव्वळ देय रक्कम (Net Payable):</td>
                            <td className="p-2 text-right font-black text-blue-900">₹ {netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(Number(amountPaid) > 0) && (
                            <>
                              <tr className="border-b border-gray-400 border-dashed bg-green-50">
                                <td className="border-r-2 border-black p-1.5 font-bold text-right text-green-800">दिलेली रक्कम (Paid Now):</td>
                                <td className="p-1.5 text-right font-bold text-green-800">₹ {(Number(amountPaid) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              </tr>
                              <tr className="bg-rose-50">
                                <td className="border-r-2 border-black p-1.5 font-bold text-right text-rose-800">उर्वरित रक्कम (Remaining):</td>
                                <td className="p-1.5 text-right font-bold text-rose-800">₹ {(netPayable - (Number(amountPaid) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              </tr>
                            </>
                          )}
                        </tbody>
                      </table>

                      <div className="mt-auto flex justify-between text-[11px] font-bold pt-6 shrink-0 px-2">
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

      {/* Quick Add Farmer Modal */}
      <Modal isOpen={showAddFarmerModal} onClose={() => setShowAddFarmerModal(false)} title="Quick Add Farmer" maxWidth="max-w-md">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Full Name</label>
            <input
              type="text"
              value={newFarmer.name}
              onChange={(e) => setNewFarmer({ ...newFarmer, name: e.target.value })}
              placeholder="e.g. Tukaram Gaikwad"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Village / City</label>
            <input
              type="text"
              value={newFarmer.village}
              onChange={(e) => setNewFarmer({ ...newFarmer, village: e.target.value })}
              placeholder="e.g. Nashik"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Phone Number</label>
            <input
              type="text"
              value={newFarmer.phone}
              onChange={(e) => setNewFarmer({ ...newFarmer, phone: e.target.value })}
              placeholder="e.g. 9876543210"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500"
            />
          </div>
          <div className="pt-4 flex justify-end gap-3">
            <button onClick={() => setShowAddFarmerModal(false)} className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
              Cancel
            </button>
            <button
              onClick={() => {
                addFarmer(newFarmer);
                setNewFarmer({ name: "", village: "", phone: "", balance: 0 });
                setShowAddFarmerModal(false);
                setSelectedFarmerId((farmers.length + 1).toString());
              }}
              className="px-6 py-2.5 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5"
            >
              Save Farmer
            </button>
          </div>
        </div>
      </Modal>
    </Modal>
  );
}
