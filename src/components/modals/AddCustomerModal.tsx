"use client";

import { useState, useEffect } from "react";
import { useStore } from "@/store/StoreContext";

export interface Customer {
  id: string;
  name: string;
  company: string;
  phone: string;
  location: string;
  balance: number;
  address?: string;
  state?: string;
  state_code?: string;
  gstin?: string;
}
import Modal from "../Modal";

interface AddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: Customer;
}

export default function AddCustomerModal({ isOpen, onClose, initialData }: AddCustomerModalProps) {
  const { addCustomer, updateCustomer } = useStore() as any;
  const [newCustomer, setNewCustomer] = useState({ 

    name: "", company: "", phone: "", location: "", balance: 0,
    address: "", state: "", state_code: "", gstin: ""
  });

  useEffect(() => {
    if (initialData) {
      // name in DB is usually "Company - Person", we try to split or just put it in name
      const nameParts = initialData.name.split(" - ");
      const company = nameParts.length > 1 ? nameParts[0] : "";
      const person = nameParts.length > 1 ? nameParts[1] : initialData.name;
      
      setNewCustomer({
        name: person || "",
        company: company || "",
        phone: initialData.phone || "",
        location: "", // not used in DB schema, omitting mapping
        balance: initialData.balance || 0,
        address: initialData.address || "",
        state: initialData.state || "",
        state_code: initialData.state_code || "",
        gstin: initialData.gstin || ""
      });
    } else {
      setNewCustomer({ 
        name: "", company: "", phone: "", location: "", balance: 0,
        address: "", state: "", state_code: "", gstin: ""
      });
    }
  }, [initialData, isOpen]);

  const handleSave = () => {
    if (!newCustomer.name || !newCustomer.company) {
      alert("Name and Company are required");
      return;
    }
    
    // Map to match the Supabase 'customers' schema which only has name, phone, balance
    const customerToSave = {
      name: `${newCustomer.company} - ${newCustomer.name}`,
      phone: newCustomer.phone,
      balance: newCustomer.balance,
      address: newCustomer.address,
      state: newCustomer.state,
      state_code: newCustomer.state_code,
      gstin: newCustomer.gstin
    };
    
    if (initialData) {
      updateCustomer({
        ...initialData,
        ...customerToSave
      });
    } else {
      addCustomer(customerToSave as any);
    }
    
    setNewCustomer({ 
      name: "", company: "", phone: "", location: "", balance: 0,
      address: "", state: "", state_code: "", gstin: ""
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Customer" maxWidth="max-w-md">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Company Name</label>
          <input
            type="text"
            value={newCustomer.company}
            onChange={(e) => setNewCustomer({ ...newCustomer, company: e.target.value })}
            placeholder="e.g. Pune Fresh Mart"
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Contact Person</label>
          <input
            type="text"
            value={newCustomer.name}
            onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
            placeholder="e.g. Ramesh Singh"
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Phone Number</label>
          <input
            type="text"
            value={newCustomer.phone}
            onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
            placeholder="e.g. 9876543210"
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">GSTIN</label>
          <input
            type="text"
            value={newCustomer.gstin}
            onChange={(e) => setNewCustomer({ ...newCustomer, gstin: e.target.value })}
            placeholder="e.g. 27ABCDE1234F1Z5"
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Address</label>
          <input
            type="text"
            value={newCustomer.address}
            onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
            placeholder="e.g. 123 Main St, Market Yard"
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">State</label>
          <input
            type="text"
            value={newCustomer.state}
            onChange={(e) => setNewCustomer({ ...newCustomer, state: e.target.value })}
            placeholder="e.g. Maharashtra"
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">State Code</label>
          <input
            type="text"
            value={newCustomer.state_code}
            onChange={(e) => setNewCustomer({ ...newCustomer, state_code: e.target.value })}
            placeholder="e.g. 27"
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white rounded-xl px-4 py-3 outline-none focus:ring-2 transition-all shadow-sm focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
          />
        </div>
      </div>
      <div className="pt-4 flex justify-end gap-3 border-t border-slate-100/80 mt-6">
        <button onClick={onClose} className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
          Cancel
        </button>
        <button
          onClick={handleSave}
          className="px-6 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5"
        >
          {initialData ? "Update Customer" : "Save Customer"}
        </button>
      </div>
    </Modal>
  );
}
