"use client";

import { useState, useEffect } from "react";
import Modal from "../Modal";
import { useStore } from "@/store/StoreContext";

interface ViewPurchasesModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement: any;
}

export default function ViewPurchasesModal({ isOpen, onClose, requirement }: ViewPurchasesModalProps) {
  const { purchases, farmers, commodities, agents, transactions } = useStore();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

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

  if (!requirement) return null;

  const agent = agents?.find(a => a.id === requirement.agent_id);
  const agentName = agent?.name || "Customer / Agent";
  const agentPhone = agent?.phone || "";

  const commData = commodities?.find((c: any) => c.name === requirement.commodity);
  const reqUnit = (requirement?.unit && requirement.unit !== 'Qtl' && requirement.unit !== 'Quintal')
    ? requirement.unit
    : (commData?.unit && commData.unit !== 'Qtl' && commData.unit !== 'Quintal' ? commData.unit : 'Kg');

  const linkedPurchases = purchases.filter(p => p.agent_requirement_id === requirement.id);

  const parseLocalDate = (dateStr?: string) => {
    if (!dateStr) return null;
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
    const d = new Date(isDateOnly ? `${dateStr}T00:00:00` : dateStr);
    return isNaN(d.getTime()) ? null : d;
  };

  const getPurchaseDayLabel = (dateStr?: string) => {
    const d = parseLocalDate(dateStr);
    if (!d) return "";
    return d.toLocaleDateString('en-US', { weekday: 'short' });
  };

  const getPurchaseFullDayLabel = (dateStr?: string) => {
    const d = parseLocalDate(dateStr);
    if (!d) return "";
    return d.toLocaleDateString('en-US', { weekday: 'long' });
  };

  const getPurchaseTimeLabel = (isoStr?: string) => {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const sortedPurchaseDates = Array.from(
    new Set(
      linkedPurchases
        .map(p => p.date)
        .filter((d): d is string => Boolean(parseLocalDate(d)))
    )
  ).sort((a, b) => (parseLocalDate(a)?.getTime() || 0) - (parseLocalDate(b)?.getTime() || 0));

  const formatLocalDate = (dateStr?: string) => {
    const d = parseLocalDate(dateStr);
    return d ? d.toLocaleDateString() : "-";
  };

  const purchaseDateLabel =
    sortedPurchaseDates.length === 0
      ? formatLocalDate(requirement.date)
      : sortedPurchaseDates.length === 1
      ? formatLocalDate(sortedPurchaseDates[0])
      : `${formatLocalDate(sortedPurchaseDates[0])} - ${formatLocalDate(sortedPurchaseDates[sortedPurchaseDates.length - 1])}`;

  const headerDayTimeSub = (() => {
    if (sortedPurchaseDates.length === 1) {
      const day = getPurchaseFullDayLabel(sortedPurchaseDates[0]);
      const latestCreated = linkedPurchases
        .map(p => p.created_at)
        .filter((t): t is string => Boolean(t) && !isNaN(new Date(t).getTime()))
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
      const time = getPurchaseTimeLabel(latestCreated);
      return [day, time].filter(Boolean).join(" • ");
    }
    if (sortedPurchaseDates.length === 0 && requirement.date) {
      const day = getPurchaseFullDayLabel(requirement.date);
      const time = getPurchaseTimeLabel(requirement.created_at);
      return [day, time].filter(Boolean).join(" • ");
    }
    if (sortedPurchaseDates.length > 1) {
      return `${getPurchaseDayLabel(sortedPurchaseDates[0])} – ${getPurchaseDayLabel(sortedPurchaseDates[sortedPurchaseDates.length - 1])}`;
    }
    return "";
  })();

  const getFarmerName = (farmerId: string) => {
    return farmers.find(f => f.id === farmerId)?.name || "Unknown Farmer";
  };

  const totalWeight = linkedPurchases.reduce((sum, p) => sum + (Number(p.gross_weight) || 0), 0);
  const totalCost = linkedPurchases.reduce((sum, p) => sum + (Number(p.net_purchase_amount) || Number(p.total_amount) || 0), 0);
  const avgRate = totalWeight > 0 ? totalCost / totalWeight : 0;

  const parseTxnAmount = (amt: string | number) => Number(String(amt ?? 0).replace(/[^0-9.]/g, '')) || 0;
  const agentTxns = (transactions || []).filter(t => t.entity_id === requirement.agent_id);
  const advanceReceived = agentTxns
    .filter(t => t.type === "Advance")
    .reduce((sum, t) => sum + parseTxnAmount(t.amount), 0);
  const paymentsReceived = agentTxns
    .filter(t => t.type === "Payment")
    .reduce((sum, t) => sum + parseTxnAmount(t.amount), 0);
  const settlementsPaid = agentTxns
    .filter(t => t.type === "Settlement")
    .reduce((sum, t) => sum + parseTxnAmount(t.amount), 0);
  const netReceived = advanceReceived + paymentsReceived - settlementsPaid;
  const creditAmount = totalCost - netReceived;
  const formatINR = (val: number) => `₹ ${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleDownloadPdf = async () => {
    // @ts-ignore
    if (typeof window === "undefined" || !window.htmlToImage || !window.jspdf) {
      alert("PDF generator libraries are still loading. Please try again in a moment.");
      return;
    }

    setIsGeneratingPdf(true);

    try {
      const element = document.getElementById("procurement-statement-content");
      if (!element) throw new Error("Procurement content not found");

      const fileName = `Procurement_${requirement.commodity}_${requirement.id.substring(0, 6).toUpperCase()}`;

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
      pdf.save(`${fileName}.pdf`);
    } catch (error: any) {
      console.error("Error generating PDF:", error);
      alert(`Failed to generate PDF. Details: ${error?.message || error}`);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleShareToWhatsApp = async () => {
    // @ts-ignore
    if (typeof window === "undefined" || !window.htmlToImage || !window.jspdf) {
      alert("PDF generator libraries are still loading. Please try again in a moment.");
      return;
    }

    setIsGeneratingPdf(true);

    try {
      const element = document.getElementById("procurement-statement-content");
      if (!element) throw new Error("Procurement content not found");

      const fileName = `Procurement_${requirement.commodity}_${requirement.id.substring(0, 6).toUpperCase()}`;

      // Use html-to-image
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
      const pdfBlob = pdf.output('blob');
      const file = new File([pdfBlob], `${fileName}.pdf`, { type: 'application/pdf' });
      const textMessage = `Hello ${agentName},\n\nHere is the Procurement Statement for ${requirement.commodity} (Order ID: ${requirement.id.substring(0, 6).toUpperCase()}):\n• Total Weight Procured: ${totalWeight.toLocaleString()} ${reqUnit}\n• Average Rate: ₹ ${avgRate.toFixed(2)} / ${reqUnit}\n• Total Amount: ${formatINR(totalCost)}\n• Advance Received: ${formatINR(advanceReceived)}${paymentsReceived > 0 ? `\n• Other Payments Received: ${formatINR(paymentsReceived)}` : ''}${settlementsPaid > 0 ? `\n• Settlement Paid / Refund: ${formatINR(settlementsPaid)}` : ''}\n• ${creditAmount > 0 ? 'Credit Amount (Due)' : creditAmount < 0 ? 'Advance Balance (Cr)' : 'Balance'}: ${formatINR(Math.abs(creditAmount))}${creditAmount === 0 ? ' (Settled)' : ''}\n• Farmer Lots: ${linkedPurchases.length}\n\nPlease find the detailed statement attached.`;

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Procurement Statement - ${requirement.commodity}`,
          text: textMessage
        });
      } else {
        const url = URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        alert("The PDF has been downloaded to your device. Opening WhatsApp now—please attach the downloaded PDF to the message.");

        const cleanPhone = agentPhone.replace(/\D/g, '');
        const phoneWithCountry = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
        window.open(`https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(textMessage)}`, '_blank');
      }
    } catch (error: any) {
      console.error("Error generating PDF:", error);
      alert(`Failed to generate PDF. Details: ${error?.message || error}`);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Procurement History" maxWidth="max-w-5xl">
      <div className="w-full space-y-6">
        {/* Top Control Bar (Print & WhatsApp) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 p-3.5 rounded-2xl print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Customer:</span>
            <span className="text-sm font-extrabold text-slate-900">{agentName}</span>
            <span className="text-xs text-slate-400 font-mono">• Order ID: {requirement.id.substring(0, 6).toUpperCase()}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl text-xs transition-colors shadow-sm flex items-center gap-1.5"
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
              onClick={handleShareToWhatsApp}
              disabled={isGeneratingPdf}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-400 text-white font-bold rounded-xl text-xs transition-all shadow-sm flex items-center gap-1.5"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs transition-colors border border-slate-300 shadow-sm flex items-center gap-1.5"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
              <span>Print Statement</span>
            </button>
          </div>
        </div>

        {/* Executive 4-KPI Total Summary Dashboard */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 print:hidden">
          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex flex-col justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Commodity</span>
            <div className="mt-1">
              <span className="text-lg font-black text-slate-800 block truncate">{requirement.commodity}</span>
              <span className="text-xs font-semibold text-slate-500">Target: {requirement.required_quantity} {reqUnit}</span>
            </div>
          </div>

          <div className="bg-blue-50/70 border border-blue-200/70 rounded-2xl p-4 flex flex-col justify-between">
            <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">Total Weight Procured</span>
            <div className="mt-1">
              <span className="text-lg font-black text-blue-800 block">
                {totalWeight.toLocaleString()} <span className="text-xs font-bold text-blue-600">{reqUnit}</span>
              </span>
              <span className="text-xs font-medium text-blue-700/80">
                {linkedPurchases.length} {linkedPurchases.length === 1 ? 'Lot' : 'Lots'} Purchased
              </span>
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200/70 rounded-2xl p-4 flex flex-col justify-between">
            <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Average Purchase Rate</span>
            <div className="mt-1">
              <span className="text-lg font-black text-amber-900 block">
                ₹ {avgRate.toFixed(2)} <span className="text-xs font-bold text-amber-700">/{reqUnit}</span>
              </span>
              <span className="text-xs font-medium text-amber-700/80">
                Weighted Average
              </span>
            </div>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200/70 rounded-2xl p-4 flex flex-col justify-between">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Total Amount</span>
            <div className="mt-1">
              <span className="text-lg font-black text-emerald-900 block truncate">
                {formatINR(totalCost)}
              </span>
              <span className="text-xs font-medium text-emerald-700/80">
                Procurement Cost
              </span>
            </div>
          </div>
        </div>

        {/* Advance Received & Credit Amount Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 print:hidden">
          <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider block">Advance Received</span>
              <span className="text-xs font-medium text-indigo-600/80">
                {paymentsReceived > 0
                  ? `Plus ${formatINR(paymentsReceived)} other payment${settlementsPaid > 0 ? `, less ${formatINR(settlementsPaid)} refund` : ''}`
                  : settlementsPaid > 0
                  ? `Less ${formatINR(settlementsPaid)} refund / settlement paid`
                  : "From Agent Ledger"}
              </span>
            </div>
            <span className="text-xl font-black text-indigo-900 whitespace-nowrap">
              {formatINR(advanceReceived)}
            </span>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center justify-between gap-3 ${
            creditAmount > 0
              ? 'bg-rose-50/80 border-rose-200/80'
              : creditAmount < 0
              ? 'bg-teal-50/80 border-teal-200/80'
              : 'bg-slate-50 border-slate-200'
          }`}>
            <div>
              <span className={`text-[11px] font-bold uppercase tracking-wider block ${
                creditAmount > 0 ? 'text-rose-700' : creditAmount < 0 ? 'text-teal-700' : 'text-slate-600'
              }`}>
                {creditAmount > 0 ? 'Credit Amount (Due)' : creditAmount < 0 ? 'Advance Balance (Cr)' : 'Credit Amount'}
              </span>
              <span className={`text-xs font-medium ${
                creditAmount > 0 ? 'text-rose-600/80' : creditAmount < 0 ? 'text-teal-600/80' : 'text-slate-500'
              }`}>
                {creditAmount > 0
                  ? 'Receivable after advance'
                  : creditAmount < 0
                  ? 'Remaining advance with us'
                  : 'Fully Settled (Nil)'}
              </span>
            </div>
            <span className={`text-xl font-black whitespace-nowrap ${
              creditAmount > 0 ? 'text-rose-900' : creditAmount < 0 ? 'text-teal-900' : 'text-slate-800'
            }`}>
              {formatINR(Math.abs(creditAmount))}
            </span>
          </div>
        </div>

        {/* Printable Statement Area (Used for WhatsApp PDF generation & Print) */}
        <div id="procurement-statement-content" className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6 print:p-0 print:border-none print:shadow-none">
          {/* Statement Header */}
          <div className="flex items-start justify-between border-b border-slate-200 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/Images/dtc-logo.jpeg" alt="Logo" className="w-full h-full object-contain" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900 uppercase tracking-wide">DURVALAKSHMI TRADING COMPANY</h2>
                <p className="text-xs text-slate-500 font-medium">APMC Market Yard, Chatrapati Sambhajinagar, Lasur Station, Maharashtra-423702</p>
                <p className="text-xs text-slate-600 font-semibold mt-0.5">Contact: 9921394183</p>
              </div>
            </div>

            <div className="text-right">
              <span className="inline-block bg-slate-900 text-white font-extrabold text-[11px] px-3 py-1 rounded-lg uppercase tracking-wider mb-1">
                Procurement Statement
              </span>
              <p className="text-xs text-slate-600 font-semibold">Date: {purchaseDateLabel}</p>
              {headerDayTimeSub && (
                <p className="text-[10px] text-slate-400 font-medium mt-0.5">{headerDayTimeSub}</p>
              )}
            </div>
          </div>

          {/* Statement Meta Info */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/80 rounded-xl p-3.5 border border-slate-100 text-xs">
            <div>
              <span className="text-slate-400 font-bold uppercase tracking-wider block text-[10px]">Customer / Agent</span>
              <span className="font-extrabold text-slate-900 text-sm mt-0.5 block">{agentName}</span>
              {agentPhone && <span className="text-slate-500 font-medium">{agentPhone}</span>}
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase tracking-wider block text-[10px]">Commodity</span>
              <span className="font-extrabold text-slate-900 text-sm mt-0.5 block">{requirement.commodity}</span>
              <span className="text-slate-500 font-medium">Target: {requirement.required_quantity} {reqUnit}</span>
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase tracking-wider block text-[10px]">Order ID</span>
              <span className="font-mono font-bold text-slate-800 text-sm mt-0.5 block">#{requirement.id.substring(0, 8).toUpperCase()}</span>
              <span className="text-slate-500 font-medium">Order Date: {new Date(requirement.date).toLocaleDateString()}</span>
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase tracking-wider block text-[10px]">Total Lots</span>
              <span className="font-extrabold text-indigo-700 text-sm mt-0.5 block">{linkedPurchases.length} Entries</span>
              <span className="text-slate-500 font-medium">Unit: {reqUnit}</span>
            </div>
          </div>

          {/* Itemized Procurement Table */}
          <div className="w-full overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F8FAFC] border-b border-slate-200">
                <tr>
                  <th className="px-3.5 py-2.5 font-bold text-slate-500 uppercase tracking-wider w-10 text-center">#</th>
                  <th className="px-3.5 py-2.5 font-bold text-slate-500 uppercase tracking-wider">Date</th>
                  <th className="px-3.5 py-2.5 font-bold text-slate-500 uppercase tracking-wider">Farmer Name</th>
                  <th className="px-3.5 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-right">Qty ({reqUnit})</th>
                  <th className="px-3.5 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-right">Rate (₹)</th>
                  <th className="px-3.5 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-right">Total Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {linkedPurchases.map((purchase, index) => (
                  <tr key={purchase.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-3.5 py-2 text-center text-slate-400 font-mono text-[11px]">{index + 1}</td>
                    <td className="px-3.5 py-2 text-slate-700 font-semibold whitespace-nowrap">
                      <div>{formatLocalDate(purchase.date)}</div>
                      {(() => {
                        const day = getPurchaseDayLabel(purchase.date);
                        const time = getPurchaseTimeLabel(purchase.created_at);
                        const sub = [day, time].filter(Boolean).join(" • ");
                        return sub ? (
                          <div className="text-[10px] font-medium text-slate-400 mt-0.5">{sub}</div>
                        ) : null;
                      })()}
                    </td>
                    <td className="px-3.5 py-2 font-bold text-slate-900">
                      {getFarmerName(purchase.farmer_id)}
                    </td>
                    <td className="px-3.5 py-2 text-right font-extrabold text-blue-700">
                      {Number(purchase.gross_weight).toLocaleString()}
                    </td>
                    <td className="px-3.5 py-2 text-right text-slate-700 font-semibold">
                      ₹ {Number(purchase.unit_price).toFixed(2)}
                    </td>
                    <td className="px-3.5 py-2 text-right font-extrabold text-slate-900">
                      ₹ {(Number(purchase.net_purchase_amount) || Number(purchase.total_amount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
                {linkedPurchases.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400 font-medium">
                      No purchases recorded for this order yet.
                    </td>
                  </tr>
                )}
              </tbody>
              {/* Table Footer with Total Summary Row */}
              {linkedPurchases.length > 0 && (
                <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900">
                  <tr>
                    <td colSpan={3} className="px-3.5 py-3 text-right font-black uppercase tracking-wider text-xs">
                      Total Summary:
                    </td>
                    <td className="px-3.5 py-3 text-right font-black text-blue-800 text-sm">
                      {totalWeight.toLocaleString()} <span className="text-[11px] font-bold text-blue-600">{reqUnit}</span>
                    </td>
                    <td className="px-3.5 py-3 text-right font-black text-amber-800 text-sm">
                      ₹ {avgRate.toFixed(2)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-black text-emerald-800 text-sm">
                      ₹ {totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Payment & Credit Summary (Included in Print / PDF / WhatsApp) */}
          <div className="flex justify-end">
            <div className="w-full sm:w-80 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs space-y-2">
              <div className="flex justify-between items-center text-slate-700">
                <span className="font-semibold">Total Procurement Amount</span>
                <span className="font-bold text-slate-900">{formatINR(totalCost)}</span>
              </div>
              <div className="flex justify-between items-center text-indigo-700">
                <span className="font-semibold">Advance Received</span>
                <span className="font-bold">
                  {advanceReceived > 0 ? `- ${formatINR(advanceReceived)}` : formatINR(0)}
                </span>
              </div>
              {paymentsReceived > 0 && (
                <div className="flex justify-between items-center text-emerald-700">
                  <span className="font-semibold">Other Payments Received</span>
                  <span className="font-bold">- {formatINR(paymentsReceived)}</span>
                </div>
              )}
              {settlementsPaid > 0 && (
                <div className="flex justify-between items-center text-amber-700">
                  <span className="font-semibold">Settlement Paid / Refund</span>
                  <span className="font-bold">+ {formatINR(settlementsPaid)}</span>
                </div>
              )}
              <div className={`flex justify-between items-center pt-2 border-t border-slate-300 text-sm font-black ${
                creditAmount > 0 ? 'text-rose-700' : creditAmount < 0 ? 'text-teal-700' : 'text-slate-800'
              }`}>
                <span>
                  {creditAmount > 0 ? 'Credit Amount (Due)' : creditAmount < 0 ? 'Advance Balance (Cr)' : 'Credit Amount (Settled)'}
                </span>
                <span>{formatINR(Math.abs(creditAmount))}</span>
              </div>
            </div>
          </div>

          {/* Signatures & Footer Note */}
          <div className="flex justify-between items-end pt-6 border-t border-slate-100 text-[11px] text-slate-500">
            <div>
              <p className="font-semibold italic">Note: This is an authentic procurement summary recorded at the Mandi yard.</p>
              <p className="mt-0.5">Thank you for your business!</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-slate-800 text-xs mb-8">For, DURVALAKSHMI TRADING COMPANY</p>
              <p className="font-semibold text-slate-600 border-t border-slate-300 pt-1 inline-block min-w-[160px] text-center">
                Authorized Signatory
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Print & Screen Styles */}
      <style dangerouslySetInnerHTML={{__html: `
        #procurement-statement-content,
        #procurement-statement-content * {
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        #procurement-statement-content::-webkit-scrollbar,
        #procurement-statement-content *::-webkit-scrollbar {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }
        @media print {
          body * { visibility: hidden; }
          #procurement-statement-content, #procurement-statement-content * { visibility: visible; }
          #procurement-statement-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 16px;
            border: none !important;
            box-shadow: none !important;
            page-break-after: avoid;
            break-after: avoid;
          }
          .print\\:hidden { display: none !important; }
          @page { size: A4 portrait; margin: 8mm; }
        }
      `}} />
    </Modal>
  );
}
