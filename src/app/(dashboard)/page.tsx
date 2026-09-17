"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { useStore } from "@/store/StoreContext";
import { supabase } from "@/utils/supabase/client";
import DailyReportModal from "@/components/modals/DailyReportModal";

export default function Dashboard() {
  const { transactions, farmers, agents, customers, expenses, commodities, purchases, sales, consignments } = useStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [chartTimeFrame, setChartTimeFrame] = useState("7days");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [isDailyReportOpen, setIsDailyReportOpen] = useState(false);
  const todayStr = new Date().toISOString().split('T')[0];
  
  // Real Data State
  const [dashboardData, setDashboardData] = useState({
    totalPurchases: 0,
    totalSales: 0,
    totalExpenses: 0,
    netProfit: 0,
    payable: 0,
    receivable: 0,
    stock: [] as {name: string, value: string}[],
    dailyStock: [] as any[],
    commoditySales: [] as any[],
    chartDataMap: {
      "7days": [] as {day: string, sales: number, purchases: number}[],
      "month": [] as {day: string, sales: number, purchases: number}[],
      "year": [] as {day: string, sales: number, purchases: number}[],
      "custom": [] as {day: string, sales: number, purchases: number}[]
    }
  });

  useEffect(() => {
    async function loadStats() {
        // We no longer fetch from Supabase here. We use the global StoreContext.
        const pData = purchases;
        const sData = sales;
        const cData = consignments;
        const eData = expenses;

        let totalPurchases = 0;
        let totalSales = 0;
        let totalExpenses = 0;

        (eData || []).forEach(e => {
          totalExpenses += Number(e.amount || 0);
        });
        
        const stockMap = new Map<string, { gross: number, waste: number, net: number }>();

        (pData || []).forEach(p => {
          totalPurchases += Number(p.total_amount || 0);
          
          let weightInKg = Number(p.gross_weight || 0);
          let wasteInKg = Number(p.expected_waste || 0);
          
          if (p.unit === 'Qtl') {
            weightInKg *= 100;
            wasteInKg *= 100;
          } else if (p.unit === 'Tonn') {
            weightInKg *= 1000;
            wasteInKg *= 1000;
          }
          
          let netWeight = weightInKg - wasteInKg;
          
          const existing = stockMap.get(p.commodity) || { gross: 0, waste: 0, net: 0 };
          existing.gross += weightInKg;
          existing.waste += wasteInKg;
          existing.net += netWeight;
          stockMap.set(p.commodity, existing);
        });

        (sData || []).forEach(s => {
          totalSales += Number(s.total_amount || 0);
          
          let weightInKg = Number(s.quantity || 0);
          if (s.unit === 'Qtl') weightInKg *= 100;
          else if (s.unit === 'Tonn') weightInKg *= 1000;
          
          const existing = stockMap.get(s.commodity) || { gross: 0, waste: 0, net: 0 };
          existing.gross -= weightInKg;
          existing.net -= weightInKg;
          stockMap.set(s.commodity, existing);
        });

        (cData || []).forEach(c => {
          let weightInKg = Number(c.quantity || 0);
          if (c.unit === 'Qtl') weightInKg *= 100;
          else if (c.unit === 'Tonn') weightInKg *= 1000;
          
          const existing = stockMap.get(c.commodity) || { gross: 0, waste: 0, net: 0 };
          existing.gross -= weightInKg;
          existing.net -= weightInKg;
          stockMap.set(c.commodity, existing);

          if (c.status === 'Settled') {
            totalSales += Number(c.net_realization || 0);
          }
        });

        let payable = 0;
        farmers.forEach(f => {
          if (f.balance > 0) payable += Number(f.balance);
        });

        let receivable = 0;
        customers.forEach(c => {
          if (c.balance > 0) receivable += Number(c.balance); // Assuming positive balance means they owe us
        });

        const stockItems = Array.from(stockMap.entries()).map(([k, v]) => ({
          name: k,
          gross: v.gross.toLocaleString(),
          waste: v.waste.toLocaleString(),
          value: v.net.toLocaleString()
        }));

        // Compute 7 days chart data
        const last7Days = Array.from({length: 7}).map((_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - (6 - i));
          return {
            dateStr: d.toISOString().split('T')[0],
            day: d.toLocaleDateString('en-US', { weekday: 'short' }),
            sales: 0,
            purchases: 0
          };
        });

        (pData || []).forEach(p => {
          if (!p.date) return;
          const dayData = last7Days.find(d => d.dateStr === p.date);
          if (dayData) dayData.purchases += Number(p.total_amount || 0);
        });

        const commoditySalesMap = new Map<string, number>();

        (sData || []).forEach(s => {
          if (s.date) {
            const dayData = last7Days.find(d => d.dateStr === s.date);
            if (dayData) dayData.sales += Number(s.total_amount || 0);
          }
          
          const comm = s.commodity || "Unknown";
          commoditySalesMap.set(comm, (commoditySalesMap.get(comm) || 0) + Number(s.total_amount || 0));
        });

        (cData || []).forEach(c => {
          if (c.status === 'Settled') {
            if (c.date) {
              const dayData = last7Days.find(d => d.dateStr === c.date);
              if (dayData) dayData.sales += Number(c.net_realization || 0);
            }
            
            const comm = c.commodity || "Unknown";
            commoditySalesMap.set(comm, (commoditySalesMap.get(comm) || 0) + Number(c.net_realization || 0));
          }
        });

        const todayStr = new Date().toISOString().split('T')[0];
        const dailyStockMap = new Map<string, { purchased: number, sold: number, wastage: number }>();

        Array.from(stockMap.keys()).forEach(commodity => {
          dailyStockMap.set(commodity, { purchased: 0, sold: 0, wastage: 0 });
        });

        (pData || []).forEach(p => {
          if (p.date === todayStr) {
            let weightInKg = Number(p.gross_weight || 0);
            let wasteInKg = Number(p.expected_waste || 0);
            if (p.unit === 'Qtl') { weightInKg *= 100; wasteInKg *= 100; }
            else if (p.unit === 'Tonn') { weightInKg *= 1000; wasteInKg *= 1000; }
            
            const existing = dailyStockMap.get(p.commodity) || { purchased: 0, sold: 0, wastage: 0 };
            existing.purchased += weightInKg;
            existing.wastage += wasteInKg;
            dailyStockMap.set(p.commodity, existing);
          }
        });

        (sData || []).forEach(s => {
          if (s.date === todayStr) {
            let weightInKg = Number(s.quantity || 0);
            if (s.unit === 'Qtl') weightInKg *= 100;
            else if (s.unit === 'Tonn') weightInKg *= 1000;
            
            const existing = dailyStockMap.get(s.commodity) || { purchased: 0, sold: 0, wastage: 0 };
            existing.sold += weightInKg;
            dailyStockMap.set(s.commodity, existing);
          }
        });

        (cData || []).forEach(c => {
          if (c.date === todayStr) {
            let weightInKg = Number(c.quantity || 0);
            if (c.unit === 'Qtl') weightInKg *= 100;
            else if (c.unit === 'Tonn') weightInKg *= 1000;
            
            const existing = dailyStockMap.get(c.commodity) || { purchased: 0, sold: 0, wastage: 0 };
            existing.sold += weightInKg;
            dailyStockMap.set(c.commodity, existing);
          }
        });

        const computedDailyStock = Array.from(stockMap.entries()).map(([commodity, totalStock]) => {
          const today = dailyStockMap.get(commodity) || { purchased: 0, sold: 0, wastage: 0 };
          const current = totalStock.net;
          const netToday = today.purchased - today.wastage - today.sold;
          const opening = current - netToday;
          
          return {
            commodity,
            opening: Number(opening.toFixed(2)),
            purchased: Number(today.purchased.toFixed(2)),
            sold: Number(today.sold.toFixed(2)),
            wastage: Number(today.wastage.toFixed(2)),
            current: Number(current.toFixed(2)),
            unit: "Kg"
          };
        });

        const sortedCommoditySales = Array.from(commoditySalesMap.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value);

        const totalCommoditySales = sortedCommoditySales.reduce((sum, item) => sum + item.value, 0);

        const colors = [
          { color: "bg-blue-500", lightColor: "bg-blue-100" },
          { color: "bg-emerald-500", lightColor: "bg-emerald-100" },
          { color: "bg-orange-500", lightColor: "bg-orange-100" },
          { color: "bg-purple-500", lightColor: "bg-purple-100" },
          { color: "bg-rose-500", lightColor: "bg-rose-100" },
        ];

        const formattedCommoditySales = sortedCommoditySales.map((item, index) => ({
          name: item.name,
          value: item.value,
          percentage: totalCommoditySales > 0 ? Math.round((item.value / totalCommoditySales) * 100) : 0,
          color: colors[index % colors.length].color,
          lightColor: colors[index % colors.length].lightColor
        }));

        setDashboardData({
          totalPurchases,
          totalSales,
          totalExpenses,
          netProfit: totalSales - totalPurchases - totalExpenses,
          payable,
          receivable,
          stock: stockItems.length > 0 ? stockItems : [{name: "No Data", value: "0 units"}],
          dailyStock: computedDailyStock,
          commoditySales: formattedCommoditySales,
          chartDataMap: {
            "7days": last7Days,
            "month": [], // Empty for now
            "year": [], // Empty for now
            "custom": [] // Empty for now
          }
        });
      // End of loadStats
    }
    loadStats();
  }, [farmers, customers, purchases, sales, consignments, expenses]);

  type StatItem = {
    name: string;
    value?: string;
    change?: string;
    changeType?: string;
    icon: React.ReactNode;
    bgColor: string;
    subStats?: any[];
    href?: string;
  };

  // Primary stats (Tier 1)
  const primaryStats: StatItem[] = [
    { 
      name: "Total Purchases", 
      value: `₹ ${dashboardData.totalPurchases.toLocaleString()}`, 
      change: "--", 
      changeType: "neutral",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-600"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"></path><path d="m3.3 7 8.7 5 8.7-5"></path><path d="M12 22V12"></path></svg>
      ),
      bgColor: "bg-blue-50",
      href: "/transactions?type=purchase"
    },
    { 
      name: "Total Sales", 
      value: `₹ ${dashboardData.totalSales.toLocaleString()}`, 
      change: "--", 
      changeType: "neutral",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-600"><path d="M2 12h4l3-9 5 18 3-9h5"></path></svg>
      ),
      bgColor: "bg-green-50",
      href: "/transactions?type=sale"
    },
    { 
      name: "Total Expenses", 
      value: `₹ ${dashboardData.totalExpenses.toLocaleString()}`, 
      change: "--", 
      changeType: "neutral",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-rose-600"><path d="M6 3h12" /><path d="M6 8h12" /><path d="m6 13 8.5 8" /><path d="M6 13h3" /><path d="M9 13c6.667 0 6.667-10 0-10" /></svg>
      ),
      bgColor: "bg-rose-50",
      href: "/expenses"
    },
    { 
      name: "Net Profit", 
      value: `₹ ${dashboardData.netProfit.toLocaleString()}`, 
      change: "--", 
      changeType: "neutral",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-600"><path d="M6 3h12" /><path d="M6 8h12" /><path d="m6 13 8.5 8" /><path d="M6 13h3" /><path d="M9 13c6.667 0 6.667-10 0-10" /></svg>
      ),
      bgColor: "bg-emerald-50"
    }
  ];

  // Secondary stats (Tier 2)
  const secondaryStats: StatItem[] = [
    { 
      name: "Farmers Payable", 
      value: `₹ ${dashboardData.payable.toLocaleString()}`, 
      change: "--", 
      changeType: "neutral", 
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-orange-600"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><line x1="19" x2="19" y1="8" y2="14"></line><line x1="22" x2="16" y1="11" y2="11"></line></svg>
      ),
      bgColor: "bg-orange-50",
      href: "/partners?type=farmer"
    }, 
    { 
      name: "Customers Receivable", 
      value: `₹ ${dashboardData.receivable.toLocaleString()}`, 
      change: "--", 
      changeType: "neutral",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-purple-600"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg>
      ),
      bgColor: "bg-purple-50",
      href: "/partners?type=customer"
    }, 
    { 
      name: "Commodity Stock", 
      subStats: dashboardData.stock,
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-600"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
      ),
      bgColor: "bg-blue-50"
    },
  ];

  const dailyStock = dashboardData.dailyStock;
  const commoditySales = dashboardData.commoditySales;

  // Filtering logic
  const normalizedQuery = searchQuery.toLowerCase();
  
  const filteredTransactions = transactions.filter(tx => 
    tx.type !== 'Payment' && 
    Object.values(tx).some(val => 
      String(val).toLowerCase().includes(normalizedQuery)
    )
  );

  const filteredDailyStock = dailyStock.filter(stock =>
    Object.values(stock).some(val => 
      String(val).toLowerCase().includes(normalizedQuery)
    )
  );

  const filteredCommoditySales = commoditySales.filter(item =>
    Object.values(item).some(val => 
      String(val).toLowerCase().includes(normalizedQuery)
    )
  );

  const currentChartData = dashboardData.chartDataMap[chartTimeFrame as keyof typeof dashboardData.chartDataMap] || [];
  const maxChartValue = Math.max(...currentChartData.flatMap(d => [d.sales, d.purchases]), 1);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSearchResults(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const globalSearchResults = {
    farmers: farmers.filter(f => f.name.toLowerCase().includes(normalizedQuery) || f.phone.includes(normalizedQuery)),
    agents: agents.filter(a => a.name.toLowerCase().includes(normalizedQuery) || a.phone.includes(normalizedQuery)),
    customers: customers.filter(c => c.name.toLowerCase().includes(normalizedQuery) || c.phone.includes(normalizedQuery)),
    commodities: commodities.filter(c => c.name.toLowerCase().includes(normalizedQuery)),
    transactions: filteredTransactions.slice(0, 10)
  };
  const hasSearchResults = searchQuery.length > 0 && (globalSearchResults.farmers.length > 0 || globalSearchResults.agents.length > 0 || globalSearchResults.customers.length > 0 || globalSearchResults.commodities.length > 0 || globalSearchResults.transactions.length > 0);

  return (
    <div className="w-full pb-10">
      
      {/* Search Bar Section - Moved to Top */}
      <div className="mb-6 relative" ref={searchContainerRef}>
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <svg className="h-5 w-5 text-slate-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </div>
        <input 
          ref={searchInputRef}
          type="text" 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => setShowSearchResults(true)}
          placeholder="Search transactions, commodities, or partners..." 
          className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-2xl text-[15px] focus:outline-none focus:ring-2 focus:ring-[#16A34A] focus:border-transparent shadow-[0_4px_20px_rgba(15,23,42,0.04)] transition-all text-[#0F172A] placeholder:text-slate-400"
        />
        <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
          <button 
            onClick={() => searchInputRef.current?.focus()}
            className="bg-slate-50 border border-slate-200 text-slate-500 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            ⌘ K
          </button>
        </div>

        {/* Global Search Results Dropdown */}
        {showSearchResults && searchQuery && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-slate-200 z-50 max-h-[400px] overflow-y-auto p-2">
            {!hasSearchResults ? (
              <div className="p-4 text-center text-slate-500 text-sm">No results found for "{searchQuery}"</div>
            ) : (
              <div className="flex flex-col gap-2">
                {globalSearchResults.farmers.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase px-3 py-1 bg-slate-50 rounded-md">Farmers</div>
                    {globalSearchResults.farmers.map(f => (
                      <Link key={f.id} href="/partners?type=farmer" className="block px-3 py-2 hover:bg-slate-50 rounded-lg group">
                        <div className="text-sm font-semibold text-slate-700 group-hover:text-green-600 transition-colors">{f.name}</div>
                        <div className="text-xs text-slate-500">{f.phone} {f.village && `• ${f.village}`}</div>
                      </Link>
                    ))}
                  </div>
                )}
                
                {globalSearchResults.customers.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase px-3 py-1 bg-slate-50 rounded-md">Customers</div>
                    {globalSearchResults.customers.map(c => (
                      <Link key={c.id} href="/partners?type=customer" className="block px-3 py-2 hover:bg-slate-50 rounded-lg group">
                        <div className="text-sm font-semibold text-slate-700 group-hover:text-blue-600 transition-colors">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.phone}</div>
                      </Link>
                    ))}
                  </div>
                )}

                {globalSearchResults.agents.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase px-3 py-1 bg-slate-50 rounded-md">Agents</div>
                    {globalSearchResults.agents.map(a => (
                      <Link key={a.id} href="/partners?type=agent" className="block px-3 py-2 hover:bg-slate-50 rounded-lg group">
                        <div className="text-sm font-semibold text-slate-700 group-hover:text-purple-600 transition-colors">{a.name}</div>
                        <div className="text-xs text-slate-500">{a.phone} {a.location && `• ${a.location}`}</div>
                      </Link>
                    ))}
                  </div>
                )}

                {globalSearchResults.commodities.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase px-3 py-1 bg-slate-50 rounded-md">Commodities</div>
                    {globalSearchResults.commodities.map(c => (
                      <Link key={c.id} href="/inventory" className="block px-3 py-2 hover:bg-slate-50 rounded-lg group">
                        <div className="text-sm font-semibold text-slate-700 group-hover:text-orange-600 transition-colors">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.unit}</div>
                      </Link>
                    ))}
                  </div>
                )}

                {globalSearchResults.transactions.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase px-3 py-1 bg-slate-50 rounded-md">Transactions</div>
                    {globalSearchResults.transactions.map(tx => {
                      let typeParam = "";
                      if (tx.type === "Purchase") typeParam = "purchase";
                      else if (tx.type === "Sale") typeParam = "sale";
                      else if (tx.type === "Consignment") typeParam = "consignments";
                      return (
                      <Link key={tx.id} href={`/transactions${typeParam ? `?type=${typeParam}&viewId=${tx.display_id || tx.id}` : ''}`} className="flex justify-between items-center px-3 py-2 hover:bg-slate-50 rounded-lg group">
                        <div>
                          <div className="text-sm font-semibold text-slate-700 group-hover:text-rose-600 transition-colors">{tx.display_id || tx.id} • {tx.entity}</div>
                          <div className="text-xs text-slate-500">{tx.type} • {tx.date}</div>
                        </div>
                        <div className="text-sm font-bold text-slate-700">{tx.amount}</div>
                      </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Header Section */}
      <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] rounded-[20px] p-8 mb-8 shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center relative overflow-hidden">
        <div className="absolute right-0 top-0 opacity-10 pointer-events-none translate-x-1/4 -translate-y-1/4">
           <svg width="300" height="300" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12" /><path d="M6 8h12" /><path d="m6 13 8.5 8" /><path d="M6 13h3" /><path d="M9 13c6.667 0 6.667-10 0-10" /></svg>
        </div>
        <div className="relative z-10">
          <h1 className="text-[28px] md:text-[32px] font-bold text-white tracking-tight leading-tight mb-1">
            Welcome back, <span className="text-[#16A34A]">Admin</span>
          </h1>
          <p className="text-[15px] text-slate-300">
            Here's what's happening with your trading business today.
          </p>
        </div>
        <div className="w-full md:w-auto flex flex-col sm:flex-row gap-2 md:gap-3 mt-6 md:mt-0 relative z-10 flex-wrap md:flex-nowrap">
          <button onClick={() => setIsDailyReportOpen(true)} className="w-full sm:w-auto justify-center bg-white/20 hover:bg-white/30 backdrop-blur-sm border border-white/30 text-white text-[14px] px-5 py-2.5 rounded-full font-semibold transition-all shadow-sm flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
            Daily Report
          </button>
          <div className="flex gap-2 w-full sm:w-auto">
            <Link href="/transactions" className="flex-1 sm:flex-none justify-center bg-[#16A34A] hover:bg-green-600 text-white text-[13px] md:text-[14px] px-4 md:px-6 py-2.5 rounded-full font-semibold transition-all shadow-[0_4px_12px_rgba(22,163,74,0.3)] flex items-center gap-1.5 md:gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span className="whitespace-nowrap">New Transaction</span>
            </Link>
            <Link href="/transactions" className="flex-1 sm:flex-none flex items-center justify-center bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/20 text-white text-[13px] md:text-[14px] px-4 md:px-6 py-2.5 rounded-full font-semibold transition-all shadow-sm whitespace-nowrap">
              View All
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Section */}
      <div className="flex flex-col gap-6 mb-8">
        {/* Tier 1: Primary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {primaryStats.map((stat) => {
            const inner = (
              <div className={`bg-white p-3 sm:p-4 lg:p-5 rounded-[20px] shadow-[0_4px_20px_rgba(15,23,42,0.04)] border border-slate-300 flex items-center sm:items-start gap-2 sm:gap-4 hover:shadow-[0_8px_30px_rgba(15,23,42,0.08)] transition-all duration-300 h-full ${stat.href ? 'hover:border-slate-300 hover:-translate-y-0.5' : ''}`}>
                <div className={`w-8 h-8 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 [&>svg]:w-4 [&>svg]:h-4 sm:[&>svg]:w-6 sm:[&>svg]:h-6 ${stat.bgColor}`}>
                  {stat.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] sm:text-[12px] font-bold text-slate-500 uppercase tracking-wider sm:mb-1 truncate">{stat.name}</p>
                  <div className="flex flex-col sm:gap-1 w-full min-w-0 mt-0.5 sm:mt-1">
                    <div className="flex items-baseline gap-2 shrink-0">
                      <span className="text-[15px] sm:text-[24px] lg:text-[26px] font-black text-[#0F172A] tracking-tight leading-none">{stat.value}</span>
                    </div>
                    
                    {/* Additional metrics */}
                    {stat.subStats && (
                      <div className="flex flex-col justify-center w-full mt-2 pt-2 border-t border-slate-100 gap-1.5">
                        {stat.subStats.map(sub => (
                          <div key={sub.name} className="text-[11px] text-slate-500 leading-tight flex justify-between items-center gap-2 min-w-0">
                            <span className="truncate">{sub.name}</span> <span className="font-bold text-slate-800 shrink-0">{sub.value}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
            return stat.href ? (
              <Link key={stat.name} href={stat.href} className="block h-full cursor-pointer">
                {inner}
              </Link>
            ) : (
              <div key={stat.name} className="block h-full">
                {inner}
              </div>
            );
          })}
        </div>

        {/* Tier 2: Secondary Stats & Quick Actions Combined */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column: 2/3 width */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="grid grid-cols-2 gap-4 sm:gap-6">
              {secondaryStats.slice(0, 2).map((stat) => {
                const inner = (
                  <div className={`bg-white p-3 sm:p-4 lg:p-5 rounded-[20px] shadow-[0_4px_20px_rgba(15,23,42,0.04)] border border-slate-300 flex items-center gap-3 sm:gap-4 sm:h-[104px] overflow-hidden transition-all duration-300 ${stat.href ? 'hover:shadow-[0_8px_30px_rgba(15,23,42,0.08)] hover:border-slate-300 hover:-translate-y-0.5' : ''}`}>
                    <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-[12px] flex items-center justify-center shrink-0 [&>svg]:w-4 [&>svg]:h-4 sm:[&>svg]:w-5 sm:[&>svg]:h-5 ${stat.bgColor}`}>
                      {stat.icon}
                    </div>
                    <div className="flex-1 min-w-0 h-full flex flex-col justify-center">
                      <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5 truncate shrink-0">{stat.name}</p>
                      <div className="flex items-center gap-3 w-full min-h-0">
                        {stat.value && (
                          <div className="flex flex-col shrink-0">
                            <span className="text-[16px] sm:text-[20px] font-black text-[#0F172A] tracking-tight">{stat.value}</span>
                          </div>
                        )}

                        {stat.subStats && (
                          <div className={`flex flex-col w-full h-full overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-300 ${stat.value ? 'border-l-2 border-slate-100 pl-3' : 'pt-1 gap-1'}`}>
                            {stat.subStats.map(sub => (
                              <div key={sub.name} className="text-[11px] text-slate-500 whitespace-nowrap leading-tight flex justify-between items-center w-full gap-2 shrink-0 py-0.5">
                                <span className="truncate">{sub.name}</span> 
                                <span className="font-bold text-slate-800 shrink-0">{sub.value}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
                return stat.href ? (
                  <Link key={stat.name} href={stat.href} className="block cursor-pointer">
                    {inner}
                  </Link>
                ) : (
                  <div key={stat.name} className="block">
                    {inner}
                  </div>
                );
              })}
            </div>

            {/* Quick Actions (Below the first 2 KPIs, Header on top) */}
            <div className="bg-gradient-to-r from-white to-slate-50 rounded-[20px] p-4 lg:px-6 lg:py-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] border border-slate-300 flex flex-col gap-4 flex-1 justify-center">
              <h3 className="font-bold text-[#0F172A] text-[16px] flex items-center gap-2 whitespace-nowrap shrink-0 border-b border-slate-200 pb-3 w-full">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-[#16A34A]"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path></svg>
                Quick Actions
              </h3>
              
              <div className="grid grid-cols-3 sm:flex sm:flex-wrap lg:grid lg:grid-cols-3 xl:flex xl:flex-wrap gap-2 sm:gap-3 w-full">
                {/* Purchase */}
                <Link href="/transactions?type=purchase" className="bg-white border border-slate-200 hover:border-green-500 hover:bg-green-50 text-slate-600 hover:text-green-700 p-2 sm:px-3.5 sm:py-2 rounded-xl font-semibold transition-all shadow-sm flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2 text-[10px] sm:text-[12px] text-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-green-600"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                  Purchase
                </Link>
                
                {/* Sale */}
                <Link href="/transactions?type=sale" className="bg-white border border-slate-200 hover:border-blue-500 hover:bg-blue-50 text-slate-600 hover:text-blue-700 p-2 sm:px-3.5 sm:py-2 rounded-xl font-semibold transition-all shadow-sm flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2 text-[10px] sm:text-[12px] text-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-600"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                  Sale
                </Link>
                
                {/* Consignments */}
                <Link href="/transactions?type=consignments" className="bg-white border border-slate-200 hover:border-purple-500 hover:bg-purple-50 text-slate-600 hover:text-purple-700 p-2 sm:px-3.5 sm:py-2 rounded-xl font-semibold transition-all shadow-sm flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2 text-[10px] sm:text-[12px] text-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-purple-600"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
                  <span className="truncate w-full sm:w-auto">Dispatch</span>
                </Link>

                {/* Farmer */}
                <Link href="/partners?type=farmer" className="bg-white border border-slate-200 hover:border-orange-500 hover:bg-orange-50 text-slate-600 hover:text-orange-700 p-2 sm:px-3.5 sm:py-2 rounded-xl font-semibold transition-all shadow-sm flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2 text-[10px] sm:text-[12px] text-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-orange-600"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                  Farmer
                </Link>

                {/* Agent */}
                <Link href="/partners?type=agent" className="bg-white border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 p-2 sm:px-3.5 sm:py-2 rounded-xl font-semibold transition-all shadow-sm flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2 text-[10px] sm:text-[12px] text-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-600"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                  Agent
                </Link>

                {/* Customer */}
                <Link href="/partners?type=customer" className="bg-white border border-slate-200 hover:border-rose-500 hover:bg-rose-50 text-slate-600 hover:text-rose-700 p-2 sm:px-3.5 sm:py-2 rounded-xl font-semibold transition-all shadow-sm flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2 text-[10px] sm:text-[12px] text-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-rose-600"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
                  Customer
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: 1/3 width - Commodity Stock taking full height */}
          <div className="lg:col-span-1 flex flex-col">
            {secondaryStats.slice(2, 3).map((stat) => (
              <div key={stat.name} className="bg-white p-4 lg:p-5 rounded-[20px] shadow-[0_4px_20px_rgba(15,23,42,0.04)] border border-slate-300 flex flex-col gap-4 flex-1 overflow-hidden h-full">
                <div className="flex items-center gap-3 shrink-0">
                  <div className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${stat.bgColor}`}>
                    {stat.icon}
                  </div>
                  <p className="text-[12px] font-bold text-slate-500 uppercase tracking-wider truncate shrink-0">{stat.name}</p>
                </div>
                <div className="flex-1 min-w-0 h-full flex flex-col w-full">
                  <div className="flex items-center gap-3 w-full flex-1 min-h-0">
                    {stat.value && (
                      <div className="flex flex-col shrink-0">
                        <span className="text-[20px] font-black text-[#0F172A] tracking-tight">{stat.value}</span>
                      </div>
                    )}

                    {stat.subStats && (
                      <div className={`flex flex-col w-full h-full overflow-y-auto pr-2 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-300 pt-1`}>
                        <div className="grid grid-cols-12 gap-2 items-center text-[10px] font-bold text-slate-400 uppercase tracking-wider pb-3 border-b border-slate-100 mb-3 sticky top-0 bg-white z-10 px-3">
                          <span className="col-span-3">Commodity</span>
                          <span className="col-span-3 text-left">Purchase</span>
                          <span className="col-span-3 text-left">Waste</span>
                          <span className="col-span-3 text-left">Net Stock</span>
                        </div>
                        <div className="flex flex-col gap-2.5 pb-2">
                          {stat.subStats.map((sub, i) => (
                            <div key={sub.name} className="grid grid-cols-12 gap-2 items-center w-full px-3 py-3 rounded-[12px] bg-white border border-slate-300 shadow-[0_2px_10px_rgba(15,23,42,0.02)] hover:shadow-[0_4px_12px_rgba(15,23,42,0.04)] hover:border-slate-200 transition-all group">
                              <div className="col-span-3 flex items-center gap-2 min-w-0">
                                <div className={`w-2 h-2 rounded-full ${['bg-blue-500', 'bg-emerald-500', 'bg-amber-500', 'bg-purple-500', 'bg-rose-500'][i % 5]} shadow-sm shrink-0`}></div>
                                <span className="text-[13px] font-bold text-[#0F172A] group-hover:text-blue-600 transition-colors truncate">{sub.name}</span>
                              </div>
                              <div className="col-span-3 text-left flex items-baseline justify-start gap-1 whitespace-nowrap">
                                <span className="text-[12px] font-semibold text-slate-600">{sub.gross}</span>
                                <span className="text-[9px] font-bold text-slate-400 shrink-0">KG</span>
                              </div>
                              <div className="col-span-3 text-left flex items-baseline justify-start gap-1 whitespace-nowrap">
                                <span className="text-[12px] font-semibold text-rose-500">{sub.waste}</span>
                                <span className="text-[9px] font-bold text-rose-300 shrink-0">KG</span>
                              </div>
                              <div className="col-span-3 text-left flex items-baseline justify-start gap-1 whitespace-nowrap">
                                <span className="font-bold text-emerald-600 text-[14px]">{sub.value}</span>
                                <span className="text-[10px] font-bold text-emerald-600/50 uppercase shrink-0">KG</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

        </div>
      </div>

      {/* Main Content Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        
        {/* Daily Sale vs Purchase Chart */}
        <div className="lg:col-span-2 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
            <h2 className="text-[20px] font-bold text-[#0F172A]">
              Sales vs Purchases
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              {chartTimeFrame === 'custom' && (
                <div className="flex items-center gap-2">
                  <input type="date" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-green-500 bg-white" />
                  <span className="text-xs text-slate-400 font-medium">to</span>
                  <input type="date" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-green-500 bg-white" />
                </div>
              )}
              <select 
                value={chartTimeFrame} 
                onChange={(e) => setChartTimeFrame(e.target.value)}
                className="text-[13px] border border-slate-200 bg-white rounded-lg px-3 py-1.5 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer font-bold text-slate-700 shadow-sm transition-shadow hover:bg-slate-50"
              >
                <option value="7days">Last 7 Days</option>
                <option value="month">Monthwise</option>
                <option value="year">Yearly</option>
                <option value="custom">Custom Date</option>
              </select>
            </div>
          </div>
          <div className="bg-white rounded-[20px] p-6 shadow-[0_4px_20px_rgba(15,23,42,0.04)] border border-slate-300 flex-1 flex flex-col justify-end min-h-[300px] relative">
            <div className="absolute top-6 right-6 flex gap-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500"></div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Sales</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-[#16A34A]"></div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Purchases</span>
              </div>
            </div>
            
            <div className="flex justify-between items-end h-full w-full pt-8 pb-2">
              {currentChartData.map((data, idx) => (
                <div key={idx} className="flex flex-col items-center gap-3 w-full">
                  <div className="flex items-end gap-1 sm:gap-2 w-full justify-center h-[200px]">
                    {/* Sales Bar */}
                    <div className="w-3 sm:w-8 bg-blue-500 rounded-t-lg hover:bg-blue-600 transition-colors relative group" 
                         style={{ height: `${(data.sales / maxChartValue) * 100}%` }}>
                      <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[11px] font-bold py-1.5 px-2.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10 shadow-lg">
                        ₹ {data.sales.toLocaleString()}
                      </div>
                    </div>
                    {/* Purchases Bar */}
                    <div className="w-3 sm:w-8 bg-[#16A34A] rounded-t-lg hover:bg-green-600 transition-colors relative group" 
                         style={{ height: `${(data.purchases / maxChartValue) * 100}%` }}>
                      <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[11px] font-bold py-1.5 px-2.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10 shadow-lg">
                        ₹ {data.purchases.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <span className="text-[13px] font-bold text-slate-400">{data.day}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Commodity Sales Breakdown */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[20px] font-bold text-[#0F172A]">Sales by Commodity</h2>
          </div>
          <div className="bg-white rounded-[20px] p-6 shadow-[0_4px_20px_rgba(15,23,42,0.04)] border border-slate-300 flex-1 flex flex-col justify-center gap-6">
            {filteredCommoditySales.map(item => (
              <div key={item.name} className="group">
                <div className="flex justify-between items-end mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${item.color}`}></div>
                    <span className="font-bold text-[#0F172A] text-[15px]">{item.name}</span>
                  </div>
                  <span className="font-black text-[#0F172A] text-[15px]">₹ {item.value.toLocaleString()}</span>
                </div>
                <div className={`w-full ${item.lightColor} rounded-full h-[8px] overflow-hidden mb-1.5`}>
                  <div className={`${item.color} h-full rounded-full transition-all duration-1000 ease-out`} style={{ width: `${item.percentage}%` }}></div>
                </div>
                <div className="flex justify-between items-center text-[12px] font-medium text-slate-500">
                  <span>{item.percentage}% of total</span>
                </div>
              </div>
            ))}
            {filteredCommoditySales.length === 0 && (
              <div className="text-center text-slate-500 text-[14px] py-4">
                No commodity sales found.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Secondary Content Grids: Transactions & Inventory side-by-side */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-8">
        
        {/* Recent Transactions */}
        <div className="flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[20px] font-bold text-[#0F172A]">Recent Transactions</h2>
            <Link href="/transactions" className="text-[13px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-3 py-1.5 rounded-full transition-colors">View All →</Link>
          </div>
          <div className="bg-white rounded-[24px] shadow-[0_8px_30px_rgba(15,23,42,0.04)] border border-slate-300 overflow-hidden flex-1 flex flex-col">
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
                <thead>
                  <tr className="border-b-2 border-slate-200">
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider">Entity & Type</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider">Transaction ID</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider">Amount</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTransactions.slice(0, 5).map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center shrink-0 bg-slate-50 text-slate-500">
                            {tx.type === 'Purchase' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>}
                            {tx.type === 'Sale' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>}
                            {tx.type === 'Consignment' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>}
                            {tx.type === 'Expense' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12" /><path d="M6 8h12" /><path d="m6 13 8.5 8" /><path d="M6 13h3" /><path d="M9 13c6.667 0 6.667-10 0-10" /></svg>}
                            {tx.type === 'Settlement' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>}
                          </div>
                          <div>
                            <span className="text-[14px] font-semibold text-[#0F172A] block leading-tight">{tx.entity}</span>
                            <span className="text-[12px] text-slate-500 mt-0.5 block">{tx.type}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-[14px] font-mono font-medium text-slate-800">{tx.display_id || tx.id}</span>
                      </td>
                      <td className="px-6 py-4 text-[13px] text-slate-600">
                        {tx.date}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-[14px] font-semibold ${tx.type === 'Purchase' || tx.type === 'Expense' ? 'text-red-600' : 'text-green-600'}`}>
                          {tx.type === 'Purchase' || tx.type === 'Expense' ? '-' : '+'}
                          {tx.amount}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[12px] font-medium border ${
                          tx.status === 'Completed' ? 'border-green-200 text-green-700 bg-green-50/50' : 'border-amber-200 text-amber-700 bg-amber-50/50'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredTransactions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-500 text-[14px]">
                        No transactions found matching your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Inventory Overview */}
        <div className="flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[20px] font-bold text-[#0F172A]">Today's Inventory</h2>
            <Link href="/commodities" className="text-[13px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-3 py-1.5 rounded-full transition-colors">Manage Stock →</Link>
          </div>
          <div className="bg-white rounded-[24px] overflow-hidden shadow-[0_8px_30px_rgba(15,23,42,0.04)] border border-slate-300 flex-1 flex flex-col">
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse whitespace-nowrap min-w-[700px]">
                <thead>
                  <tr className="border-b-2 border-slate-200">
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider">Commodity</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider text-right">Opening</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider text-right">Inward</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider text-right">Outward</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider text-right">Waste</th>
                    <th className="px-6 py-4 text-[12px] font-bold text-slate-500 uppercase tracking-wider text-right">Closing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDailyStock.map((stock, i) => (
                    <tr key={stock.commodity} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 border-r border-slate-50">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 font-semibold text-[12px] bg-slate-50">
                            {stock.commodity.substring(0, 2).toUpperCase()}
                          </div>
                          <span className="text-[14px] font-semibold text-[#0F172A]">{stock.commodity}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right border-r border-slate-50">
                        <span className="text-[14px] font-medium text-slate-700">{stock.opening.toLocaleString()}</span>
                        <span className="text-[11px] text-slate-400 ml-1">{stock.unit}</span>
                      </td>
                      <td className="px-6 py-4 text-right border-r border-slate-50">
                        <span className={`text-[14px] font-medium ${stock.purchased > 0 ? 'text-green-600' : 'text-slate-400'}`}>
                          {stock.purchased > 0 ? `+${stock.purchased.toLocaleString()}` : '0'}
                        </span>
                        <span className="text-[11px] text-slate-400 ml-1">{stock.unit}</span>
                      </td>
                      <td className="px-6 py-4 text-right border-r border-slate-50">
                        <span className={`text-[14px] font-medium ${stock.sold > 0 ? 'text-red-600' : 'text-slate-400'}`}>
                          {stock.sold > 0 ? `-${stock.sold.toLocaleString()}` : '0'}
                        </span>
                        <span className="text-[11px] text-slate-400 ml-1">{stock.unit}</span>
                      </td>
                      <td className="px-6 py-4 text-right border-r border-slate-50">
                        <span className={`text-[14px] font-medium ${stock.wastage > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
                          {stock.wastage > 0 ? `-${stock.wastage.toLocaleString()}` : '0'}
                        </span>
                        <span className="text-[11px] text-slate-400 ml-1">{stock.unit}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-[15px] font-bold text-slate-800">{stock.current.toLocaleString()}</span>
                        <span className="text-[11px] font-medium text-slate-500 ml-1">{stock.unit}</span>
                      </td>
                    </tr>
                  ))}
                  {filteredDailyStock.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-500 text-[14px]">
                        No inventory movement found for this search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <DailyReportModal 
        isOpen={isDailyReportOpen} 
        onClose={() => setIsDailyReportOpen(false)} 
        dateStr={todayStr} 
      />
    </div>
  );
}
