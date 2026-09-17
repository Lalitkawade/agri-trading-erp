"use client";

import { useState, useEffect } from "react";
import Modal from "../Modal";
import { useStore, Agent } from "@/store/StoreContext";

interface AddAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: Agent;
}

export default function AddAgentModal({ isOpen, onClose, initialData }: AddAgentModalProps) {
  const { addAgent, updateAgent } = useStore();
  const [newAgent, setNewAgent] = useState({ name: "", location: "", phone: "", commission: "", balance: 0 });

  useEffect(() => {
    if (initialData) {
      setNewAgent({
        name: initialData.name || "",
        location: initialData.location || "",
        phone: initialData.phone || "",
        commission: "", // If you store commission, fetch it from initialData
        balance: initialData.balance || 0
      });
    } else {
      setNewAgent({ name: "", location: "", phone: "", commission: "", balance: 0 });
    }
  }, [initialData, isOpen]);

  const handleSave = () => {
    if (!newAgent.name) {
      alert("Name is required");
      return;
    }
    
    if (initialData) {
      updateAgent({
        ...initialData,
        name: newAgent.name,
        location: newAgent.location,
        phone: newAgent.phone
      });
      alert("Agent updated successfully!");
    } else {
      addAgent({
        name: newAgent.name,
        location: newAgent.location,
        phone: newAgent.phone,
        balance: newAgent.balance
      });
      alert("Agent added successfully!");
    }
    
    setNewAgent({ name: "", location: "", phone: "", commission: "", balance: 0 });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initialData ? "Edit Agent" : "Add New Agent"} maxWidth="max-w-md">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Agent Name</label>
          <input
            type="text"
            value={newAgent.name}
            onChange={(e) => setNewAgent({ ...newAgent, name: e.target.value })}
            placeholder="e.g. Surat Fresh Agents"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-indigo-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">City / Location</label>
          <input
            type="text"
            value={newAgent.location}
            onChange={(e) => setNewAgent({ ...newAgent, location: e.target.value })}
            placeholder="e.g. Surat"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-indigo-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Phone Number</label>
          <input
            type="text"
            value={newAgent.phone}
            onChange={(e) => setNewAgent({ ...newAgent, phone: e.target.value })}
            placeholder="e.g. 9876543210"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-indigo-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Commission Rate (%)</label>
          <input
            type="number"
            value={newAgent.commission}
            onChange={(e) => setNewAgent({ ...newAgent, commission: e.target.value })}
            placeholder="e.g. 4"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-indigo-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div className="pt-4 flex justify-end gap-3 border-t border-slate-100/80 mt-6">
          <button onClick={onClose} className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5"
          >
            {initialData ? "Update Agent" : "Save Agent"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
