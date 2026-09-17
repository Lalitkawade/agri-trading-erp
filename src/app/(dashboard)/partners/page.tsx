"use client";

import { useStore } from "@/store/StoreContext";
import { useState, useEffect } from "react";
import AddFarmerModal from "@/components/modals/AddFarmerModal";
import AddAgentModal from "@/components/modals/AddAgentModal";
import AddCustomerModal from "@/components/modals/AddCustomerModal";
import SettleCustomerModal from "@/components/modals/SettleCustomerModal";
import PartnerStatementModal from "@/components/modals/PartnerStatementModal";

type TabType = "Farmers" | "Agents" | "Customers";

export default function PartnersPage() {
  const { customers, farmers, agents } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>("Farmers");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");
    if (type === "agent") setActiveTab("Agents");
    else if (type === "customer") setActiveTab("Customers");
    else if (type === "farmer") setActiveTab("Farmers");
  }, []);

  const [isFarmerModalOpen, setIsFarmerModalOpen] = useState(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  
  const [farmerToEdit, setFarmerToEdit] = useState<any>(null);
  const [agentToEdit, setAgentToEdit] = useState<any>(null);
  const [customerToEdit, setCustomerToEdit] = useState<any>(null);

  const [settleCustomer, setSettleCustomer] = useState<any>(null);
  const [statementPartner, setStatementPartner] = useState<{ partner: any; type: "Farmer" | "Agent" | "Customer" } | null>(null);

  const handleCloseFarmerModal = () => {
    setIsFarmerModalOpen(false);
    setFarmerToEdit(null);
  };

  const handleCloseAgentModal = () => {
    setIsAgentModalOpen(false);
    setAgentToEdit(null);
  };

  const handleCloseCustomerModal = () => {
    setIsCustomerModalOpen(false);
    setCustomerToEdit(null);
  };



  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#0F172A] tracking-tight">Partners</h1>
          <p className="text-[14px] text-[#64748B] mt-0.5">Manage your farmers, third-party agents, and direct customers.</p>
        </div>
        <div className="flex items-center min-h-[40px]">
          {activeTab === "Farmers" && (
            <button onClick={() => setIsFarmerModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2">
              + Add Farmer
            </button>
          )}
          {activeTab === "Agents" && (
            <button onClick={() => setIsAgentModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2">
              + Add Agent
            </button>
          )}
          {activeTab === "Customers" && (
            <button onClick={() => setIsCustomerModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2">
              + Add Customer
            </button>
          )}
        </div>
      </div>

      <AddFarmerModal isOpen={isFarmerModalOpen} onClose={handleCloseFarmerModal} initialData={farmerToEdit} />
      <AddAgentModal isOpen={isAgentModalOpen} onClose={handleCloseAgentModal} initialData={agentToEdit} />
      <AddCustomerModal isOpen={isCustomerModalOpen} onClose={handleCloseCustomerModal} initialData={customerToEdit} />
      <SettleCustomerModal isOpen={!!settleCustomer} onClose={() => setSettleCustomer(null)} customer={settleCustomer} onSuccess={() => setSettleCustomer(null)} />
      
      <PartnerStatementModal 
        isOpen={!!statementPartner} 
        onClose={() => setStatementPartner(null)} 
        partner={statementPartner?.partner} 
        type={statementPartner?.type as "Farmer" | "Agent" | "Customer"} 
      />

      {/* TABS */}
      <div className="flex border-b border-[#E7EAF0] mb-6">
        {(["Farmers", "Agents", "Customers"] as TabType[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-3 text-[14px] font-semibold border-b-2 transition-colors ${
              activeTab === tab
                ? "border-[#16A34A] text-[#16A34A]"
                : "border-transparent text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-[800px]">
            <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
              <tr>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[30%]">
                  {activeTab === "Farmers" ? "Farmer Name" : activeTab === "Agents" ? "Agency Name" : "Customer Name"}
                </th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[25%]">Contact Info</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider w-[25%]">Ledger Balance</th>
                <th className="px-5 py-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider text-right w-[20%]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {activeTab === "Farmers" && farmers.map((farmer) => (
                <tr key={farmer.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-5 py-4 font-semibold text-[#0F172A] flex items-center gap-3 text-[14px]">
                    <div className="w-8 h-8 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold text-xs">
                      {farmer.name.charAt(0)}
                    </div>
                    {farmer.name}
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-[#0F172A] text-[14px] font-medium">{farmer.phone}</p>
                    <p className="text-[#64748B] text-[12px]">{farmer.village}</p>
                  </td>
                  <td className="px-5 py-4">
                    {farmer.balance > 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#16A34A] border border-green-200">
                        ₹ {farmer.balance.toLocaleString()} (Payable)
                      </span>
                    ) : farmer.balance < 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF2F2] text-[#EF4444] border border-red-200">
                        ₹ {Math.abs(farmer.balance).toLocaleString()} (Advance)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F8FAFC] text-[#64748B] border border-[#E7EAF0]">
                        Settled
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button onClick={() => setStatementPartner({ partner: farmer, type: "Farmer" })} className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors mr-2 inline-block">Ledger</button>
                    <button onClick={() => { setFarmerToEdit(farmer); setIsFarmerModalOpen(true); }} className="bg-blue-50 hover:bg-blue-100 text-blue-600 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors inline-block">Edit</button>
                  </td>
                </tr>
              ))}

              {activeTab === "Agents" && agents.map((agent) => (
                <tr key={agent.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-5 py-4 font-semibold text-[#0F172A] flex items-center gap-3 text-[14px]">
                    <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs">
                      {agent.name.charAt(0)}
                    </div>
                    {agent.name}
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-[#0F172A] text-[14px] font-medium">{agent.phone}</p>
                    <p className="text-[#64748B] text-[12px]">{agent.location}</p>
                  </td>
                  <td className="px-5 py-4">
                    {agent.balance > 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#16A34A] border border-green-200">
                        ₹ {agent.balance.toLocaleString()} (Received)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F8FAFC] text-[#64748B] border border-[#E7EAF0]">
                        Settled
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button onClick={() => setStatementPartner({ partner: agent, type: "Agent" })} className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors mr-2 inline-block">Ledger</button>
                    <button onClick={() => { setAgentToEdit(agent); setIsAgentModalOpen(true); }} className="bg-blue-50 hover:bg-blue-100 text-blue-600 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors inline-block">Edit</button>
                  </td>
                </tr>
              ))}

              {activeTab === "Customers" && customers.map((customer) => (
                <tr key={customer.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-5 py-4 font-semibold text-[#0F172A] flex items-center gap-3 text-[14px]">
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                      {customer.name.charAt(0)}
                    </div>
                    {customer.name}
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-[#0F172A] text-[14px] font-medium">{customer.phone}</p>
                  </td>
                  <td className="px-5 py-4">
                    {customer.balance > 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#D97706] border border-orange-200">
                        ₹ {customer.balance.toLocaleString()} (Receivable)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F8FAFC] text-[#64748B] border border-[#E7EAF0]">
                        Settled
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {customer.balance > 0 && (
                      <button onClick={() => setSettleCustomer(customer)} className="bg-green-50 hover:bg-green-100 text-green-700 text-[12px] font-bold px-3 py-1.5 rounded-md transition-colors mr-2 inline-block border border-green-200 shadow-sm">
                        Settle
                      </button>
                    )}
                    <button onClick={() => setStatementPartner({ partner: customer, type: "Customer" })} className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors mr-2 inline-block">Ledger</button>
                    <button onClick={() => { setCustomerToEdit(customer); setIsCustomerModalOpen(true); }} className="bg-blue-50 hover:bg-blue-100 text-blue-600 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors inline-block">Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
