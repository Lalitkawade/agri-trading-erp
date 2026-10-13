"use client";

import { useState, useEffect, useMemo } from "react";
import AddCommodityModal from "@/components/modals/AddCommodityModal";
import { useStore } from "@/store/StoreContext";

export default function CommoditiesPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCommodity, setEditingCommodity] = useState<{ id: string; name: string; unit: string } | null>(null);
  const { commodities: commoditiesData, purchases, sales, agentDispatches, agentRequirements, deleteCommodity } = useStore();

  const commodities = useMemo(() => {
    if (!commoditiesData) return [];
    
    return commoditiesData.map(c => {
      const commodityPurchases = (purchases || []).filter(p => p.commodity === c.name);
      const commoditySales = (sales || []).filter(s => s.commodity === c.name);
      
      // Match dispatches to their requirement to find the commodity
      const commodityConsignments = (agentDispatches || []).filter(disp => {
        const req = (agentRequirements || []).find((r: any) => r.id === disp.agent_requirement_id);
        return req && req.commodity === c.name;
      });

      const locationMap = new Map<string, number>();
      let totalPurchased = 0;
      let totalGrossPurchased = 0;
      let totalSpent = 0;

      const convertToBase = (value: number, unit?: string) => {
        if (unit === "Quintal" || unit === "Qtl") return value * 100;
        if (unit === "Tonn") return value * 1000;
        return value; // Default Kg
      };

      const convertFromBase = (valueInKg: number, unit?: string) => {
        if (unit === "Quintal" || unit === "Qtl") return valueInKg / 100;
        if (unit === "Tonn") return valueInKg / 1000;
        return valueInKg;
      };

      commodityPurchases.forEach(p => {
         const grossPurchased = convertToBase(p.gross_weight || 0, p.unit); 
         const waste = Number(p.expected_waste) || 0; // waste is always in Kg
         const netPurchased = grossPurchased - waste;
         
         totalPurchased += netPurchased;
         totalGrossPurchased += grossPurchased;
         totalSpent += Number(p.total_amount) || 0;
         
         if (p.godown) {
           const currentLocQty = locationMap.get(p.godown) || 0;
           locationMap.set(p.godown, currentLocQty + netPurchased);
         }
      });

      let totalSold = 0;
      let totalRevenue = 0;
      
      commoditySales.forEach(s => {
         const qtySold = convertToBase(Number(s.quantity) || 0, s.unit);
         totalSold += qtySold;
         totalRevenue += Number(s.total_amount) || 0;
         if (s.godown) {
           const currentLocQty = locationMap.get(s.godown) || 0;
           locationMap.set(s.godown, currentLocQty - qtySold);
         }
      });
      
      let totalDispatched = 0;
      commodityConsignments.forEach(disp => {
         const qtyDispatched = convertToBase(Number(disp.quantity) || 0, c.unit);
         const wasteDispatched = Number(disp.waste_kg) || 0; // waste_kg is always in Kg
         totalDispatched += (qtyDispatched + wasteDispatched);
         
         // Add to revenue
         totalRevenue += Number(disp.total_amount) || 0;
         totalSold += qtyDispatched;

         if (disp.godown) {
           const currentLocQty = locationMap.get(disp.godown) || 0;
           locationMap.set(disp.godown, currentLocQty - qtyDispatched);
         }
      });

      const totalSalesStock = commoditySales.reduce((sum, s) => sum + convertToBase(Number(s.quantity) || 0, s.unit), 0);
      const currentStockInKg = totalPurchased - totalSalesStock - totalDispatched;
      const currentStock = convertFromBase(currentStockInKg, c.unit);
      
      const locations = Array.from(locationMap.entries()).map(([name, qty]) => ({ name, qty: convertFromBase(qty, c.unit) }));
      
      const avgPurchasePrice = totalGrossPurchased > 0 ? (totalSpent / totalGrossPurchased) : 0;
      const avgSellingPrice = totalSold > 0 ? (totalRevenue / totalSold) : 0;

      return {
        id: c.id,
        name: c.name,
        unit: c.unit,
        currentStock: currentStock,
        avgPurchasePrice: avgPurchasePrice,
        avgSellingPrice: avgSellingPrice,
        locations: locations
      };
    });
  }, [commoditiesData, purchases, sales, agentDispatches, agentRequirements]);

  const handleDelete = async (id: string) => {
    const confirmation = window.prompt("Type 'Delete this item' to confirm deletion:");
    if (confirmation === "Delete this item") {
      await deleteCommodity(id);
    }
  };

  const loading = false; // Sync from context

  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 mb-6 min-h-[58px]">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-black text-[#0F172A] tracking-tight">Commodities</h1>
          <p className="text-[#64748B] text-[13px] font-medium mt-1">Manage all your agricultural products and track inventory units.</p>
        </div>
        <button 
          onClick={() => {
            setEditingCommodity(null);
            setIsModalOpen(true);
          }} 
          className="bg-[#16A34A] hover:bg-green-700 text-white text-[13px] sm:text-[14px] px-4 py-2.5 rounded-xl font-bold transition-all shadow-sm flex items-center gap-2 hover:shadow whitespace-nowrap"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          + Add Commodity
        </button>
      </div>

      <AddCommodityModal 
        isOpen={isModalOpen || !!editingCommodity} 
        onClose={() => {
          setIsModalOpen(false);
          setEditingCommodity(null);
        }} 
        initialData={editingCommodity}
      />

      <div className="border border-gray-200 rounded-lg overflow-hidden overflow-x-auto shadow-sm">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead className="bg-gray-50/80 border-b border-gray-200">
            <tr>
              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Measuring Unit</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Current Stock</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Avg. Purchase Price</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Avg. Selling Price</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {commodities.map((item) => (
              <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                <td className="px-6 py-4">
                  <span className="font-semibold text-gray-900">{item.name}</span>
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">{item.unit}</td>
                <td className="px-6 py-4">
                  <div className="flex flex-col">
                    <span className={`font-bold ${item.currentStock < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                      {item.currentStock.toLocaleString(undefined, { maximumFractionDigits: 2 })}<span className="text-sm font-medium opacity-80 ml-1">{item.unit}</span>
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5 text-rose-700 font-semibold bg-rose-50 px-3 py-1.5 rounded-md w-fit">
                    <span>₹ {item.avgPurchasePrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                    <span className="text-xs text-rose-500 font-medium">/ kg</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold bg-emerald-50 px-3 py-1.5 rounded-md w-fit">
                    <span>₹ {item.avgSellingPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                    <span className="text-xs text-emerald-500 font-medium">/ kg</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-right">
                  <button 
                    onClick={() => setEditingCommodity({ id: item.id, name: item.name, unit: item.unit })}
                    className="text-gray-400 hover:text-green-600 text-sm font-semibold mr-4 transition-colors"
                  >
                    Edit
                  </button>
                  <button 
                    onClick={() => handleDelete(item.id)}
                    className="text-gray-400 hover:text-red-500 text-sm font-semibold transition-colors"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {commodities.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-16 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center">
                    <svg className="w-12 h-12 text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path></svg>
                    <p className="text-lg font-medium text-gray-900">No commodities found</p>
                    <p className="text-sm mt-1">Add your first commodity to start tracking inventory.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
