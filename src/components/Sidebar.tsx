"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/store/StoreContext";

// Inline SVG Icons for a clean implementation without extra dependencies
const Icons = {
  Dashboard: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><rect width="7" height="9" x="3" y="3" rx="1" /><rect width="7" height="5" x="14" y="3" rx="1" /><rect width="7" height="9" x="14" y="12" rx="1" /><rect width="7" height="5" x="3" y="16" rx="1" /></svg>,
  Purchases: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></svg>,
  Sales: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg>,
  Commodities: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></svg>,
  PackingStock: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><path d="m7.5 4.27 9 5.15" /><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>,
  Warehouses: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><path d="M3 21V9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12" /><path d="M9 21v-4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v4" /></svg>,
  Farmers: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
  Agents: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><rect width="20" height="14" x="2" y="7" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>,
  Expenses: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><path d="M6 3h12" /><path d="M6 8h12" /><path d="m6 13 8.5 8" /><path d="M6 13h3" /><path d="M9 13c6.667 0 6.667-10 0-10" /></svg>,
  Settings: ({ active }: { active: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className={`w-[18px] h-[18px] ${active ? 'text-[#16A34A]' : 'text-slate-500 group-hover:text-slate-400'}`}><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>,
};

const navGroups = [
  {
    label: "MENU",
    items: [
      { name: "Dashboard", href: "/", icon: "Dashboard" },
      { name: "Agent Orders", href: "/agent-procurement", icon: "Sales" },
      { name: "Purchases", href: "/transactions", icon: "Purchases" },
      { name: "Expenses", href: "/expenses", icon: "Expenses" },
    ]
  },
  {
    label: "MANAGEMENT",
    items: [
      { name: "Partners", href: "/partners", icon: "Farmers" },
      { name: "Commodities", href: "/commodities", icon: "Commodities" },
      { name: "Packing Stock", href: "/packing-stock", icon: "PackingStock" },
      { name: "Market APMC", href: "/market", icon: "Dashboard" },
    ]
  },
  {
    label: "SYSTEM",
    items: [
      { name: "Settings", href: "/settings", icon: "Settings" },
    ]
  }
];

export default function Sidebar() {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { isMobileMenuOpen, setIsMobileMenuOpen } = useStore();

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <div className={`
        fixed inset-y-0 left-0 z-50 transform transition-all duration-300 ease-in-out
        lg:static lg:translate-x-0
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
        ${isCollapsed ? 'w-[84px]' : 'w-[260px]'} 
        bg-[#0B1220] text-[#F8FAFC] h-screen max-h-screen flex flex-col shadow-xl border-r border-transparent shrink-0
      `}>

        {/* TOGGLE BUTTON */}
        <div className={`pt-5 pb-2 hidden lg:flex ${isCollapsed ? 'justify-center' : 'justify-end pr-4'}`}>
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="text-slate-400 hover:text-white p-1.5 rounded-md hover:bg-white/10 transition-colors"
            title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {isCollapsed ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            )}
          </button>
        </div>

        {/* BRAND AREA */}
        <div className="pb-4 flex flex-col items-center text-center px-4">
          {!isCollapsed ? (
            <>
              <div className="bg-white w-[80px] h-[80px] rounded-[12px] flex justify-center items-center mb-3 shadow-sm transition-all duration-300">
                <img src="/Images/dtc-logo.jpeg" alt="Durvalakashmi Trading Company Logo" className="h-[60px] w-auto object-contain" />
              </div>
              <h1 className="text-[20px] font-bold text-white leading-[1.2] whitespace-nowrap">Durvalakashmi</h1>
              <p className="text-[#16A34A] text-[10px] sm:text-[11px] font-semibold tracking-[0.8px] uppercase mt-0.5 whitespace-nowrap">Trading Company</p>
            </>
          ) : (
            <div className="bg-white w-[48px] h-[48px] rounded-[8px] flex justify-center items-center shadow-sm transition-all duration-300">
              <img src="/Images/dtc-logo.jpeg" alt="Logo" className="h-[32px] w-auto object-contain" />
            </div>
          )}
        </div>

        {/* NAVIGATION */}
        <nav className={`flex-1 overflow-y-auto custom-scrollbar overflow-x-hidden ${isCollapsed ? 'px-2' : 'px-3'}`}>
          {navGroups.map((group, idx) => (
            <div key={group.label} className={idx !== 0 ? "mt-4" : ""}>
              {!isCollapsed ? (
                <p className="px-3 text-[11px] font-semibold text-[#64748B] uppercase tracking-[0.8px] mb-2 whitespace-nowrap">
                  {group.label}
                </p>
              ) : (
                <div className="h-4 border-b border-[#1E293B] mb-2 mx-2"></div>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const isActive = pathname === item.href || (pathname.startsWith(item.href) && item.href !== "/");
                  const IconComponent = Icons[item.icon as keyof typeof Icons];
                  return (
                    <li key={item.name}>
                      <Link
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`relative flex items-center h-[44px] rounded-[8px] text-[14px] font-medium transition-all duration-200 group ${isActive
                          ? "bg-[#1E293B] text-white"
                          : "text-slate-400 hover:bg-[#1E293B]/50 hover:text-white"
                          } ${isCollapsed ? 'justify-center w-full px-0' : 'gap-[12px] px-[14px]'}`}
                        title={isCollapsed ? item.name : undefined}
                      >
                        {isActive && (
                          <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[24px] bg-[#16A34A] rounded-r-md shadow-[0_0_8px_rgba(22,163,74,0.5)] ${isCollapsed ? '' : ''}`}></div>
                        )}
                        <div className="shrink-0 flex items-center justify-center">
                          <IconComponent active={isActive} />
                        </div>
                        {!isCollapsed && <span className="whitespace-nowrap">{item.name}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* USER PROFILE AREA */}
        <div className={`p-4 mt-2 border-t border-[#1e293b] ${isCollapsed ? 'flex justify-center' : ''}`}>
          <div
            onClick={async () => {
              const { supabase } = await import('@/utils/supabase/client');
              await supabase.auth.signOut();
              window.location.href = '/login';
            }}
            className={`flex items-center gap-3 rounded-xl hover:bg-[#1e293b]/50 transition-colors cursor-pointer ${isCollapsed ? 'p-1' : 'p-3'}`}
            title="Sign Out"
          >
            <div className="w-[34px] h-[34px] shrink-0 rounded-full bg-[#16A34A] flex items-center justify-center font-bold text-white text-sm shadow-sm">
              A
            </div>
            {!isCollapsed && (
              <>
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <p className="font-semibold text-white text-[13px] leading-tight truncate">Admin User</p>
                  <p className="text-[11px] text-[#64748B] uppercase tracking-wider leading-tight truncate mt-0.5">Sign Out</p>
                </div>
                <div className="shrink-0 text-[#64748B]">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                    <polyline points="16 17 21 12 16 7"></polyline>
                    <line x1="21" y1="12" x2="9" y2="12"></line>
                  </svg>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
