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
  
  return (
    <div className="fixed inset-0 bg-slate-800/95 z-[60] overflow-y-auto print:bg-white">
      <div className="min-h-screen flex flex-col items-center py-4 sm:py-8 print:py-0">
        <div className="w-full max-w-4xl flex flex-col print-modal print:max-w-none bg-white rounded-xl shadow-2xl">
          {/* Toolbar */}
          <div className="bg-gray-900 text-white p-4 flex justify-between items-center rounded-t-xl print:hidden sticky top-0 z-20 shadow-2xl border-b border-gray-700">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              Daily Transaction Report
            </h3>
            <div className="flex items-center gap-3">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-gray-800 text-white border border-gray-700 rounded-lg px-3 py-2 font-bold outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button onClick={() => window.print()} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors shadow-lg">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                Print / Save PDF
              </button>
              <button onClick={onClose} className="bg-gray-700 hover:bg-gray-600 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors">
                Close
              </button>
            </div>
          </div>

          {/* Document Content */}
          <div className="p-8 text-black bg-white">
            <div className="text-center pb-6 border-b-2 border-black mb-6">
              <h1 className="text-2xl font-bold uppercase tracking-wider">Durvalakashmi TRADING CO.</h1>
              <p className="text-gray-600 mt-1 font-semibold text-lg">Daily Transaction Report</p>
              <p className="text-sm font-medium mt-2">Date: {new Date(selectedDate).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}</p>
            </div>

            {/* Purchases */}
            <div className="mb-8">
              <h2 className="text-lg font-bold bg-gray-100 p-2 border-l-4 border-blue-600 mb-4">Purchases</h2>
              {dailyPurchases.length > 0 ? (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-gray-300">
                      <th className="py-2 font-bold">Receipt No</th>
                      <th className="py-2 font-bold">Farmer</th>
                      <th className="py-2 font-bold">Commodity</th>
                      <th className="py-2 font-bold text-right">Weight</th>
                      <th className="py-2 font-bold text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyPurchases.map(p => (
                      <tr key={p.id} className="border-b border-gray-100">
                        <td className="py-2">{p.receipt_no}</td>
                        <td className="py-2">{farmerMap.get(p.farmer_id) || "Unknown"}</td>
                        <td className="py-2">{p.commodity}</td>
                        <td className="py-2 text-right">{p.gross_weight} {p.unit}</td>
                        <td className="py-2 text-right">{(Number(p.total_amount) || 0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-bold border-t-2 border-gray-300">
                      <td colSpan={4} className="py-2 text-right">Total Purchases:</td>
                      <td className="py-2 text-right">₹ {totalPurchaseAmount.toLocaleString()}</td>
                    </tr>
                  </tfoot>
                </table>
              ) : (
                <p className="text-gray-500 italic text-sm">No purchases found for this date.</p>
              )}
            </div>

            {/* Dispatches */}
            <div className="mb-8">
              <h2 className="text-lg font-bold bg-gray-100 p-2 border-l-4 border-purple-600 mb-4">Dispatches & Agent Commission</h2>
              {dailyDispatches.length > 0 ? (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-gray-300">
                      <th className="py-2 font-bold">Dispatch ID</th>
                      <th className="py-2 font-bold">Agent / Commodity</th>
                      <th className="py-2 font-bold text-right">Quantity</th>
                      <th className="py-2 font-bold text-right">Commission (₹)</th>
                      <th className="py-2 font-bold text-right">Market Fee (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyDispatches.map(d => {
                      const req = agentRequirements.find((r: any) => r.id === d.agent_requirement_id);
                      const agentName = agentMap.get(req?.agent_id) || "Unknown Agent";
                      const marketFee = ((Number(d.agent_commission) || 0) * (Number(d.market_fee_percent) || 0)) / 100;
                      return (
                        <tr key={d.id} className="border-b border-gray-100">
                          <td className="py-2">{d.id.substring(0,8)}</td>
                          <td className="py-2">{agentName} • {req?.commodity || "Unknown"}</td>
                          <td className="py-2 text-right">{d.quantity} {d.unit || 'Kg'}</td>
                          <td className="py-2 text-right">{(Number(d.agent_commission) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td className="py-2 text-right">{marketFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="font-bold border-t-2 border-gray-300">
                      <td colSpan={3} className="py-2 text-right">Totals:</td>
                      <td className="py-2 text-right text-indigo-700">₹ {totalCommission.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-2 text-right text-rose-700">₹ {totalMarketFees.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                  </tfoot>
                </table>
              ) : (
                <p className="text-gray-500 italic text-sm">No dispatches found for this date.</p>
              )}
            </div>

            {/* Expenses */}
            <div className="mb-8">
              <h2 className="text-lg font-bold bg-gray-100 p-2 border-l-4 border-rose-500 mb-4">Daily Expenses</h2>
              {dailyExpenses.length > 0 ? (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-gray-300">
                      <th className="py-2 font-bold">Category</th>
                      <th className="py-2 font-bold">Paid To</th>
                      <th className="py-2 font-bold">Payment Mode</th>
                      <th className="py-2 font-bold text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyExpenses.map(e => (
                      <tr key={e.id} className="border-b border-gray-100">
                        <td className="py-2">{e.category}</td>
                        <td className="py-2">{e.paid_to || "N/A"}</td>
                        <td className="py-2">{e.payment_mode}</td>
                        <td className="py-2 text-right">{(Number(e.amount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-bold border-t-2 border-gray-300">
                      <td colSpan={3} className="py-2 text-right">Total Expenses:</td>
                      <td className="py-2 text-right">₹ {totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                  </tfoot>
                </table>
              ) : (
                <p className="text-gray-500 italic text-sm">No expenses recorded for this date.</p>
              )}
            </div>

            {/* Summary */}
            <div className="mt-10 border-t-2 border-black pt-4 flex justify-between items-center print:break-inside-avoid">
              <div className="text-xs text-gray-500">
                <p>Generated on: {new Date().toLocaleString('en-IN')}</p>
                <p>System Generated Report</p>
              </div>
              <div className="text-right">
                <p className="font-bold">Authorized Signatory</p>
                <div className="h-12 w-32 border-b border-dashed border-gray-400 mt-2 inline-block"></div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
