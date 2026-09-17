"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/utils/supabase/client";
import Modal from "../Modal";
import AddCustomerModal from "./AddCustomerModal";
import { useStore } from "@/store/StoreContext";
import PrintInvoice, { InvoiceData } from "../PrintInvoice";

const convertToBase = (value: number, u?: string) => {
  if (u === "Quintal" || u === "Qtl") return value * 100;
  if (u === "Tonn") return value * 1000;
  return value;
};

interface NewSaleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NewSaleModal({ isOpen, onClose }: NewSaleModalProps) {
  const { customers, commodities, warehouses, addTransaction, updateCustomerBalance, addSale } = useStore();
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCommodity, setSelectedCommodity] = useState("");
  const [selectedGodown, setSelectedGodown] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");
  const [unit, setUnit] = useState("Qtl");
  const [rate, setRate] = useState<number | "">("");
  const [loadingCharge, setLoadingCharge] = useState<number | "">("");
  
  const [amountReceived, setAmountReceived] = useState<number | "">("");

  // Transport & Driver Details
  const [brokerName, setBrokerName] = useState("");
  const [vehicleOwner, setVehicleOwner] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [transportName, setTransportName] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverMobile, setDriverMobile] = useState("");
  const [driverLicense, setDriverLicense] = useState("");

  const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false);
  const [showInvoicePreview, setShowInvoicePreview] = useState(false);

  const [avgPurchasePrice, setAvgPurchasePrice] = useState<number | null>(null);
  const [availableStock, setAvailableStock] = useState<number | null>(null);

  useEffect(() => {
    async function fetchStockAndPrice() {
      if (!selectedCommodity) {
        setAvgPurchasePrice(null);
        setAvailableStock(null);
        return;
      }
      
      const [
        { data: purchases },
        { data: sales },
        { data: consignments }
      ] = await Promise.all([
        supabase.from('purchases').select('godown, gross_weight, expected_waste, unit, total_amount').eq('commodity', selectedCommodity),
        supabase.from('sales').select('godown, quantity, unit').eq('commodity', selectedCommodity),
        supabase.from('consignments').select('godown, quantity, unit').eq('commodity', selectedCommodity)
      ]);
      
      let totalPurchased = 0;
      let totalGrossPurchased = 0;
      let totalSpent = 0;

      (purchases || []).forEach(p => {
        if (!selectedGodown || p.godown === selectedGodown) {
          const weight = convertToBase(Number(p.gross_weight) || 0, p.unit);
          const waste = convertToBase(Number(p.expected_waste) || 0, p.unit);
          totalPurchased += (weight - waste);
          totalGrossPurchased += weight;
          totalSpent += Number(p.total_amount) || 0;
        }
      });

      let totalSold = 0;
      (sales || []).forEach(s => {
        if (!selectedGodown || s.godown === selectedGodown) {
          totalSold += convertToBase(Number(s.quantity) || 0, s.unit);
        }
      });

      let totalDispatched = 0;
      (consignments || []).forEach(c => {
        if (!selectedGodown || c.godown === selectedGodown) {
          totalDispatched += convertToBase(Number(c.quantity) || 0, c.unit);
        }
      });

      if (totalGrossPurchased > 0 && !selectedGodown) {
        setAvgPurchasePrice(totalSpent / totalGrossPurchased);
      } else if (!selectedGodown) {
        setAvgPurchasePrice(null);
      }

      setAvailableStock(Number((totalPurchased - totalSold - totalDispatched).toFixed(2)));
    }
    fetchStockAndPrice();
  }, [selectedCommodity, selectedGodown]);

  const resetForm = () => {
    setSelectedCustomerId("");
    setSelectedCommodity("");
    setQuantity("");
    setUnit("Qtl");
    setRate("");
    setLoadingCharge("");
    setAmountReceived("");
    setBrokerName("");
    setVehicleOwner("");
    setVehicleNo("");
    setTransportName("");
    setDriverName("");
    setDriverMobile("");
    setDriverLicense("");
  };

  // Calculations
  const qty = Number(quantity) || 0;
  const rt = Number(rate) || 0;
  
  const basicAmount = qty * rt;
  const extraCharges = Number(loadingCharge) || 0;
  const totalInvoiceValue = basicAmount + extraCharges;

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);

  const handleConfirmSale = async (shouldPrint: boolean = false) => {
    if (!selectedCustomerId || !qty || !rt || !selectedCommodity) {
      alert("Please fill out Customer, Commodity, Quantity, and Rate.");
      return;
    }

    const requestedQty = convertToBase(qty, unit);

    if (availableStock !== null && requestedQty > availableStock) {
      alert(`Insufficient stock! You only have ${availableStock} Kgs of ${selectedCommodity} available.`);
      return;
    }

    if (selectedCustomer) {
      const actualAmountReceived = Number(amountReceived) || 0;
      const remainingReceivable = totalInvoiceValue - actualAmountReceived;

      const saleRecord = {
        invoice_no: `SAL-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toISOString().split('T')[0],
        customer_id: selectedCustomer.id,
        commodity: selectedCommodity,
        godown: selectedGodown || null,
        quantity: qty,
        unit: unit,
        rate: rt,
        loading_charge: extraCharges,
        total_amount: totalInvoiceValue,
        advance_received: actualAmountReceived,
        net_receivable: remainingReceivable,
        status: remainingReceivable <= 0 ? 'Completed' : 'Pending',
        broker_name: brokerName,
        vehicle_owner: vehicleOwner,
        vehicle_no: vehicleNo,
        transport_name: transportName,
        driver_name: driverName,
        driver_mobile: driverMobile,
        driver_license: driverLicense
      };

      const { data: insertedSale, error: saleError } = await supabase.from('sales').insert([saleRecord]).select().single();
      if (saleError) {
        alert("Failed to save sale to database: " + saleError.message);
        return;
      }

      addSale(insertedSale);

      addTransaction({
        type: "Sale",
        entity: selectedCustomer.name,
        entity_id: selectedCustomer.id,
        reference_id: insertedSale.id,
        display_id: insertedSale.invoice_no,
        amount: `₹ ${totalInvoiceValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        date: new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' }),
        status: "Completed"
      });

      // Update customer's ledger balance (amount they owe us)
      updateCustomerBalance(selectedCustomer.id, remainingReceivable);

      if (actualAmountReceived > 0) {
        addTransaction({
          type: "Payment",
          entity: selectedCustomer.name,
          entity_id: selectedCustomer.id,
          reference_id: insertedSale.id,
          amount: `₹ ${actualAmountReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          date: new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' }),
          status: "Completed"
        });
      }
      alert(`Sale recorded successfully!\n${actualAmountReceived > 0 ? `Received: ₹ ${actualAmountReceived}\n` : ''}Remaining Receivable: ₹ ${remainingReceivable.toLocaleString()}`);
      if (shouldPrint) {
        setShowInvoicePreview(true);
      } else {
        resetForm();
        onClose();
      }
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New Sale Entry" maxWidth="max-w-6xl">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-50/50 -m-6 p-6">
        
        {/* Left Col: Entry Form */}
        <div className="lg:col-span-8 space-y-5">
          
          {/* Section 1: Customer */}
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                Customer Details
              </h2>
              <button 
                type="button" 
                onClick={() => setIsAddCustomerModalOpen(true)}
                className="text-blue-600 hover:text-blue-700 text-xs font-bold flex items-center gap-1 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-md transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                Quick Add
              </button>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Select Customer</label>
                <select 
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="">-- Choose a Customer --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Sale Date</label>
                <input 
                  type="date" 
                  defaultValue={new Date().toISOString().split('T')[0]}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Commodity & Pricing */}
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-500"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
              Item & Pricing
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Commodity</label>
                <select 
                  value={selectedCommodity}
                  onChange={(e) => setSelectedCommodity(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                >
                  <option value="">-- Choose Item --</option>
                  {commodities.map(c => (
                    <option key={c.id} value={c.name}>{c.name} ({c.unit})</option>
                  ))}
                </select>
                {avgPurchasePrice !== null && (
                  <p className="mt-1.5 text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded inline-block">
                    Avg. Purchase: ₹ {avgPurchasePrice.toLocaleString(undefined, { maximumFractionDigits: 2 })} / kg
                  </p>
                )}
              </div>

              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Godown (Optional)</label>
                <select 
                  value={selectedGodown}
                  onChange={(e) => setSelectedGodown(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                >
                  <option value="">-- Select Godown --</option>
                  {warehouses.map(w => (
                    <option key={w.id} value={w.name}>{w.name}</option>
                  ))}
                </select>
                {availableStock !== null && (
                  <p className="mt-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded inline-block">
                    Stock: {availableStock.toLocaleString()} kg
                  </p>
                )}
              </div>
              
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Quantity</label>
                <div className="flex shadow-sm rounded-lg">
                  <input 
                    type="number" 
                    value={quantity} 
                    onChange={(e) => setQuantity(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="0"
                    className="w-full bg-emerald-50/30 border border-slate-200 border-r-0 text-slate-900 focus:bg-white rounded-l-lg px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-shadow"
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
              
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Rate (₹ / {unit})</label>
                <input 
                  type="number" 
                  value={rate} 
                  onChange={(e) => setRate(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full bg-emerald-50/30 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 transition-all shadow-sm focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Extra Charges (₹)</label>
                <input 
                  type="number" 
                  value={loadingCharge} 
                  onChange={(e) => setLoadingCharge(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 transition-all shadow-sm focus:ring-blue-500 outline-none"
                />
                <p className="text-[10px] text-slate-500 mt-1">Added to total invoice value.</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Advance Received (₹)</label>
                <input 
                  type="number" 
                  value={amountReceived} 
                  onChange={(e) => setAmountReceived(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full bg-green-50/50 border border-green-200 text-green-900 focus:bg-white rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 transition-all shadow-sm focus:ring-green-500 outline-none"
                />
                <p className="text-[10px] text-green-600 mt-1">Deducted from receivable balance.</p>
              </div>
            </div>
          </div>

          {/* Section 3: Transport Details */}
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-500"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
              Transport & Driver
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Broker</label>
                <input 
                  type="text" value={brokerName} onChange={(e) => setBrokerName(e.target.value)}
                  placeholder="e.g. Ramesh Bhai"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 shadow-sm focus:ring-indigo-500 placeholder:text-slate-400 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Vehicle Owner</label>
                <input 
                  type="text" value={vehicleOwner} onChange={(e) => setVehicleOwner(e.target.value)}
                  placeholder="e.g. Sharma Transport"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 shadow-sm focus:ring-indigo-500 placeholder:text-slate-400 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Vehicle No.</label>
                <input 
                  type="text" value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)}
                  placeholder="e.g. MH 12 AB 1234"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 shadow-sm focus:ring-indigo-500 placeholder:text-slate-400 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Transporter</label>
                <input 
                  type="text" value={transportName} onChange={(e) => setTransportName(e.target.value)}
                  placeholder="e.g. Gati"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 shadow-sm focus:ring-indigo-500 placeholder:text-slate-400 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Driver Name</label>
                <input 
                  type="text" value={driverName} onChange={(e) => setDriverName(e.target.value)}
                  placeholder="e.g. Suresh"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 shadow-sm focus:ring-indigo-500 placeholder:text-slate-400 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Driver Mobile</label>
                <input 
                  type="text" value={driverMobile} onChange={(e) => setDriverMobile(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 shadow-sm focus:ring-indigo-500 placeholder:text-slate-400 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Driver License</label>
                <input 
                  type="text" value={driverLicense} onChange={(e) => setDriverLicense(e.target.value)}
                  placeholder="e.g. MH12 20123"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-lg px-3 py-2 text-sm focus:ring-2 shadow-sm focus:ring-indigo-500 placeholder:text-slate-400 outline-none"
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
              Invoice Summary
            </h3>
            
            <div className="space-y-3.5 border-b border-dashed border-slate-200 pb-5 mb-5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Quantity:</span>
                <span className="font-semibold text-slate-900">{qty.toFixed(2)} {unit}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Rate:</span>
                <span className="font-semibold text-slate-900">₹ {rt.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">/ {unit}</span></span>
              </div>
              <div className="flex justify-between text-slate-600 pt-2 border-t border-slate-50">
                <span>Basic Amount:</span>
                <span className="font-bold text-slate-900">₹ {basicAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Extra Charges:</span>
                <span className="font-bold text-slate-900">₹ {extraCharges.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>

            <div className="flex justify-between items-end mb-6 bg-slate-50 p-4 rounded-lg border border-slate-100">
              <span className="font-bold text-slate-700 text-sm uppercase tracking-wider">Total</span>
              <span className="font-black text-green-600 text-2xl leading-none">
                ₹ {totalInvoiceValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <button 
                type="button"
                onClick={() => handleConfirmSale(true)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                Save & Print Invoice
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
      
      {/* Quick Add Customer Modal */}
      <AddCustomerModal 
        isOpen={isAddCustomerModalOpen} 
        onClose={() => setIsAddCustomerModalOpen(false)} 
      />

      {/* Invoice Print Preview Modal */}
      {showInvoicePreview && (
        <div className="fixed inset-0 bg-slate-800/95 z-[60] overflow-y-auto print:bg-white">
          <div className="min-h-screen flex flex-col items-center py-4 sm:py-8 print:py-0">
            <div className="w-full max-w-4xl flex flex-col print-modal print:max-w-none">
              
              {/* Toolbar */}
              <div className="bg-gray-900 text-white p-4 flex justify-between items-center rounded-t-xl print:hidden sticky top-0 z-20 shadow-2xl border-b border-gray-700">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                  Tax Invoice Preview
                </h3>
                <div className="flex gap-3">
                  <button onClick={() => window.print()} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors shadow-lg">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                    Print
                  </button>
                  <button onClick={() => { setShowInvoicePreview(false); resetForm(); onClose(); }} className="bg-gray-700 hover:bg-gray-600 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors">
                    Close
                  </button>
                </div>
              </div>

              {/* Document */}
              <div className="w-full flex bg-gray-300 p-4 sm:p-8 rounded-b-xl print:bg-white print:p-0 print:rounded-none overflow-x-auto">
                <div className="bg-white shadow-2xl print:shadow-none w-fit shrink-0 mx-auto">
                  <PrintInvoice data={{
                    invoiceNo: `SAL-${Math.floor(1000 + Math.random() * 9000)}`, // In a real app, capture the actual generated ID from the handleConfirmSale
                    date: new Date().toISOString().split('T')[0],
                    customer: {
                      name: selectedCustomer?.name || "",
                      phone: selectedCustomer?.phone || "",
                      address: selectedCustomer?.address || "",
                      gstin: selectedCustomer?.gstin || "",
                      state: selectedCustomer?.state || "",
                      stateCode: selectedCustomer?.state_code || ""
                    },
                    transport: {
                      brokerName: brokerName,
                      vehicleOwner: vehicleOwner,
                      vehicleNo: vehicleNo,
                      transportName: transportName,
                      driverName: driverName,
                      driverMobile: driverMobile,
                      licenseNo: driverLicense
                    },
                    items: [
                      {
                        sr: 1,
                        description: selectedCommodity,
                        hsn: "",
                        gstRate: "",
                        bags: "",
                        qty: qty,
                        unit: unit,
                        rate: rt,
                        amount: basicAmount
                      }
                    ],
                    totals: {
                      totalBags: 0,
                      totalQty: qty,
                      basicAmount: basicAmount,
                      freight: 0,
                      extraCharges: extraCharges,
                      grandTotal: totalInvoiceValue,
                      advanceReceived: Number(amountReceived) || 0,
                      pendingAmount: totalInvoiceValue - (Number(amountReceived) || 0)
                    }
                  }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
