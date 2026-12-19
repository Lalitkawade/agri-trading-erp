"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useStore } from "@/store/StoreContext";
import NewPurchaseModal from "@/components/modals/NewPurchaseModal";
import EditPurchaseModal from "@/components/modals/EditPurchaseModal";

export default function TransactionsPage() {
  const { farmers, purchases: pData, deletePurchase } = useStore();

  // Modals
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedRawPurchase, setSelectedRawPurchase] = useState<any>(null);

  // Bill Preview State
  const [showBill, setShowBill] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<any>(null);

  // Filters & Search
  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "partial" | "unpaid">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Helper to filter dates
  const filterByMonth = useCallback((dateStr: string, filterYYYYMM: string) => {
    if (!filterYYYYMM || filterYYYYMM === "all") return true;
    if (!dateStr) return false;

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
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const purchases = useMemo(() => {
    return (pData || []).map(p => {
      const grossAmt = p.total_amount || 0;
      const hamali = p.hamali !== undefined ? p.hamali : (p.gross_weight * 0.07);
      const tolai = p.tolai !== undefined ? p.tolai : (p.gross_weight * 0.03);
      const netAmount = grossAmt - hamali - tolai;
      const netPayable = p.net_payable !== undefined ? p.net_payable : netAmount;

      let status: "paid" | "partial" | "unpaid" = "unpaid";
      if (netPayable <= 0.01 && netAmount > 0) {
        status = "paid";
      } else if (netPayable < netAmount && netPayable > 0) {
        status = "partial";
      }

      return {
        id: p.receipt_no,
        date: p.date,
        time: extractTime(p.created_at),
        farmer: farmerMap.get(p.farmer_id) || "Unknown Farmer",
        commodity: p.commodity,
        gross: Number(p.gross_weight) || 0,
        unit: p.unit || "Kg",
        waste: Number(p.expected_waste) || 0,
        rate: Number(p.unit_price) || 0,
        amount: grossAmt,
        hamali: hamali,
        tolai: tolai,
        netAmount: netAmount,
        netPayable: netPayable,
        status: status,
        raw: p
      };
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [pData, farmerMap]);

  // Filtered by Month, Status, and Search query
  const filteredPurchases = useMemo(() => {
    return purchases.filter(p => {
      // Month
      if (!filterByMonth(p.date, selectedMonth)) return false;

      // Status
      if (statusFilter !== "all" && p.status !== statusFilter) return false;

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesId = p.id.toLowerCase().includes(q);
        const matchesFarmer = p.farmer.toLowerCase().includes(q);
        const matchesCommodity = p.commodity.toLowerCase().includes(q);
        if (!matchesId && !matchesFarmer && !matchesCommodity) return false;
      }

      return true;
    });
  }, [purchases, selectedMonth, statusFilter, searchQuery, filterByMonth]);

  // Totals for the currently selected filter view
  const monthTotals = useMemo(() => {
    const list = purchases.filter(p => filterByMonth(p.date, selectedMonth));
    const totalAmount = list.reduce((sum, p) => sum + p.netAmount, 0);
    const totalWeight = list.reduce((sum, p) => sum + p.gross, 0);
    const totalUnpaid = list.reduce((sum, p) => sum + (p.netPayable > 0 ? p.netPayable : 0), 0);
    const totalPaid = Math.max(0, totalAmount - totalUnpaid);
    return {
      count: list.length,
      totalAmount,
      totalWeight,
      totalPaid,
      totalUnpaid
    };
  }, [purchases, selectedMonth, filterByMonth]);

  const totalPages = Math.ceil(filteredPurchases.length / itemsPerPage);
  const paginatedPurchases = useMemo(() => {
    return filteredPurchases.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  }, [filteredPurchases, currentPage, itemsPerPage]);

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

  // Robust Iframe Print handler for Bill
  const handlePrintBill = () => {
    const printContent = document.getElementById('farmer-bill-printable');
    if (!printContent) {
      window.print();
      return;
    }

    const existingIframe = document.getElementById('farmer-bill-iframe');
    if (existingIframe) existingIframe.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'farmer-bill-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc || !iframe.contentWindow) {
      window.print();
      return;
    }

    const stylesHtml = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map(el => el.outerHTML)
      .join('\n');

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <base href="${window.location.origin}/" />
          <title>Farmer Bill - ${selectedPurchase?.id || 'Receipt'}</title>
          ${stylesHtml}
          <style>
            @page { size: A4 portrait; margin: 0; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: white !important;
              color: black !important;
              width: 100% !important;
              height: 100% !important;
              overflow: hidden !important;
            }
            @media print {
              @page { size: A4 portrait; margin: 0; }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                width: 210mm !important;
                height: 296mm !important;
                background: white !important;
                visibility: visible !important;
                overflow: hidden !important;
              }
              body * {
                visibility: visible !important;
              }
              .print\\:hidden { display: none !important; }
            }
            .print-wrapper {
              display: flex !important;
              flex-direction: column !important;
              align-items: center !important;
              justify-content: center !important;
              width: 210mm !important;
              height: 296mm !important;
              margin: 0 auto !important;
              padding: 0 !important;
              gap: 3mm !important;
            }
            .print-wrapper > div {
              box-shadow: none !important;
              break-inside: avoid !important;
              page-break-inside: avoid !important;
              margin-top: 0 !important;
              margin-bottom: 0 !important;
            }
            .receipt-copy {
              width: 195mm !important;
              height: 138mm !important;
              max-height: 138mm !important;
              overflow: hidden !important;
              margin: 0 auto !important;
            }
            table { width: 100%; border-collapse: collapse; }
            img { max-width: 100%; }
          </style>
        </head>
        <body>
          <div class="print-wrapper">
            ${printContent.innerHTML}
          </div>
        </body>
      </html>
    `);
    doc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (e) {
        window.print();
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) document.body.removeChild(iframe);
        }, 1500);
      }
    };

    const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"]'));
    const imgs = Array.from(doc.querySelectorAll('img'));
    const waitPromises = [
      ...links.map(link => new Promise<void>(resolve => {
        if ((link as HTMLLinkElement).sheet) return resolve();
        link.addEventListener('load', () => resolve(), { once: true });
        link.addEventListener('error', () => resolve(), { once: true });
      })),
      ...imgs.map(img => new Promise<void>(resolve => {
        if (img.complete) return resolve();
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      }))
    ];

    Promise.all(waitPromises).then(() => setTimeout(triggerPrint, 100));
    setTimeout(triggerPrint, 1500);
  };

  return (
    <div className="w-full space-y-5 pb-12 animate-in fade-in duration-200">

      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 min-h-[58px]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[26px] font-black text-slate-900 tracking-tight">Purchases</h1>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Procurement
            </span>
          </div>
          <p className="text-[13px] text-slate-500 font-medium mt-0.5">
            Manage, record, and audit farmer procurement purchases and bill slips.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            onClick={() => setIsPurchaseModalOpen(true)}
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 hover:shadow"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            New Purchase
          </button>
        </div>
      </div>

      {/* 2. Responsive 4-KPI Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Spend */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Total Purchases</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
              ₹ {monthTotals.totalAmount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">{monthTotals.count} entries this month</p>
          </div>
        </div>

        {/* Total Weight */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Total Quantity</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21 16-4 4-4-4" /><path d="M17 20V4" /><path d="m3 8 4-4 4 4" /><path d="M7 4v16" /></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
              {monthTotals.totalWeight.toLocaleString("en-IN", { maximumFractionDigits: 0 })} Kg
            </span>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Total procured weight</p>
          </div>
        </div>

        {/* Paid Amount */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider truncate">Settled / Paid</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-emerald-600 tracking-tight block truncate">
              ₹ {monthTotals.totalPaid.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-emerald-600/70 font-semibold mt-0.5 truncate">Paid to farmers</p>
          </div>
        </div>

        {/* Pending Payable */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider truncate">Payable Balance</span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-rose-600 tracking-tight block truncate">
              ₹ {monthTotals.totalUnpaid.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-rose-600/70 font-semibold mt-0.5 truncate">Outstanding balance</p>
          </div>
        </div>
      </div>

      {/* 3. Controls Toolbar: Search, Month Picker, and Status Filters */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 sm:p-3 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">

        {/* Quick Search */}
        <div className="relative flex-1">
          <svg className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            placeholder="Search by Receipt No, Farmer name, or Commodity..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            className="w-full pl-9 pr-8 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-emerald-500 focus:bg-white transition-all text-slate-800 placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-md text-xs"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 self-stretch md:self-auto">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">Month:</span>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => { setSelectedMonth(e.target.value); setCurrentPage(1); }}
            className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer w-full md:w-auto"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto self-stretch md:self-auto justify-between md:justify-start">
          {[
            { id: "all", label: "All" },
            { id: "paid", label: "Paid" },
            { id: "partial", label: "Partial" },
            { id: "unpaid", label: "Unpaid" },
          ].map((status) => (
            <button
              key={status.id}
              onClick={() => { setStatusFilter(status.id as any); setCurrentPage(1); }}
              className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap transition-all ${statusFilter === status.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              {status.label}
            </button>
          ))}
        </div>

      </div>

      {/* 4A. Mobile Card View (< md) */}
      <div className="md:hidden space-y-3">
        {paginatedPurchases.length === 0 ? (
          <div className="bg-white border border-slate-200/90 rounded-xl p-8 text-center text-slate-400 text-xs italic">
            No purchases found matching your filter criteria.
          </div>
        ) : (
          paginatedPurchases.map((purchase) => (
            <div key={purchase.id} className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs space-y-3">

              {/* Card Top: Receipt No + Date + Status Badge */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                    {purchase.id}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {purchase.date} {purchase.time && `• ${purchase.time}`}
                  </span>
                </div>

                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${purchase.status === 'paid'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : purchase.status === 'partial'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}>
                  {purchase.status === 'paid' ? 'Paid' : purchase.status === 'partial' ? 'Partial' : 'Unpaid'}
                </span>
              </div>

              {/* Farmer & Commodity */}
              <div>
                <div className="text-sm font-black text-slate-900">{purchase.farmer}</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                    {purchase.commodity}
                  </span>
                  <span className="text-xs font-bold text-slate-600">
                    {purchase.gross.toLocaleString()} {purchase.unit}
                  </span>
                  {purchase.waste > 0 && (
                    <span className="text-[10px] font-semibold text-amber-600">
                      ({purchase.waste} {purchase.unit} waste)
                    </span>
                  )}
                </div>
              </div>

              {/* 2-Stat Row: Rate & Net Payable */}
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded-lg border border-slate-100 text-center">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Unit Rate</span>
                  <span className="text-xs font-bold text-slate-700 block mt-0.5">
                    ₹ {purchase.rate.toLocaleString()} / {purchase.unit}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Amount</span>
                  <span className="text-xs font-black text-slate-900 block mt-0.5">
                    ₹ {purchase.netAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  onClick={() => { setSelectedPurchase(purchase); setShowBill(true); }}
                  className="flex-1 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                  <span>View Bill</span>
                </button>
                <button
                  onClick={() => {
                    const raw = pData?.find(p => p.receipt_no === purchase.id);
                    if (raw) {
                      setSelectedRawPurchase(raw);
                      setIsEditModalOpen(true);
                    }
                  }}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-blue-50 text-blue-600 rounded-lg text-xs font-bold transition-colors shadow-xs"
                >
                  Edit
                </button>
                <button
                  onClick={async () => {
                    if (confirm(`Are you sure you want to delete purchase ${purchase.id}?`)) {
                      const raw = pData?.find(p => p.receipt_no === purchase.id);
                      if (raw) {
                        await deletePurchase(raw.id);
                      }
                    }
                  }}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-rose-50 text-rose-600 rounded-lg text-xs font-bold transition-colors shadow-xs"
                >
                  Delete
                </button>
              </div>

            </div>
          ))
        )}
      </div>

      {/* 4B. Desktop Table View (>= md) */}
      <div className="hidden md:block bg-white rounded-xl shadow-xs border border-slate-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-200/90 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="px-5 py-3">Receipt No.</th>
                <th className="px-5 py-3">Date & Time</th>
                <th className="px-5 py-3">Farmer & Commodity</th>
                <th className="px-5 py-3 text-right">Quantity (Kg)</th>
                <th className="px-5 py-3 text-right">Net Amount (₹)</th>
                <th className="px-5 py-3 text-center">Status</th>
                <th className="px-5 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedPurchases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400 italic">
                    No purchases found for this month or search filter.
                  </td>
                </tr>
              ) : (
                paginatedPurchases.map((purchase) => (
                  <tr key={purchase.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Receipt No */}
                    <td className="px-5 py-3.5">
                      <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {purchase.id}
                      </span>
                    </td>

                    {/* Date & Time */}
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-800">{purchase.date}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{purchase.time}</div>
                    </td>

                    {/* Farmer & Commodity */}
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{purchase.farmer}</div>
                      <div className="inline-block mt-0.5 bg-slate-100 text-slate-700 text-[10px] font-bold px-1.5 py-0.2 rounded">
                        {purchase.commodity}
                      </div>
                    </td>

                    {/* Quantity */}
                    <td className="px-5 py-3.5 text-right font-medium text-slate-800">
                      <span className="font-bold">{purchase.gross.toLocaleString()}</span> {purchase.unit}
                      {purchase.waste > 0 && (
                        <div className="text-[10px] text-amber-600 font-semibold mt-0.5">
                          -{purchase.waste} waste
                        </div>
                      )}
                    </td>

                    {/* Net Amount */}
                    <td className="px-5 py-3.5 text-right font-black text-slate-900 text-sm">
                      ₹ {purchase.netAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </td>

                    {/* Status */}
                    <td className="px-5 py-3.5 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${purchase.status === 'paid'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : purchase.status === 'partial'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                        {purchase.status === 'paid' ? 'Paid' : purchase.status === 'partial' ? 'Partial' : 'Unpaid'}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => { setSelectedPurchase(purchase); setShowBill(true); }}
                          className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-2.5 py-1 rounded-lg transition-colors shadow-xs"
                          title="View Bill Slip"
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
                          className="bg-white border border-slate-200 hover:bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-lg transition-colors shadow-xs"
                          title="Edit Purchase"
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            if (confirm(`Are you sure you want to delete purchase ${purchase.id}?`)) {
                              const raw = pData?.find(p => p.receipt_no === purchase.id);
                              if (raw) {
                                await deletePurchase(raw.id);
                              }
                            }
                          }}
                          className="bg-white border border-slate-200 hover:bg-rose-50 text-rose-600 text-xs font-bold px-2.5 py-1 rounded-lg transition-colors shadow-xs"
                          title="Delete Purchase"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Desktop Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">
              Showing <span className="font-bold text-slate-800">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-bold text-slate-800">{Math.min(currentPage * itemsPerPage, filteredPurchases.length)}</span> of <span className="font-bold text-slate-800">{filteredPurchases.length}</span> entries
            </p>
            <div className="flex gap-1.5">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-700 font-bold text-xs disabled:opacity-40 transition-colors"
              >
                Previous
              </button>
              <div className="flex items-center px-2 text-xs font-bold text-slate-600">
                {currentPage} / {totalPages}
              </div>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-700 font-bold text-xs disabled:opacity-40 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4C. Mobile Pagination (< md) */}
      {totalPages > 1 && (
        <div className="md:hidden flex items-center justify-between bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="text-xs font-bold text-slate-600">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}

      {/* 5. Bill Preview Modal */}
      {showBill && selectedPurchase && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs z-[60] overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible print:h-auto">
          <div className="min-h-screen flex flex-col items-center justify-start p-2 sm:p-6 print:min-h-0 print:p-0 print:block">
            <div className="print-modal w-full max-w-4xl flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:border-none print:shadow-none print:rounded-none print:w-full print:max-w-none print:static">

              {/* Responsive Sticky Toolbar */}
              <div className="bg-slate-900 text-white p-3 sm:px-5 sm:py-3.5 print:hidden sticky top-0 z-20 shadow-md border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center shrink-0 text-emerald-400">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base leading-tight">Farmer Bill Slip</h3>
                    <p className="text-[11px] text-slate-400 font-medium hidden sm:block">Receipt {selectedPurchase.id} • {selectedPurchase.farmer}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePrintBill}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                    <span>Print / प्रिंट</span>
                  </button>
                  <button
                    onClick={() => setShowBill(false)}
                    className="text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  >
                    ✕ Close
                  </button>
                </div>
              </div>

              {/* Document Container */}
              <div className="w-full flex bg-slate-100 p-4 sm:p-8 rounded-b-xl print:bg-white print:p-0 print:rounded-none overflow-x-auto print:overflow-visible">
                <div className="flex flex-col gap-4 print:gap-0 w-fit shrink-0 items-center mx-auto" id="farmer-bill-printable">

                  {/* Original Copy */}
                  <div className="receipt-copy bg-white shadow-md print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[140mm] print:h-[138mm] relative text-black flex flex-col">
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
                        <span>पावती क्र. (Receipt No): {selectedPurchase.id}</span>
                        <span>दिनांक (Date): {selectedPurchase.date}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-2 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {selectedPurchase.farmer}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {selectedPurchase.commodity}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {selectedPurchase.gross.toLocaleString()} {selectedPurchase.unit || 'Kg'}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {selectedPurchase.rate} / {selectedPurchase.unit || 'Kg'}</p>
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
                  <div className="receipt-copy bg-white shadow-md print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[140mm] print:h-[138mm] relative text-black flex flex-col font-sans">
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
                        <span>पावती क्र. (Receipt No): {selectedPurchase.id}</span>
                        <span>दिनांक (Date): {selectedPurchase.date}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-2 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {selectedPurchase.farmer}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {selectedPurchase.commodity}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {selectedPurchase.gross.toLocaleString()} {selectedPurchase.unit || 'Kg'}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {selectedPurchase.rate} / {selectedPurchase.unit || 'Kg'}</p>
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

      {/* Modals */}
      <NewPurchaseModal isOpen={isPurchaseModalOpen} onClose={() => setIsPurchaseModalOpen(false)} />
      <EditPurchaseModal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} rawPurchase={selectedRawPurchase} />
    </div>
  );
}
