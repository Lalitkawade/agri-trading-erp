"use client";

import React, { useState } from "react";
import { useStore } from "@/store/StoreContext";

export default function SettingsPage() {
  const store = useStore();
  const [isExporting, setIsExporting] = useState(false);

  const handleExportData = async () => {
    setIsExporting(true);

    try {
      // Dynamically load SheetJS (xlsx) from CDN if not already loaded
      // @ts-ignore
      if (!window.XLSX) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      }

      // @ts-ignore
      const XLSX = window.XLSX;
      const wb = XLSX.utils.book_new();

      // 1. Format Farmers
      const farmersData = (store.farmers || []).map(f => ({
        Name: f.name,
        Village: f.village || "-",
        Phone: f.phone || "-",
        "Balance (₹)": Number(f.balance) || 0,
        "Created At": (f as any).created_at ? new Date((f as any).created_at).toLocaleDateString() : "-"
      }));
      const wsFarmers = XLSX.utils.json_to_sheet(farmersData.length ? farmersData : [{ Message: "No data" }]);
      XLSX.utils.book_append_sheet(wb, wsFarmers, "Farmers");

      // 2. Format Agents
      const agentsData = (store.agents || []).map(a => ({
        Name: a.name,
        Location: a.location || "-",
        Phone: a.phone || "-",
        "Balance (₹)": Number(a.balance) || 0,
        "Created At": (a as any).created_at ? new Date((a as any).created_at).toLocaleDateString() : "-"
      }));
      const wsAgents = XLSX.utils.json_to_sheet(agentsData.length ? agentsData : [{ Message: "No data" }]);
      XLSX.utils.book_append_sheet(wb, wsAgents, "Agents");

      // 3. Format Commodities
      const commoditiesData = (store.commodities || []).map(c => ({
        Name: c.name,
        "Current Stock (Kg)": Number((c as any).currentStockInKg) || 0,
        "Avg Purchase Price (₹)": Number((c as any).averagePurchasePrice) || 0,
        "Avg Selling Price (₹)": Number((c as any).averageSellingPrice) || 0,
      }));
      const wsCommodities = XLSX.utils.json_to_sheet(commoditiesData.length ? commoditiesData : [{ Message: "No data" }]);
      XLSX.utils.book_append_sheet(wb, wsCommodities, "Commodities");

      // 4. Format Purchases
      const purchasesData = (store.purchases || []).map(p => ({
        "Receipt No": p.receipt_no,
        Date: p.date,
        Farmer: store.farmers?.find(f => f.id === p.farmer_id)?.name || "Unknown",
        Commodity: p.commodity,
        "Gross Weight": p.gross_weight,
        "Waste Percent": p.waste_percent,
        "Unit Price (₹)": p.unit_price,
        "Total Amount (₹)": p.total_amount,
        "Net Payable (₹)": p.net_payable
      }));
      const wsPurchases = XLSX.utils.json_to_sheet(purchasesData.length ? purchasesData : [{ Message: "No data" }]);
      XLSX.utils.book_append_sheet(wb, wsPurchases, "Purchases");

      // 5. Format Sales
      const salesData = (store.sales || []).map(s => ({
        "Invoice No": s.invoice_no,
        Date: s.date,
        Commodity: s.commodity,
        Quantity: s.quantity,
        Unit: s.unit,
        "Rate (₹)": s.rate,
        "Loading Charge (₹)": s.loading_charge,
        "Total Amount (₹)": s.total_amount,
        Status: s.status
      }));
      const wsSales = XLSX.utils.json_to_sheet(salesData.length ? salesData : [{ Message: "No data" }]);
      XLSX.utils.book_append_sheet(wb, wsSales, "Sales");

      // 6. Format Dispatches
      const dispatchesData = (store.agentDispatches || []).map(d => {
        const req = store.agentRequirements?.find(r => r.id === d.agent_requirement_id);
        const agent = store.agents?.find(a => a.id === req?.agent_id);
        return {
          "Dispatch Date": d.dispatch_date,
          Agent: agent?.name || "Unknown",
          Commodity: req?.commodity || "Unknown",
          Quantity: d.quantity,
          Unit: d.unit,
          "Vehicle No": d.vehicle_no || "-",
          "Freight Cost (₹)": d.freight_cost,
          "Net Realization (₹)": d.net_realization,
          Status: d.status
        };
      });
      const wsDispatches = XLSX.utils.json_to_sheet(dispatchesData.length ? dispatchesData : [{ Message: "No data" }]);
      XLSX.utils.book_append_sheet(wb, wsDispatches, "Dispatches");

      // 7. Format Expenses
      const expensesData = (store.expenses || []).map(e => ({
        Date: e.date,
        Category: e.category,
        Description: e.description || "-",
        "Amount (₹)": e.amount
      }));
      const wsExpenses = XLSX.utils.json_to_sheet(expensesData.length ? expensesData : [{ Message: "No data" }]);
      XLSX.utils.book_append_sheet(wb, wsExpenses, "Expenses");

      // 8. Format Ledger (Transactions)
      const ledgerData = (store.transactions || []).map(l => ({
        Date: l.date,
        Type: l.type,
        Entity: l.entity || "-",
        "Amount (₹)": l.amount,
        Status: l.status,
        Description: l.description || "-"
      }));
      const wsLedger = XLSX.utils.json_to_sheet(ledgerData.length ? ledgerData : [{ Message: "No data" }]);
      XLSX.utils.book_append_sheet(wb, wsLedger, "Ledger");

      // Trigger Excel Download
      const fileName = `DTC_Backup_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName);

    } catch (error) {
      console.error("Failed to export data:", error);
      alert("Failed to export data as Excel. Please try again.");
    } finally {
      setTimeout(() => setIsExporting(false), 500); // Small delay for UX
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50/50">
      {/* Header */}
      <header className="flex-none bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">System Settings</h1>
          <p className="text-sm font-medium text-slate-500 mt-0.5">Manage backups and system preferences</p>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          
          {/* Data Backup Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900">Export System Data</h3>
                <p className="text-slate-500 text-sm mt-1 mb-4 leading-relaxed">
                  Download a complete, organized Excel spreadsheet containing all your database records across multiple sheets (Farmers, Agents, Commodities, Transactions, Expenses, etc). This is perfect for keeping local backups or viewing your data in Excel.
                </p>
                <button 
                  onClick={handleExportData}
                  disabled={isExporting}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 px-5 rounded-xl transition-all shadow-sm flex items-center gap-2 disabled:opacity-70"
                >
                  {isExporting ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Exporting to Excel...
                    </>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                      Download Backup (Excel)
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
