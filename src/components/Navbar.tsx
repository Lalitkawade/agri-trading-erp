"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useStore } from "@/store/StoreContext";

export default function Navbar() {
  const { isMobileMenuOpen, setIsMobileMenuOpen } = useStore();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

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

  // Dummy notifications
  const notifications = [
    { id: 1, text: "New purchase from Ramesh Kumar", time: "5 mins ago", unread: true },
    { id: 2, text: "Stock alert: Onion dropping below 500 Qtl", time: "1 hour ago", unread: true },
    { id: 3, text: "Payment received from ABC Traders", time: "2 hours ago", unread: false },
  ];

  const unreadCount = notifications.filter(n => n.unread).length;

  return (
    <div className="h-[72px] px-4 lg:px-8 border-b border-slate-200 bg-white flex items-center justify-between sticky top-0 z-40">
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
        {/* Optional: Add breadcrumbs or page title here if needed */}
      </div>
      
      <div className="flex items-center gap-4">
        {/* Notification Section */}
        <div className="relative" ref={dropdownRef}>
          <button 
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className="relative p-2.5 text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#16A34A] focus:ring-offset-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2.5 w-2.5 h-2.5 bg-red-500 border-2 border-white rounded-full"></span>
            )}
          </button>

          {/* Dropdown Panel */}
          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-100 overflow-hidden z-50">
              <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-bold text-[#0F172A] text-sm">Notifications</h3>
                <span className="text-xs text-[#16A34A] font-semibold cursor-pointer hover:underline">Mark all read</span>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.map((notification) => (
                  <div 
                    key={notification.id} 
                    className={`p-4 border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer ${notification.unread ? 'bg-blue-50/30' : ''}`}
                  >
                    <p className={`text-sm ${notification.unread ? 'font-semibold text-[#0F172A]' : 'text-slate-600'}`}>
                      {notification.text}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">{notification.time}</p>
                  </div>
                ))}
              </div>
              <div className="p-3 text-center border-t border-slate-100">
                <a href="#" className="text-xs font-bold text-blue-600 hover:text-blue-700">View all notifications</a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
