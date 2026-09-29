"use client";

import { useState, useEffect } from "react";
import Modal from "../Modal";
import { supabase } from "@/utils/supabase/client";
import { useStore } from "@/store/StoreContext";

interface AddCommodityModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: { id: string; name: string; unit: string } | null;
}

export default function AddCommodityModal({ isOpen, onClose, initialData }: AddCommodityModalProps) {
  const { addCommodity, updateCommodity } = useStore();
  const [newCommodity, setNewCommodity] = useState({ 
    name: initialData?.name || "", 
    standardUnit: initialData?.unit || "" 
  });

  useEffect(() => {
    if (initialData) {
      setNewCommodity({ name: initialData.name, standardUnit: initialData.unit });
    } else {
      setNewCommodity({ name: "", standardUnit: "" });
    }
  }, [initialData, isOpen]);

  const handleSave = async () => {
    if (!newCommodity.name) {
      alert("Commodity Name is required");
      return;
    }
    
    if (initialData?.id) {
      // Edit Flow
      await updateCommodity({
        id: initialData.id,
        name: newCommodity.name,
        unit: newCommodity.standardUnit || "Units"
      });
      alert("Commodity updated successfully!");
    } else {
      // Create Flow
      const { data, error } = await supabase.from("commodities").insert([{
        name: newCommodity.name,
        unit: newCommodity.standardUnit || "Units"
      }]).select().single();

      if (error) {
        console.error(error);
        alert("Failed to add commodity: " + error.message);
        return;
      }
      
      if (data) {
        addCommodity({ id: data.id, name: data.name, unit: data.unit });
      }
      alert("Commodity added successfully!");
    }
    
    setNewCommodity({ name: "", standardUnit: "" });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initialData ? "Edit Commodity" : "Add New Commodity"} maxWidth="max-w-md">
      <div className="space-y-6 bg-slate-50/50 p-6 -m-6 rounded-b-2xl">
        <div className="space-y-5 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">Commodity Name</label>
            <input
              type="text"
              value={newCommodity.name}
              onChange={(e) => setNewCommodity({ ...newCommodity, name: e.target.value })}
              placeholder="e.g. Soya Bean"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 focus:border-green-500 text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">Standard Unit</label>
            <select
              value={newCommodity.standardUnit}
              onChange={(e) => setNewCommodity({ ...newCommodity, standardUnit: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-green-500 focus:border-green-500 text-slate-900"
            >
              <option value="">-- Select Unit --</option>
              <option value="Kg">Kg</option>
              <option value="Qtl">Qtl</option>
              <option value="Tonn">Tonn</option>
            </select>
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
            {initialData ? "Save Changes" : "Save Commodity"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
