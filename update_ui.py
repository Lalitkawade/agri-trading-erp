import re

file_path = r"c:\Users\kawad\.gemini\antigravity-ide\scratch\agri-trading-erp\src\app\transactions\page.tsx"

with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# We will find everything from:
#   return (
#     <div className="w-full">
#       {/* Title & Actions Row */}
# up to:
#       {/* Dispatch Chalan Print Preview Modal (Transactions) */}

start_marker = r"  return \(\n    <div className=\"w-full\">\n      \{\/\* Title & Actions Row \*\/}"
end_marker = r"      \{\/\* Dispatch Chalan Print Preview Modal \(Transactions\) \*\/\}"

new_jsx = """  return (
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
              onClick={() => setActiveTab(tab)}
              className={`px-6 h-full text-[14px] font-semibold whitespace-nowrap border-b-2 transition-colors flex items-center ${
                activeTab === tab
                  ? "border-[#16A34A] text-[#16A34A]"
                  : "border-transparent text-[#64748B] hover:text-[#0F172A] hover:border-[#CBD5E1]"
              }`}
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
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[18%]">Receipt No. & Date</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[22%]">Farmer & Commodity</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">Weight</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">Total Amount</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[15%]">Payment Status</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {filteredPurchases.map((purchase) => (
                <tr key={purchase.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-5 py-4">
                    <span className="font-bold text-[#0F172A] block text-[13px]">{purchase.id}</span>
                    <span className="text-[#64748B] text-[12px] mt-0.5 flex items-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                      {purchase.date}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="font-medium text-[#0F172A] block text-[13px]">{purchase.farmer}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F0FDF4] text-[#16A34A] border border-[#DCFCE7] mt-1">
                      {purchase.commodity}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className="font-semibold text-[#0F172A] block text-[13px]">{purchase.gross.toLocaleString()} <span className="font-normal text-[12px] text-[#64748B]">{purchase.unit}</span></span>
                    {purchase.waste > 0 && (
                      <span className="text-[11px] font-medium text-amber-600 mt-0.5 flex items-center justify-end gap-1">
                        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                        {purchase.waste.toLocaleString()} {purchase.unit} waste
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className="font-bold text-[#0F172A] text-[14px]">₹ {purchase.amount.toLocaleString()}</span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    {purchase.netPayable === 0 && purchase.amount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-[#F0FDF4] text-[#16A34A] border border-[#DCFCE7]">
                        Paid
                      </span>
                    ) : purchase.netPayable < purchase.amount ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-[#FEF9C3] text-[#A16207] border border-[#FEF08A]">
                          Partial
                        </span>
                        <span className="text-[10px] font-bold text-red-600">
                          ₹ {purchase.netPayable.toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FEE2E2]">
                        Unpaid
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="flex justify-end gap-2">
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
                  <td colSpan={6} className="px-5 py-8 text-center text-[#64748B] text-[13px]">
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
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[18%]">Invoice No. & Date</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[22%]">Customer & Commodity</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">Quantity Sold</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[15%]">Total Amount</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[12%]">Status</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[18%]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {filteredSales.map((sale) => (
                <tr key={sale.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-5 py-4">
                    <span className="font-bold text-[#0F172A] block text-[13px]">{sale.id}</span>
                    <span className="text-[#64748B] text-[12px] mt-0.5 flex items-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                      {sale.date}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="font-medium text-[#0F172A] block text-[13px]">{sale.customer}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] text-[#2563EB] border border-[#DBEAFE] mt-1">
                      {sale.commodity}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className="font-semibold text-[#0F172A] text-[13px]">{sale.quantity.toLocaleString()} <span className="font-normal text-[12px] text-[#64748B]">{sale.unit}</span></span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className="font-bold text-[#0F172A] text-[14px]">₹ {sale.amount.toLocaleString()}</span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border shadow-sm ${
                      sale.status === 'Completed' ? 'bg-[#F0FDF4] text-[#16A34A] border-[#DCFCE7]' : 'bg-[#FFF7ED] text-[#EA580C] border-[#FFEDD5]'
                    }`}>
                      {sale.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="flex justify-end gap-2">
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
                  <td colSpan={6} className="px-5 py-8 text-center text-[#64748B] text-[13px]">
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
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[25%]">No. & Date</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[20%]">Agent</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[20%]">Item</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-center w-[15%]">Status</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[20%]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAF0]">
                  {filteredConsignments.map((consignment) => (
                    <tr key={consignment.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-4 py-3">
                        <span className="font-bold text-[#0F172A] block text-[13px]">{consignment.id}</span>
                        <span className="text-[#64748B] text-[12px] mt-0.5 flex items-center gap-1">
                          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                          {consignment.date}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-[#0F172A] block text-[13px]">{consignment.agent}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-[#0F172A] text-[13px] block">{consignment.commodity}</span>
                        <span className="text-[12px] font-medium text-[#64748B] mt-0.5 block">{consignment.quantity.toLocaleString()} {consignment.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border shadow-sm ${
                          consignment.status === 'Sold' ? 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]' : 'bg-[#FAF5FF] text-[#9333EA] border-[#F3E8FF]'
                        }`}>
                          {consignment.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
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
                    <tr><td colSpan={5} className="px-5 py-8 text-center text-[#64748B] text-[13px]">No active consignments found.</td></tr>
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
              {consignmentsPLByMonth.filter(m => selectedMonth === "All Months" || m.month === selectedMonth).length > 0 ? (
                consignmentsPLByMonth.filter(m => selectedMonth === "All Months" || m.month === selectedMonth).map((monthGroup, idx) => (
                  <div key={monthGroup.month} className={`${idx !== 0 ? 'border-t border-[#E7EAF0]' : ''}`}>
                    <div className="bg-[#F8FAFC] px-4 py-2 border-b border-[#E7EAF0]">
                      <span className="text-[11px] font-bold text-[#475569] uppercase tracking-wider">{monthGroup.month}</span>
                    </div>
                    <table className="w-full text-left border-collapse whitespace-nowrap min-w-[700px]">
                      <thead className="bg-[#FFFFFF] border-b border-[#E7EAF0]">
                        <tr className="h-[36px]">
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider">ID & Agent</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider">Date</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider">Item (Qty)</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-right">Rate</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-right">Gross</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider text-right">Comm.</th>
                          <th className="px-4 py-2 text-[10px] font-semibold text-[#0F172A] uppercase tracking-wider text-right">Net</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7EAF0]">
                        {monthGroup.consignments.map((con: any) => {
                          const commissionVal = con.grossSale * (con.commPercent / 100);
                          const netRealization = con.grossSale - commissionVal;
                          const rate = con.grossSale / (con.rawQty || 1);

                          return (
                            <tr key={con.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-4 py-3">
                                <span className="font-bold text-[#0F172A] block text-[12px]">{con.id}</span>
                                <span className="text-[11px] text-[#64748B] block mt-0.5">{con.client}</span>
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-[11px] font-medium text-[#475569]">
                                  {con.date}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#F0FDF4] text-[#16A34A] border border-[#DCFCE7] mb-1">
                                  {con.item}
                                </span>
                                <span className="text-[11px] font-bold text-[#475569] block">{con.qty}</span>
                              </td>
                              <td className="px-4 py-3 text-right font-medium text-[#475569] text-[12px]">
                                ₹ {rate.toLocaleString(undefined, {maximumFractionDigits: 2})}
                              </td>
                              <td className="px-4 py-3 text-right font-medium text-[#475569] text-[12px]">
                                ₹ {con.grossSale.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-[#EA580C] font-medium text-[11px]">
                                -{con.commPercent}% <br/><span className="text-[9px] text-[#F97316] font-normal">(₹ {commissionVal.toLocaleString()})</span>
                              </td>
                              <td className="px-4 py-3 text-right font-bold text-[13px] text-[#0F172A]">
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
    </div>
"""

match = re.search(start_marker + r"(.*?)" + end_marker, content, re.DOTALL)
if match:
    updated_content = content[:match.start()] + new_jsx + "\n      {/* Dispatch Chalan Print Preview Modal (Transactions) */}" + content[match.end():]
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(updated_content)
    print("Success")
else:
    print("Failed to find marker")
