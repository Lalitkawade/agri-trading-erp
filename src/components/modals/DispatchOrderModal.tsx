"use client";

import { useState, useEffect, useMemo } from "react";
import Modal from "../Modal";
import { useStore } from "@/store/StoreContext";
import DispatchChallanLayout from "../DispatchChallanLayout";
import { supabase } from "@/utils/supabase/client";

interface PackingItem {
  id: string;
  name: string;
  unit: string;
  min_stock: number;
}

interface PackingStockLog {
  item_id: string;
  type: "IN" | "OUT";
  quantity: number;
}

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
  const [copyMode, setCopyMode] = useState<"ORIGINAL FOR BUYER" | "BOTH">("ORIGINAL FOR BUYER");
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [packingItems, setPackingItems] = useState<PackingItem[]>([]);
  const [packingLogs, setPackingLogs] = useState<PackingStockLog[]>([]);
  const [packingUsed, setPackingUsed] = useState<Record<string, number | "">>({});
  const [packingReady, setPackingReady] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    async function loadPackingStock() {
      const [itemsRes, logsRes] = await Promise.all([
        supabase.from("packing_items").select("id, name, unit, min_stock").order("created_at", { ascending: true }),
        supabase.from("packing_stock_logs").select("item_id, type, quantity")
      ]);

      if (!active) return;

      if (itemsRes.error || logsRes.error) {
        setPackingReady(false);
        setPackingItems([]);
        setPackingLogs([]);
        return;
      }

      setPackingReady(true);
      setPackingItems((itemsRes.data || []) as PackingItem[]);
      setPackingLogs((logsRes.data || []) as PackingStockLog[]);
    }

    void loadPackingStock();
    return () => {
      active = false;
    };
  }, [isOpen]);

  const packingAvailableMap = useMemo(() => {
    const map = new Map<string, number>();
    packingItems.forEach((item) => map.set(item.id, 0));
    packingLogs.forEach((log) => {
      const prev = map.get(log.item_id) || 0;
      const qty = Number(log.quantity) || 0;
      map.set(log.item_id, log.type === "IN" ? prev + qty : prev - qty);
    });
    return map;
  }, [packingItems, packingLogs]);

  const selectedPackingEntries = useMemo(() => {
    return packingItems
      .map((item) => ({
        item,
        usedQty: Number(packingUsed[item.id]) || 0,
        available: packingAvailableMap.get(item.id) || 0
      }))
      .filter((entry) => entry.usedQty > 0 && entry.available > 0);
  }, [packingItems, packingUsed, packingAvailableMap]);

  const totalPackingUsedQty = useMemo(() => {
    return selectedPackingEntries.reduce((sum, entry) => sum + entry.usedQty, 0);
  }, [selectedPackingEntries]);

  const packingQtyByUnit = useMemo(() => {
    const map = new Map<string, number>();
    selectedPackingEntries.forEach(({ item, usedQty }) => {
      const unit = item.unit || "Pcs";
      map.set(unit, (map.get(unit) || 0) + usedQty);
    });
    return Array.from(map.entries());
  }, [selectedPackingEntries]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!document.getElementById("html-to-image-script")) {
        const script1 = document.createElement("script");
        script1.id = "html-to-image-script";
        script1.src = "https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.js";
        script1.async = true;
        document.body.appendChild(script1);
      }
      if (!document.getElementById("jspdf-script")) {
        const script2 = document.createElement("script");
        script2.id = "jspdf-script";
        script2.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
        script2.async = true;
        document.body.appendChild(script2);
      }
    }
  }, []);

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
  const wasteInUnit = normalizeWeight(Number(wasteKg) || 0, 'Kg', reqUnit);
  const wasteAmount = (Number(wasteInUnit) || 0) * (Number(avgPurchaseRate) || 0);
  const totalBilled = dispatchValue + wasteAmount + (Number(agentCommission) || 0) + extraCharges.reduce((acc, curr) => acc + curr.amount, 0);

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

    const overUsed = selectedPackingEntries.filter((entry) => entry.usedQty > entry.available);
    if (overUsed.length > 0) {
      const details = overUsed
        .map((e) => `• ${e.item.name}: using ${e.usedQty} ${e.item.unit} (available: ${e.available} ${e.item.unit})`)
        .join("\n");
      const proceed = confirm(
        `Some packing items exceed available stock:\n\n${details}\n\nDo you still want to record this dispatch and deduct them?`
      );
      if (!proceed) return;
    }

    setIsSubmitting(true);
    
    const createdDispatch = await addAgentDispatch({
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
      total_amount: totalBilled
    });

    // Deduct used packing stock items dynamically
    if (createdDispatch && selectedPackingEntries.length > 0) {
      const dispatchRef = createdDispatch.id ? `Ref:${String(createdDispatch.id).slice(0, 8).toUpperCase()}` : "";
      const noteParts = [
        "Dispatch",
        dispatchRef,
        agentName,
        requirement.commodity,
        vehicleNo ? vehicleNo.toUpperCase() : ""
      ].filter(Boolean);
      const deductionNote = noteParts.join(" • ");

      const logsToInsert = selectedPackingEntries.map((entry) => ({
        item_id: entry.item.id,
        date,
        type: "OUT" as const,
        quantity: entry.usedQty,
        rate: 0,
        notes: deductionNote
      }));

      const { error: packingError } = await supabase.from("packing_stock_logs").insert(logsToInsert);
      if (packingError) {
        console.error("Failed to deduct packing stock:", packingError);
        alert(`Dispatch saved, but failed to deduct packing stock: ${packingError.message}`);
      } else {
        setPackingLogs((prev) => [
          ...prev,
          ...logsToInsert.map((l) => ({ item_id: l.item_id, type: l.type, quantity: l.quantity }))
        ]);
        setPackingUsed({});
      }
    }

    setIsSubmitting(false);

    if (shouldPrint) {
      if (!invoiceNo) {
        setInvoiceNo(`DC-${Math.floor(1000 + Math.random() * 9000)}`);
      }
      setShowBill(true);
    } else {
      resetForm();
      onClose();
    }
  };

  const handleDownloadPdf = async () => {
    // @ts-ignore
    if (typeof window === "undefined" || !window.htmlToImage || !window.jspdf) {
      alert("PDF generator is loading. Please wait a moment.");
      return;
    }
    setIsGeneratingPdf(true);
    try {
      const element = document.getElementById("challan-printable-target");
      if (!element) throw new Error("Challan content not found");
      const currentInvoiceNo = invoiceNo || `DC-${Math.floor(1000 + Math.random() * 9000)}`;

      // @ts-ignore
      const dataUrl = await window.htmlToImage.toJpeg(element, {
        quality: 0.98,
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        style: {
          overflow: 'visible',
          scrollbarWidth: 'none',
        }
      });

      // @ts-ignore
      const pdf = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (element.offsetHeight * pdfWidth) / element.offsetWidth;

      pdf.addImage(dataUrl, 'JPEG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`${currentInvoiceNo}.pdf`);
    } catch (err: any) {
      console.error("Error generating PDF:", err);
      alert(`Failed to save PDF: ${err?.message || err}`);
    } finally {
      setIsGeneratingPdf(false);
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
    setPackingUsed({});
    setInvoiceNo("");
    setCopyMode("ORIGINAL FOR BUYER");
  };

  const agent = agents.find(a => a.id === requirement.agent_id);
  const agentName = agent?.name || "Unknown Agent";

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={showBill ? "Dispatch Challan" : "Dispatch Order"} maxWidth={showBill ? "max-w-5xl" : "max-w-4xl"}>
      {showBill ? (
        <div className="flex flex-col bg-slate-100 min-h-[500px]">
          {/* Print & Export Controls */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 p-4 bg-white border-b border-slate-200 print:hidden shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                Recorded Successfully
              </span>
              
              {/* Copy Mode Toggle */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCopyMode("ORIGINAL FOR BUYER")}
                  className={`px-3 py-1 rounded-md transition-all ${copyMode === "ORIGINAL FOR BUYER" ? "bg-white text-indigo-700 font-bold shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
                  title="Single copy challan for Buyer"
                >
                  Single Copy (1 Page)
                </button>
                <button
                  type="button"
                  onClick={() => setCopyMode("BOTH")}
                  className={`px-3 py-1 rounded-md transition-all ${copyMode === "BOTH" ? "bg-white text-indigo-700 font-bold shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
                  title="Both Buyer & Office copies"
                >
                  2 Copies
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button 
                type="button"
                onClick={handleDownloadPdf}
                disabled={isGeneratingPdf}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm text-xs"
              >
                {isGeneratingPdf ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    <span>Saving PDF...</span>
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                    <span>Save PDF</span>
                  </>
                )}
              </button>

              <button 
                type="button"
                onClick={() => window.print()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm text-xs"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                <span>Print Challan</span>
              </button>

              <button 
                type="button"
                onClick={() => {
                  resetForm();
                  setShowBill(false);
                  onClose();
                }}
                className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-2 px-4 rounded-lg transition-colors text-xs"
              >
                Close
              </button>
            </div>
          </div>

          {/* Bill View */}
          <div className="flex-1 overflow-auto p-4 flex justify-center bg-slate-50 print:p-0 print:bg-white" id="bill-content">
            <div className="w-[210mm] max-w-full bg-white print:shadow-none shadow-sm flex flex-col gap-4 py-4 print:py-0 print:m-0" id="challan-printable-target" style={{ fontFamily: "sans-serif" }}>
              <DispatchChallanLayout
                agentName={agentName}
                agentLocation={agent?.location || ""}
                agentPhone={agent?.phone || ""}
                invoiceNo={invoiceNo || `DC-${Math.floor(1000 + Math.random() * 9000)}`}
                date={date}
                vehicleNo={vehicleNo}
                driverName={driverName}
                commodity={requirement.commodity}
                quantity={quantity}
                rate={Number(avgPurchaseRate) || 0}
                unit={reqUnit}
                wasteKg={wasteKg}
                freightCost={Number(freightCost) || 0}
                extraCharges={extraCharges}
                bags={bags}
                brokerName={brokerName}
                vehicleOwner={vehicleOwner}
                transportName={transportName}
                driverMobile={driverMobile}
                licenseNo={licenseNo}
                agentCommission={Number(agentCommission) || 0}
                singleCopy={copyMode}
              />
            </div>
          </div>
          <style dangerouslySetInnerHTML={{__html: `
            #challan-printable-target,
            #challan-printable-target * {
              scrollbar-width: none !important;
              -ms-overflow-style: none !important;
            }
            #challan-printable-target::-webkit-scrollbar,
            #challan-printable-target *::-webkit-scrollbar {
              display: none !important;
              width: 0 !important;
              height: 0 !important;
            }
            @media print {
              body * { visibility: hidden; }
              #bill-content, #bill-content * { visibility: visible; }
              #bill-content {
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
                margin: 0;
                padding: 0;
                display: flex;
                justify-content: center;
                page-break-after: avoid !important;
                break-after: avoid !important;
              }
              .print\\:hidden { display: none !important; }
              .print\\:p-0 { padding: 0 !important; }
              .print\\:bg-white { background-color: white !important; }
              .print\\:shadow-none { box-shadow: none !important; }
              @page { size: A4 portrait; margin: 8mm; }
            }
          `}} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Order Details Header Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-5 shadow-sm border border-slate-700/60 relative overflow-hidden">
            <div className="absolute right-0 top-0 -mt-6 -mr-6 w-36 h-36 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-extrabold text-indigo-300 uppercase tracking-widest bg-indigo-900/60 px-2 py-0.5 rounded border border-indigo-700/50">
                    Agent Dispatch Order
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">ID: {requirement.id.substring(0, 6).toUpperCase()}</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-xl font-black text-white tracking-tight">{requirement.commodity}</h3>
                  <span className="text-xs font-semibold text-slate-300">for {agentName}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl px-3.5 py-2">
                  <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider block">Available Stock</span>
                  <span className="text-sm font-black text-emerald-400">{availableQty.toLocaleString()} {reqUnit}</span>
                </div>
                <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl px-3.5 py-2">
                  <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider block">Avg. Rate</span>
                  <span className="text-sm font-black text-amber-300">₹ {avgPurchaseRate} <span className="text-[10px] font-normal text-slate-300">/{reqUnit}</span></span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 1: Dispatch Quantities & Bags */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Quantities & Dispatch Date</h4>
                <p className="text-xs text-slate-500">Specify delivery date, dispatched weight, and waste</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Dispatch Date *</label>
                <input 
                  type="date" 
                  required
                  value={date} 
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Dispatched Qty ({reqUnit}) *</label>
                <input 
                  type="number" 
                  required
                  value={quantity} 
                  onChange={(e) => setQuantity(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="e.g. 50"
                  max={maxDispatchable}
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-bold placeholder:font-normal placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Waste (Kg)</label>
                <input 
                  type="number" 
                  value={wasteKg} 
                  onChange={(e) => setWasteKg(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="e.g. 15.5"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-sm font-bold placeholder:font-normal placeholder:text-slate-400"
                />
                {wasteAmount > 0 && (
                  <div className="text-[11px] font-semibold text-amber-700 mt-1 flex items-center justify-between">
                    <span>+ ₹ {wasteAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    <span className="text-[10px] text-slate-500 font-medium">(Borne by agent)</span>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Total Bags</label>
                <input 
                  type="number" 
                  value={bags} 
                  onChange={(e) => setBags(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="e.g. 300"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-medium placeholder:text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Logistics & Vehicle Details */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Vehicle & Transport Logistics</h4>
                <p className="text-xs text-slate-500">Vehicle number, transport company, and broker</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Vehicle No.</label>
                <input 
                  type="text" 
                  value={vehicleNo} 
                  onChange={(e) => setVehicleNo(e.target.value)}
                  placeholder="e.g. MH 12 AB 1234"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-mono uppercase font-bold placeholder:font-sans placeholder:font-normal placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Transport Name</label>
                <input 
                  type="text" 
                  value={transportName} 
                  onChange={(e) => setTransportName(e.target.value)}
                  placeholder="e.g. VRL Logistics"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-medium placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Vehicle Owner</label>
                <input 
                  type="text" 
                  value={vehicleOwner} 
                  onChange={(e) => setVehicleOwner(e.target.value)}
                  placeholder="e.g. Suresh"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-medium placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Broker Name</label>
                <input 
                  type="text" 
                  value={brokerName} 
                  onChange={(e) => setBrokerName(e.target.value)}
                  placeholder="e.g. Ganesh"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-medium placeholder:text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Driver Details */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Driver Information</h4>
                <p className="text-xs text-slate-500">Contact information and driving credentials</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Driver Name</label>
                <input 
                  type="text" 
                  value={driverName} 
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="e.g. Ramesh"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-medium placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Driver Mobile</label>
                <input 
                  type="text" 
                  value={driverMobile} 
                  onChange={(e) => setDriverMobile(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-medium placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">License No.</label>
                <input 
                  type="text" 
                  value={licenseNo} 
                  onChange={(e) => setLicenseNo(e.target.value)}
                  placeholder="e.g. MH12201100"
                  className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-medium placeholder:text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Packing Stock Used (स्टॉक वापर) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m7.5 4.27 9 5.15" /><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Packing Stock Used <span className="text-xs font-semibold text-amber-700 ml-1">(पॅकिंग स्टॉक वापर)</span></h4>
                  <p className="text-xs text-slate-500">Entered quantities will be automatically deducted from Packing Stock</p>
                </div>
              </div>
              {selectedPackingEntries.length > 0 && (
                <span className="text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-lg">
                  {selectedPackingEntries.length} {selectedPackingEntries.length === 1 ? "item" : "items"} • Total Qty: {totalPackingUsedQty.toLocaleString("en-IN")}
                </span>
              )}
            </div>

            {!packingReady ? (
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                Packing stock tables are not set up yet. Run <code className="font-mono text-[11px]">00014_packaging_stock.sql</code> in Supabase SQL Editor (or visit the Packing Stock page) to enable automatic deduction.
              </p>
            ) : packingItems.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No packing items found in stock catalog.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {packingItems.map((item) => {
                  const available = packingAvailableMap.get(item.id) || 0;
                  const isOutOfStock = available <= 0;
                  const usedVal = isOutOfStock ? "" : (packingUsed[item.id] ?? "");
                  const usedNum = isOutOfStock ? 0 : (Number(usedVal) || 0);
                  const remaining = available - usedNum;
                  const isLow = !isOutOfStock && item.min_stock > 0 && available <= item.min_stock;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 transition-all ${
                        isOutOfStock
                          ? "border-slate-200 bg-slate-100/80 opacity-75"
                          : usedNum > 0
                          ? remaining < 0
                            ? "border-rose-300 bg-rose-50/40"
                            : "border-amber-300 bg-amber-50/40"
                          : "border-slate-200 bg-slate-50/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <label className="text-xs font-extrabold text-slate-800 truncate">{item.name}</label>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            isOutOfStock
                              ? "bg-rose-100 text-rose-700"
                              : isLow
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {available.toLocaleString("en-IN")} {item.unit}
                        </span>
                      </div>

                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          disabled={isOutOfStock}
                          value={usedVal}
                          onChange={(e) =>
                            setPackingUsed((prev) => ({
                              ...prev,
                              [item.id]: e.target.value === "" ? "" : Number(e.target.value)
                            }))
                          }
                          placeholder={isOutOfStock ? "Out of stock" : "Used qty"}
                          className="w-full bg-white disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-900 border border-slate-200 rounded-lg px-2.5 py-1.5 pr-10 text-sm font-bold outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 placeholder:text-slate-400 placeholder:font-normal placeholder:text-xs"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                          {item.unit}
                        </span>
                      </div>

                      {isOutOfStock && (
                        <div className="text-[10px] font-bold mt-1 text-rose-600">
                          No stock available (disabled)
                        </div>
                      )}
                      {!isOutOfStock && usedNum > 0 && (
                        <div className={`text-[10px] font-bold mt-1 ${remaining < 0 ? "text-rose-600" : "text-slate-600"}`}>
                          After dispatch: {remaining.toLocaleString("en-IN")} {item.unit}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {packingReady && packingItems.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-3 text-slate-600 font-semibold">
                  <span>
                    Items Used: <strong className="text-slate-900">{selectedPackingEntries.length}</strong>
                  </span>
                  {packingQtyByUnit.length > 1 && (
                    <span className="text-slate-500">
                      ({packingQtyByUnit.map(([unit, qty]) => `${qty.toLocaleString("en-IN")} ${unit}`).join(" • ")})
                    </span>
                  )}
                </div>
                <div className="font-black text-amber-800">
                  Total Packing Qty: {totalPackingUsedQty.toLocaleString("en-IN")}
                </div>
              </div>
            )}
          </div>

          {/* Section 5: Billing, Extra Charges & Freight */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Extra Charges & Freight */}
            <div className="lg:col-span-7 space-y-4">
              {/* Extra Charges */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">Extra Charges</span>
                  <button 
                    type="button" 
                    onClick={() => setExtraCharges([...extraCharges, { name: "", amount: 0 }])}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 border border-blue-200"
                  >
                    + Add Charge
                  </button>
                </div>
                {extraCharges.map((charge, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input 
                      type="text" 
                      value={charge.name}
                      onChange={(e) => {
                        const newCharges = [...extraCharges];
                        newCharges[idx].name = e.target.value;
                        setExtraCharges(newCharges);
                      }}
                      placeholder="e.g. Labour / Hamali"
                      className="flex-1 bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm placeholder:text-slate-400"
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
                      className="w-32 bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-semibold placeholder:text-slate-400 text-right"
                    />
                    <button 
                      type="button"
                      onClick={() => setExtraCharges(extraCharges.filter((_, i) => i !== idx))}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                      title="Remove Charge"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                    </button>
                  </div>
                ))}
                {extraCharges.length === 0 && (
                  <p className="text-xs text-slate-400 italic py-1">No extra charges added yet.</p>
                )}
              </div>

              {/* Freight & Print Toggle */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Freight Cost (₹) - To Pay</label>
                  <input 
                    type="number" 
                    value={freightCost} 
                    onChange={(e) => setFreightCost(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="0.00"
                    className="w-full bg-white text-slate-900 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm font-semibold placeholder:text-slate-400"
                  />
                </div>
                <div className="flex items-center gap-2.5 pt-1 sm:pt-4">
                  <input 
                    type="checkbox" 
                    id="printChallan" 
                    checked={shouldPrint} 
                    onChange={(e) => setShouldPrint(e.target.checked)} 
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                  />
                  <label htmlFor="printChallan" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                    Print Challan on Save
                  </label>
                </div>
              </div>
            </div>

            {/* Right: Commission & Live Billed Breakdown */}
            <div className="lg:col-span-5 bg-gradient-to-br from-blue-50/80 to-indigo-50/50 border border-blue-200/80 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-extrabold text-blue-900 uppercase tracking-wider mb-3">Agent Commission & Billing</h4>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <label className="block text-xs font-bold text-blue-800 mb-1">Commission (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        value={agentCommissionPercent}
                        onChange={(e) => handleCommissionPercentChange(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="0"
                        className="w-full bg-white text-slate-900 border border-blue-200 rounded-xl px-3 py-2 pr-7 text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                      />
                      <span className="absolute right-3 top-2 text-slate-400 font-bold text-xs">%</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-blue-800 mb-1">Commission (₹)</label>
                    <input
                      type="number"
                      value={agentCommission}
                      onChange={(e) => handleCommissionAmountChange(e.target.value === "" ? "" : Number(e.target.value))}
                      placeholder="0.00"
                      className="w-full bg-white text-slate-900 border border-blue-200 rounded-xl px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                {/* Itemized summary */}
                <div className="space-y-1.5 text-xs border-t border-blue-200/60 pt-3">
                  <div className="flex justify-between text-slate-600">
                    <span>Dispatched Goods ({quantity || 0} {reqUnit}):</span>
                    <span className="font-semibold text-slate-800">₹ {dispatchValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  {wasteAmount > 0 && (
                    <div className="flex justify-between text-amber-900 bg-amber-100/60 px-2 py-1 rounded-md border border-amber-200 font-medium">
                      <span>Waste / Loss ({wasteKg} Kg borne by Agent):</span>
                      <span className="font-bold">+ ₹ {wasteAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  )}
                  {Number(agentCommission) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Agent Commission:</span>
                      <span className="font-semibold text-slate-800">+ ₹ {Number(agentCommission).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  )}
                  {extraCharges.reduce((acc, curr) => acc + curr.amount, 0) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Extra Charges:</span>
                      <span className="font-semibold text-slate-800">+ ₹ {extraCharges.reduce((acc, curr) => acc + curr.amount, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t-2 border-blue-200 flex justify-between items-baseline">
                <span className="font-extrabold text-blue-900 text-sm">Total Billed:</span>
                <span className="font-black text-xl text-blue-900">
                  ₹ {totalBilled.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Form Actions Footer */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button 
              type="button" 
              onClick={onClose}
              className="px-5 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-bold transition-colors border border-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-70 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
                  <span>Dispatch Now</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
