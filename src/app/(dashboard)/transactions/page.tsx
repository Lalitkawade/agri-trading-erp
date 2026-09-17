"use client";

import { useState, useEffect, useMemo, useCallback, useTransition } from "react";
import Link from "next/link";
import { supabase } from "@/utils/supabase/client";
import { useStore } from "@/store/StoreContext";
import NewPurchaseModal from "@/components/modals/NewPurchaseModal";
import NewSaleModal from "@/components/modals/NewSaleModal";
import NewConsignmentModal from "@/components/modals/NewConsignmentModal";
import SettlePurchaseModal from "@/components/modals/SettlePurchaseModal";
import PrintInvoice from "@/components/PrintInvoice";

type TabType = "Purchases" | "Sales" | "Consignments";

export default function TransactionsPage() {
  const { farmers, customers, agents, purchases: pData, sales: sData, consignments: cData, settleConsignment } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>("Purchases");
  const [isPending, startTransition] = useTransition();
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");
    if (type === "sale") setActiveTab("Sales");
    else if (type === "consignments") setActiveTab("Consignments");
    else if (type === "purchase") setActiveTab("Purchases");
  }, []);

  // Modals
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [isConsignmentModalOpen, setIsConsignmentModalOpen] = useState(false);

  // Purchase State
  const [showBill, setShowBill] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<any>(null);

  // Sales State
  const [showInvoice, setShowInvoice] = useState(false);
  const [selectedSale, setSelectedSale] = useState<any>(null);

  // Consignment State
  const [showDispatchBill, setShowDispatchBill] = useState(false);
  const [showSettle, setShowSettle] = useState(false);
  const [showTrack, setShowTrack] = useState(false);
  const [selectedConsignment, setSelectedConsignment] = useState<any>(null);

  const [settleRate, setSettleRate] = useState<number | "">("");
  const [settleCommissionPercent, setSettleCommissionPercent] = useState<number | "">("");
  const [settleOtherCharges, setSettleOtherCharges] = useState<number | "">("");

  const calcGrossSale = selectedConsignment ? (selectedConsignment.quantity || 0) * (Number(settleRate) || 0) : 0;
  const calcCommissionAmount = calcGrossSale * (Number(settleCommissionPercent) || 0) / 100;
  const calcNetRealization = calcGrossSale - calcCommissionAmount - (Number(settleOtherCharges) || 0);

  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Helper to filter dates
  const filterByMonth = useCallback((dateStr: string, filterYYYYMM: string) => {
    if (!filterYYYYMM || filterYYYYMM === "All Months") return true;
    if (!dateStr) return false;

    if (dateStr === "Today" || dateStr === "Yesterday") {
      // For mock purposes, assume Today/Yesterday are August 2026
      return filterYYYYMM === "2026-08";
    }

    // Fast path for YYYY-MM-DD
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

  // Map relationships for display
  const farmerMap = useMemo(() => new Map((farmers || []).map(f => [f.id, f.name])), [farmers]);
  const customerMap = useMemo(() => new Map((customers || []).map(c => [c.id, c])), [customers]);
  const agentMap = useMemo(() => new Map((agents || []).map(a => [a.id, a.name])), [agents]);

  const extractTime = (isoString?: string) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const purchases = useMemo(() => {
    return (pData || []).map(p => {
      const grossAmt = p.total_amount || 0;
      const hamali = grossAmt * 0.0173;
      const tolai = grossAmt * 0.0074;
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
        netAmount: netAmount,
        netPayable: p.net_payable !== undefined ? p.net_payable : netAmount
      };
    });
  }, [pData, farmerMap]);

  const sales = useMemo(() => {
    return (sData || []).map(s => {
      const cust = customerMap.get(s.customer_id);
      return {
        id: s.invoice_no,
        date: s.date,
        time: extractTime(s.created_at),
        customer: cust ? cust.name : "Unknown",
        customerData: cust || {},
        commodity: s.commodity,
        quantity: s.quantity,
        unit: s.unit || "Qtl",
        rate: s.rate || 0,
        amount: s.total_amount,
        status: s.status || 'Pending',
        advanceReceived: s.advance_received || 0,
        netReceivable: s.net_receivable !== undefined ? s.net_receivable : s.total_amount,
        brokerName: s.broker_name,
        vehicleOwner: s.vehicle_owner,
        vehicleNo: s.vehicle_no,
        transportName: s.transport_name,
        driverName: s.driver_name,
        driverMobile: s.driver_mobile,
        licenseNo: s.driver_license
      };
    });
  }, [sData, customerMap]);

  const consignments = useMemo(() => {
    return (cData || []).map(c => ({
      id: c.dispatch_no,
      date: c.date,
      time: extractTime(c.created_at),
      agent: agentMap.get(c.agent_id) || "Unknown",
      commodity: c.commodity,
      quantity: c.quantity,
      unit: c.unit,
      status: c.status,
      estValue: c.net_realization || c.gross_sale || 0,
      vehicleNo: c.vehicle_no,
      transporter: c.transporter,
      freightCost: c.freight_cost
    }));
  }, [cData, agentMap]);

  const consignmentsPLByMonth = useMemo(() => {
    const plMap = new Map<string, any[]>();
    (cData || []).forEach(c => {
      if (!c.date || c.status !== 'Settled') return;
      const month = c.date.substring(0, 7); // YYYY-MM
      const plItem = {
        id: c.dispatch_no,
        date: c.date,
        client: agentMap.get(c.agent_id) || "Unknown",
        item: c.commodity,
        qty: `${c.quantity} ${c.unit}`,
        rawQty: c.quantity || 1,
        grossSale: c.gross_sale || 0,
        commPercent: c.commission_percent || 0,
        netRealization: c.net_realization || 0,
        costBasis: 0, // Would need cost tracking implementation
        netPL: (c.net_realization || 0) - 0
      };
      if (!plMap.has(month)) plMap.set(month, []);
      plMap.get(month)!.push(plItem);
    });

    return Array.from(plMap.entries()).map(([month, items]) => ({
      month,
      consignments: items
    })).sort((a, b) => b.month.localeCompare(a.month));
  }, [cData, agentMap]);

  const loading = false; // Synchronous from context

  // Apply filters
  const filteredPurchases = useMemo(() =>
    purchases.filter(p => filterByMonth(p.date, selectedMonth)),
    [purchases, selectedMonth, filterByMonth]);

  const filteredSales = useMemo(() =>
    sales.filter(s => filterByMonth(s.date, selectedMonth)),
    [sales, selectedMonth, filterByMonth]);

  const filteredConsignments = useMemo(() =>
    consignments.filter(c => filterByMonth(c.date, selectedMonth) && c.status !== 'Settled'),
    [consignments, selectedMonth, filterByMonth]);

  const filteredConsignmentsPLByMonth = useMemo(() =>
    consignmentsPLByMonth.filter(m => !selectedMonth || selectedMonth === "All Months" || m.month === selectedMonth),
    [consignmentsPLByMonth, selectedMonth]);

  // Handle opening specific views from dashboard search
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewId = params.get("viewId");
    if (!viewId) return;

    if (activeTab === "Purchases" && purchases.length > 0) {
      const p = purchases.find(p => p.id === viewId);
      if (p && !showBill && selectedPurchase?.id !== p.id) {
        setSelectedPurchase(p);
        setShowBill(true);
      }
    } else if (activeTab === "Sales" && sales.length > 0) {
      const s = sales.find(s => s.id === viewId);
      if (s && !showInvoice && selectedSale?.id !== s.id) {
        setSelectedSale(s);
        setShowInvoice(true);
      }
    } else if (activeTab === "Consignments" && consignments.length > 0) {
      const c = consignments.find(c => c.id === viewId);
      if (c && !showDispatchBill && selectedConsignment?.id !== c.id) {
        setSelectedConsignment(c);
        setShowDispatchBill(true);
      }
    }
  }, [activeTab, purchases, sales, consignments, showBill, showInvoice, showDispatchBill, selectedPurchase, selectedSale, selectedConsignment]);

  return (
    <div className="w-full">
      {/* Title & Actions Row */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 mb-6 border-b border-[#E7EAF0] pb-4">
        <div>
          <h1 className="text-[28px] font-black tracking-tight text-[#0F172A] mb-1 leading-none">Transactions</h1>
          <p className="text-[#64748B] text-[13px] font-medium leading-none">Manage purchases, sales, and consignments.</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {activeTab === "Purchases" && (
            <button onClick={() => setIsPurchaseModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2 whitespace-nowrap">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              New Purchase
            </button>
          )}
          {activeTab === "Sales" && (
            <button onClick={() => setIsSaleModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2 whitespace-nowrap">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              New Sale
            </button>
          )}
          {activeTab === "Consignments" && (
            <button onClick={() => setIsConsignmentModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2 whitespace-nowrap">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              New Dispatch
            </button>
          )}
        </div>
      </div>

      {/* Tabs Row - Fixed Height */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center mb-6 gap-4 sm:h-[44px]">
        <div className="flex overflow-x-auto hide-scrollbar h-full w-full sm:w-auto pb-2 sm:pb-0">
          {(["Purchases", "Sales", "Consignments"] as TabType[]).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                startTransition(() => {
                  setActiveTab(tab);
                });
              }}
              className={`px-6 h-full text-[14px] font-semibold whitespace-nowrap border-b-2 transition-colors flex items-center ${activeTab === tab
                ? "border-[#16A34A] text-[#16A34A]"
                : "border-transparent text-[#64748B] hover:text-[#0F172A] hover:border-[#CBD5E1]"
                } ${isPending ? "opacity-70" : ""}`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 shrink-0 h-full">
          <label className="text-[13px] font-semibold text-[#64748B] whitespace-nowrap">Filter Month:</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="border border-[#E2E8F0] rounded-[8px] px-3 py-1.5 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-shadow text-[13px] text-[#0F172A] bg-white h-[36px]"
          />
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
                      {purchase.netPayable > 0 && (
                        <button
                          onClick={() => { setSelectedPurchase(purchase); setShowSettleModal(true); }}
                          className="bg-green-50 border border-green-200 hover:bg-green-600 hover:text-white text-green-700 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm"
                        >
                          Pay Now
                        </button>
                      )}
                      <button
                        onClick={() => { setSelectedPurchase(purchase); setShowBill(true); }}
                        className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm"
                      >
                        View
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

      {activeTab === "Sales" && (
        <div className="w-full overflow-x-auto border border-[#E7EAF0] rounded-[14px] bg-[#FFFFFF] shadow-[0_2px_8px_rgba(15,23,42,0.04)] mb-8">
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-[800px]">
            <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
              <tr className="h-[44px]">
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Invoice No.</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Date & Time</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[20%]">Customer & Commodity</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Quantity Sold</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Total Amount</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[10%]">Status</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[14%]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {filteredSales.map((sale) => (
                <tr key={sale.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-5 py-4 text-center">
                    <span className="font-bold text-[#0F172A] block text-[13px]">{sale.id}</span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="text-[#0F172A] font-semibold block text-[13px] flex items-center justify-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                      {sale.date}
                    </span>
                    <span className="text-[#64748B] text-[11px] mt-0.5 flex items-center justify-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                      {sale.time}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="font-medium text-[#0F172A] block text-[13px]">{sale.customer}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] text-[#2563EB] border border-[#DBEAFE] mt-1 justify-center">
                      {sale.commodity}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="font-semibold text-[#0F172A] text-[13px]">{sale.quantity.toLocaleString()} <span className="font-normal text-[12px] text-[#64748B]">{sale.unit}</span></span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="font-bold text-[#0F172A] text-[14px]">₹ {sale.amount.toLocaleString()}</span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    {sale.netReceivable <= 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#16A34A] border border-green-200">
                        Paid
                      </span>
                    ) : sale.advanceReceived > 0 ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#D97706] border border-orange-200">
                          Partial
                        </span>
                        <span className="text-[10px] text-[#64748B] font-semibold">₹ {sale.netReceivable.toLocaleString()} Pending</span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF2F2] text-[#EF4444] border border-red-200">
                        Unpaid
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button
                        onClick={() => { setSelectedSale(sale); setShowInvoice(true); }}
                        className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm"
                      >
                        Invoice
                      </button>
                      <button
                        onClick={() => alert("Edit Sale feature coming soon!")}
                        className="bg-blue-50 border border-blue-200 hover:bg-blue-600 hover:text-white text-blue-600 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm"
                      >
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-[#64748B] text-[13px]">
                    No sales found for this month.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "Consignments" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 mb-8 w-full">
          {/* Left Column: Active Dispatches */}
          <div className="xl:col-span-5 flex flex-col min-h-[400px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[16px] font-bold text-[#0F172A] uppercase tracking-tight">Active Dispatches</h3>
              <span className="text-[11px] font-bold px-2 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-md shadow-sm">{filteredConsignments.length} Pending</span>
            </div>
            <div className="flex-1 w-full overflow-x-auto border border-[#E7EAF0] rounded-[14px] bg-[#FFFFFF] shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
              <table className="w-full text-left border-collapse whitespace-nowrap min-w-[500px]">
                <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                  <tr className="h-[44px]">
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[15%]">No.</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[15%]">Date & Time</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[20%]">Agent</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[20%]">Item</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[15%]">Status</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[15%]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAF0]">
                  {filteredConsignments.map((consignment) => (
                    <tr key={consignment.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-4 py-3 text-center">
                        <span className="font-bold text-[#0F172A] block text-[13px]">{consignment.id}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-[#0F172A] font-semibold block text-[13px] flex items-center justify-center gap-1">
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                          {consignment.date}
                        </span>
                        <span className="text-[#64748B] text-[11px] mt-0.5 flex items-center justify-center gap-1">
                          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                          {consignment.time}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-medium text-[#0F172A] block text-[13px]">{consignment.agent}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-medium text-[#0F172A] text-[13px] block">{consignment.commodity}</span>
                        <span className="text-[12px] font-medium text-[#64748B] mt-0.5 block">{consignment.quantity.toLocaleString()} {consignment.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border shadow-sm ${consignment.status === 'Sold' ? 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]' : 'bg-[#FAF5FF] text-[#9333EA] border-[#F3E8FF]'
                          }`}>
                          {consignment.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex justify-center gap-2">
                          <button onClick={() => { setSelectedConsignment(consignment); setShowDispatchBill(true); }} className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm">
                            Print
                          </button>
                          <button onClick={() => { setSelectedConsignment(consignment); setSettleOtherCharges(consignment.freightCost || ""); setShowSettle(true); }} className="bg-green-50 border border-green-200 hover:bg-green-600 hover:text-white text-green-700 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors shadow-sm">
                            Settle
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredConsignments.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-[#64748B] text-[13px]">No active consignments found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Column: Consignments P&L */}
          <div className="xl:col-span-7 flex flex-col min-h-[400px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[16px] font-bold text-[#0F172A] uppercase tracking-tight">Consignments P&L</h3>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold px-2 py-1 bg-green-50 text-green-700 border border-green-200 rounded-md shadow-sm hidden sm:inline-block">Settled</span>
                <button onClick={() => window.print()} className="flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors shadow-sm">
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                  Print
                </button>
              </div>
            </div>

            <div className="flex-1 w-full overflow-x-auto border border-[#E7EAF0] rounded-[14px] bg-[#FFFFFF] shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
              {filteredConsignmentsPLByMonth.length > 0 ? (
                filteredConsignmentsPLByMonth.map((monthGroup, idx) => (
                  <div key={monthGroup.month} className={`${idx !== 0 ? 'border-t border-[#E7EAF0]' : ''}`}>
                    <div className="bg-[#F8FAFC] px-4 py-2 border-b border-[#E7EAF0]">
                      <span className="text-[11px] font-bold text-[#475569] uppercase tracking-wider">{monthGroup.month}</span>
                    </div>
                    <table className="w-full text-left border-collapse whitespace-nowrap min-w-[700px]">
                      <thead className="bg-[#FFFFFF] border-b border-[#E7EAF0]">
                        <tr className="h-[36px]">
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-center">ID & Agent</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-center">Date</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-center">Item (Qty)</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-center">Rate</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-center">Gross</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-center">Comm.</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#0F172A] uppercase tracking-wider text-center">Net</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7EAF0]">
                        {monthGroup.consignments.map((con: any) => {
                          const commissionVal = con.grossSale * (con.commPercent / 100);
                          const netRealization = con.grossSale - commissionVal;
                          const rate = con.grossSale / (con.rawQty || 1);

                          return (
                            <tr key={con.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-4 py-3 text-center">
                                <span className="font-bold text-[#0F172A] block text-[12px]">{con.id}</span>
                                <span className="text-[11px] text-[#64748B] block mt-0.5">{con.client}</span>
                              </td>
                              <td className="px-4 py-3 text-center">
                                <span className="text-[11px] font-medium text-[#475569]">
                                  {con.date}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-center">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#F0FDF4] text-[#16A34A] border border-[#DCFCE7] mb-1 justify-center">
                                  {con.item}
                                </span>
                                <span className="text-[11px] font-bold text-[#475569] block">{con.qty}</span>
                              </td>
                              <td className="px-4 py-3 text-center font-medium text-[#475569] text-[12px]">
                                ₹ {rate.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3 text-center font-medium text-[#475569] text-[12px]">
                                ₹ {con.grossSale.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-center text-[#EA580C] font-medium text-[11px]">
                                -{con.commPercent}% <br /><span className="text-[9px] text-[#F97316] font-normal">(₹ {commissionVal.toLocaleString()})</span>
                              </td>
                              <td className="px-4 py-3 text-center font-bold text-[13px] text-[#0F172A]">
                                ₹ {netRealization.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))
              ) : (
                <div className="text-center py-12">
                  <p className="text-[#64748B] font-medium text-[13px]">No settled consignments found.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Dispatch Chalan Print Preview Modal (Transactions) */}
      {showDispatchBill && selectedConsignment && (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col print-modal">
            <div className="bg-[#0F172A] text-white p-4 flex justify-between items-center print:hidden">
              <h3 className="font-bold">Dispatch Chalan</h3>
              <button onClick={() => setShowDispatchBill(false)} className="text-slate-400 hover:text-white">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <div className="p-8 font-mono text-sm space-y-4 text-[#0F172A]">
              <div className="text-center pb-4 border-b border-dashed border-gray-300">
                <h2 className="text-xl font-bold">Durvalakashmi TRADING CO.</h2>
                <p>Dispatch Chalan / पोहोच पावती</p>
              </div>
              <div className="flex justify-between">
                <span>Date: {selectedConsignment.date}</span>
                <span>Chalan No: {selectedConsignment.id}</span>
              </div>
              <div className="py-2 border-b border-dashed border-gray-300">
                <p>Agent: {selectedConsignment.agent}</p>
                <p>Commodity: {selectedConsignment.commodity}</p>
                <p>Vehicle No: {selectedConsignment.vehicleNo || 'N/A'}</p>
                <p>Transporter: {selectedConsignment.transporter || 'N/A'}</p>
              </div>
              <div className="flex justify-between pb-2 text-gray-900 font-bold">
                <span>Quantity:</span>
                <span>{selectedConsignment.quantity} {selectedConsignment.unit}</span>
              </div>
              <div className="flex justify-between pt-2 pb-4 text-gray-900 font-bold border-t border-dashed border-gray-300">
                <span>Transport Charges:</span>
                <span>₹ {selectedConsignment.freightCost || 0}</span>
              </div>
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-3 print:hidden">
              <button onClick={() => setShowDispatchBill(false)} className="px-4 py-2 text-gray-600 font-medium">Close</button>
              <button onClick={() => window.print()} className="bg-[#16A34A] hover:bg-green-700 text-white px-6 py-2 rounded font-medium flex items-center gap-2 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                Print / प्रिंट करा
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bill Preview Modal (Purchases) */}
      {showBill && selectedPurchase && (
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
                  <button onClick={() => setShowBill(false)} className="bg-gray-700 hover:bg-gray-600 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors">
                    Close
                  </button>
                </div>
              </div>

              {/* Document */}
              <div className="w-full flex bg-gray-300 p-4 sm:p-8 rounded-b-xl print:bg-white print:p-0 print:rounded-none overflow-x-auto">
                <div className="flex flex-col gap-4 print:gap-0 w-fit shrink-0 items-center mx-auto">

                  {/* Original Copy */}
                  <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[135mm] relative text-black flex flex-col font-sans">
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
                        <span>पावती क्र. (Receipt No): {selectedPurchase.id}</span>
                        <span>दिनांक (Date): {selectedPurchase.date}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-3 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {selectedPurchase.farmer}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {selectedPurchase.commodity}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {selectedPurchase.gross.toLocaleString()} {selectedPurchase.unit || 'Kgs'}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {selectedPurchase.rate} / {selectedPurchase.unit || 'Kgs'}</p>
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
                            <td className="p-1.5 text-right text-base">₹ {selectedPurchase.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(selectedPurchase.amount * 0.0173 > 0 || selectedPurchase.amount * 0.0074 > 0) && (
                            <tr>
                              <td className="border-r-2 border-black p-1 border-b border-black bg-slate-100 text-center" colSpan={2}>
                                कपाती (Deductions)
                              </td>
                            </tr>
                          )}

                          {selectedPurchase.amount * 0.0173 > 0 && (
                            <tr className="border-b border-gray-400 border-dashed">
                              <td className="border-r-2 border-black p-1.5 pl-4">हमाली (Hamali)</td>
                              <td className="p-1.5 text-right text-red-700">- ₹ {(selectedPurchase.amount * 0.0173).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {selectedPurchase.amount * 0.0074 > 0 && (
                            <tr className="border-b-2 border-black">
                              <td className="border-r-2 border-black p-1.5 pl-4">तोलाई (Tolai )</td>
                              <td className="p-1.5 text-right text-red-700">- ₹ {(selectedPurchase.amount * 0.0074).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="border-b-2 border-black bg-blue-50 text-sm">
                            <td className="border-r-2 border-black p-2 font-black text-right text-blue-900">निव्वळ देय रक्कम (Net Payable):</td>
                            <td className="p-2 text-right font-black text-blue-900">₹ {(selectedPurchase.amount - (selectedPurchase.amount * 0.0173) - (selectedPurchase.amount * 0.0074)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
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
                        <span>पावती क्र. (Receipt No): {selectedPurchase.id}</span>
                        <span>दिनांक (Date): {selectedPurchase.date}</span>
                      </div>

                      <div className="border-2 border-black p-2 mb-3 text-xs bg-slate-50">
                        <div className="grid grid-cols-2 gap-2 mb-1">
                          <p><span className="font-bold">शेतकरी (Farmer):</span> {selectedPurchase.farmer}</p>
                          <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> {selectedPurchase.commodity}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <p><span className="font-bold">एकूण वजन (Weight):</span> {selectedPurchase.gross.toLocaleString()} {selectedPurchase.unit || 'Kgs'}</p>
                          <p><span className="font-bold">दर (Rate):</span> ₹ {selectedPurchase.rate} / {selectedPurchase.unit || 'Kgs'}</p>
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
                            <td className="p-1.5 text-right text-base">₹ {selectedPurchase.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>

                          {(selectedPurchase.amount * 0.0173 > 0 || selectedPurchase.amount * 0.0074 > 0) && (
                            <tr>
                              <td className="border-r-2 border-black p-1 border-b border-black bg-slate-100 text-center" colSpan={2}>
                                कपाती (Deductions)
                              </td>
                            </tr>
                          )}

                          {selectedPurchase.amount * 0.0173 > 0 && (
                            <tr className="border-b border-gray-400 border-dashed">
                              <td className="border-r-2 border-black p-1.5 pl-4">हमाली (Hamali)</td>
                              <td className="p-1.5 text-right text-red-700">- ₹ {(selectedPurchase.amount * 0.0173).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          {selectedPurchase.amount * 0.0074 > 0 && (
                            <tr className="border-b-2 border-black">
                              <td className="border-r-2 border-black p-1.5 pl-4">तोलाई (Tolai )</td>
                              <td className="p-1.5 text-right text-red-700">- ₹ {(selectedPurchase.amount * 0.0074).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          )}

                          <tr className="border-b-2 border-black bg-blue-50 text-sm">
                            <td className="border-r-2 border-black p-2 font-black text-right text-blue-900">निव्वळ देय रक्कम (Net Payable):</td>
                            <td className="p-2 text-right font-black text-blue-900">₹ {(selectedPurchase.amount - (selectedPurchase.amount * 0.0173) - (selectedPurchase.amount * 0.0074)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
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

      {/* Invoice Preview Modal (Sales) */}
      {showInvoice && selectedSale && (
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
                  <button onClick={() => setShowInvoice(false)} className="bg-gray-700 hover:bg-gray-600 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors">
                    Close
                  </button>
                </div>
              </div>

              {/* Document */}
              <div className="w-full flex justify-center bg-gray-300 p-4 sm:p-8 rounded-b-xl print:bg-white print:p-0 print:rounded-none overflow-x-auto">
                <div className="bg-white shadow-2xl print:shadow-none w-fit shrink-0">
                  <PrintInvoice data={{
                    invoiceNo: selectedSale.id,
                    date: selectedSale.date,
                    customer: {
                      name: selectedSale.customer,
                      phone: selectedSale.customerData?.phone || "",
                      address: selectedSale.customerData?.address || "",
                      gstin: selectedSale.customerData?.gstin || "",
                      state: selectedSale.customerData?.state || "",
                      stateCode: selectedSale.customerData?.state_code || ""
                    },
                    transport: {
                      brokerName: selectedSale.brokerName,
                      vehicleOwner: selectedSale.vehicleOwner,
                      vehicleNo: selectedSale.vehicleNo,
                      transportName: selectedSale.transportName,
                      driverName: selectedSale.driverName,
                      driverMobile: selectedSale.driverMobile,
                      licenseNo: selectedSale.licenseNo
                    },
                    items: [
                      {
                        sr: 1,
                        description: selectedSale.commodity,
                        hsn: "",
                        gstRate: "",
                        bags: "",
                        qty: selectedSale.quantity,
                        unit: selectedSale.unit,
                        rate: selectedSale.rate || ((selectedSale.amount - (selectedSale.loadingCharge || 0)) / selectedSale.quantity),
                        amount: (selectedSale.rate ? (selectedSale.rate * selectedSale.quantity) : (selectedSale.amount - (selectedSale.loadingCharge || 0)))
                      }
                    ],
                    totals: {
                      totalBags: 0,
                      totalQty: selectedSale.quantity,
                      basicAmount: (selectedSale.rate ? (selectedSale.rate * selectedSale.quantity) : (selectedSale.amount - (selectedSale.loadingCharge || 0))),
                      freight: 0,
                      extraCharges: selectedSale.loadingCharge || 0,
                      grandTotal: selectedSale.amount
                    }
                  }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Settle Consignment Modal */}
      {showSettle && selectedConsignment && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="bg-indigo-700 text-white p-4 flex justify-between items-center">
              <h3 className="font-bold">Settle Consignment</h3>
              <button onClick={() => { setShowSettle(false); setSettleRate(""); setSettleCommissionPercent(""); setSettleOtherCharges(""); }} className="text-indigo-200 hover:text-white">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100 mb-4">
                <p className="text-xs text-indigo-500 font-bold uppercase tracking-wider mb-1">Dispatch Details</p>
                <p className="font-bold text-gray-900">{selectedConsignment.id} • {selectedConsignment.date}</p>
                <p className="text-sm text-gray-700 mt-1">{selectedConsignment.agent} — {selectedConsignment.commodity} ({selectedConsignment.quantity} {selectedConsignment.unit})</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Rate per {selectedConsignment.unit} (₹)</label>
                  <input
                    type="number"
                    value={settleRate}
                    onChange={(e) => setSettleRate(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="e.g. 1500"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow font-bold"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Final Gross Sale (₹)</label>
                  <input
                    type="text"
                    value={`₹ ${calcGrossSale.toLocaleString()}`}
                    disabled
                    className="w-full border border-gray-200 bg-gray-50 rounded-lg px-4 py-2.5 font-bold text-gray-600 outline-none cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Agent Commission (%)</label>
                  <input
                    type="number"
                    value={settleCommissionPercent}
                    onChange={(e) => setSettleCommissionPercent(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="e.g. 5"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Commission Amt (₹)</label>
                  <input
                    type="text"
                    value={`₹ ${calcCommissionAmount.toLocaleString()}`}
                    disabled
                    className="w-full border border-gray-200 bg-gray-50 rounded-lg px-4 py-2.5 font-bold text-gray-600 outline-none cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Other Deductions / Transport Charges (₹)</label>
                <input
                  type="number"
                  value={settleOtherCharges}
                  onChange={(e) => setSettleOtherCharges(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="e.g. 500"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                />
              </div>

              <div className="bg-indigo-50 p-4 rounded-lg flex justify-between items-center mt-2 border border-indigo-100 shadow-inner">
                <span className="font-bold text-gray-700 text-sm uppercase tracking-wide">Net Realization</span>
                <span className="text-2xl font-black text-indigo-700">₹ {calcNetRealization.toLocaleString()}</span>
              </div>

              <button
                onClick={async () => {
                  if (settleRate === "") {
                    alert("Please enter the sale rate.");
                    return;
                  }

                  const { data: cData } = await supabase.from('consignments').select('agent_id').eq('dispatch_no', selectedConsignment.id).single();
                  if (!cData) { alert("Consignment not found"); return; }

                  await settleConsignment(selectedConsignment.id, calcGrossSale, Number(settleCommissionPercent) || 0, calcNetRealization, cData.agent_id);
                  alert("Consignment marked as settled!");
                  setRefreshKey(prev => prev + 1);
                  setShowSettle(false);
                  setSettleRate("");
                  setSettleCommissionPercent("");
                  setSettleOtherCharges("");
                }}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg mt-2 shadow-md transition-all"
              >
                Confirm Settlement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Track Consignment Modal */}
      {showTrack && selectedConsignment && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="bg-slate-800 text-white p-4 flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                Track Consignment
              </h3>
              <button onClick={() => setShowTrack(false)} className="text-slate-400 hover:text-white">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <div className="p-6">
              <h4 className="font-bold text-gray-900 mb-4">{selectedConsignment.id} - {selectedConsignment.agent}</h4>
              <div className="relative border-l-2 border-green-500 ml-3 pl-6 space-y-6">
                <div className="relative">
                  <span className="absolute -left-[31px] bg-green-500 w-4 h-4 rounded-full border-4 border-white shadow-sm"></span>
                  <p className="font-bold text-sm text-gray-900">Dispatched from Warehouse</p>
                  <p className="text-xs text-gray-500">{selectedConsignment.date}</p>
                </div>
                <div className="relative">
                  <span className="absolute -left-[31px] bg-green-500 w-4 h-4 rounded-full border-4 border-white shadow-sm"></span>
                  <p className="font-bold text-sm text-gray-900">In Transit</p>
                  <p className="text-xs text-gray-500">Carrier updated location yesterday.</p>
                </div>
                <div className="relative">
                  <span className="absolute -left-[31px] bg-gray-200 w-4 h-4 rounded-full border-4 border-white shadow-sm"></span>
                  <p className="font-bold text-sm text-gray-400">Reached Destination APMC</p>
                  <p className="text-xs text-gray-400">Pending</p>
                </div>
              </div>
              <button onClick={() => setShowTrack(false)} className="mt-8 w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-lg transition-colors">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals placed outside of layout flow */}
      <NewPurchaseModal isOpen={isPurchaseModalOpen} onClose={() => setIsPurchaseModalOpen(false)} />
      <NewSaleModal isOpen={isSaleModalOpen} onClose={() => setIsSaleModalOpen(false)} />
      <NewConsignmentModal isOpen={isConsignmentModalOpen} onClose={() => setIsConsignmentModalOpen(false)} />

      {showSettleModal && (
        <SettlePurchaseModal
          isOpen={showSettleModal}
          onClose={() => setShowSettleModal(false)}
          purchase={selectedPurchase}
          onSuccess={() => setRefreshKey(k => k + 1)}
        />
      )}
    </div>
  );
}
