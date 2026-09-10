"use client";

import { useState, useEffect } from "react";
import AddCommodityModal from "@/components/modals/AddCommodityModal";
import { supabase } from "@/utils/supabase/client";

export default function CommoditiesPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [commodities, setCommodities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCommodities() {
      try {
        const [
          { data: commoditiesData },
          { data: purchases },
          { data: sales },
          { data: consignments }
        ] = await Promise.all([
          supabase.from("commodities").select("*").order("name"),
          supabase.from("purchases").select("commodity, godown, gross_weight, expected_waste, unit, total_amount"),
          supabase.from("sales").select("commodity, godown, quantity, unit, total_amount"),
          supabase.from("consignments").select("commodity, godown, quantity, unit, net_realization, status")
        ]);

        if (commoditiesData) {
          setCommodities(commoditiesData.map(c => {
            const commodityPurchases = (purchases || []).filter(p => p.commodity === c.name);
            const commoditySales = (sales || []).filter(s => s.commodity === c.name);
            const commodityConsignments = (consignments || []).filter(disp => disp.commodity === c.name);

            const locationMap = new Map<string, number>();
            let totalPurchased = 0;
            let totalGrossPurchased = 0;
            let totalSpent = 0;

            const convertToBase = (value: number, unit?: string) => {
              if (unit === "Quintal" || unit === "Qtl") return value * 100;
              if (unit === "Tonn") return value * 1000;
              return value; // Default Kg
            };

            commodityPurchases.forEach(p => {
               const grossPurchased = convertToBase(p.gross_weight || 0, p.unit); 
               const waste = convertToBase(p.expected_waste || 0, p.unit);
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
            
            commodityConsignments.forEach(c => {
               const qtyDispatched = convertToBase(Number(c.quantity) || 0, c.unit);
               totalSold += qtyDispatched;
               if (c.status === 'Settled') {
                 totalRevenue += Number(c.net_realization) || 0;
               }
               if (c.godown) {
                 const currentLocQty = locationMap.get(c.godown) || 0;
                 locationMap.set(c.godown, currentLocQty - qtyDispatched);
               }
            });

            const totalDispatched = commodityConsignments.reduce((sum, disp) => sum + convertToBase(Number(disp.quantity) || 0, disp.unit), 0);

            const currentStock = totalPurchased - totalDispatched - commoditySales.reduce((sum, s) => sum + convertToBase(Number(s.quantity) || 0, s.unit), 0);
            const locations = Array.from(locationMap.entries()).map(([name, qty]) => ({ name, qty }));
            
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
          }));
        }
      } catch (err) {
        console.error("Failed to load commodities", err);
      } finally {
        setLoading(false);
      }
    }
    loadCommodities();
  }, [isModalOpen]);

  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Commodities</h1>
          <p className="text-gray-500 mt-1">Manage all your agricultural products and track inventory units.</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg font-medium transition-all shadow-sm hover:shadow-md flex items-center gap-2 cursor-pointer">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          Add Commodity
        </button>
      </div>

      <AddCommodityModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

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
                      {item.currentStock.toLocaleString()}<span className="text-sm font-medium opacity-80 ml-1">kgs</span>
                    </span>
                    {item.locations && item.locations.length > 0 && (
                      <div className="flex flex-col gap-1 mt-2">
                        {item.locations.map((loc: any) => (
                          <div key={loc.name} className="flex items-center gap-2 text-xs text-gray-500">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                            {loc.name}: {loc.qty.toLocaleString()}
                          </div>
                        ))}
                      </div>
                    )}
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
                  <button className="text-gray-400 hover:text-green-600 text-sm font-semibold mr-4 transition-colors">Edit</button>
                  <button className="text-gray-400 hover:text-red-500 text-sm font-semibold transition-colors">Delete</button>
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
