import { useState, useMemo } from "react";
import { useStore, Transaction } from "@/store/StoreContext";

interface AgentReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  agentId: string;
}

interface StatementRow extends Transaction {
  dr: number;
  cr: number;
  balance: number;
}

interface ReportPurchase {
  agent_requirement_id?: string;
  date: string;
  gross_weight?: number | string;
}

interface ReportDispatch {
  agent_requirement_id?: string;
  date: string;
  quantity?: number | string;
}

export default function AgentReportModal({ isOpen, onClose, agentId }: AgentReportModalProps) {
  const { agents, transactions, purchases, agentRequirements, agentDispatches } = useStore();
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  
  const agent = agents.find(a => a.id === agentId);

  // Sort chronologically (oldest first) strictly as per exact time & timestamp
  const sortedTxns = useMemo(() => {
    if (!agent) return [];
    const agentTxns = transactions.filter(t => t.entity_id === agent.id);

    const getTimestamp = (txn: Transaction) => {
      if (txn.created_at) {
        const t = new Date(txn.created_at).getTime();
        if (!isNaN(t)) return t;
      }
      if (txn.date) {
        const t = new Date(txn.date).getTime();
        if (!isNaN(t)) return t;
      }
      return 0;
    };

    return [...agentTxns].sort((a, b) => {
      const timeA = getTimestamp(a);
      const timeB = getTimestamp(b);
      if (timeA !== timeB) return timeA - timeB;
      return (a.id || "").localeCompare(b.id || "");
    });
  }, [agent, transactions]);

  // Filter transactions within the selected date range
  const filteredTxns = useMemo(() => {
    return sortedTxns.filter(txn => {
      if (fromDate && txn.date < fromDate) return false;
      if (toDate && txn.date > toDate) return false;
      return true;
    });
  }, [sortedTxns, fromDate, toDate]);

  // Calculate opening balance, statement rows and running balance purely
  const { statementRows, runningBalance, openingBalance } = useMemo(() => {
    let opening = 0;
    if (fromDate) {
      for (const txn of sortedTxns) {
        if (txn.date < fromDate) {
          const amtStr = txn.amount.toString().replace(/[^0-9.]/g, '');
          const amt = Number(amtStr) || 0;
          if (txn.type === "Sale") {
            opening -= amt; // Negative = Dr (Agent owes us)
          } else {
            opening += amt; // Positive = Cr (Advance)
          }
        }
      }
    }

    let currentBalance = opening;
    const rows: StatementRow[] = [];
    for (const txn of filteredTxns) {
      const amtStr = txn.amount.toString().replace(/[^0-9.]/g, '');
      const amt = Number(amtStr) || 0;
      
      let dr = 0;
      let cr = 0;
      
      // Sale (Dispatch to Agent) means Agent owes us (Debit).
      // Payment / Advance means Agent paid us (Credit).
      if (txn.type === "Sale") {
        dr = amt;
        currentBalance -= amt;
      } else {
        cr = amt;
        currentBalance += amt;
      }
      
      rows.push({
        ...txn,
        dr,
        cr,
        balance: currentBalance
      });
    }

    return {
      statementRows: rows,
      runningBalance: currentBalance,
      openingBalance: opening
    };
  }, [sortedTxns, filteredTxns, fromDate]);

  const { totalProcured, totalDispatched } = useMemo(() => {
    const agentReqs = agentRequirements.filter(r => r.agent_id === agentId);
    let procuredSum = 0;
    let dispatchedSum = 0;

    agentReqs.forEach(req => {
      const procured = (purchases as ReportPurchase[])
        .filter(p => p.agent_requirement_id === req.id && (!fromDate || p.date >= fromDate) && (!toDate || p.date <= toDate))
        .reduce((sum, p) => sum + Number(p.gross_weight || 0), 0);
      const dispatched = (agentDispatches as ReportDispatch[])
        .filter(d => d.agent_requirement_id === req.id && (!fromDate || d.date >= fromDate) && (!toDate || d.date <= toDate))
        .reduce((sum, d) => sum + Number(d.quantity || 0), 0);
      
      procuredSum += procured;
      dispatchedSum += dispatched;
    });

    return { totalProcured: procuredSum, totalDispatched: dispatchedSum };
  }, [agentRequirements, agentId, purchases, agentDispatches, fromDate, toDate]);

  if (!isOpen || !agent) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex justify-center items-center z-[100] animate-in fade-in duration-200 p-4 sm:p-6 overflow-y-auto">
      <div className="bg-slate-100 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header - Not printed */}
        <div className="px-5 py-3 border-b border-slate-200 flex justify-between items-center bg-white print:hidden shrink-0">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Agent Report</h2>
            <p className="text-[11px] font-medium text-slate-500">Shareable statement for {agent.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handlePrint} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
              Print / Save PDF
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-full transition-colors text-slate-500">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>

        {/* Date Filter Bar - Not printed */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 print:hidden shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-600 uppercase tracking-wider text-[10px] flex items-center gap-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              Statement Period:
            </span>
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md px-2 py-1 shadow-sm">
              <span className="text-slate-400 font-semibold text-[10px]">From</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="font-bold text-slate-800 bg-transparent outline-none text-[11px] cursor-pointer"
              />
            </div>
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md px-2 py-1 shadow-sm">
              <span className="text-slate-400 font-semibold text-[10px]">To</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="font-bold text-slate-800 bg-transparent outline-none text-[11px] cursor-pointer"
              />
            </div>
            {(fromDate || toDate) && (
              <button
                onClick={() => { setFromDate(""); setToDate(""); }}
                className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold rounded-md transition-colors text-[10px] flex items-center gap-1"
                title="Reset to all dates"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                const now = new Date();
                const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
                const today = now.toISOString().split('T')[0];
                setFromDate(startOfMonth);
                setToDate(today);
              }}
              className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-semibold rounded text-[10px] shadow-sm transition-colors"
            >
              This Month
            </button>
            <button
              onClick={() => {
                const now = new Date();
                const past30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                const today = now.toISOString().split('T')[0];
                setFromDate(past30);
                setToDate(today);
              }}
              className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-semibold rounded text-[10px] shadow-sm transition-colors"
            >
              Last 30 Days
            </button>
            <button
              onClick={() => { setFromDate(""); setToDate(""); }}
              className={`px-2 py-0.5 font-semibold rounded text-[10px] transition-colors ${!fromDate && !toDate ? "bg-indigo-600 text-white shadow-sm" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"}`}
            >
              All Time
            </button>
          </div>
        </div>

        {/* Printable Report Body */}
        <div className="flex-1 overflow-y-auto p-5 bg-white print:p-0 print:block">
          
          <div className="max-w-3xl mx-auto space-y-4" id="print-area">
            
            {/* Report Header */}
            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-2.5">
              <div>
                <h1 className="text-base font-black text-slate-900 tracking-tight uppercase">Account Statement</h1>
                <p className="text-[10px] text-slate-500 font-medium">Generated on {new Date().toLocaleDateString('en-GB')}</p>
                <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-bold text-slate-700">
                  <span className="text-slate-400 font-semibold">Period:</span>
                  <span className="text-slate-800">
                    {fromDate && toDate
                      ? `${new Date(fromDate).toLocaleDateString('en-GB')} to ${new Date(toDate).toLocaleDateString('en-GB')}`
                      : fromDate
                      ? `From ${new Date(fromDate).toLocaleDateString('en-GB')}`
                      : toDate
                      ? `Up to ${new Date(toDate).toLocaleDateString('en-GB')}`
                      : "All Time"}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <h2 className="text-sm font-bold text-slate-800">{agent.name}</h2>
                <p className="text-[11px] text-slate-600 mt-0.5">{agent.phone}</p>
                <p className="text-[11px] text-slate-600">{agent.location}</p>
              </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 border border-slate-200 rounded-lg bg-slate-50">
                <div className="text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                  {fromDate || toDate ? "Period Closing Balance" : "Outstanding Balance"}
                </div>
                <div className="text-base font-extrabold text-slate-900">
                  ₹ {Math.abs(runningBalance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className={`text-[10px] font-bold mt-0.5 ${runningBalance > 0 ? "text-green-600" : runningBalance < 0 ? "text-rose-600" : "text-slate-500"}`}>
                  {runningBalance > 0 ? "Advance Received" : runningBalance < 0 ? "Receivable from Agent" : "Settled (Nil)"}
                </div>
                {(fromDate || toDate) && (
                  <div className="text-[9px] text-slate-400 font-semibold mt-0.5">
                    Overall Net Balance: ₹ {Math.abs(agent.balance).toLocaleString()}
                  </div>
                )}
              </div>
              <div className="p-2.5 border border-slate-200 rounded-lg bg-slate-50 flex flex-col justify-center">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                      {fromDate || toDate ? "Period Procured" : "Procured"}
                    </div>
                    <div className="text-xs font-bold text-slate-800">{totalProcured.toLocaleString()} <span className="text-[10px] font-normal text-slate-500">Kg</span></div>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                      {fromDate || toDate ? "Period Dispatched" : "Dispatched"}
                    </div>
                    <div className="text-xs font-bold text-slate-800">{totalDispatched.toLocaleString()} <span className="text-[10px] font-normal text-slate-500">Kg</span></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Ledger Transactions */}
            <div>
              <div className="flex justify-between items-center mb-1.5 border-b border-slate-200 pb-1">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Detailed Statement</h3>
                <span className="text-[10px] font-medium text-slate-500">Chronological Transaction History</span>
              </div>
              {statementRows.length === 0 && !fromDate ? (
                <p className="text-slate-500 italic py-2 text-[11px]">No transactions found.</p>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="py-1.5 px-2.5 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                          Date & Time
                          <span className="block text-[8px] font-normal text-slate-400 capitalize">Order Logged</span>
                        </th>
                        <th className="py-1.5 px-2.5 text-[10px] font-bold text-slate-600 uppercase tracking-wider">Particulars</th>
                        <th className="py-1.5 px-2.5 text-[10px] font-bold text-slate-700 uppercase tracking-wider text-right">
                          Debit (Dr)
                          <span className="block text-[8px] font-normal text-slate-400 capitalize">Billed / Goods Out</span>
                        </th>
                        <th className="py-1.5 px-2.5 text-[10px] font-bold text-emerald-700 uppercase tracking-wider text-right">
                          Credit (Cr)
                          <span className="block text-[8px] font-normal text-emerald-500 capitalize">Payment Received</span>
                        </th>
                        <th className="py-1.5 px-2.5 text-[10px] font-bold text-slate-700 uppercase tracking-wider text-right">
                          Balance
                          <span className="block text-[8px] font-normal text-slate-400 capitalize">Status</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {fromDate && (
                        <tr className="bg-slate-50/80 font-bold border-b border-slate-200">
                          <td className="py-1.5 px-2.5 text-[11px] whitespace-nowrap">
                            <div className="font-bold text-slate-800">
                              {new Date(fromDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </div>
                            <div className="text-[9px] text-slate-400 font-semibold">Start Period</div>
                          </td>
                          <td className="py-1.5 px-2.5 text-[11px]">
                            <div className="flex items-center gap-1">
                              <span className="px-1 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-slate-200 text-slate-700">
                                Opening Balance
                              </span>
                              <span className="text-slate-600 font-medium text-[10px]">
                                Balance brought forward before {new Date(fromDate).toLocaleDateString('en-GB')}
                              </span>
                            </div>
                          </td>
                          <td className="py-1.5 px-2.5 text-[11px] font-bold text-slate-400 text-right">-</td>
                          <td className="py-1.5 px-2.5 text-[11px] font-bold text-slate-400 text-right">-</td>
                          <td className="py-1.5 px-2.5 text-[11px] text-right whitespace-nowrap">
                            <span className="font-bold text-slate-900 mr-1">
                              ₹ {Math.abs(openingBalance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <span className={`text-[9px] font-bold px-1 py-0.5 rounded ${
                              openingBalance === 0 
                                ? 'bg-slate-100 text-slate-600' 
                                : openingBalance < 0 
                                ? 'bg-rose-50 text-rose-600 border border-rose-100' 
                                : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                            }`}>
                              {openingBalance === 0 ? 'Settled' : openingBalance < 0 ? 'Dr (Due)' : 'Cr (Advance)'}
                            </span>
                          </td>
                        </tr>
                      )}
                      {statementRows.map((txn, idx) => {
                        const balAbs = Math.abs(txn.balance);
                        const isDr = txn.balance < 0;
                        const isZero = txn.balance === 0;
                        const formattedDate = new Date(txn.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                        const formattedTime = txn.created_at ? new Date(txn.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : null;

                        return (
                          <tr key={txn.id || idx} className="hover:bg-slate-50 transition-colors">
                            <td className="py-1.5 px-2.5 text-[11px] whitespace-nowrap">
                              <div className="font-bold text-slate-800">{formattedDate}</div>
                              {formattedTime && (
                                <div className="text-[9px] font-semibold text-indigo-600 flex items-center gap-1 mt-0.5">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                                  {formattedTime}
                                </div>
                              )}
                            </td>
                            <td className="py-1.5 px-2.5 text-[11px]">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className={`px-1 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider shrink-0 ${
                                  txn.type === 'Sale'
                                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                    : txn.type === 'Advance'
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}>
                                  {txn.type === 'Sale' ? 'Dispatch' : txn.type}
                                </span>
                                <span className="text-slate-700 font-medium">
                                  {txn.type === 'Sale'
                                    ? (txn.description && !txn.description.toLowerCase().includes('procurement')
                                        ? txn.description
                                        : 'Goods Dispatched against Order')
                                    : (txn.description || 'Payment Received')}
                                </span>
                              </div>
                            </td>
                            <td className="py-1.5 px-2.5 text-[11px] font-semibold text-slate-800 text-right">
                              {txn.dr > 0 ? `₹ ${txn.dr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-"}
                            </td>
                            <td className="py-1.5 px-2.5 text-[11px] font-semibold text-emerald-600 text-right">
                              {txn.cr > 0 ? `₹ ${txn.cr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-"}
                            </td>
                            <td className="py-1.5 px-2.5 text-[11px] text-right whitespace-nowrap">
                              <span className="font-bold text-slate-900 mr-1">
                                ₹ {balAbs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                              <span className={`text-[9px] font-bold px-1 py-0.5 rounded ${
                                isZero 
                                ? 'bg-slate-100 text-slate-600' 
                                : isDr 
                                ? 'bg-rose-50 text-rose-600 border border-rose-100' 
                                : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                              }`}>
                                {isZero ? 'Settled' : isDr ? 'Dr (Due)' : 'Cr (Advance)'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold">
                      <tr>
                        <td colSpan={2} className="py-1.5 px-2.5 text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                          Total Summary
                        </td>
                        <td className="py-1.5 px-2.5 text-[11px] font-bold text-slate-900 text-right">
                          ₹ {statementRows.reduce((sum, r) => sum + r.dr, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-1.5 px-2.5 text-[11px] font-bold text-emerald-600 text-right">
                          ₹ {statementRows.reduce((sum, r) => sum + r.cr, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-1.5 px-2.5 text-[11px] font-bold text-right">
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold inline-block ${
                            runningBalance === 0 
                              ? 'bg-emerald-100 text-emerald-800' 
                              : runningBalance < 0 
                              ? 'bg-rose-100 text-rose-800' 
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {runningBalance === 0 
                              ? '₹ 0.00 (Fully Settled)' 
                              : runningBalance < 0 
                              ? `₹ ${Math.abs(runningBalance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Due` 
                              : `₹ ${Math.abs(runningBalance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Advance`}
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
            
            {/* Footer */}
            <div className="pt-4 text-center text-[10px] text-slate-400 font-medium">
              <p>This is a computer generated statement.</p>
            </div>

          </div>
        </div>
      </div>
      
      {/* Print Styles injected locally */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * {
            visibility: hidden;
          }
          #print-area, #print-area * {
            visibility: visible;
          }
          #print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 16px;
            page-break-after: avoid;
            break-after: avoid;
          }
          .print\\:hidden {
            display: none !important;
          }
          .print\\:p-0 {
            padding: 0 !important;
          }
          .print\\:block {
            display: block !important;
          }
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
        }
      `}} />
    </div>
  );
}
