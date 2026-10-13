"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from "@/store/StoreContext";

export default function Navbar() {
  const router = useRouter();
  const { 
    isMobileMenuOpen, 
    setIsMobileMenuOpen,
    agentRequirements,
    agents,
    purchases,
    agentDispatches,
    farmers
  } = useStore();

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<"all" | "urgent" | "payments">("all");
  const [readIds, setReadIds] = useState<string[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load read notifications from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("erp_read_notifications");
      if (saved) setReadIds(JSON.parse(saved));
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    }

    if (isNotificationsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isNotificationsOpen]);

  // Compute live important business notifications
  const importantNotifications = useMemo(() => {
    const list: Array<{
      id: string;
      category: "urgent" | "order" | "payments" | "info";
      title: string;
      message: string;
      badge: string;
      badgeColor: string;
      iconType: "dispatch" | "demand" | "payable" | "receivable" | "done";
      href: string;
      time: string;
    }> = [];

    // 1. Ready Stock waiting for Dispatch (High Priority Urgent)
    (agentRequirements || []).forEach((req) => {
      if (req.status === 'Completed') return;
      const linkedPurchases = (purchases || []).filter(p => p.agent_requirement_id === req.id);
      const procured = linkedPurchases.reduce((sum, p) => sum + (Number(p.gross_weight) || 0) - (Number(p.expected_waste) || 0), 0);
      const linkedDispatches = (agentDispatches || []).filter(d => d.agent_requirement_id === req.id);
      const dispatched = linkedDispatches.reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);
      const waste = linkedDispatches.reduce((sum, d) => sum + (Number(d.waste_kg) || 0), 0);
      const inStock = Math.max(0, procured - dispatched - waste);

      if (inStock > 0) {
        const agent = (agents || []).find(a => a.id === req.agent_id);
        list.push({
          id: `stock-${req.id}-${Math.round(inStock)}`,
          category: "urgent",
          title: `Stock Ready for Dispatch: ${Math.round(inStock).toLocaleString()} Kg`,
          message: `${Math.round(inStock).toLocaleString()} Kg ${req.commodity} procured for ${agent?.name || 'Agent'} is ready to ship.`,
          badge: "Ready Stock",
          badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
          iconType: "dispatch",
          href: "/agent-procurement",
          time: "Action Required"
        });
      }
    });

    // 2. Pending Agent Procurement Demand (Order Target not yet procured)
    (agentRequirements || []).forEach((req) => {
      if (req.status === 'Completed') return;
      const linkedPurchases = (purchases || []).filter(p => p.agent_requirement_id === req.id);
      const procured = linkedPurchases.reduce((sum, p) => sum + (Number(p.gross_weight) || 0) - (Number(p.expected_waste) || 0), 0);
      const target = Number(req.required_quantity) || 0;
      const remaining = Math.max(0, target - procured);

      if (remaining > 0 && procured === 0) {
        const agent = (agents || []).find(a => a.id === req.agent_id);
        list.push({
          id: `demand-${req.id}`,
          category: "urgent",
          title: `Pending Procurement: ${agent?.name || 'Agent'}`,
          message: `Need ${Math.round(remaining).toLocaleString()} Kg of ${req.commodity} (${agent?.location || 'Target'}).`,
          badge: "Procure Target",
          badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
          iconType: "demand",
          href: "/agent-procurement",
          time: "Open Order"
        });
      }
    });

    // 3. Farmer Payments Due (High Pending Balances)
    const unpaidFarmers = (farmers || [])
      .filter(f => Number(f.balance) > 0)
      .sort((a, b) => Number(b.balance) - Number(a.balance))
      .slice(0, 3);

    unpaidFarmers.forEach(f => {
      list.push({
        id: `farmer-pay-${f.id}`,
        category: "payments",
        title: `Farmer Balance Due: ₹${Number(f.balance).toLocaleString()}`,
        message: `Pending payable to ${f.name}${f.village ? ` (${f.village})` : ''}.`,
        badge: "Payable",
        badgeColor: "bg-rose-50 text-rose-700 border-rose-200",
        iconType: "payable",
        href: "/partners",
        time: "Payment Due"
      });
    });

    // 4. Agent Receivables (Agent owes money)
    const dueAgents = (agents || [])
      .filter(a => Number(a.balance) < 0)
      .sort((a, b) => Number(a.balance) - Number(b.balance))
      .slice(0, 2);

    dueAgents.forEach(a => {
      list.push({
        id: `agent-due-${a.id}`,
        category: "payments",
        title: `Receivable from Agent: ₹${Math.abs(Number(a.balance)).toLocaleString()}`,
        message: `Pending recovery from ${a.name}${a.location ? ` (${a.location})` : ''}.`,
        badge: "Receivable",
        badgeColor: "bg-indigo-50 text-indigo-700 border-indigo-200",
        iconType: "receivable",
        href: `/partners/agent/${a.id}`,
        time: "Collection Due"
      });
    });

    // 5. Recent Dispatches (Latest 2)
    const recentDispatches = (agentDispatches || []).slice(-2).reverse();
    recentDispatches.forEach(d => {
      list.push({
        id: `dispatch-log-${d.id}`,
        category: "info",
        title: `Dispatched to ${d.agent_name || 'Agent'}`,
        message: `${Number(d.quantity).toLocaleString()} Kg ${d.commodity || ''} dispatched ${d.vehicle_number ? `• ${d.vehicle_number}` : ''}.`,
        badge: "Shipped",
        badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
        iconType: "done",
        href: "/agent-procurement",
        time: d.dispatch_date || "Recent"
      });
    });

    return list;
  }, [agentRequirements, agents, purchases, agentDispatches, farmers]);

  const unreadCount = importantNotifications.filter(n => !readIds.includes(n.id)).length;

  const markAllRead = () => {
    const allIds = importantNotifications.map(n => n.id);
    setReadIds(allIds);
    try {
      localStorage.setItem("erp_read_notifications", JSON.stringify(allIds));
    } catch (e) {}
  };

  const handleNotificationClick = (item: typeof importantNotifications[0]) => {
    if (!readIds.includes(item.id)) {
      const updated = [...readIds, item.id];
      setReadIds(updated);
      try {
        localStorage.setItem("erp_read_notifications", JSON.stringify(updated));
      } catch (e) {}
    }
    setIsNotificationsOpen(false);
    router.push(item.href);
  };

  const filteredNotifications = importantNotifications.filter(n => {
    if (filterTab === "all") return true;
    if (filterTab === "urgent") return n.category === "urgent";
    if (filterTab === "payments") return n.category === "payments";
    return true;
  });

  return (
    <div className="h-[72px] min-h-[72px] shrink-0 px-4 lg:px-8 border-b border-slate-200 bg-white flex items-center justify-between sticky top-0 z-40">
      <div className="text-[#0F172A] font-semibold flex items-center gap-3">
        {/* Hamburger Menu (Mobile Only) */}
        <button 
          className="lg:hidden p-2 text-slate-500 hover:text-slate-900 focus:outline-none rounded-md"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
      </div>
      
      <div className="flex items-center gap-4">
        {/* Notification Bell Section */}
        <div className="relative" ref={dropdownRef}>
          <button 
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            title="Important Notifications"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 bg-rose-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 animate-in fade-in duration-100">
              {/* Header */}
              <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/70 flex justify-between items-center">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-bold text-slate-800 text-xs">Important Alerts</h3>
                  {unreadCount > 0 && (
                    <span className="text-[10px] font-semibold bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded-full border border-rose-200">
                      {unreadCount} New
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button 
                    onClick={markAllRead}
                    className="text-[11px] text-emerald-600 hover:text-emerald-700 font-semibold transition-colors"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {/* Category Filter Tabs */}
              <div className="flex border-b border-slate-100 bg-white text-[11px] px-2 pt-1.5 gap-1">
                <button
                  onClick={() => setFilterTab("all")}
                  className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${filterTab === "all" ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-800"}`}
                >
                  All ({importantNotifications.length})
                </button>
                <button
                  onClick={() => setFilterTab("urgent")}
                  className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${filterTab === "urgent" ? "bg-emerald-50 text-emerald-800" : "text-slate-500 hover:text-slate-800"}`}
                >
                  Urgent Stock
                </button>
                <button
                  onClick={() => setFilterTab("payments")}
                  className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${filterTab === "payments" ? "bg-rose-50 text-rose-800" : "text-slate-500 hover:text-slate-800"}`}
                >
                  Payments Due
                </button>
              </div>

              {/* Notification List */}
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {filteredNotifications.length === 0 ? (
                  <div className="p-6 text-center">
                    <p className="text-xs text-slate-400 font-medium">No alerts in this category</p>
                  </div>
                ) : (
                  filteredNotifications.map((notification) => {
                    const isUnread = !readIds.includes(notification.id);
                    return (
                      <div 
                        key={notification.id} 
                        onClick={() => handleNotificationClick(notification)}
                        className={`p-3 hover:bg-slate-50 transition-colors cursor-pointer flex gap-2.5 items-start ${isUnread ? 'bg-blue-50/25' : ''}`}
                      >
                        {/* Status Icon */}
                        <div className="shrink-0 mt-0.5">
                          {notification.iconType === "dispatch" && (
                            <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                            </div>
                          )}
                          {notification.iconType === "demand" && (
                            <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                          )}
                          {notification.iconType === "payable" && (
                            <div className="w-6 h-6 rounded-md bg-rose-100 text-rose-700 flex items-center justify-center">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                            </div>
                          )}
                          {notification.iconType === "receivable" && (
                            <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                          )}
                          {notification.iconType === "done" && (
                            <div className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <p className={`text-xs leading-tight truncate ${isUnread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>
                              {notification.title}
                            </p>
                            <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border shrink-0 ${notification.badgeColor}`}>
                              {notification.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                            {notification.message}
                          </p>
                          <div className="flex justify-between items-center mt-1">
                            <span className="text-[10px] text-slate-400 font-medium">{notification.time}</span>
                            <span className="text-[10px] font-semibold text-blue-600 hover:text-blue-700">Open &rarr;</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="px-3 py-2 text-center bg-slate-50 border-t border-slate-100 flex justify-around text-[11px]">
                <button 
                  onClick={() => { setIsNotificationsOpen(false); router.push('/agent-procurement'); }}
                  className="font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Agent Orders
                </button>
                <span className="text-slate-300">•</span>
                <button 
                  onClick={() => { setIsNotificationsOpen(false); router.push('/partners'); }}
                  className="font-semibold text-blue-600 hover:text-blue-700"
                >
                  Farmers & Ledgers
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

