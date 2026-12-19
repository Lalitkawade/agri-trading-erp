"use client";

import { useState, useEffect } from "react";
import { useStore } from "@/store/StoreContext";
import Modal from "../Modal";
import CustomDropdown from "../CustomDropdown";
import { supabase } from "@/utils/supabase/client";

const normalizeWeight = (weight: number, fromUnit: string, toUnit: string) => {
  if (fromUnit === toUnit) return weight;
  let weightInKg = weight;
  if (fromUnit === 'Qtl') weightInKg = weight * 100;
  if (fromUnit === 'Tonn') weightInKg = weight * 1000;

  if (toUnit === 'Qtl') return weightInKg / 100;
  if (toUnit === 'Tonn') return weightInKg / 1000;
  return weightInKg;
};

interface NewPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NewPurchaseModal({ isOpen, onClose }: NewPurchaseModalProps) {
  const { farmers, addFarmer, commodities, addTransaction, updateFarmerBalance, updateAgentBalance, addPurchase, agentRequirements, agents, purchases } = useStore();
  const [grossWeight, setGrossWeight] = useState<number | "">("");
  const [unitPrice, setUnitPrice] = useState<number | "">("");
  const [unit, setUnit] = useState("Kg");

  const [commodity, setCommodity] = useState<string>("");
  const [agentRequirementId, setAgentRequirementId] = useState<string>("");
  const [showBill, setShowBill] = useState(false);
  const [showAddFarmerModal, setShowAddFarmerModal] = useState(false);

  // Quick Add State
  const [newFarmer, setNewFarmer] = useState({ name: "", village: "", phone: "", balance: 0 });
  const [selectedFarmerId, setSelectedFarmerId] = useState("");

  const [amountPaid, setAmountPaid] = useState<number | "">("");

  const resetForm = () => {
    setSelectedFarmerId("");
    setGrossWeight("");
    setUnitPrice("");
    setUnit("Kg");

    setCommodity("");
    setAgentRequirementId("");
    setAmountPaid("");
  };

  // Calculations
  const gWeight = Number(grossWeight) || 0;
  const wPercent = 0;
  const uPrice = Number(unitPrice) || 0;

  const expectedWasteWeight = gWeight * (wPercent / 100);
  const totalAmount = gWeight * uPrice; // Waste is not deducted from purchase payment

  const hamaliDeduction = (gWeight * 0.07);
  const commissionDeduction = (gWeight * 0.03);
  const totalDeductions = hamaliDeduction + commissionDeduction;
  const amountAfterCharges = totalAmount - totalDeductions;

  const selectedFarmer = farmers.find(f => f.id === selectedFarmerId);
  const advanceDeduction = selectedFarmer && selectedFarmer.balance < 0 ? Math.abs(selectedFarmer.balance) : 0;
  const appliedDeduction = Math.min(amountAfterCharges, advanceDeduction);
  const netPayable = amountAfterCharges - appliedDeduction;

  // Nested handlers
  const handleConfirmPurchase = async (shouldPrint: boolean = false) => {
    if (!selectedFarmerId || grossWeight === "" || Number(grossWeight) <= 0 || unitPrice === "" || Number(unitPrice) <= 0 || !commodity || !agentRequirementId) {
      alert("Please fill out Farmer, Commodity, Agent Requirement, Gross Weight (>0), and Unit Price (>0).");
      return;
    }
    if (selectedFarmer) {
      const actualAmountPaid = Number(amountPaid) || 0;
      const finalNet = netPayable - actualAmountPaid;
      
      const purchaseRecord = {
        receipt_no: `PUR-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toISOString().split('T')[0],
        farmer_id: selectedFarmer.id,
        agent_requirement_id: agentRequirementId,
        commodity: commodity,

        gross_weight: gWeight,
        unit: unit,
        waste_percent: wPercent,
        expected_waste: expectedWasteWeight,
        unit_price: uPrice,
        total_amount: totalAmount,
        net_payable: finalNet,
        hamali: hamaliDeduction,
        tolai: commissionDeduction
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
        amount: `₹ ${amountAfterCharges.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        date: new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' }),
        status: "Completed"
      });

      // Update farmer's ledger balance
      updateFarmerBalance(selectedFarmer.id, amountAfterCharges - actualAmountPaid);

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
    <Modal isOpen={isOpen} onClose={onClose} title="New Purchase Entry" maxWidth="max-w-4xl">
      <div className="p-4 bg-white space-y-4 -m-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Section 1: Farmer & Location */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex justify-between items-center h-8 mb-3">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                Farmer & Location
              </h2>
              <button
                type="button"
                onClick={() => setShowAddFarmerModal(true)}
                className="text-blue-600 hover:text-blue-700 text-xs font-bold flex items-center gap-1 bg-white border border-blue-200 px-2.5 py-1 rounded-md transition-colors h-7 shrink-0"
              >
                + Quick Add
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Select Farmer</label>
              <CustomDropdown
                value={selectedFarmerId}
                onChange={setSelectedFarmerId}
                searchable={true}
                searchPlaceholder="Search farmer or village..."
                placeholder="-- Choose a Farmer --"
                options={[
                  { value: "", label: "-- Choose a Farmer --" },
                  ...farmers.map(f => ({ 
                    value: f.id, 
                    label: f.name,
                    sublabel: f.village ? `Village: ${f.village}${f.phone ? ` • 📞 ${f.phone}` : ''}` : undefined
                  }))
                ]}
              />
            </div>
          </div>

          {/* Section 2: Commodity & Agent Link */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex justify-between items-center h-8 mb-3">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                Item & Requirement
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Commodity</label>
                <CustomDropdown
                  value={commodity}
                  onChange={setCommodity}
                  placeholder="-- Select --"
                  options={[
                    { value: "", label: "-- Select --" },
                    ...commodities.map(c => ({ value: c.name, label: c.name }))
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  Link to Requirement <span className="text-red-500">*</span>
                </label>
                <CustomDropdown
                  value={agentRequirementId}
                  onChange={(val) => {
                    setAgentRequirementId(val);
                    const req = agentRequirements.find((r: any) => r.id === val);
                    if (req) setCommodity(req.commodity);
                  }}
                  searchable={true}
                  searchPlaceholder="Search by Agent name or commodity..."
                  placeholder="-- Select Agent / Requirement --"
                  options={[
                    { value: "", label: "-- No Requirement --" },
                    ...agentRequirements.filter((req: any) => req.status !== 'Completed').map((req: any) => {
                      const agent = agents.find((a: any) => a.id === req.agent_id);
                      const commData = commodities.find((c: any) => c.name === req.commodity);
                      const reqUnit = (req.unit && req.unit !== 'Qtl' && req.unit !== 'Quintal') ? req.unit : (commData?.unit && commData.unit !== 'Qtl' && commData.unit !== 'Quintal' ? commData.unit : 'Kg');
                      const allPurchases = purchases || [];
                      const procuredQty = allPurchases.filter((p: any) => p.agent_requirement_id === req.id).reduce((sum: number, p: any) => sum + normalizeWeight(p.gross_weight, p.unit || 'Kg', reqUnit), 0);
                      const remaining = Math.max(0, req.required_quantity - procuredQty);
                      const agentName = agent?.name || 'Unknown Agent';
                      const locationStr = agent?.location ? ` (${agent.location})` : '';
                      return {
                        value: req.id,
                        label: `${agentName}${locationStr} — ${req.commodity}`,
                        sublabel: `Need: ${remaining.toLocaleString()} ${reqUnit} • Target: ${Number(req.required_quantity).toLocaleString()} ${reqUnit}${agent?.phone ? ` • 📞 ${agent.phone}` : ''}`
                      };
                    })
                  ]}
                />
              </div>
            </div>
            {agentRequirementId && (() => {
              const req = agentRequirements.find((r: any) => r.id === agentRequirementId);
              if (!req) return null;
              const commData = req ? commodities.find((c: any) => c.name === req.commodity) : null;
              const reqUnit = req ? ((req.unit && req.unit !== 'Qtl' && req.unit !== 'Quintal') ? req.unit : (commData?.unit && commData.unit !== 'Qtl' && commData.unit !== 'Quintal' ? commData.unit : 'Kg')) : 'Kg';
              const allPurchases = purchases || [];
              const procuredQty = allPurchases.filter((p: any) => p.agent_requirement_id === agentRequirementId).reduce((sum: number, p: any) => sum + normalizeWeight(p.gross_weight, p.unit || 'Kg', reqUnit), 0);
              const remaining = Math.max(0, req.required_quantity - procuredQty);
              const willProcure = normalizeWeight(Number(grossWeight) || 0, unit, reqUnit);
              const newRemaining = Math.max(0, remaining - willProcure);
              return (
                <div className="mt-3 bg-white border border-slate-200 rounded-lg p-2 flex flex-col gap-1.5 shadow-sm">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-600 font-medium">Order Target: {req.required_quantity} {reqUnit}</span>
                    <span className="text-blue-600 font-bold">Pending: {remaining.toFixed(2)} {reqUnit}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 mt-1 overflow-hidden flex">
                    <div className="bg-blue-600 h-2" style={{ width: `${Math.min(100, (procuredQty / req.required_quantity) * 100)}%` }}></div>
                    <div className="bg-blue-300 h-2 opacity-50" style={{ width: `${Math.min(100, (willProcure / req.required_quantity) * 100)}%` }}></div>
                  </div>
                  {willProcure > 0 && (
                    <div className="flex justify-end text-[10px] text-slate-500 mt-0.5">
                      After this purchase: {newRemaining.toFixed(2)} {reqUnit} remaining
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Section 3: Weights & Pricing */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <div className="flex justify-between items-center h-8 mb-3">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              Purchase Details & Charges
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                Gross Weight <span className="text-red-500">*</span>
              </label>
              <div className="flex shadow-sm rounded-lg border border-slate-200 bg-white">
                <input
                  type="number"
                  value={grossWeight}
                  onChange={(e) => setGrossWeight(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0"
                  className="w-full bg-transparent text-slate-900 rounded-l-lg px-3 py-2 text-sm outline-none"
                />
                <div className="w-16 border-l border-slate-200 shrink-0 bg-slate-50 flex items-center justify-center font-semibold text-slate-700 rounded-r-lg">
                  Kg
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Price (₹ / {unit})</label>
              <input
                type="number"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="0.00"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-200">
            <label className="block text-xs font-semibold text-slate-700 mb-2">Payment Options</label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setAmountPaid(netPayable)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors ${Number(amountPaid) === netPayable && netPayable > 0 ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
              >
                Pay Complete Amount
              </button>
              <button
                type="button"
                onClick={() => setAmountPaid(0)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors ${amountPaid === 0 || amountPaid === "" ? 'bg-amber-50 border-amber-500 text-amber-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
              >
                Keep Pending
              </button>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-slate-500 font-medium text-sm">₹</span>
                <input
                  type="number"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="Custom Amount"
                  className={`pl-8 pr-3 py-2 w-40 rounded-lg text-sm font-semibold border outline-none transition-colors ${
                    amountPaid !== "" && amountPaid !== 0 && Number(amountPaid) !== netPayable 
                      ? 'bg-blue-50 border-blue-500 text-blue-700' 
                      : 'bg-white border-slate-200 text-slate-700 focus:border-blue-500'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Totals & Submission */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-slate-900 rounded-xl p-3 text-white gap-3">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 w-full md:w-auto">
            <div>
              <span className="block text-[10px] font-bold text-slate-400 mb-0.5">Gross Total</span>
              <span className="text-lg font-black">
                ₹ {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            {(hamaliDeduction > 0 || commissionDeduction > 0 || appliedDeduction > 0) && (
              <div className="border-t sm:border-t-0 sm:border-l border-slate-700 pt-2 sm:pt-0 sm:pl-6">
                <span className="block text-[10px] font-bold text-slate-400 mb-0.5">Deductions</span>
                <div className="flex flex-col gap-0.5">
                  {(hamaliDeduction > 0 || commissionDeduction > 0) && (
                    <span className="text-xs font-semibold text-rose-400">
                      Fees: - ₹ {(hamaliDeduction + commissionDeduction).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  )}
                  {appliedDeduction > 0 && (
                    <span className="text-xs font-semibold text-orange-400">
                      Advance: - ₹ {appliedDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
              </div>
            )}
            <div className="border-t sm:border-t-0 sm:border-l border-slate-700 pt-2 sm:pt-0 sm:pl-6">
              <span className="block text-[10px] font-bold text-slate-400 mb-0.5">Total Payable</span>
              <span className="text-xl font-black text-emerald-400">
                ₹ {netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            {Number(amountPaid) > 0 && (
              <div className="border-t sm:border-t-0 sm:border-l border-slate-700 pt-2 sm:pt-0 sm:pl-6">
                <span className="block text-[10px] font-bold text-slate-400 mb-0.5">Remaining Balance</span>
                <span className="text-xl font-black text-amber-400">
                  ₹ {(netPayable - (Number(amountPaid) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>
          
          <div className="flex gap-2 w-full md:w-auto mt-2 md:mt-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-sm font-bold transition-colors w-full md:w-auto"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleConfirmPurchase(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold shadow-md transition-colors w-full md:w-auto flex items-center justify-center gap-1.5"
            >
              Save & Print
            </button>
          </div>
        </div>
      </div>

      {/* Farmer Bill Preview Modal */}
      {showBill && (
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
                  <button onClick={() => { setShowBill(false); resetForm(); onClose(); }} className="bg-gray-700 hover:bg-gray-600 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors">
                    Close
                  </button>
                </div>
              </div>

              {/* Document */}
              <div className="w-full flex bg-gray-300 p-4 sm:p-8 rounded-b-xl print:bg-white print:p-0 print:rounded-none overflow-x-auto print:overflow-visible print:justify-center print:items-center print:min-h-[296mm]">
                <div className="flex flex-col gap-4 print:gap-[3mm] w-fit shrink-0 items-center justify-center mx-auto">

                  {/* Original Copy */}
                  <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[140mm] print:h-[138mm] relative text-black flex flex-col">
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
                          <p className="text-[10px] font-bold">मो. (Mob): 9359533840</p>
                        </div>
                        <div className="w-[45px] shrink-0 mr-2"></div>
                      </div>

                      <div className="flex justify-between font-bold text-[11px] mb-2 px-1">
                        <span>पावती क्र. (Receipt No): PUR-{Math.floor(1000 + Math.random() * 9000)}</span>
                        <span>दिनांक (Date): {new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-2 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {farmers.find(f => f.id === selectedFarmerId)?.name || "---"}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {commodity || "---"}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {gWeight.toFixed(2)} {unit}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {uPrice} / {unit}</p>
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
                            <td className="p-1 text-right text-[12px]">₹ {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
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
                              <td className="border-r-2 border-black p-1 pl-4">हमाली (Hamali)</td>
                              <td className="p-1 text-right text-red-700">- ₹ {hamaliDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {commissionDeduction > 0 && (
                            <tr className="border-b-2 border-black">
                              <td className="border-r-2 border-black p-1 pl-4">तोलाई (Tolai )</td>
                              <td className="p-1 text-right text-red-700">- ₹ {commissionDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {(hamaliDeduction > 0 || commissionDeduction > 0) && (
                            <tr className="border-b-2 border-black bg-slate-50 text-[11px]">
                              <td className="border-r-2 border-black p-1 font-bold text-right text-slate-800">एकूण खर्च (Total Expenses):</td>
                              <td className="p-1 text-right font-bold text-red-700">- ₹ {(hamaliDeduction + commissionDeduction).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {appliedDeduction > 0 && (
                            <tr className="border-b-2 border-black bg-orange-50">
                              <td className="border-r-2 border-black p-1 pl-4 text-orange-800">उचल कपात (Advance Deducted)</td>
                              <td className="p-1 text-right text-orange-800">- ₹ {appliedDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="border-b-2 border-black bg-blue-50 text-[12px]">
                            <td className="border-r-2 border-black p-1.5 font-black text-right text-blue-900">निव्वळ देय रक्कम (Net Payable):</td>
                            <td className="p-1.5 text-right font-black text-blue-900">₹ {netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(Number(amountPaid) > 0) && (
                            <>
                              <tr className="border-b border-gray-400 border-dashed bg-green-50">
                                <td className="border-r-2 border-black p-1 font-bold text-right text-green-800">दिलेली रक्कम (Paid Now):</td>
                                <td className="p-1 text-right font-bold text-green-800">₹ {(Number(amountPaid) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              </tr>
                              <tr className="bg-rose-50">
                                <td className="border-r-2 border-black p-1 font-bold text-right text-rose-800">उर्वरित रक्कम (Remaining):</td>
                                <td className="p-1 text-right font-bold text-rose-800">₹ {(netPayable - (Number(amountPaid) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              </tr>
                            </>
                          )}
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
                  <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[140mm] print:h-[138mm] relative text-black flex flex-col font-sans">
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
                          <p className="text-[10px] font-bold">मो. (Mob): 9359533840</p>
                        </div>
                        <div className="w-[45px] shrink-0 mr-2"></div>
                      </div>

                      <div className="flex justify-between font-bold text-[11px] mb-2 px-1">
                        <span>पावती क्र. (Receipt No): PUR-{Math.floor(1000 + Math.random() * 9000)}</span>
                        <span>दिनांक (Date): {new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-2 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {farmers.find(f => f.id === selectedFarmerId)?.name || "---"}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {commodity || "---"}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {gWeight.toFixed(2)} {unit}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {uPrice} / {unit}</p>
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
                            <td className="p-1 text-right text-[12px]">₹ {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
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
                              <td className="border-r-2 border-black p-1 pl-4">हमाली (Hamali)</td>
                              <td className="p-1 text-right text-red-700">- ₹ {hamaliDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {commissionDeduction > 0 && (
                            <tr className="border-b-2 border-black">
                              <td className="border-r-2 border-black p-1 pl-4">तोलाई (Tolai )</td>
                              <td className="p-1 text-right text-red-700">- ₹ {commissionDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {(hamaliDeduction > 0 || commissionDeduction > 0) && (
                            <tr className="border-b-2 border-black bg-slate-50 text-[11px]">
                              <td className="border-r-2 border-black p-1 font-bold text-right text-slate-800">एकूण खर्च (Total Expenses):</td>
                              <td className="p-1 text-right font-bold text-red-700">- ₹ {(hamaliDeduction + commissionDeduction).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {appliedDeduction > 0 && (
                            <tr className="border-b-2 border-black bg-orange-50">
                              <td className="border-r-2 border-black p-1 pl-4 text-orange-800">उचल कपात (Advance Deducted)</td>
                              <td className="p-1 text-right text-orange-800">- ₹ {appliedDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="border-b-2 border-black bg-blue-50 text-[12px]">
                            <td className="border-r-2 border-black p-1.5 font-black text-right text-blue-900">निव्वळ देय रक्कम (Net Payable):</td>
                            <td className="p-1.5 text-right font-black text-blue-900">₹ {netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(Number(amountPaid) > 0) && (
                            <>
                              <tr className="border-b border-gray-400 border-dashed bg-green-50">
                                <td className="border-r-2 border-black p-1 font-bold text-right text-green-800">दिलेली रक्कम (Paid Now):</td>
                                <td className="p-1 text-right font-bold text-green-800">₹ {(Number(amountPaid) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              </tr>
                              <tr className="bg-rose-50">
                                <td className="border-r-2 border-black p-1 font-bold text-right text-rose-800">उर्वरित रक्कम (Remaining):</td>
                                <td className="p-1 text-right font-bold text-rose-800">₹ {(netPayable - (Number(amountPaid) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              </tr>
                            </>
                          )}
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
