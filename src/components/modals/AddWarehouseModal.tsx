"use client";

import { useState } from "react";
import Modal from "../Modal";
import { supabase } from "@/utils/supabase/client";
import { useStore } from "@/store/StoreContext";

interface AddWarehouseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddWarehouseModal({ isOpen, onClose }: AddWarehouseModalProps) {
  const { addWarehouse } = useStore();
  const [newWarehouse, setNewWarehouse] = useState({ name: "", location: "", capacity: "", code: "", manager: "" });

  const handleSave = async () => {
    if (!newWarehouse.name) {
      alert("Name is required");
      return;
    }
    
    // Generate a code if one isn't provided (e.g. "APMC" -> "APM741")
    const finalCode = newWarehouse.code.trim() || newWarehouse.name.substring(0, 3).toUpperCase() + Math.floor(Math.random() * 1000);
    const finalManager = newWarehouse.manager.trim() || "Unassigned";
    
    const { error } = await supabase.from("warehouses").insert([{
      name: newWarehouse.name,
      location: newWarehouse.location,
      manager: finalManager,
      code: finalCode,
      max_capacity: Number(newWarehouse.capacity) || null
    }]);

    if (error) {
      console.error(error);
      alert("Failed to add warehouse: " + error.message);
      return;
    }

    addWarehouse({
      id: finalCode,
      name: newWarehouse.name,
      location: newWarehouse.location,
      manager: finalManager,
      capacity: `${newWarehouse.capacity} Qtl`
    });

    setNewWarehouse({ name: "", location: "", capacity: "", code: "", manager: "" });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Warehouse" maxWidth="max-w-md">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Warehouse Name</label>
          <input
            type="text"
            value={newWarehouse.name}
            onChange={(e) => setNewWarehouse({ ...newWarehouse, name: e.target.value })}
            placeholder="e.g. APMC Main Yard"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-gray-900 placeholder-gray-500 bg-white"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Location</label>
          <input
            type="text"
            value={newWarehouse.location}
            onChange={(e) => setNewWarehouse({ ...newWarehouse, location: e.target.value })}
            placeholder="e.g. Plot 45, Market Yard"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-gray-900 placeholder-gray-500 bg-white"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Max Capacity (Units)</label>
          <input
            type="number"
            value={newWarehouse.capacity}
            onChange={(e) => setNewWarehouse({ ...newWarehouse, capacity: e.target.value })}
            placeholder="e.g. 10000"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-gray-900 placeholder-gray-500 bg-white"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Warehouse Code (Optional)</label>
          <input
            type="text"
            value={newWarehouse.code}
            onChange={(e) => setNewWarehouse({ ...newWarehouse, code: e.target.value })}
            placeholder="e.g. W-01 (Auto-generated if left blank)"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-gray-900 placeholder-gray-500 bg-white"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Manager Name</label>
          <input
            type="text"
            value={newWarehouse.manager}
            onChange={(e) => setNewWarehouse({ ...newWarehouse, manager: e.target.value })}
            placeholder="e.g. Ramesh Kumar"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 text-gray-900 placeholder-gray-500 bg-white"
          />
        </div>
        <div className="pt-4 flex justify-end gap-3 border-t border-slate-100/80 mt-6">
          <button onClick={onClose} className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2.5 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5"
          >
            Save Warehouse
          </button>
        </div>
      </div>
    </Modal>
  );
}
