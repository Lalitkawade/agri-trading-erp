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

const COMMON_PRESETS = [
  { name: "KANDA", label: "🧅 Kanda (Onion)" },
  { name: "BATATA", label: "🥔 Batata (Potato)" },
  { name: "LASUN", label: "🧄 Lasun (Garlic)" },
  { name: "TOMATO", label: "🍅 Tomato" },
  { name: "MIRCHI", label: "🌶️ Green Chilli" },
  { name: "GINGER", label: "🫚 Ginger / Adrak" },
  { name: "SOYBEAN", label: "🌾 Soybean" },
  { name: "WHEAT", label: "🌾 Wheat / Gehun" },
];

export default function AddCommodityModal({ isOpen, onClose, initialData }: AddCommodityModalProps) {
  const { commodities, addCommodity, updateCommodity } = useStore();
  const [newCommodity, setNewCommodity] = useState({ 
    name: initialData?.name || "", 
    standardUnit: initialData?.unit || "Kg" 
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalizedInputName = newCommodity.name.trim().toUpperCase();
  const duplicateCommodity = initialData?.id
    ? commodities.find(c => c.id !== initialData.id && c.name.trim().toUpperCase() === normalizedInputName)
    : commodities.find(c => c.name.trim().toUpperCase() === normalizedInputName);
  const isNameChanged = !!initialData?.id && normalizedInputName !== "" && normalizedInputName !== initialData.name.trim().toUpperCase();

  useEffect(() => {
    if (initialData) {
      setNewCommodity({ name: initialData.name, standardUnit: initialData.unit || "Kg" });
    } else {
      setNewCommodity({ name: "", standardUnit: "Kg" });
    }
    setIsSubmitting(false);
  }, [initialData, isOpen]);

  const handleSave = async () => {
    const trimmedName = newCommodity.name.trim();
    if (!trimmedName) {
      alert("Commodity Name is required");
      return;
    }
    
    try {
      setIsSubmitting(true);
      if (initialData?.id) {
        // Edit Flow (rename everywhere, or merge if target name already exists)
        if (duplicateCommodity) {
          const confirmed = confirm(
            `"${duplicateCommodity.name}" already exists in Commodities.\n\nDo you want to merge all records (purchases, sales, and agent orders) from "${initialData.name}" into "${duplicateCommodity.name}" and remove the duplicate "${initialData.name}" entry?`
          );
          if (!confirmed) {
            return;
          }
        }

        await updateCommodity(
          {
            id: initialData.id,
            name: normalizedInputName,
            unit: newCommodity.standardUnit || "Kg"
          },
          duplicateCommodity ? { mergeIntoId: duplicateCommodity.id } : undefined
        );
      } else {
        // Create Flow
        if (duplicateCommodity) {
          alert(`"${duplicateCommodity.name}" already exists in Commodities. Edit the existing entry instead.`);
          return;
        }

        const { data, error } = await supabase.from("commodities").insert([{
          name: normalizedInputName,
          unit: newCommodity.standardUnit || "Kg"
        }]).select().single();

        if (error) {
          console.error(error);
          alert("Failed to add commodity: " + error.message);
          return;
        }
        
        if (data) {
          addCommodity({ id: data.id, name: data.name, unit: data.unit });
        }
      }
      
      setNewCommodity({ name: "", standardUnit: "Kg" });
      onClose();
    } catch (err: any) {
      console.error("Save commodity error:", err);
      alert("Failed to save commodity: " + (err?.message || "Unknown error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initialData ? "Edit Commodity" : "Add New Commodity"} maxWidth="max-w-md">
      <div className="space-y-4 pt-1">
        
        {/* Preset suggestions for quick entry */}
        {!initialData && (
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Quick Suggestions
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setNewCommodity({ ...newCommodity, name: preset.name })}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all ${
                    newCommodity.name.toUpperCase() === preset.name
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300 shadow-xs"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Commodity Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={newCommodity.name}
            onChange={(e) => setNewCommodity({ ...newCommodity, name: e.target.value })}
            placeholder="e.g. KANDA, BATATA, SOYBEAN"
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-slate-900 placeholder:text-slate-400 uppercase"
          />
          {initialData?.id && duplicateCommodity && (
            <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-2">
              &ldquo;{duplicateCommodity.name}&rdquo; already exists. Saving will merge all {initialData.name} records (purchases, sales, agent orders) into {duplicateCommodity.name} and remove the duplicate entry.
            </p>
          )}
          {initialData?.id && !duplicateCommodity && isNameChanged && (
            <p className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mt-2">
              Renaming will automatically update {initialData.name} → {normalizedInputName} across all purchases, sales, and agent orders.
            </p>
          )}
          {!initialData?.id && duplicateCommodity && (
            <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 mt-2">
              &ldquo;{duplicateCommodity.name}&rdquo; already exists in your catalog.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Measuring Unit
          </label>
          <div className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 flex items-center justify-between">
            <span>Kg (Kilograms)</span>
            <span className="text-[10px] uppercase font-bold text-slate-400 bg-white px-2 py-0.5 rounded border border-slate-200">
              Standard
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-1">
            Standard mandi unit in this system is Kg for uniform procurement and dispatch calculations.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100 mt-5">
          <button 
            type="button"
            onClick={onClose} 
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSubmitting}
            className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs hover:shadow transition-all flex items-center gap-1.5 disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>Saving...</span>
            ) : (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                {initialData ? (duplicateCommodity ? "Merge & Update" : "Save Changes") : "Save Commodity"}
              </>
            )}
          </button>
        </div>

      </div>
    </Modal>
  );
}
