"use client";

import { useStore } from "@/store/StoreContext";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import AddFarmerModal from "@/components/modals/AddFarmerModal";
import AddAgentModal from "@/components/modals/AddAgentModal";
import PartnerStatementModal from "@/components/modals/PartnerStatementModal";
import RecordFarmerPaymentModal from "@/components/modals/RecordFarmerPaymentModal";

type TabType = "Farmers" | "Agents";

export default function PartnersPage() {
  const router = useRouter();
  const { farmers, agents } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>("Farmers");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");
    if (type === "agent") setActiveTab("Agents");
    else if (type === "farmer") setActiveTab("Farmers");
  }, []);

  const [isFarmerModalOpen, setIsFarmerModalOpen] = useState(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  
  const [farmerToEdit, setFarmerToEdit] = useState<any>(null);
  const [agentToEdit, setAgentToEdit] = useState<any>(null);

  const [statementPartner, setStatementPartner] = useState<{ partner: any; type: "Farmer" | "Agent" } | null>(null);

  const [farmerToPay, setFarmerToPay] = useState<any>(null);
  const [isFarmerPaymentModalOpen, setIsFarmerPaymentModalOpen] = useState(false);

  const handleCloseFarmerModal = () => {
    setIsFarmerModalOpen(false);
    setFarmerToEdit(null);
  };

  const handleCloseAgentModal = () => {
    setIsAgentModalOpen(false);
    setAgentToEdit(null);
  };



  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 mb-6 min-h-[58px]">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-black text-[#0F172A] tracking-tight">Partners</h1>
          <p className="text-[#64748B] text-[13px] font-medium mt-1">Manage your farmers, third-party agents, and direct customers.</p>
        </div>
        <div className="flex items-center">
          {activeTab === "Farmers" && (
            <button onClick={() => setIsFarmerModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[13px] sm:text-[14px] px-4 py-2.5 rounded-xl font-bold transition-all shadow-sm flex items-center gap-2 hover:shadow">
              + Add Farmer
            </button>
          )}
          {activeTab === "Agents" && (
            <button onClick={() => setIsAgentModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white text-[14px] px-4 py-2 rounded-[10px] font-medium transition-all shadow-sm flex items-center gap-2">
              + Add Agent
            </button>
          )}
        </div>
      </div>

      <AddFarmerModal isOpen={isFarmerModalOpen} onClose={handleCloseFarmerModal} initialData={farmerToEdit} />
      <AddAgentModal isOpen={isAgentModalOpen} onClose={handleCloseAgentModal} initialData={agentToEdit} />
      <RecordFarmerPaymentModal 
        isOpen={isFarmerPaymentModalOpen} 
        onClose={() => {
          setIsFarmerPaymentModalOpen(false);
          setFarmerToPay(null);
        }} 
        farmerId={farmerToPay?.id} 
      />
      
      <PartnerStatementModal 
        isOpen={!!statementPartner} 
        onClose={() => setStatementPartner(null)} 
        partner={statementPartner?.partner} 
        type={statementPartner?.type as "Farmer" | "Agent" | "Customer"} 
      />

      {/* TABS */}
      <div className="flex border-b border-[#E7EAF0] mb-6">
        {(["Farmers", "Agents"] as TabType[]).map((tab) => (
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
                  {activeTab === "Farmers" ? "Farmer Name" : "Agency Name"}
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
                    <button onClick={() => { setFarmerToPay(farmer); setIsFarmerPaymentModalOpen(true); }} className="bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors mr-2 inline-block">Payment</button>
                    <button onClick={() => setStatementPartner({ partner: farmer, type: "Farmer" })} className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors mr-2 inline-block">Ledger</button>
                    <button onClick={() => { setFarmerToEdit(farmer); setIsFarmerModalOpen(true); }} className="bg-blue-50 hover:bg-blue-100 text-blue-600 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors inline-block">Edit</button>
                  </td>
                </tr>
              ))}

              {activeTab === "Agents" && agents.map((agent) => (
                <tr key={agent.id} onClick={() => router.push(`/partners/agent/${agent.id}`)} className="hover:bg-slate-50/50 transition-colors cursor-pointer group">
                  <td className="px-5 py-4 font-semibold text-[#0F172A] flex items-center gap-3 text-[14px]">
                    <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs group-hover:bg-purple-600 group-hover:text-white transition-colors">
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
                    <button onClick={(e) => { e.stopPropagation(); setAgentToEdit(agent); setIsAgentModalOpen(true); }} className="bg-blue-50 hover:bg-blue-100 text-blue-600 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors inline-block">Edit</button>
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
