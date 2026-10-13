"use client";

import { useState, useMemo } from "react";
import AddCommodityModal from "@/components/modals/AddCommodityModal";
import { useStore } from "@/store/StoreContext";

function getCommodityIcon(name: string) {
  const n = (name || "").toLowerCase();
  if (n.includes("kanda") || n.includes("onion") || n.includes("pyaz")) return "🧅";
  if (n.includes("batata") || n.includes("potato") || n.includes("aalu")) return "🥔";
  if (n.includes("lasun") || n.includes("garlic") || n.includes("lahsun")) return "🧄";
  if (n.includes("tomato") || n.includes("tamatar")) return "🍅";
  if (n.includes("mirchi") || n.includes("chilli") || n.includes("chili")) return "🌶️";
  if (n.includes("ginger") || n.includes("adrak")) return "🫚";
  if (n.includes("soya") || n.includes("soybean") || n.includes("wheat") || n.includes("gehun") || n.includes("grain") || n.includes("chana") || n.includes("makka") || n.includes("corn")) return "🌾";
  return "📦";
}

export default function CommoditiesPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCommodity, setEditingCommodity] = useState<{ id: string; name: string; unit: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "zero_stock">("all");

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
      
      const locations = Array.from(locationMap.entries())
        .map(([name, qty]) => ({ name, qty: convertFromBase(qty, c.unit) }))
        .filter(l => Math.abs(l.qty) > 0.1);
      
      const avgPurchasePrice = totalGrossPurchased > 0 ? (totalSpent / totalGrossPurchased) : 0;
      const avgSellingPrice = totalSold > 0 ? (totalRevenue / totalSold) : 0;
      const spread = avgSellingPrice > 0 && avgPurchasePrice > 0 ? (avgSellingPrice - avgPurchasePrice) : 0;
      const marginPercent = avgPurchasePrice > 0 ? ((spread / avgPurchasePrice) * 100) : 0;

      return {
        id: c.id,
        name: c.name,
        unit: c.unit || "Kg",
        currentStock: currentStock,
        avgPurchasePrice: avgPurchasePrice,
        avgSellingPrice: avgSellingPrice,
        spread: spread,
        marginPercent: marginPercent,
        locations: locations,
        icon: getCommodityIcon(c.name)
      };
    });
  }, [commoditiesData, purchases, sales, agentDispatches, agentRequirements]);

  // Overall Catalog Statistics
  const catalogStats = useMemo(() => {
    let totalStockKg = 0;
    let totalValuation = 0;
    const godownSet = new Set<string>();

    commodities.forEach(c => {
      if (c.currentStock > 0) {
        totalStockKg += c.currentStock;
        totalValuation += c.currentStock * (c.avgPurchasePrice || 0);
      }
      c.locations.forEach(l => {
        if (l.name) godownSet.add(l.name.trim().toLowerCase());
      });
    });

    return {
      count: commodities.length,
      totalStockKg,
      totalValuation,
      godownsCount: godownSet.size,
    };
  }, [commodities]);

  // Filtered commodities list
  const filteredCommodities = useMemo(() => {
    return commodities.filter(c => {
      // Stock Filter
      if (stockFilter === "in_stock" && c.currentStock <= 0) return false;
      if (stockFilter === "zero_stock" && c.currentStock > 0) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = c.name.toLowerCase().includes(q);
        const matchesUnit = c.unit.toLowerCase().includes(q);
        if (!matchesName && !matchesUnit) return false;
      }

      return true;
    }).sort((a, b) => b.currentStock - a.currentStock);
  }, [commodities, stockFilter, searchQuery]);

  // Handle Safe Delete
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await deleteCommodity(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err: any) {
      console.error("Failed to delete commodity:", err);
      alert("Error deleting commodity: " + (err?.message || "Unknown error"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="w-full space-y-5 pb-12 animate-in fade-in duration-200">
      
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 min-h-[58px]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[26px] font-black text-slate-900 tracking-tight">Commodities</h1>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Produce & Inventory
            </span>
          </div>
          <p className="text-[13px] text-slate-500 font-medium mt-0.5">
            Manage agricultural products, track live godown stock, and audit buy/sell price spreads.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button 
            onClick={() => {
              setEditingCommodity(null);
              setIsModalOpen(true);
            }} 
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 hover:shadow"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            + Add Commodity
          </button>
        </div>
      </div>

      {/* Add / Edit Commodity Modal */}
      <AddCommodityModal 
        isOpen={isModalOpen || !!editingCommodity} 
        onClose={() => {
          setIsModalOpen(false);
          setEditingCommodity(null);
        }} 
        initialData={editingCommodity}
      />

      {/* 2. Responsive 4-KPI Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Commodities */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Catalog Items</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
              {catalogStats.count} Products
            </span>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Active agricultural crops</p>
          </div>
        </div>

        {/* Live Inventory Stock */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider truncate">Physical Stock</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-blue-600 tracking-tight block truncate">
              {catalogStats.totalStockKg.toLocaleString("en-IN", { maximumFractionDigits: 1 })} Kg
            </span>
            <p className="text-[10px] text-blue-600/70 font-semibold mt-0.5 truncate">Total godown volume</p>
          </div>
        </div>

        {/* Inventory Value */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">Inventory Value</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight block truncate">
              ₹ {catalogStats.totalValuation.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </span>
            <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">Capital locked in stock</p>
          </div>
        </div>

        {/* Godowns & Storage */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 mb-2">
            <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider truncate">Godowns / Sheds</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            </div>
          </div>
          <div>
            <span className="text-[18px] sm:text-[20px] font-black text-purple-600 tracking-tight block truncate">
              {catalogStats.godownsCount > 0 ? `${catalogStats.godownsCount} Godowns` : "Main Yard"}
            </span>
            <p className="text-[10px] text-purple-600/70 font-semibold mt-0.5 truncate">Active storage points</p>
          </div>
        </div>
      </div>

      {/* 3. Toolbar: Search & Stock Status Filters */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 sm:p-3 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        
        {/* Quick Search */}
        <div className="relative flex-1">
          <svg className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            placeholder="Search commodities by name or unit..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-emerald-500 focus:bg-white transition-all text-slate-800 placeholder:text-slate-400"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery("")} 
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-md text-xs"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Stock Filter Pills */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg self-stretch md:self-auto justify-between md:justify-start">
          {[
            { id: "all", label: "All Items" },
            { id: "in_stock", label: "In Stock (>0)" },
            { id: "zero_stock", label: "Zero / Out of Stock" },
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setStockFilter(pill.id as any)}
              className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap transition-all ${
                stockFilter === pill.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

      </div>

      {/* 4. Commodities Directory Content */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        
        {/* Table / List Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-800">
              Agricultural Products & Live Stock
            </h2>
            <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
              {filteredCommodities.length} items
            </span>
          </div>
          <span className="text-[11px] font-medium text-slate-400">
            Standard unit: Kg
          </span>
        </div>

        {/* 4A. Mobile Card View (< md) */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredCommodities.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400 text-xl">
                📦
              </div>
              <p className="text-xs font-bold text-slate-700">No commodities found</p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                {searchQuery ? "No products match your search query." : "No commodities registered yet."}
              </p>
              <button
                onClick={() => { setEditingCommodity(null); setIsModalOpen(true); }}
                className="inline-flex items-center gap-1 bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-xs"
              >
                + Add Commodity
              </button>
            </div>
          ) : (
            filteredCommodities.map((item) => {
              const isPositive = item.currentStock > 0;
              const isNegative = item.currentStock < 0;

              return (
                <div key={item.id} className="p-3.5 space-y-3">
                  
                  {/* Top: Icon + Name + Stock Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-xl shrink-0 shadow-xs">
                        {item.icon}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-black text-slate-900 text-sm tracking-tight">
                            {item.name}
                          </h4>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200 uppercase">
                            {item.unit}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                          ID: {item.id?.substring(0, 8)}
                        </p>
                      </div>
                    </div>

                    {/* Stock Badge */}
                    <div className="text-right shrink-0">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black border ${
                        isPositive 
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                          : isNegative 
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isPositive ? "bg-emerald-500" : isNegative ? "bg-rose-500" : "bg-slate-400"}`}></span>
                        <span>{item.currentStock.toLocaleString("en-IN", { maximumFractionDigits: 1 })} {item.unit}</span>
                      </span>
                    </div>
                  </div>

                  {/* Price Spread Comparison */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-50/75 p-2.5 rounded-xl border border-slate-100 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                        Avg. Purchase
                      </span>
                      <div className="font-bold text-rose-600 flex items-center gap-1">
                        <span>₹ {item.avgPurchasePrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        <span className="text-[10px] text-slate-400 font-normal">/ kg</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                        Avg. Selling
                      </span>
                      <div className="font-bold text-emerald-600 flex items-center gap-1">
                        <span>₹ {item.avgSellingPrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        <span className="text-[10px] text-slate-400 font-normal">/ kg</span>
                      </div>
                    </div>
                  </div>

                  {/* Trade Margin / Spread */}
                  {item.avgSellingPrice > 0 && item.avgPurchasePrice > 0 && (
                    <div className="flex items-center justify-between text-xs px-2.5 py-1 rounded-lg bg-emerald-50/50 border border-emerald-100/70 text-emerald-800">
                      <span className="text-[11px] font-semibold text-slate-500">Gross Margin:</span>
                      <span className="font-bold text-emerald-700">
                        {item.spread >= 0 ? "+" : ""}₹ {item.spread.toFixed(2)}/kg ({item.marginPercent >= 0 ? "+" : ""}{item.marginPercent.toFixed(1)}%)
                      </span>
                    </div>
                  )}

                  {/* Godown distribution tags if available */}
                  {item.locations.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Godowns:</span>
                      {item.locations.map((loc, idx) => (
                        <span key={idx} className="text-[10px] font-semibold bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md shadow-2xs">
                          {loc.name}: <strong>{loc.qty.toLocaleString("en-IN", { maximumFractionDigits: 1 })} {item.unit}</strong>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                    <button
                      onClick={() => setEditingCommodity({ id: item.id, name: item.name, unit: item.unit })}
                      className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs font-bold py-2 rounded-xl transition-colors border border-blue-200/80 flex items-center justify-center gap-1.5"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                      Edit Product
                    </button>
                    <button
                      onClick={() => setDeleteTarget(item)}
                      className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition-colors border border-rose-200"
                      title="Delete Commodity"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                    </button>
                  </div>

                </div>
              );
            })
          )}
        </div>

        {/* 4B. Desktop Table (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-4 w-[24%]">Commodity</th>
                <th className="py-2.5 px-4 w-[16%]">Current Stock</th>
                <th className="py-2.5 px-4 w-[18%]">Avg. Purchase Price</th>
                <th className="py-2.5 px-4 w-[18%]">Avg. Selling Price</th>
                <th className="py-2.5 px-4 w-[14%]">Trade Margin</th>
                <th className="py-2.5 px-4 text-right w-[10%]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
              {filteredCommodities.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 text-lg">
                        📦
                      </div>
                      <span className="font-bold text-slate-700 text-sm">No commodities found</span>
                      <span className="text-xs text-slate-400">
                        {searchQuery ? "Try modifying your search query or clear the filter." : "Add your first commodity to start tracking inventory."}
                      </span>
                      <button
                        onClick={() => { setEditingCommodity(null); setIsModalOpen(true); }}
                        className="mt-1 inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all shadow-xs"
                      >
                        + Add Commodity
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCommodities.map((item) => {
                  const isPositive = item.currentStock > 0;
                  const isNegative = item.currentStock < 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors group">
                      
                      {/* Name & Icon */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-lg shrink-0 shadow-xs">
                            {item.icon}
                          </div>
                          <div>
                            <span className="font-black text-slate-900 text-sm block tracking-tight">
                              {item.name}
                            </span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                                {item.unit}
                              </span>
                              {item.locations.length > 0 && (
                                <span className="text-[10px] text-slate-400 font-medium truncate max-w-[140px]">
                                  {item.locations.map(l => l.name).join(", ")}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Current Stock */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-black border ${
                            isPositive 
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                              : isNegative 
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isPositive ? "bg-emerald-500" : isNegative ? "bg-rose-500" : "bg-slate-400"}`}></span>
                            <span>{item.currentStock.toLocaleString("en-IN", { maximumFractionDigits: 1 })} {item.unit}</span>
                          </span>
                        </div>
                      </td>

                      {/* Avg. Purchase Price */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-rose-700 font-bold bg-rose-50 border border-rose-200/80 px-2.5 py-1 rounded-lg">
                          <span>₹ {item.avgPurchasePrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span className="text-[10px] text-rose-500 font-semibold">/ kg</span>
                        </div>
                      </td>

                      {/* Avg. Selling Price */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-lg">
                          <span>₹ {item.avgSellingPrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span className="text-[10px] text-emerald-500 font-semibold">/ kg</span>
                        </div>
                      </td>

                      {/* Margin Spread */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {item.avgSellingPrice > 0 && item.avgPurchasePrice > 0 ? (
                          <div className="space-y-0.5">
                            <span className={`font-black text-xs ${item.spread >= 0 ? "text-emerald-700" : "text-rose-600"}`}>
                              {item.spread >= 0 ? "+" : ""}₹ {item.spread.toFixed(2)} / kg
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 block">
                              {item.marginPercent >= 0 ? "+" : ""}{item.marginPercent.toFixed(1)}% margin
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs italic">-</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button 
                            onClick={() => setEditingCommodity({ id: item.id, name: item.name, unit: item.unit })} 
                            className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors border border-blue-200 flex items-center gap-1 text-xs font-bold"
                            title="Edit Commodity"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                            <span className="hidden lg:inline">Edit</span>
                          </button>
                          <button 
                            onClick={() => setDeleteTarget(item)} 
                            className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors border border-rose-200 flex items-center gap-1 text-xs font-bold"
                            title="Delete Commodity"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                            <span className="hidden lg:inline">Delete</span>
                          </button>
                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* 5. Safe Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-lg shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Delete Commodity?</h3>
                <p className="text-[11px] text-slate-500 font-medium">This will remove this product from your inventory catalog.</p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1.5 border border-slate-200/80">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Commodity:</span>
                <span className="font-black text-slate-900 flex items-center gap-1.5">
                  <span>{deleteTarget.icon}</span>
                  <span>{deleteTarget.name}</span>
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Current Stock:</span>
                <span className="font-bold text-slate-800">{deleteTarget.currentStock} {deleteTarget.unit}</span>
              </div>
              {deleteTarget.currentStock > 0 && (
                <p className="text-[11px] text-amber-700 bg-amber-50 p-1.5 rounded border border-amber-200/80 font-medium mt-1">
                  ⚠️ Note: Active inventory exists for this commodity.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="px-3.5 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs hover:shadow transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
