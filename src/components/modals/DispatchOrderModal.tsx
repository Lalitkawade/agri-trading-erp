"use client";

import { useState } from "react";
import Modal from "../Modal";
import { useStore } from "@/store/StoreContext";
import DispatchChallanLayout from "../DispatchChallanLayout";
import { useEffect } from "react";

interface DispatchOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement: any;
  availableQty: number;
}

export default function DispatchOrderModal({ isOpen, onClose, requirement, availableQty }: DispatchOrderModalProps) {
  const { addAgentDispatch, agents, purchases, commodities } = useStore();
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [quantity, setQuantity] = useState<number | "">("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [driverName, setDriverName] = useState("");
  const [freightCost, setFreightCost] = useState<number | "">("");
  const [wasteKg, setWasteKg] = useState<number | "">("");
  const [extraCharges, setExtraCharges] = useState<{name: string, amount: number}[]>([]);
  const [agentCommission, setAgentCommission] = useState<number | "">("");
  const [agentCommissionPercent, setAgentCommissionPercent] = useState<number | "">("");
  const [bags, setBags] = useState<number | "">("");
  const [brokerName, setBrokerName] = useState("");
  const [vehicleOwner, setVehicleOwner] = useState("");
  const [transportName, setTransportName] = useState("");
  const [driverMobile, setDriverMobile] = useState("");
  const [licenseNo, setLicenseNo] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [shouldPrint, setShouldPrint] = useState(true);

  const commData = requirement ? commodities.find((c: any) => c.name === requirement.commodity) : null;
  const reqUnit = (requirement?.unit && requirement.unit !== 'Qtl' && requirement.unit !== 'Quintal') 
    ? requirement.unit 
    : (commData?.unit && commData.unit !== 'Qtl' && commData.unit !== 'Quintal' ? commData.unit : 'Kg');

  const normalizeWeight = (weight: number, fromUnit: string, toUnit: string) => {
    if (!weight) return 0;
    if (fromUnit === toUnit) return weight;
    let weightInKg = weight;
    if (fromUnit === 'Qtl' || fromUnit === 'Quintal') weightInKg = weight * 100;
    if (fromUnit === 'Tonn' || fromUnit === 'Ton') weightInKg = weight * 1000;
  
    if (toUnit === 'Qtl' || toUnit === 'Quintal') return weightInKg / 100;
    if (toUnit === 'Tonn' || toUnit === 'Ton') return weightInKg / 1000;
    return weightInKg;
  };

  const reqPurchases = requirement ? purchases.filter((p: any) => p.agent_requirement_id === requirement.id) : [];
  const totalProcuredQty = reqPurchases.reduce((sum: number, p: any) => {
    let wasteInUnit = normalizeWeight(Number(p.expected_waste) || 0, 'Kg', reqUnit);
    let grossInUnit = normalizeWeight(Number(p.gross_weight) || 0, p.unit || 'Kg', reqUnit);
    return sum + grossInUnit - wasteInUnit;
  }, 0);
  const totalCost = reqPurchases.reduce((sum: number, p: any) => sum + (Number(p.net_purchase_amount) || Number(p.total_amount) || 0), 0);
  const avgPurchaseRate = totalProcuredQty > 0 ? (totalCost / totalProcuredQty).toFixed(2) : "0.00";

  const dispatchValue = (Number(quantity) || 0) * (Number(avgPurchaseRate) || 0);

  const handleCommissionPercentChange = (val: number | "") => {
    setAgentCommissionPercent(val);
    if (val !== "") {
      setAgentCommission(Number(((dispatchValue * Number(val)) / 100).toFixed(2)));
    } else {
      setAgentCommission("");
    }
  };

  const handleCommissionAmountChange = (val: number | "") => {
    setAgentCommission(val);
    if (val !== "" && dispatchValue > 0) {
      setAgentCommissionPercent(Number(((Number(val) / dispatchValue) * 100).toFixed(2)));
    } else {
      setAgentCommissionPercent("");
    }
  };

  useEffect(() => {
    if (agentCommissionPercent !== "") {
      setAgentCommission(Number(((dispatchValue * Number(agentCommissionPercent)) / 100).toFixed(2)));
    }
  }, [dispatchValue]);

  if (!isOpen || !requirement) return null;

  const maxDispatchable = availableQty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quantity || Number(quantity) <= 0) {
      alert("Please enter a valid quantity.");
      return;
    }
    
    if (Number(quantity) > maxDispatchable) {
      alert(`You can only dispatch up to the procured quantity (${maxDispatchable} ${reqUnit}).`);
      return;
    }

    setIsSubmitting(true);
    
    await addAgentDispatch({
      agent_requirement_id: requirement.id,
      date,
      quantity: Number(quantity),
      rate: Number(avgPurchaseRate) || 0,
      vehicle_no: vehicleNo,
      driver_name: driverName,
      freight_cost: Number(freightCost) || 0,
      waste_kg: Number(wasteKg) || 0,
      extra_charges: extraCharges,
      bags: Number(bags) || 0,
      broker_name: brokerName,
      vehicle_owner: vehicleOwner,
      transport_name: transportName,
      driver_mobile: driverMobile,
      license_no: licenseNo,
      agent_commission: Number(agentCommission) || 0,
      total_amount: dispatchValue + (Number(agentCommission) || 0) + extraCharges.reduce((acc, curr) => acc + curr.amount, 0)
    });

    if (shouldPrint) {
      setShowBill(true);
    } else {
      resetForm();
      onClose();
    }
  };

  const resetForm = () => {
    setDate(new Date().toISOString().split('T')[0]);
    setQuantity("");
    setVehicleNo("");
    setDriverName("");
    setFreightCost("");
    setWasteKg("");
    setExtraCharges([]);
    setAgentCommission("");
    setAgentCommissionPercent("");
    setBags("");
    setBrokerName("");
    setVehicleOwner("");
    setTransportName("");
    setDriverMobile("");
    setLicenseNo("");
  };

  const agent = agents.find(a => a.id === requirement.agent_id);
  const agentName = agent?.name || "Unknown Agent";

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={showBill ? "Dispatch Challan" : "Dispatch Order"} maxWidth={showBill ? "max-w-5xl" : "max-w-xl"}>
      {showBill ? (
        <div className="flex flex-col bg-slate-100 min-h-[500px]">
          {/* Print Controls */}
          <div className="flex justify-between items-center p-4 bg-white border-b border-slate-200 print:hidden shrink-0">
            <p className="text-sm text-slate-600 font-medium flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-green-600"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
              Dispatch Successfully Recorded!
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => window.print()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-5 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                Print Challan
              </button>
              <button 
                onClick={() => {
                  resetForm();
                  setShowBill(false);
                  onClose();
                }}
                className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-2 px-5 rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>

          {/* Bill View */}
          <div className="flex-1 overflow-auto p-4 flex justify-center bg-slate-50 print:p-0 print:bg-white" id="bill-content">
            <div className="w-[210mm] min-h-[297mm] bg-white print:shadow-none shadow-sm flex flex-col gap-6 pt-4" style={{ fontFamily: "sans-serif" }}>
              
              <DispatchChallanLayout
                agentName={agentName}
                agentLocation={agent?.location || ""}
                agentPhone={agent?.phone || ""}
                invoiceNo={`DC-${Math.floor(1000 + Math.random() * 9000)}`}
                date={date}
                vehicleNo={vehicleNo}
                driverName={driverName}
                commodity={requirement.commodity}
                quantity={quantity}
                rate={Number(avgPurchaseRate) || 0}
                unit={reqUnit}
                freightCost={Number(freightCost) || 0}
                extraCharges={extraCharges}
                bags={bags}
                brokerName={brokerName}
                vehicleOwner={vehicleOwner}
                transportName={transportName}
                driverMobile={driverMobile}
                licenseNo={licenseNo}
                agentCommission={Number(agentCommission) || 0}
              />
            </div>
          </div>
          <style dangerouslySetInnerHTML={{__html: `
            @media print {
              body * { visibility: hidden; }
              #bill-content, #bill-content * { visibility: visible; }
              #bill-content { position: absolute; left: 0; top: 0; width: 100%; height: 100%; margin: 0; padding: 0; display: flex; justify-content: center; }
              .print\\:hidden { display: none !important; }
              .print\\:p-0 { padding: 0 !important; }
              .print\\:bg-white { background-color: white !important; }
              .print\\:shadow-none { box-shadow: none !important; }
              @page { size: A4; margin: 0; }
            }
          `}} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-6">
          <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <p className="text-sm text-slate-700 font-semibold mb-1">Order Details</p>
            <div className="flex justify-between items-center text-xs text-slate-600">
              <span>Agent: <strong>{agentName}</strong></span>
              <span>Item: <strong>{requirement.commodity}</strong></span>
            </div>
            <div className="flex justify-between items-center text-xs text-slate-600 mt-2">
              <span>Available Stock: <strong>{availableQty} {reqUnit}</strong></span>
              <span>Max Dispatchable: <strong className="text-blue-600">{maxDispatchable} {reqUnit}</strong></span>
            </div>
            <div className="flex justify-between items-center text-xs text-slate-600 mt-2 pt-2 border-t border-slate-200">
              <span>Avg. Purchase Rate: <strong className="text-green-700">₹ {avgPurchaseRate}</strong> /{reqUnit}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dispatch Date</label>
              <input 
                type="date" 
                required
                value={date} 
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity ({reqUnit})</label>
              <input 
                type="number" 
                required
                value={quantity} 
                onChange={(e) => setQuantity(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="e.g. 50"
                max={maxDispatchable}
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Waste (Kg)</label>
              <input 
                type="number" 
                value={wasteKg} 
                onChange={(e) => setWasteKg(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="e.g. 15.5"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-sm placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Bags</label>
              <input 
                type="number" 
                value={bags} 
                onChange={(e) => setBags(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="e.g. 300"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Broker Name</label>
              <input 
                type="text" 
                value={brokerName} 
                onChange={(e) => setBrokerName(e.target.value)}
                placeholder="e.g. Ganesh"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Transport Name</label>
              <input 
                type="text" 
                value={transportName} 
                onChange={(e) => setTransportName(e.target.value)}
                placeholder="e.g. VRL Logistics"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Owner</label>
              <input 
                type="text" 
                value={vehicleOwner} 
                onChange={(e) => setVehicleOwner(e.target.value)}
                placeholder="e.g. Suresh"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle No.</label>
              <input 
                type="text" 
                value={vehicleNo} 
                onChange={(e) => setVehicleNo(e.target.value)}
                placeholder="e.g. MH 12 AB 1234"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm uppercase placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Driver Name</label>
              <input 
                type="text" 
                value={driverName} 
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="e.g. Ramesh"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Driver Mobile</label>
              <input 
                type="text" 
                value={driverMobile} 
                onChange={(e) => setDriverMobile(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">License No.</label>
              <input 
                type="text" 
                value={licenseNo} 
                onChange={(e) => setLicenseNo(e.target.value)}
                placeholder="e.g. MH12201100"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="mb-4 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-xs font-semibold text-slate-700">Extra Charges</label>
              <button 
                type="button" 
                onClick={() => setExtraCharges([...extraCharges, { name: "", amount: 0 }])}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                + Add Charge
              </button>
            </div>
            {extraCharges.map((charge, idx) => (
              <div key={idx} className="flex gap-2 mb-2 items-start">
                <input 
                  type="text" 
                  value={charge.name}
                  onChange={(e) => {
                    const newCharges = [...extraCharges];
                    newCharges[idx].name = e.target.value;
                    setExtraCharges(newCharges);
                  }}
                  placeholder="e.g. Labour"
                  className="flex-1 bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
                />
                <input 
                  type="number" 
                  value={charge.amount || ""}
                  onChange={(e) => {
                    const newCharges = [...extraCharges];
                    newCharges[idx].amount = Number(e.target.value);
                    setExtraCharges(newCharges);
                  }}
                  placeholder="₹ 0.00"
                  className="w-1/3 bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
                />
                <button 
                  type="button"
                  onClick={() => setExtraCharges(extraCharges.filter((_, i) => i !== idx))}
                  className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
              </div>
            ))}
            {extraCharges.length === 0 && (
              <p className="text-xs text-slate-500 italic">No extra charges added.</p>
            )}
          </div>

          <div className="mb-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-bold text-blue-900 mb-3">Agent Commission & Billing</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-blue-800 mb-1">Commission (%)</label>
                <div className="relative">
                  <input
                    type="number"
                    value={agentCommissionPercent}
                    onChange={(e) => handleCommissionPercentChange(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="0"
                    className="w-full bg-white text-slate-900 border border-blue-200 rounded-lg px-3 py-2 pr-7 text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                  <span className="absolute right-3 top-2 text-slate-400 font-bold">%</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-blue-800 mb-1">Commission (₹)</label>
                <input
                  type="number"
                  value={agentCommission}
                  onChange={(e) => handleCommissionAmountChange(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full bg-white text-slate-900 border border-blue-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>
            
            <div className="mt-4 pt-3 border-t border-blue-200 flex justify-between items-center text-sm">
              <span className="font-semibold text-blue-800">Total Billed to Agent:</span>
              <span className="font-bold text-lg text-blue-900">
                ₹ {(dispatchValue + (Number(agentCommission) || 0) + extraCharges.reduce((acc, curr) => acc + curr.amount, 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="mb-6 flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Freight Cost (₹) - To Pay</label>
              <input 
                type="number" 
                value={freightCost} 
                onChange={(e) => setFreightCost(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="0.00"
                className="w-full bg-white text-slate-900 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm placeholder:text-slate-400"
              />
            </div>
            <div className="flex items-center gap-2 mb-2">
              <input 
                type="checkbox" 
                id="printChallan" 
                checked={shouldPrint} 
                onChange={(e) => setShouldPrint(e.target.checked)} 
                className="w-4 h-4 text-blue-600 rounded border-gray-300"
              />
              <label htmlFor="printChallan" className="text-xs font-semibold text-slate-700 cursor-pointer">
                Print Challan on Save
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button 
              type="button" 
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm font-semibold transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold shadow-sm transition-colors flex items-center gap-2 disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  Saving...
                </>
              ) : "Dispatch Now"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
