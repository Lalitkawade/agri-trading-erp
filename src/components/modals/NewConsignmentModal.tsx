"use client";

import { useState, useEffect } from "react";
import Modal from "../Modal";
import { useStore } from "@/store/StoreContext";
import { supabase } from "@/utils/supabase/client";
import AddAgentModal from "./AddAgentModal";

interface NewConsignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NewConsignmentModal({ isOpen, onClose }: NewConsignmentModalProps) {
  const { agents, commodities, warehouses, addExpense, addTransaction, addConsignment } = useStore();
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [selectedCommodity, setSelectedCommodity] = useState("");
  const [selectedGodown, setSelectedGodown] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");
  const [unit, setUnit] = useState("Qtl");
  const [freightCost, setFreightCost] = useState<number | "">("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [transporter, setTransporter] = useState("");
  const [showDispatchPreview, setShowDispatchPreview] = useState(false);
  const [isAddAgentModalOpen, setIsAddAgentModalOpen] = useState(false);
  const [availableStock, setAvailableStock] = useState<number | null>(null);

  const convertToBase = (value: number, u?: string) => {
    if (u === "Quintal" || u === "Qtl") return value * 100;
    if (u === "Tonn") return value * 1000;
    return value;
  };

  useEffect(() => {
    async function fetchStock() {
      if (!selectedCommodity) {
        setAvailableStock(null);
        return;
      }
      const { data: purchases } = await supabase.from('purchases').select('gross_weight, expected_waste, unit').eq('commodity', selectedCommodity);
      const { data: sales } = await supabase.from('sales').select('quantity, unit').eq('commodity', selectedCommodity);
      const { data: consignments } = await supabase.from('consignments').select('quantity, unit').eq('commodity', selectedCommodity);

      const totalPurchased = (purchases || []).reduce((sum, p) => sum + convertToBase(Number(p.gross_weight) || 0, p.unit) - convertToBase(Number(p.expected_waste) || 0, p.unit), 0);
      const totalSold = (sales || []).reduce((sum, s) => sum + convertToBase(Number(s.quantity) || 0, s.unit), 0);
      const totalDispatched = (consignments || []).reduce((sum, c) => sum + convertToBase(Number(c.quantity) || 0, c.unit), 0);

      setAvailableStock(Number((totalPurchased - totalSold - totalDispatched).toFixed(2)));
    }
    fetchStock();
  }, [selectedCommodity]);

  const requestedQty = quantity !== "" ? convertToBase(Number(quantity), unit) : 0;
  const isExceedingStock = availableStock !== null && requestedQty > availableStock;

  const resetForm = () => {
    setSelectedAgentId("");
    setSelectedCommodity("");
    setSelectedGodown("");
    setQuantity("");
    setUnit("Qtl");
    setFreightCost("");
    setVehicleNo("");
    setTransporter("");
  };

  const selectedAgent = agents.find(a => a.id === selectedAgentId);

  const handleConfirmDispatch = async (shouldPrint: boolean = false) => {
    if (!selectedAgentId || !selectedCommodity || !quantity) {
      alert("Please fill out Agent, Commodity, and Quantity.");
      return;
    }
    
    if (isExceedingStock) {
      alert(`Insufficient stock! You only have ${availableStock} Kgs of ${selectedCommodity} available.`);
      return;
    }

    const consignmentRecord = {
      dispatch_no: `DISP-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date().toISOString().split('T')[0],
      agent_id: selectedAgentId,
      commodity: selectedCommodity,
      godown: selectedGodown || null,
      quantity: quantity,
      unit: unit,
      vehicle_no: vehicleNo,
      transporter: transporter,
      freight_cost: freightCost === "" ? null : freightCost,
      advance_paid: 0,
      status: 'In Transit'
    };

    const { data: insertedConsignment, error: consignmentError } = await supabase.from('consignments').insert([consignmentRecord]).select().single();
    if (consignmentError) {
      alert("Failed to save consignment to database: " + consignmentError.message);
      return;
    }

    addConsignment(insertedConsignment);

    addTransaction({
      type: "Consignment",
      entity: selectedAgent?.name || "Agent",
      entity_id: selectedAgentId,
      reference_id: insertedConsignment.id,
      amount: "---",
      date: new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' }),
      status: "Pending"
    });

    if (freightCost) {
      addExpense({
        category: "Freight",
        amount: Number(freightCost),
        description: `Freight for dispatch ${consignmentRecord.dispatch_no}`,
        date: new Date().toISOString().split('T')[0]
      });
    }

    alert("Dispatch Confirmed!");
      if (shouldPrint) {
        setShowDispatchPreview(true);
      } else {
        resetForm();
        onClose();
      }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Dispatch to Agent" maxWidth="max-w-5xl">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-50/50 -m-6 p-6">
        
        {/* Left Col: Entry Form */}
        <div className="lg:col-span-8 space-y-5">
          
          {/* Section 1: Agent & Location */}
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-500"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                Agent & Location
              </h2>
              <button
                type="button"
                onClick={() => setIsAddAgentModalOpen(true)}
                className="text-indigo-600 hover:text-indigo-700 text-xs font-bold flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-md transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                Quick Add
              </button>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Select Agent</label>
                <select 
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-indigo-500 outline-none"
                >
                  <option value="">-- Choose an Agent --</option>
                  {agents.map(a => (
                    <option key={a.id} value={a.id}>{a.name} ({a.location})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Source Godown</label>
                <div className="flex flex-wrap gap-2">
                  {warehouses.length > 0 ? warehouses.map((wh) => (
                    <label key={wh.id} className={`cursor-pointer border rounded-lg px-3 py-1.5 flex items-center gap-2 transition-colors text-sm ${selectedGodown === wh.name ? 'bg-indigo-50 border-indigo-500 text-indigo-900 font-semibold' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                      <input type="radio" name="godown" value={wh.name} checked={selectedGodown === wh.name} onChange={() => setSelectedGodown(wh.name)} className="w-3.5 h-3.5 text-indigo-600 focus:ring-indigo-500" />
                      <span>{wh.name}</span>
                    </label>
                  )) : (
                    <p className="text-xs text-slate-500 italic py-1">No warehouses found.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Dispatch Details */}
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-purple-500"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
              Dispatch Details
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Commodity</label>
                <select 
                  value={selectedCommodity}
                  onChange={(e) => setSelectedCommodity(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-purple-500 outline-none"
                >
                  <option value="">-- Choose a Commodity --</option>
                  {commodities.map(c => (
                    <option key={c.id} value={c.name}>{c.name} ({c.unit})</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Quantity Dispatched</label>
                  {availableStock !== null && (
                    <span className={`text-xs font-bold ${isExceedingStock ? 'text-red-500' : 'text-slate-500'}`}>
                      Avail: <span className={isExceedingStock ? 'text-red-600' : 'text-emerald-600'}>{availableStock} Kg</span>
                    </span>
                  )}
                </div>
                <div className={`flex shadow-sm rounded-lg ${isExceedingStock ? 'ring-2 ring-red-500 rounded-lg' : ''}`}>
                  <input 
                    type="number" 
                    value={quantity} 
                    onChange={(e) => setQuantity(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="0"
                    className="w-full bg-purple-50/30 border border-slate-200 border-r-0 text-slate-900 focus:bg-white rounded-l-lg px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="border border-slate-200 rounded-r-lg px-2 bg-slate-50 text-slate-700 text-xs font-semibold outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="Kg">Kg</option>
                    <option value="Qtl">Quintal</option>
                    <option value="Tonn">Tonn</option>
                  </select>
                </div>
                {isExceedingStock && (
                  <p className="text-red-500 text-xs mt-1 font-semibold">Exceeds available stock!</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Vehicle / Truck No.</label>
                <input 
                  type="text" 
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value)}
                  placeholder="e.g. MH-18-AA-1234"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-purple-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Transporter Name</label>
                <input 
                  type="text" 
                  value={transporter}
                  onChange={(e) => setTransporter(e.target.value)}
                  placeholder="e.g. Patil Transport"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-purple-500 outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Summary & Actions */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5 sticky top-6">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-5 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-amber-500"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              Dispatch Summary
            </h3>
            
            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Transport Charges (₹)</label>
                <input 
                  type="number" 
                  value={freightCost} 
                  onChange={(e) => setFreightCost(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 shadow-sm focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button 
                type="button"
                onClick={() => handleConfirmDispatch(true)}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-bold shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                Save & Print Chalan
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

      {/* Dispatch Chalan Print Preview Modal */}
      {showDispatchPreview && (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col print-modal">
            <div className="bg-slate-800 text-white p-4 flex justify-between items-center print:hidden">
              <h3 className="font-bold">Dispatch Chalan</h3>
              <button onClick={() => { setShowDispatchPreview(false); resetForm(); onClose(); }} className="text-slate-400 hover:text-white">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <div className="p-8 font-mono text-sm space-y-4">
              <div className="text-center pb-4 border-b border-dashed border-gray-300">
                <h2 className="text-xl font-bold">Durvalakashmi TRADING CO.</h2>
                <p>Dispatch Chalan / पोहोच पावती</p>
              </div>
              <div className="flex justify-between">
                <span>Date: {new Date().toLocaleDateString('en-GB')}</span>
                <span>Chalan No: CON-{Math.floor(1000 + Math.random() * 9000)}</span>
              </div>
              <div className="flex justify-between border-b border-dashed border-gray-300 pb-2">
                <span>Quantity:</span>
                <span>{quantity} {unit}</span>
              </div>
              <div className="flex justify-between pt-2 pb-4 text-gray-900 font-bold">
                <span>Transport Charges:</span>
                <span>₹ {freightCost || 0}</span>
              </div>
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-3 print:hidden">
              <button onClick={() => { setShowDispatchPreview(false); resetForm(); onClose(); }} className="px-4 py-2 text-gray-600 font-medium">Close</button>
              <button onClick={() => window.print()} className="bg-gray-800 text-white px-6 py-2 rounded font-medium flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                Print / प्रिंट करा
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Agent Modal */}
      <AddAgentModal isOpen={isAddAgentModalOpen} onClose={() => setIsAddAgentModalOpen(false)} />
    </Modal>
  );
}
