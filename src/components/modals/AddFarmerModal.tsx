"use client";

import { useState } from "react";
import { useStore } from "@/store/StoreContext";
import Modal from "../Modal";

interface AddFarmerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddFarmerModal({ isOpen, onClose }: AddFarmerModalProps) {
  const { addFarmer } = useStore();
  const [newFarmer, setNewFarmer] = useState({ name: "", village: "", phone: "" });
  const [advance, setAdvance] = useState("");

  const handleSave = () => {
    if (!newFarmer.name) {
      alert("Name is required");
      return;
    }
    
    const advanceAmount = Number(advance) || 0;
    
    addFarmer({
      ...newFarmer,
      balance: -advanceAmount
    });
    
    setNewFarmer({ name: "", village: "", phone: "" });
    setAdvance("");
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Farmer" maxWidth="max-w-md">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Full Name</label>
          <input
            type="text"
            value={newFarmer.name}
            onChange={(e) => setNewFarmer({ ...newFarmer, name: e.target.value })}
            placeholder="e.g. Tukaram Gaikwad"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Village / City</label>
          <input
            type="text"
            value={newFarmer.village}
            onChange={(e) => setNewFarmer({ ...newFarmer, village: e.target.value })}
            placeholder="e.g. Nashik"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Phone Number</label>
          <input
            type="text"
            value={newFarmer.phone}
            onChange={(e) => setNewFarmer({ ...newFarmer, phone: e.target.value })}
            placeholder="e.g. 9876543210"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Advance Given (₹) <span className="text-gray-400 font-normal">(Optional)</span></label>
          <input
            type="number"
            value={advance}
            onChange={(e) => setAdvance(e.target.value)}
            placeholder="e.g. 5000"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
      </div>
      <div className="pt-4 flex justify-end gap-3 border-t border-slate-100/80 mt-6">
        <button onClick={onClose} className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
          Cancel
        </button>
        <button
          onClick={handleSave}
          className="px-6 py-2.5 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5"
        >
          Save Farmer
        </button>
      </div>
    </Modal>
  );
}
