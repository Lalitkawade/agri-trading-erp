"use client";

import { useState } from "react";
import { useStore } from "@/store/StoreContext";
import Modal from "../Modal";
import CustomDropdown from "../CustomDropdown";

interface AddAgentRequirementModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: any;
}

export default function AddAgentRequirementModal({ isOpen, onClose, initialData }: AddAgentRequirementModalProps) {
  const { agents, commodities, addAgentRequirement, updateAgentRequirement, addAgent } = useStore();
  
  const [showAddAgentModal, setShowAddAgentModal] = useState(false);
  const [newAgent, setNewAgent] = useState({ name: "", location: "", phone: "", balance: 0 });
  
  const [agentId, setAgentId] = useState(initialData?.agent_id || "");
  const [commodity, setCommodity] = useState(initialData?.commodity || "");
  const [requiredQuantity, setRequiredQuantity] = useState<number | "">(initialData?.required_quantity || "");
  const [expectedRate, setExpectedRate] = useState<number | "">(initialData?.expected_rate || "");
  const [destination, setDestination] = useState(initialData?.destination || "");
  const [notes, setNotes] = useState(initialData?.notes || "");

  const selectedCommodityData = commodities.find(c => c.name === commodity);
  const displayUnit = selectedCommodityData ? selectedCommodityData.unit : "Unit";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentId || !commodity || !requiredQuantity) {
      alert("Please fill out all required fields.");
      return;
    }

    const payload = {
      date: new Date().toISOString().split('T')[0],
      agent_id: agentId,
      commodity,
      required_quantity: Number(requiredQuantity),
      expected_rate: Number(expectedRate) || null,
      destination,
      notes,
      status: "Pending"
    };

    if (initialData) {
      await updateAgentRequirement({ ...payload, id: initialData.id, status: initialData.status });
    } else {
      await addAgentRequirement(payload);
    }
    
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initialData ? "Edit Agent Requirement" : "New Agent Requirement"} maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-5 p-1">
        
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-4">
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Select Agent <span className="text-red-500">*</span></label>
              {!initialData && (
                <button
                  type="button"
                  onClick={() => setShowAddAgentModal(true)}
                  className="text-blue-600 hover:text-blue-700 text-[10px] font-bold flex items-center gap-1 bg-white border border-blue-200 px-2 py-1 rounded transition-colors"
                >
                  + Quick Add
                </button>
              )}
            </div>
            <CustomDropdown
              value={agentId}
              onChange={setAgentId}
              placeholder="Select an agent..."
              disabled={!!initialData}
              options={[
                { value: "", label: "Select an agent..." },
                ...agents.map(a => ({ value: a.id, label: a.name }))
              ]}
            />
          </div>
          
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Commodity <span className="text-red-500">*</span></label>
            <CustomDropdown
              value={commodity}
              onChange={setCommodity}
              placeholder="Select commodity..."
              options={[
                { value: "", label: "Select commodity..." },
                ...commodities.map(c => ({ value: c.name, label: c.name }))
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Required Qty ({displayUnit}) <span className="text-red-500">*</span></label>
            <input
              type="number"
              value={requiredQuantity}
              onChange={(e) => setRequiredQuantity(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="e.g. 100"
              className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white rounded-lg px-4 py-2.5 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 font-medium"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Expected Rate (₹)</label>
            <input
              type="number"
              value={expectedRate}
              onChange={(e) => setExpectedRate(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="e.g. 2500"
              className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white rounded-lg px-4 py-2.5 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 font-medium"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Destination</label>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="e.g. Mumbai, Surat..."
            className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white rounded-lg px-4 py-2.5 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 font-medium"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Notes (Optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any specific instructions or requirements here..."
            className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white rounded-lg px-4 py-2.5 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 min-h-[80px] font-medium resize-none"
          />
        </div>

        <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-slate-100">
          <button type="button" onClick={onClose} className="px-5 py-2.5 text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
            Cancel
          </button>
          <button type="submit" className="px-6 py-2.5 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2">
            {initialData ? (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
                Save Changes
              </>
            ) : (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                Create Requirement
              </>
            )}
          </button>
        </div>
      </form>

      {/* Quick Add Agent Modal */}
      <Modal isOpen={showAddAgentModal} onClose={() => setShowAddAgentModal(false)} title="Quick Add Agent" maxWidth="max-w-md">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Agent Name <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={newAgent.name}
              onChange={(e) => setNewAgent({ ...newAgent, name: e.target.value })}
              placeholder="e.g. Surat Fresh Agents"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">City / Location</label>
            <input
              type="text"
              value={newAgent.location}
              onChange={(e) => setNewAgent({ ...newAgent, location: e.target.value })}
              placeholder="e.g. Surat"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Phone Number</label>
            <input
              type="text"
              value={newAgent.phone}
              onChange={(e) => setNewAgent({ ...newAgent, phone: e.target.value })}
              placeholder="e.g. 9876543210"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t border-slate-100/80 mt-6">
            <button onClick={() => setShowAddAgentModal(false)} className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
              Cancel
            </button>
            <button
              onClick={async () => {
                if (!newAgent.name) {
                  alert("Name is required");
                  return;
                }
                const addedAgent = await addAgent({
                  name: newAgent.name,
                  location: newAgent.location,
                  phone: newAgent.phone,
                  balance: newAgent.balance
                });
                if (addedAgent) {
                  setAgentId(addedAgent.id);
                }
                setNewAgent({ name: "", location: "", phone: "", balance: 0 });
                setShowAddAgentModal(false);
              }}
              className="px-6 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md hover:shadow-lg transition-all"
            >
              Save Agent
            </button>
          </div>
        </div>
      </Modal>
    </Modal>
  );
}
