"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { useStore } from "@/store/StoreContext";
import { supabase } from "@/utils/supabase/client";
import DailyReportModal from "@/components/modals/DailyReportModal";

export default function Dashboard() {
  const { transactions, farmers, agents, expenses, commodities, purchases, sales, agentDispatches, agentRequirements } = useStore();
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
    stock: [] as { name: string, value: string }[],
    dailyStock: [] as any[],
    commoditySales: [] as any[],
    chartDataMap: {
      "7days": [] as { day: string, dateLabel?: string, sales: number, purchases: number }[],
      "month": [] as { day: string, dateLabel?: string, sales: number, purchases: number }[],
      "year": [] as { day: string, dateLabel?: string, sales: number, purchases: number }[],
      "custom": [] as { day: string, dateLabel?: string, sales: number, purchases: number }[]
    }
  });

  useEffect(() => {
    async function loadStats() {
      // We no longer fetch from Supabase here. We use the global StoreContext.
      const pData = purchases;
      const sData = sales;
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
        } else if (p.unit === 'Tonn') {
          weightInKg *= 1000;
        }

        let netWeight = weightInKg - wasteInKg;

        const existing = stockMap.get(p.commodity) || { gross: 0, waste: 0, net: 0 };
        existing.gross += weightInKg;
        // Don't add purchase waste to the visual 'Waste' column as requested by user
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

      const getDispatchTotal = (d: any) => {
        if (d.total_amount !== undefined && d.total_amount !== null && Number(d.total_amount) > 0) {
          return Number(d.total_amount);
        }
        const qty = Number(d.quantity) || 0;
        const rate = Number(d.rate) || 0;
        const comm = Number(d.agent_commission) || 0;
        let extra = 0;
        if (Array.isArray(d.extra_charges)) {
          extra = d.extra_charges.reduce((acc: number, curr: any) => acc + (Number(curr.amount) || 0), 0);
        }
        return (qty * rate) + comm + extra;
      };

      (agentDispatches || []).forEach(d => {
        const dAmount = getDispatchTotal(d);
        totalSales += dAmount;

        // Find the linked requirement to get the commodity
        const req = agentRequirements.find(r => r.id === d.agent_requirement_id);
        if (req && req.commodity) {
          let weightInKg = Number(d.quantity || 0);
          let wasteInKg = Number(d.waste_kg || 0);

          const commData = commodities.find(c => c.name === req.commodity);
          const reqUnit = (commData?.unit && commData.unit !== 'Qtl' && commData.unit !== 'Quintal') ? commData.unit : 'Kg';

          if (reqUnit === 'Tonn') {
            weightInKg *= 1000;
          }

          const existing = stockMap.get(req.commodity) || { gross: 0, waste: 0, net: 0 };
          existing.gross -= weightInKg;
          existing.waste += wasteInKg;
          existing.net -= (weightInKg + wasteInKg);
          stockMap.set(req.commodity, existing);
        }
      });


      let payable = 0;
      let receivable = 0;

      farmers.forEach(f => {
        if (f.balance > 0) payable += Number(f.balance);
        if (f.balance < 0) receivable += Math.abs(Number(f.balance));
      });

      agents.forEach(a => {
        if (a.balance < 0) receivable += Math.abs(Number(a.balance));
      });

      const stockItems = Array.from(stockMap.entries()).map(([k, v]) => ({
        name: k,
        gross: v.gross.toLocaleString(),
        waste: v.waste.toLocaleString(),
        value: v.net.toLocaleString()
      }));

      let stockValue = 0;
      Array.from(stockMap.entries()).forEach(([commodity, stats]) => {
        let totalCommPurchases = 0;
        let totalCommQty = 0;
        (pData || []).forEach(p => {
          if (p.commodity === commodity) {
            totalCommPurchases += Number(p.total_amount || 0);
            let qty = Number(p.gross_weight || 0) - Number(p.expected_waste || 0);
            if (p.unit === 'Qtl') qty *= 100;
            else if (p.unit === 'Tonn') qty *= 1000;
            totalCommQty += qty;
          }
        });
        const avgPrice = totalCommQty > 0 ? (totalCommPurchases / totalCommQty) : 0;
        stockValue += (stats.net * avgPrice);
      });


      // Compute 7 days chart data
      const last7Days = Array.from({ length: 7 }).map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return {
          dateStr: d.toISOString().split('T')[0],
          day: d.toLocaleDateString('en-US', { weekday: 'short' }),
          dateLabel: `${d.getDate()} ${d.toLocaleDateString('en-US', { month: 'short' })}`,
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

      (agentDispatches || []).forEach(d => {
        const dAmount = getDispatchTotal(d);
        if (d.date) {
          const dayData = last7Days.find(item => item.dateStr === d.date);
          if (dayData) dayData.sales += dAmount;
        }

        const req = agentRequirements.find(r => r.id === d.agent_requirement_id);
        const comm = req?.commodity || "Unknown";
        commoditySalesMap.set(comm, (commoditySalesMap.get(comm) || 0) + dAmount);
      });

      // Compute Monthwise chart data (last 6 months)
      const monthData = Array.from({ length: 6 }).map((_, i) => {
        const d = new Date();
        d.setMonth(d.getMonth() - (5 - i));
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const monthLabel = d.toLocaleDateString('en-US', { month: 'short' });
        return {
          monthKey,
          day: monthLabel,
          dateLabel: String(d.getFullYear()),
          sales: 0,
          purchases: 0
        };
      });

      monthData.forEach(m => {
        (pData || []).forEach(p => {
          if (p.date && p.date.startsWith(m.monthKey)) {
            m.purchases += Number(p.total_amount || 0);
          }
        });
        (sData || []).forEach(s => {
          if (s.date && s.date.startsWith(m.monthKey)) {
            m.sales += Number(s.total_amount || 0);
          }
        });
        (agentDispatches || []).forEach(d => {
          if (d.date && d.date.startsWith(m.monthKey)) {
            m.sales += getDispatchTotal(d);
          }
        });
      });

      // Compute Yearwise chart data (last 3 years)
      const currentYear = new Date().getFullYear();
      const yearData = [currentYear - 2, currentYear - 1, currentYear].map(y => ({
        yearKey: String(y),
        day: String(y),
        dateLabel: "Year",
        sales: 0,
        purchases: 0
      }));

      yearData.forEach(y => {
        (pData || []).forEach(p => {
          if (p.date && p.date.startsWith(y.yearKey)) {
            y.purchases += Number(p.total_amount || 0);
          }
        });
        (sData || []).forEach(s => {
          if (s.date && s.date.startsWith(y.yearKey)) {
            y.sales += Number(s.total_amount || 0);
          }
        });
        (agentDispatches || []).forEach(d => {
          if (d.date && d.date.startsWith(y.yearKey)) {
            y.sales += getDispatchTotal(d);
          }
        });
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
          if (p.unit === 'Qtl') { weightInKg *= 100; }
          else if (p.unit === 'Tonn') { weightInKg *= 1000; }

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

      (agentDispatches || []).forEach(d => {
        if (d.date === todayStr) {
          const req = agentRequirements.find(r => r.id === d.agent_requirement_id);
          if (req && req.commodity) {
            let weightInKg = Number(d.quantity || 0);
            let wasteInKg = Number(d.waste_kg || 0);
            const commData = commodities.find(c => c.name === req.commodity);
            const reqUnit = (commData?.unit && commData.unit !== 'Qtl' && commData.unit !== 'Quintal') ? commData.unit : 'Kg';
            if (reqUnit === 'Tonn') weightInKg *= 1000;

            const existing = dailyStockMap.get(req.commodity) || { purchased: 0, sold: 0, wastage: 0 };
            existing.sold += weightInKg;
            existing.wastage += wasteInKg;
            dailyStockMap.set(req.commodity, existing);
          }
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
        netProfit: totalSales + stockValue - totalPurchases - totalExpenses,
        payable,
        receivable,
        stock: stockItems.length > 0 ? stockItems : [{ name: "No Data", value: "0 units" }],
        dailyStock: computedDailyStock,
        commoditySales: formattedCommoditySales,
        chartDataMap: {
          "7days": last7Days,
          "month": monthData,
          "year": yearData,
          "custom": [] // Custom can be filtered by user input
        }
      });
      // End of loadStats
    }
    loadStats();
  }, [farmers, agents, purchases, sales, expenses, agentDispatches, agentRequirements, commodities]);

  type StatItem = {
    name: string;
    value: string;
    subtitle: string;
    icon: React.ReactNode;
    bgColor: string;
    href?: string;
  };

  const kpiStats: StatItem[] = [
    {
      name: "Total Purchases",
      value: `₹ ${dashboardData.totalPurchases.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      subtitle: "Procurement Spend",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></svg>
      ),
      bgColor: "bg-blue-50 text-blue-600",
      href: "/transactions?type=purchase"
    },
    {
      name: "Total Sales",
      value: `₹ ${dashboardData.totalSales.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      subtitle: "Dispatches & Bills",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg>
      ),
      bgColor: "bg-emerald-50 text-emerald-600",
      href: "/agent-procurement"
    },
    {
      name: "Net Profit",
      value: `₹ ${dashboardData.netProfit.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      subtitle: "Operating Margin",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
      ),
      bgColor: "bg-emerald-50 text-emerald-600"
    },
    {
      name: "Shop Expenses",
      value: `₹ ${dashboardData.totalExpenses.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      subtitle: "Daily Operations",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12" /><path d="M6 8h12" /><path d="m6 13 8.5 8" /><path d="M6 13h3" /><path d="M9 13c6.667 0 6.667-10 0-10" /></svg>
      ),
      bgColor: "bg-rose-50 text-rose-600",
      href: "/expenses"
    },
    {
      name: "Farmers Payable",
      value: `₹ ${dashboardData.payable.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      subtitle: "Unpaid Balances",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><line x1="19" x2="19" y1="8" y2="14"></line><line x1="22" x2="16" y1="11" y2="11"></line></svg>
      ),
      bgColor: "bg-amber-50 text-amber-600",
      href: "/partners?type=farmer"
    },
    {
      name: "Agent Receivables",
      value: `₹ ${dashboardData.receivable.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      subtitle: "Pending Dues",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="14" x="2" y="7" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>
      ),
      bgColor: "bg-indigo-50 text-indigo-600",
      href: "/partners"
    }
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

  let currentChartData = dashboardData.chartDataMap[chartTimeFrame as keyof typeof dashboardData.chartDataMap] || [];
  if (chartTimeFrame === 'custom' && customStartDate && customEndDate) {
    const start = new Date(customStartDate);
    const end = new Date(customEndDate);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.min(Math.max(Math.ceil(diffTime / (1000 * 3600 * 24)) + 1, 1), 31);
    const customDays = Array.from({ length: diffDays }).map((_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      return {
        dateStr,
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dateLabel: `${d.getDate()} ${d.toLocaleDateString('en-US', { month: 'short' })}`,
        sales: 0,
        purchases: 0
      };
    });
    customDays.forEach(day => {
      (purchases || []).forEach(p => {
        if (p.date === day.dateStr) day.purchases += Number(p.total_amount || 0);
      });
      (sales || []).forEach(s => {
        if (s.date === day.dateStr) day.sales += Number(s.total_amount || 0);
      });
      (agentDispatches || []).forEach(d => {
        if (d.date === day.dateStr) {
          const qty = Number(d.quantity) || 0;
          const rate = Number(d.rate) || 0;
          const comm = Number(d.agent_commission) || 0;
          const amt = (d.total_amount !== undefined && d.total_amount !== null && Number(d.total_amount) > 0) ? Number(d.total_amount) : (qty * rate) + comm;
          day.sales += amt;
        }
      });
    });
    currentChartData = customDays;
  }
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
    commodities: commodities.filter(c => c.name.toLowerCase().includes(normalizedQuery)),
    transactions: filteredTransactions.slice(0, 10)
  };
  const hasSearchResults = searchQuery.length > 0 && (globalSearchResults.farmers.length > 0 || globalSearchResults.agents.length > 0 || globalSearchResults.commodities.length > 0 || globalSearchResults.transactions.length > 0);

  return (
    <div className="w-full pb-10 space-y-5 animate-in fade-in duration-200">

      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 min-h-[58px]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[26px] font-black text-slate-900 tracking-tight">Executive Dashboard</h1>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Sync
            </span>
          </div>
          <p className="text-[13px] text-slate-500 font-medium mt-0.5">
            Real-time procurement, sales, inventory stock, and cashflow overview.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setIsDailyReportOpen(true)}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-3 py-2 rounded-lg transition-all shadow-xs flex items-center gap-1.5"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>
            Daily Statement
          </button>
          <Link
            href="/agent-procurement"
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-all shadow-xs flex items-center gap-1.5 hover:shadow"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            New Order
          </Link>
        </div>
      </div>

      {/* 2. Sleek Quick Search */}
      <div className="relative" ref={searchContainerRef}>
        <div className="relative flex items-center">
          <svg className="h-4 w-4 text-slate-400 absolute left-3.5 pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setShowSearchResults(true)}
            placeholder="Quick search transactions, commodities, farmers, or agents..."
            className="w-full pl-10 pr-14 py-2.5 bg-white border border-slate-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 shadow-xs outline-none transition-all"
          />
          <div className="absolute right-3">
            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">⌘ K</span>
          </div>
        </div>

        {/* Global Search Results Dropdown */}
        {showSearchResults && searchQuery && (
          <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 z-50 max-h-[340px] overflow-y-auto p-2">
            {!hasSearchResults ? (
              <div className="p-4 text-center text-slate-400 text-xs font-medium italic">No matches found for "{searchQuery}"</div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {globalSearchResults.farmers.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 bg-slate-50 rounded">Farmers</div>
                    {globalSearchResults.farmers.map(f => (
                      <Link key={f.id} href="/partners?type=farmer" className="block px-2.5 py-1.5 hover:bg-slate-50 rounded-lg group">
                        <div className="text-xs font-semibold text-slate-800 group-hover:text-emerald-600 transition-colors">{f.name}</div>
                        <div className="text-[11px] text-slate-400">{f.phone} {f.village && `• ${f.village}`}</div>
                      </Link>
                    ))}
                  </div>
                )}

                {globalSearchResults.agents.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 bg-slate-50 rounded">Agents</div>
                    {globalSearchResults.agents.map(a => (
                      <Link key={a.id} href={`/partners/agent/${a.id}`} className="block px-2.5 py-1.5 hover:bg-slate-50 rounded-lg group">
                        <div className="text-xs font-semibold text-slate-800 group-hover:text-purple-600 transition-colors">{a.name}</div>
                        <div className="text-[11px] text-slate-400">{a.phone} {a.location && `• ${a.location}`}</div>
                      </Link>
                    ))}
                  </div>
                )}

                {globalSearchResults.commodities.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 bg-slate-50 rounded">Commodities</div>
                    {globalSearchResults.commodities.map(c => (
                      <Link key={c.id} href="/commodities" className="block px-2.5 py-1.5 hover:bg-slate-50 rounded-lg group">
                        <div className="text-xs font-semibold text-slate-800 group-hover:text-amber-600 transition-colors">{c.name}</div>
                        <div className="text-[11px] text-slate-400">{c.unit}</div>
                      </Link>
                    ))}
                  </div>
                )}

                {globalSearchResults.transactions.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 bg-slate-50 rounded">Transactions</div>
                    {globalSearchResults.transactions.map(tx => (
                      <Link key={tx.id} href={`/transactions?viewId=${tx.display_id || tx.id}`} className="flex justify-between items-center px-2.5 py-1.5 hover:bg-slate-50 rounded-lg group">
                        <div>
                          <div className="text-xs font-semibold text-slate-800 group-hover:text-blue-600 transition-colors">{tx.display_id || tx.id} • {tx.entity}</div>
                          <div className="text-[11px] text-slate-400">{tx.type} • {tx.date}</div>
                        </div>
                        <div className="text-xs font-bold text-slate-800">{tx.amount}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Executive KPI Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiStats.map((stat) => {
          const content = (
            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs hover:border-slate-300 hover:shadow-sm transition-all h-full flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{stat.name}</span>
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${stat.bgColor}`}>
                  {stat.icon}
                </div>
              </div>
              <div>
                <span className="text-[17px] sm:text-[18px] font-black text-slate-900 tracking-tight block truncate" title={stat.value}>
                  {stat.value}
                </span>
                <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">{stat.subtitle}</p>
              </div>
            </div>
          );

          return stat.href ? (
            <Link key={stat.name} href={stat.href} className="block h-full cursor-pointer">
              {content}
            </Link>
          ) : (
            <div key={stat.name} className="block h-full">
              {content}
            </div>
          );
        })}
      </div>

      {/* 4. Analytics & Commodity Inventory Breakdown (2 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Sales vs Purchases Chart (2/3 width) */}
        <div className="lg:col-span-2 bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Sales vs Purchases Trend</h2>
              <p className="text-[11px] text-slate-400 font-medium">Comparison of spend against revenue flow</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500"></span> Sales</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-600"></span> Purchases</span>
              </div>
              <select
                value={chartTimeFrame}
                onChange={(e) => setChartTimeFrame(e.target.value)}
                className="text-xs border border-slate-200 bg-slate-50 hover:bg-slate-100 rounded-lg px-2.5 py-1 font-semibold text-slate-700 outline-none cursor-pointer transition-colors"
              >
                <option value="7days">Last 7 Days</option>
                <option value="month">Monthwise</option>
                <option value="year">Yearly</option>
                <option value="custom">Custom Date</option>
              </select>
            </div>
          </div>

          {chartTimeFrame === 'custom' && (
            <div className="flex items-center gap-2 mb-3 bg-slate-50 p-2 rounded-lg border border-slate-200">
              <input type="date" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} className="text-xs border border-slate-200 rounded px-2 py-1 bg-white outline-none" />
              <span className="text-xs text-slate-400">to</span>
              <input type="date" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} className="text-xs border border-slate-200 rounded px-2 py-1 bg-white outline-none" />
            </div>
          )}

          <div className="flex justify-between items-end h-[210px] w-full pt-8 pb-2 border-b border-slate-100">
            {currentChartData.map((data, idx) => (
              <div key={idx} className="flex flex-col items-center gap-2 w-full">
                <div className="flex items-end gap-1 sm:gap-1.5 w-full justify-center h-[140px]">
                  {/* Sales Bar */}
                  <div
                    className="w-2.5 sm:w-5 bg-blue-500 rounded-t hover:bg-blue-600 transition-all relative group"
                    style={{ height: `${Math.max(4, (data.sales / maxChartValue) * 100)}%` }}
                  >
                    <div className="absolute -top-11 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] font-semibold py-1.5 px-2.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-20 shadow-lg text-center">
                      <div className="text-[9px] text-slate-300 font-medium border-b border-slate-700 pb-0.5 mb-0.5">
                        {data.day}{data.dateLabel ? ` • ${data.dateLabel}` : ''}
                      </div>
                      <div className="font-bold text-blue-400">Sales: ₹{data.sales.toLocaleString()}</div>
                    </div>
                  </div>
                  {/* Purchases Bar */}
                  <div
                    className="w-2.5 sm:w-5 bg-emerald-600 rounded-t hover:bg-emerald-700 transition-all relative group"
                    style={{ height: `${Math.max(4, (data.purchases / maxChartValue) * 100)}%` }}
                  >
                    <div className="absolute -top-11 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] font-semibold py-1.5 px-2.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-20 shadow-lg text-center">
                      <div className="text-[9px] text-slate-300 font-medium border-b border-slate-700 pb-0.5 mb-0.5">
                        {data.day}{data.dateLabel ? ` • ${data.dateLabel}` : ''}
                      </div>
                      <div className="font-bold text-emerald-400">Buy: ₹{data.purchases.toLocaleString()}</div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center w-full mt-0.5 select-none">
                  <span className="text-[11px] font-bold text-slate-700 truncate w-full text-center leading-tight">
                    {data.day}
                  </span>
                  {data.dateLabel && (
                    <span className="text-[10px] font-semibold text-slate-400 truncate w-full text-center leading-tight mt-0.5">
                      {data.dateLabel}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Commodity Inventory & Sales (1/3 width) */}
        <div className="lg:col-span-1 bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Commodity Stock & Sales</h2>
              <p className="text-[11px] text-slate-400 font-medium">Inventory on hand vs turnover</p>
            </div>
            <Link href="/commodities" className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700">Manage →</Link>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[220px] pr-1">
            {filteredCommoditySales.map(item => (
              <div key={item.name} className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-bold text-slate-800">{item.name}</span>
                  <span className="font-black text-slate-900">₹{item.value.toLocaleString()}</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden mb-1.5">
                  <div className="bg-emerald-600 h-full rounded-full" style={{ width: `${item.percentage}%` }}></div>
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-500 font-medium">
                  <span>{item.percentage}% of sales</span>
                  <span className="text-emerald-700 font-bold">Active in stock</span>
                </div>
              </div>
            ))}
            {filteredCommoditySales.length === 0 && (
              <div className="text-center text-slate-400 text-xs py-8 italic font-medium">
                No commodity data recorded
              </div>
            )}
          </div>
        </div>

      </div>

      {/* 5. Operations: Recent Transactions & Today's Stock (2 Columns) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

        {/* Recent Transactions */}
        <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Recent Transactions</h3>
              <p className="text-[11px] text-slate-400 font-medium">Latest purchase & sales entries</p>
            </div>
            <Link href="/transactions" className="text-[11px] font-bold text-blue-600 hover:text-blue-700">View All →</Link>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/30">
                  <th className="px-4 py-2.5">Entity</th>
                  <th className="px-4 py-2.5">ID / Type</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredTransactions.slice(0, 5).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-800">
                      {tx.entity}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono text-[11px] text-slate-500 mr-1.5">{tx.display_id || tx.id}</span>
                      <span className="text-[10px] font-semibold text-slate-400 px-1 py-0.2 bg-slate-100 rounded">{tx.type}</span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 text-[11px]">
                      {tx.date}
                    </td>
                    <td className={`px-4 py-2.5 font-bold text-right ${tx.type === 'Purchase' || tx.type === 'Expense' ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {tx.type === 'Purchase' || tx.type === 'Expense' ? '-' : '+'}{tx.amount}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${tx.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {filteredTransactions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400 text-xs italic">
                      No recent transactions recorded
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Today's Inventory Movement */}
        <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Today's Inventory Flow</h3>
              <p className="text-[11px] text-slate-400 font-medium">Daily inward, outward, and closing (Kg)</p>
            </div>
            <Link href="/commodities" className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700">Stock Details →</Link>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/30">
                  <th className="px-4 py-2.5">Commodity</th>
                  <th className="px-4 py-2.5 text-right">Opening</th>
                  <th className="px-4 py-2.5 text-right">Inward</th>
                  <th className="px-4 py-2.5 text-right">Outward</th>
                  <th className="px-4 py-2.5 text-right">Closing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredDailyStock.map((stock) => (
                  <tr key={stock.commodity} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2.5 font-bold text-slate-800">
                      {stock.commodity}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-600 font-medium">
                      {stock.opening.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">{stock.unit}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-600">
                      {stock.purchased > 0 ? `+${stock.purchased.toLocaleString()}` : "0"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-rose-500">
                      {stock.sold > 0 ? `-${stock.sold.toLocaleString()}` : "0"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                      {stock.current.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">{stock.unit}</span>
                    </td>
                  </tr>
                ))}
                {filteredDailyStock.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400 text-xs italic">
                      No stock movements recorded today
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Daily Report Modal */}
      <DailyReportModal
        isOpen={isDailyReportOpen}
        onClose={() => setIsDailyReportOpen(false)}
        dateStr={todayStr}
      />
    </div>
  );
}
