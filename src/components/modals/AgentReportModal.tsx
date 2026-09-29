import { useStore } from "@/store/StoreContext";

interface AgentReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  agentId: string;
}

export default function AgentReportModal({ isOpen, onClose, agentId }: AgentReportModalProps) {
  const { agents, transactions, purchases, agentRequirements, agentDispatches } = useStore();
  
  if (!isOpen) return null;

  const agent = agents.find(a => a.id === agentId);
  if (!agent) return null;

  // Gather Agent Data
  const agentTxns = transactions.filter(t => t.entity_id === agent.id);
  
  const agentReqs = agentRequirements.filter(r => r.agent_id === agentId);
  
  let totalProcured = 0;
  let totalDispatched = 0;

  agentReqs.forEach(req => {
    const procured = purchases.filter((p: any) => p.agent_requirement_id === req.id).reduce((sum, p) => sum + Number(p.gross_weight || 0), 0);
    const dispatched = agentDispatches.filter((d: any) => d.agent_requirement_id === req.id).reduce((sum, d) => sum + Number(d.quantity || 0), 0);
    
    totalProcured += procured;
    totalDispatched += dispatched;
  });

  const totalAvailableStock = totalProcured - totalDispatched;
  
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex justify-center items-center z-[100] animate-in fade-in duration-200 p-4 sm:p-6 overflow-y-auto">
      <div className="bg-slate-100 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header - Not printed */}
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-white print:hidden shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Agent Report</h2>
            <p className="text-xs font-medium text-slate-500 mt-0.5">Shareable statement for {agent.name}</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={handlePrint} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-sm transition-all flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
              Print / Save PDF
            </button>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-500">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>

        {/* Printable Report Body */}
        <div className="flex-1 overflow-y-auto p-8 bg-white print:p-0 print:block">
          
          <div className="max-w-3xl mx-auto space-y-8" id="print-area">
            
            {/* Report Header */}
            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-6">
              <div>
                <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">Account Statement</h1>
                <p className="text-slate-500 font-medium mt-1">Generated on {new Date().toLocaleDateString('en-GB')}</p>
              </div>
              <div className="text-right">
                <h2 className="text-xl font-bold text-slate-800">{agent.name}</h2>
                <p className="text-sm text-slate-600 mt-1">{agent.phone}</p>
                <p className="text-sm text-slate-600">{agent.location}</p>
              </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-6">
              <div className="p-5 border border-slate-200 rounded-xl bg-slate-50">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Outstanding Balance</div>
                <div className="text-3xl font-black text-slate-900">₹ {Math.abs(agent.balance).toLocaleString()}</div>
                <div className={`text-sm font-bold mt-1 ${agent.balance > 0 ? "text-green-600" : agent.balance < 0 ? "text-rose-600" : "text-slate-500"}`}>
                  {agent.balance > 0 ? "Advance Received" : agent.balance < 0 ? "Receivable from Agent" : "Settled"}
                </div>
              </div>
              <div className="p-5 border border-slate-200 rounded-xl bg-slate-50 flex flex-col justify-center">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Procured</div>
                    <div className="text-xl font-black text-slate-800">{totalProcured.toLocaleString()} <span className="text-sm font-medium text-slate-500">Qtl</span></div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Dispatched</div>
                    <div className="text-xl font-black text-slate-800">{totalDispatched.toLocaleString()} <span className="text-sm font-medium text-slate-500">Qtl</span></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Ledger Transactions */}
            <div>
              <h3 className="text-lg font-bold text-slate-800 mb-4 uppercase tracking-wider border-b border-slate-200 pb-2">Recent Transactions</h3>
              {agentTxns.length === 0 ? (
                <p className="text-slate-500 italic py-4">No transactions found.</p>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-300">
                      <th className="py-3 px-2 text-xs font-bold text-slate-500 uppercase tracking-wider">Date</th>
                      <th className="py-3 px-2 text-xs font-bold text-slate-500 uppercase tracking-wider">Type</th>
                      <th className="py-3 px-2 text-xs font-bold text-slate-500 uppercase tracking-wider">Description</th>
                      <th className="py-3 px-2 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentTxns.map((txn, idx) => (
                      <tr key={idx} className="border-b border-slate-100">
                        <td className="py-3 px-2 text-sm font-medium text-slate-800">
                          {new Date(txn.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="py-3 px-2">
                          <span className="text-xs font-bold px-2 py-1 rounded bg-slate-100 text-slate-600 uppercase tracking-wider">
                            {txn.type}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-sm text-slate-600">
                          {txn.type === "Sale" ? "Procurement against Req" : (txn as any).description || "Account Transaction"}
                        </td>
                        <td className="py-3 px-2 text-sm font-bold text-slate-900 text-right">
                          {txn.amount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            
            {/* Footer */}
            <div className="pt-8 text-center text-xs text-slate-400 font-medium">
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
            padding: 20px;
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
        }
      `}} />
    </div>
  );
}
