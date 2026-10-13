import React, { useState } from 'react';
import { useStore } from "@/store/StoreContext";

type DailyReportModalProps = {
  isOpen: boolean;
  onClose: () => void;
  dateStr: string; // YYYY-MM-DD
};

export default function DailyReportModal({ isOpen, onClose, dateStr }: DailyReportModalProps) {
  const { purchases, agentDispatches, farmers, agents, expenses, agentRequirements } = useStore();
  const [selectedDate, setSelectedDate] = useState(dateStr);

  if (!isOpen) return null;

  // Filter data for the specific date
  const dailyPurchases = (purchases || []).filter(p => p.date === selectedDate);
  const dailyDispatches = (agentDispatches || []).filter(d => d.date === selectedDate);
  const dailyExpenses = (expenses || []).filter(e => e.date === selectedDate);

  const farmerMap = new Map((farmers || []).map(f => [f.id, f.name]));
  const agentMap = new Map((agents || []).map(a => [a.id, a.name]));

  // Calculate totals
  const totalPurchaseAmount = dailyPurchases.reduce((sum, p) => sum + (Number(p.total_amount) || 0), 0);
  const totalCommission = dailyDispatches.reduce((sum, d) => sum + (Number(d.agent_commission) || 0), 0);
  const totalMarketFees = dailyDispatches.reduce((sum, d) => sum + (((Number(d.agent_commission) || 0) * (Number(d.market_fee_percent) || 0)) / 100), 0);
  const totalExpenses = dailyExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const handlePrint = () => {
    const printContent = document.getElementById('daily-report-printable');
    if (!printContent) {
      window.print();
      return;
    }

    const existingIframe = document.getElementById('report-print-iframe');
    if (existingIframe) {
      existingIframe.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'report-print-iframe';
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

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Daily Statement - ${selectedDate}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 10mm;
            }
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              color: #0f172a;
              background: #ffffff;
              margin: 0;
              padding: 0;
              line-height: 1.4;
            }
            h1, h2, h3, p { margin: 0; }
            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 11px;
              margin-top: 4px;
            }
            th, td {
              padding: 6px 8px;
              text-align: left;
            }
            th {
              background-color: #f8fafc !important;
              color: #475569;
              font-weight: 700;
              text-transform: uppercase;
              font-size: 9px;
              border-bottom: 1px solid #cbd5e1;
            }
            td {
              border-bottom: 1px solid #e2e8f0;
              color: #1e293b;
            }
            tfoot tr {
              background-color: #f8fafc !important;
              font-weight: 800;
              border-top: 1.5px solid #94a3b8;
            }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .font-bold { font-weight: 700; }
            .font-black { font-weight: 900; }
            .font-mono { font-family: monospace; }
            .border-b-2 { border-bottom: 2px solid #0f172a; }
            .border-t-2 { border-top: 2px solid #0f172a; }
            .rounded-xl { border-radius: 8px; }
            .border { border: 1px solid #cbd5e1; }
            .grid { display: grid; }
            .grid-cols-4 { grid-template-columns: repeat(4, 1fr); }
            .grid-cols-2 { grid-template-columns: repeat(2, 1fr); }
            .gap-2 { gap: 8px; }
            .p-2\\.5 { padding: 8px; }
            .p-3 { padding: 10px; }
            .p-4 { padding: 12px; }
            .pb-4 { padding-bottom: 12px; }
            .pb-6 { padding-bottom: 16px; }
            .pt-4 { padding-top: 12px; }
            .mb-5 { margin-bottom: 16px; }
            .mb-6 { margin-bottom: 20px; }
            .mb-2\\.5 { margin-bottom: 8px; }
            .mt-0\\.5 { margin-top: 2px; }
            .mt-2 { margin-top: 8px; }
            .mt-8 { margin-top: 24px; }
            .bg-slate-50 { background-color: #f8fafc !important; }
            .bg-slate-100 { background-color: #f1f5f9 !important; }
            .bg-indigo-50 { background-color: #eef2ff !important; }
            .bg-rose-50 { background-color: #fff1f2 !important; }
            .bg-amber-50 { background-color: #fffbeb !important; }
            .border-slate-200 { border-color: #e2e8f0; }
            .border-indigo-100 { border-color: #e0e7ff; }
            .border-rose-100 { border-color: #ffe4e6; }
            .border-amber-100 { border-color: #fef3c7; }
            .text-indigo-700 { color: #4338ca !important; }
            .text-rose-600, .text-rose-700 { color: #e11d48 !important; }
            .text-amber-700 { color: #b45309 !important; }
            .text-slate-900 { color: #0f172a !important; }
            .text-slate-800 { color: #1e293b !important; }
            .text-slate-700 { color: #334155 !important; }
            .text-slate-600 { color: #475569 !important; }
            .text-slate-500 { color: #64748b !important; }
            .text-slate-400 { color: #94a3b8 !important; }
            .uppercase { text-transform: uppercase; }
            .tracking-wider { letter-spacing: 0.05em; }
            .inline-block { display: inline-block; }
            .flex { display: flex; }
            .items-center { align-items: center; }
            .justify-between { justify-content: space-between; }
            .rounded-full { border-radius: 9999px; }
            .rounded-r { border-top-right-radius: 4px; border-bottom-right-radius: 4px; }
            .border-l-4 { border-left-width: 4px; border-left-style: solid; }
            .border-blue-600 { border-left-color: #2563eb !important; }
            .border-purple-600 { border-left-color: #9333ea !important; }
            .border-rose-500 { border-left-color: #f43f5e !important; }
            .h-10 { height: 35px; }
            .w-32 { width: 120px; }
            .border-dashed { border-style: dashed; }
            .overflow-x-auto { overflow: visible !important; }
          </style>
        </head>
        <body>
          <div style="padding: 10px;">
            ${printContent.innerHTML}
          </div>
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (err) {
        console.error("Iframe print failed, falling back to window.print", err);
        window.print();
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1500);
      }
    }, 300);
  };
  
  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs z-[60] overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible print:h-auto">
      <div className="min-h-screen flex flex-col items-center justify-start p-2 sm:p-6 print:min-h-0 print:p-0 print:block">
        <div className="print-modal w-full max-w-4xl flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:border-none print:shadow-none print:rounded-none print:w-full print:max-w-none print:static">
          
          {/* Responsive Sticky Toolbar */}
          <div className="bg-slate-900 text-white p-3 sm:px-5 sm:py-3.5 print:hidden sticky top-0 z-20 shadow-md border-b border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              
              {/* Left: Title & Subtitle */}
              <div className="flex items-center justify-between sm:justify-start gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center shrink-0 text-emerald-400">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base leading-tight">Daily Statement</h3>
                    <p className="text-[11px] text-slate-400 font-medium hidden sm:block">Inward procurement, dispatches & expenses</p>
                  </div>
                </div>

                {/* Mobile Close Button (top right) */}
                <button 
                  onClick={onClose} 
                  className="sm:hidden text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 p-1.5 rounded-lg text-xs font-bold transition-colors"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              {/* Right: Date Picker, Print, Desktop Close */}
              <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
                <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">Date:</span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-[125px] sm:w-[135px] bg-transparent text-white text-xs font-bold outline-none cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={handlePrint} 
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs shrink-0"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                    <span>Print</span>
                  </button>

                  <button 
                    onClick={onClose} 
                    className="hidden sm:flex text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors items-center gap-1 shrink-0"
                  >
                    <span>Close</span>
                    <span>✕</span>
                  </button>
                </div>
              </div>

            </div>
          </div>

          {/* Document Content */}
          <div className="p-4 sm:p-8 text-slate-900 bg-white" id="daily-report-printable">
            
            {/* Header Letterhead */}
            <div className="text-center pb-4 sm:pb-6 border-b-2 border-slate-900 mb-5">
              <h1 className="text-lg sm:text-2xl font-black uppercase tracking-wider text-slate-900">Durvalakashmi TRADING CO.</h1>
              <p className="text-slate-600 font-bold text-xs sm:text-sm mt-0.5">Daily Transaction & Cashflow Statement</p>
              <div className="inline-block bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold mt-2">
                Date: {new Date(selectedDate).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}
              </div>
            </div>

            {/* Quick 4-Metric Summary Bar (Mobile Friendly 2x2 Grid) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Purchases</span>
                <span className="text-xs sm:text-sm font-black text-slate-900 block mt-0.5">
                  ₹{totalPurchaseAmount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </span>
              </div>
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block">Commission</span>
                <span className="text-xs sm:text-sm font-black text-indigo-700 block mt-0.5">
                  ₹{totalCommission.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </span>
              </div>
              <div className="bg-rose-50 border border-rose-100 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">APMC Cess</span>
                <span className="text-xs sm:text-sm font-black text-rose-700 block mt-0.5">
                  ₹{totalMarketFees.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </span>
              </div>
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">Expenses</span>
                <span className="text-xs sm:text-sm font-black text-amber-700 block mt-0.5">
                  ₹{totalExpenses.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>

            {/* 1. Purchases Section */}
            <div className="mb-6">
              <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 border-l-4 border-blue-600 mb-2.5 rounded-r">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Purchases (Farmer Procurement)</h2>
                <span className="text-[11px] font-bold text-slate-500">{dailyPurchases.length} records</span>
              </div>
              
              {dailyPurchases.length > 0 ? (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-2 px-3">Receipt No</th>
                        <th className="py-2 px-3">Farmer</th>
                        <th className="py-2 px-3">Commodity</th>
                        <th className="py-2 px-3 text-right">Weight</th>
                        <th className="py-2 px-3 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dailyPurchases.map(p => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-500">{p.receipt_no}</td>
                          <td className="py-2 px-3 font-bold text-slate-800">{farmerMap.get(p.farmer_id) || "Unknown"}</td>
                          <td className="py-2 px-3">{p.commodity}</td>
                          <td className="py-2 px-3 text-right font-medium">{p.gross_weight} {p.unit || 'Kg'}</td>
                          <td className="py-2 px-3 text-right font-black text-slate-900">₹{(Number(p.total_amount) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold border-t border-slate-300 bg-slate-50/80">
                        <td colSpan={4} className="py-2 px-3 text-right">Total Purchases:</td>
                        <td className="py-2 px-3 text-right font-black text-slate-900">₹ {totalPurchaseAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <p className="text-slate-400 italic text-xs py-2">No purchases recorded for this date.</p>
              )}
            </div>

            {/* 2. Dispatches Section */}
            <div className="mb-6">
              <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 border-l-4 border-purple-600 mb-2.5 rounded-r">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Dispatches & Agent Commission</h2>
                <span className="text-[11px] font-bold text-slate-500">{dailyDispatches.length} records</span>
              </div>
              
              {dailyDispatches.length > 0 ? (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-2 px-3">Dispatch ID</th>
                        <th className="py-2 px-3">Agent / Commodity</th>
                        <th className="py-2 px-3 text-right">Quantity</th>
                        <th className="py-2 px-3 text-right">Commission (₹)</th>
                        <th className="py-2 px-3 text-right">APMC Fee (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dailyDispatches.map(d => {
                        const req = agentRequirements.find((r: any) => r.id === d.agent_requirement_id);
                        const agentName = agentMap.get(req?.agent_id) || "Unknown Agent";
                        const marketFee = ((Number(d.agent_commission) || 0) * (Number(d.market_fee_percent) || 0)) / 100;
                        return (
                          <tr key={d.id} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-500">{d.id.substring(0, 8)}</td>
                            <td className="py-2 px-3 font-bold text-slate-800">{agentName} • {req?.commodity || "Unknown"}</td>
                            <td className="py-2 px-3 text-right font-medium">{d.quantity} {d.unit || 'Kg'}</td>
                            <td className="py-2 px-3 text-right font-bold text-indigo-700">₹{(Number(d.agent_commission) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                            <td className="py-2 px-3 text-right font-bold text-rose-600">₹{marketFee.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold border-t border-slate-300 bg-slate-50/80">
                        <td colSpan={3} className="py-2 px-3 text-right">Totals:</td>
                        <td className="py-2 px-3 text-right font-black text-indigo-700">₹ {totalCommission.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                        <td className="py-2 px-3 text-right font-black text-rose-700">₹ {totalMarketFees.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <p className="text-slate-400 italic text-xs py-2">No dispatches recorded for this date.</p>
              )}
            </div>

            {/* 3. Expenses Section */}
            <div className="mb-6">
              <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 border-l-4 border-rose-500 mb-2.5 rounded-r">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Daily Expenses</h2>
                <span className="text-[11px] font-bold text-slate-500">{dailyExpenses.length} records</span>
              </div>
              
              {dailyExpenses.length > 0 ? (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Description</th>
                        <th className="py-2 px-3 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dailyExpenses.map(e => (
                        <tr key={e.id} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 font-bold text-slate-800">{e.category}</td>
                          <td className="py-2 px-3 text-slate-600">{e.description || (e as any).paid_to || "N/A"}</td>
                          <td className="py-2 px-3 text-right font-black text-rose-600">₹{(Number(e.amount) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold border-t border-slate-300 bg-slate-50/80">
                        <td colSpan={2} className="py-2 px-3 text-right">Total Expenses:</td>
                        <td className="py-2 px-3 text-right font-black text-rose-600">₹ {totalExpenses.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <p className="text-slate-400 italic text-xs py-2">No expenses recorded for this date.</p>
              )}
            </div>

            {/* Footer Signatory & Generation Stamp */}
            <div className="mt-8 pt-4 border-t-2 border-slate-900 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:break-inside-avoid">
              <div className="text-[11px] text-slate-400">
                <p>Generated on: {new Date().toLocaleString('en-IN')}</p>
                <p>Durvalakashmi Trading ERP System</p>
              </div>
              <div className="text-left sm:text-right self-end sm:self-auto">
                <p className="font-bold text-xs text-slate-800">Authorized Signatory</p>
                <div className="h-10 w-28 sm:w-32 border-b border-dashed border-slate-400 mt-1 inline-block"></div>
              </div>
            </div>

          </div>
        </div>
      </div>
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * {
            visibility: hidden !important;
          }
          .print-modal, .print-modal * {
            visibility: visible !important;
          }
          .print-modal {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print\\:hidden, .print\\:hidden * {
            display: none !important;
            visibility: hidden !important;
          }
          @page {
            size: auto;
            margin: 8mm;
          }
        }
      `}} />
    </div>
  );
}
