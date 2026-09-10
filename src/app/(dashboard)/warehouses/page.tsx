"use client";

import { useState, useEffect } from "react";
import AddWarehouseModal from "@/components/modals/AddWarehouseModal";
import { supabase } from "@/utils/supabase/client";

interface StockItem {
  commodity: string;
  quantity: number;
  unit: string;
  waste?: number;
}

interface Warehouse {
  id: string;
  name: string;
  location: string;
  manager: string;
  capacity: string;
  stock: StockItem[];
}

export default function WarehousesPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadWarehouses() {
      try {
        const { data, error } = await supabase.from("warehouses").select("*").order("name");
        const { data: purchaseData } = await supabase.from("purchases").select("godown, commodity, gross_weight, unit, expected_waste");
        const { data: saleData } = await supabase.from("sales").select("godown, commodity, quantity, unit");
        const { data: consignmentData } = await supabase.from("consignments").select("godown, commodity, quantity, unit");
        
        if (data) {
          // Compute stock from purchases
          const stockByGodown = new Map<string, Map<string, { quantity: number, unit: string, waste: number }>>();
          
          if (purchaseData) {
            purchaseData.forEach(p => {
              if (p.godown) {
                if (!stockByGodown.has(p.godown)) {
                  stockByGodown.set(p.godown, new Map());
                }
                const commodityMap = stockByGodown.get(p.godown)!;
                const current = commodityMap.get(p.commodity) || { quantity: 0, unit: "Kg", waste: 0 };
                
                let weightInKg = Number(p.gross_weight || 0);
                if (p.unit === 'Qtl') weightInKg *= 100;
                else if (p.unit === 'Tonn') weightInKg *= 1000;

                let wasteInKg = Number(p.expected_waste || 0);
                if (p.unit === 'Qtl') wasteInKg *= 100;
                else if (p.unit === 'Tonn') wasteInKg *= 1000;
                
                let netWeight = weightInKg - wasteInKg;
                
                current.quantity += netWeight;
                current.waste += wasteInKg;
                current.unit = "Kg";
                commodityMap.set(p.commodity, current);
              }
            });
          }

          if (saleData) {
            saleData.forEach(s => {
              if (s.godown) {
                if (!stockByGodown.has(s.godown)) {
                  stockByGodown.set(s.godown, new Map());
                }
                const commodityMap = stockByGodown.get(s.godown)!;
                const current = commodityMap.get(s.commodity) || { quantity: 0, unit: "Kg", waste: 0 };
                
                let weightInKg = Number(s.quantity || 0);
                if (s.unit === 'Qtl') weightInKg *= 100;
                else if (s.unit === 'Tonn') weightInKg *= 1000;
                
                current.quantity -= weightInKg;
                commodityMap.set(s.commodity, current);
              }
            });
          }

          if (consignmentData) {
            consignmentData.forEach(c => {
              if (c.godown) {
                if (!stockByGodown.has(c.godown)) {
                  stockByGodown.set(c.godown, new Map());
                }
                const commodityMap = stockByGodown.get(c.godown)!;
                const current = commodityMap.get(c.commodity) || { quantity: 0, unit: "Kg", waste: 0 };
                
                let weightInKg = Number(c.quantity || 0);
                if (c.unit === 'Qtl') weightInKg *= 100;
                else if (c.unit === 'Tonn') weightInKg *= 1000;
                
                current.quantity -= weightInKg;
                commodityMap.set(c.commodity, current);
              }
            });
          }

          setWarehouses(data.map(w => {
            const commodityMap = stockByGodown.get(w.name);
            const stock: StockItem[] = [];
            
            if (commodityMap) {
              commodityMap.forEach((val, key) => {
                stock.push({
                  commodity: key,
                  quantity: val.quantity,
                  unit: val.unit,
                  waste: val.waste
                });
              });
            }

            return {
              id: w.code,
              name: w.name,
              location: w.location,
              manager: w.manager,
              capacity: `${w.max_capacity} Qtl`,
              stock: stock
            };
          }));
        }
      } catch (err) {
        console.error("Failed to load warehouses", err);
      } finally {
        setLoading(false);
      }
    }
    loadWarehouses();
  }, [isModalOpen]);

  const handleDelete = async (code: string) => {
    if (confirm(`Are you sure you want to delete warehouse ${code}?`)) {
      try {
        const { error } = await supabase.from("warehouses").delete().eq("code", code);
        if (error) throw error;
        setWarehouses(warehouses.filter(w => w.id !== code));
      } catch (err: any) {
        alert("Failed to delete warehouse: " + err.message);
      }
    }
  };

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Warehouses & Storage</h1>
          <p className="text-gray-500 mt-1">Manage multiple godowns, cold storages, and track location-wise inventory.</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="bg-[#16A34A] hover:bg-green-700 text-white px-5 py-2.5 rounded-lg font-medium transition-all shadow-sm flex items-center gap-2 cursor-pointer">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
          Add Warehouse
        </button>
      </div>

      <AddWarehouseModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {warehouses.map(wh => (
          <div key={wh.id} className="border border-gray-200 bg-white rounded-lg p-6 shadow-sm flex flex-col h-full hover:border-gray-300 transition-colors">
            
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{wh.name}</h2>
                <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  {wh.location}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-gray-100 text-gray-600 text-xs font-bold px-2.5 py-1 rounded-md">{wh.id}</span>
                <button 
                  onClick={() => handleDelete(wh.id)}
                  className="text-gray-400 hover:text-red-600 transition-colors"
                  title="Delete Warehouse"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center text-sm mb-6 pb-6 border-b border-gray-100">
              <div>
                <span className="block text-gray-500 text-xs uppercase tracking-wider font-semibold mb-1">Manager</span>
                <span className="text-gray-900 font-medium">{wh.manager}</span>
              </div>
              <div className="text-right">
                <span className="block text-gray-500 text-xs uppercase tracking-wider font-semibold mb-1">Max Capacity</span>
                <span className="text-gray-900 font-medium">{wh.capacity}</span>
              </div>
            </div>

            <div className="flex-1">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Current Stock Inside</h3>
              {wh.stock.length > 0 ? (
                <div className="space-y-3">
                  {wh.stock.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center p-2.5 bg-gray-50 rounded-md border border-gray-100">
                      <span className="font-semibold text-gray-700 w-1/3">{item.commodity}</span>
                      <span className="text-[12px] text-orange-500 font-medium w-1/3 text-center bg-orange-50 border border-orange-100/50 rounded-md py-0.5">{item.waste?.toLocaleString()} {item.unit} Waste</span>
                      <span className="font-bold text-gray-900 w-1/3 text-right">{item.quantity.toLocaleString()} <span className="text-xs text-gray-500 font-normal">{item.unit} Net</span></span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400 italic text-center py-4">No stock in this location</p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-gray-100 flex gap-3">
              <button className="flex-1 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 py-2 rounded-lg font-medium transition-colors text-sm shadow-sm">
                Transfer Stock
              </button>
              <button className="flex-1 bg-gray-900 hover:bg-gray-800 text-white py-2 rounded-lg font-medium transition-colors text-sm shadow-sm">
                View Ledger
              </button>
            </div>

          </div>
        ))}
      </div>
    </div>
  );
}
