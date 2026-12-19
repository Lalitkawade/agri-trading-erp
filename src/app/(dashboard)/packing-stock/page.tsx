"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Modal from "@/components/Modal";
import { supabase } from "@/utils/supabase/client";

interface PackingItem {
  id: string;
  name: string;
  unit: string;
  min_stock: number;
  created_at?: string;
}

interface PackingStockLog {
  id: string;
  item_id: string;
  date: string;
  type: "IN" | "OUT";
  quantity: number;
  rate: number;
  notes?: string | null;
  created_at?: string;
}

const DEFAULT_ITEMS: Array<{ name: string; unit: string; min_stock: number }> = [
  { name: "Bardana", unit: "Pcs", min_stock: 100 },
  { name: "Red Bag", unit: "Pcs", min_stock: 100 },
  { name: "Brown Bag", unit: "Pcs", min_stock: 100 },
  { name: "Tangus", unit: "Roll", min_stock: 10 },
];

const UNIT_OPTIONS = ["Pcs", "Roll", "Bundle", "Kg", "Nos", "Bag"];

const SETUP_SQL = `CREATE TABLE IF NOT EXISTS public.packing_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    unit TEXT NOT NULL DEFAULT 'Pcs',
    min_stock NUMERIC NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

CREATE TABLE IF NOT EXISTS public.packing_stock_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID REFERENCES public.packing_items(id) ON DELETE CASCADE NOT NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    type TEXT NOT NULL CHECK (type IN ('IN', 'OUT')),
    quantity NUMERIC NOT NULL CHECK (quantity > 0),
    rate NUMERIC NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

CREATE INDEX IF NOT EXISTS idx_packing_stock_logs_item_id ON public.packing_stock_logs(item_id);
CREATE INDEX IF NOT EXISTS idx_packing_stock_logs_date ON public.packing_stock_logs(date DESC);

ALTER TABLE public.packing_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packing_stock_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all operations for public on packing_items" ON public.packing_items;
CREATE POLICY "Allow all operations for public on packing_items" ON public.packing_items FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow all operations for public on packing_stock_logs" ON public.packing_stock_logs;
CREATE POLICY "Allow all operations for public on packing_stock_logs" ON public.packing_stock_logs FOR ALL USING (true);

INSERT INTO public.packing_items (name, unit, min_stock)
VALUES
    ('Bardana', 'Pcs', 100),
    ('Red Bag', 'Pcs', 100),
    ('Brown Bag', 'Pcs', 100),
    ('Tangus', 'Roll', 10)
ON CONFLICT (name) DO NOTHING;`;

function getItemMeta(name: string): { marathi: string; accent: string; badge: string } {
  const n = (name || "").toLowerCase();
  if (n.includes("bardana")) {
    return {
      marathi: "बारदाना",
      accent: "border-amber-200/90 bg-amber-50/40",
      badge: "bg-amber-100 text-amber-800 border-amber-200",
    };
  }
  if (n.includes("red")) {
    return {
      marathi: "रेड बॅग",
      accent: "border-rose-200/90 bg-rose-50/40",
      badge: "bg-rose-100 text-rose-800 border-rose-200",
    };
  }
  if (n.includes("brown") || n.includes("broun")) {
    return {
      marathi: "ब्राऊन बॅग",
      accent: "border-orange-200/90 bg-orange-50/40",
      badge: "bg-orange-100 text-orange-800 border-orange-200",
    };
  }
  if (n.includes("tangus")) {
    return {
      marathi: "तंगुस / सुतळी",
      accent: "border-indigo-200/90 bg-indigo-50/40",
      badge: "bg-indigo-100 text-indigo-800 border-indigo-200",
    };
  }
  return {
    marathi: "स्टॉक आयटम",
    accent: "border-slate-200 bg-slate-50/50",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    (error.message || "").toLowerCase().includes("does not exist") ||
    (error.message || "").toLowerCase().includes("could not find the table")
  );
}

function getTodayStr(): string {
  return new Date().toISOString().split("T")[0];
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "-";
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
  const d = new Date(isDateOnly ? `${dateStr}T00:00:00` : dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function PackingStockPage() {
  const [items, setItems] = useState<PackingItem[]>([]);
  const [logs, setLogs] = useState<PackingStockLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedSql, setCopiedSql] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterItemId, setFilterItemId] = useState("all");
  const [filterType, setFilterType] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [filterDate, setFilterDate] = useState("");

  // Stock Movement Modal
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [moveType, setMoveType] = useState<"IN" | "OUT">("IN");
  const [moveItemId, setMoveItemId] = useState("");
  const [moveDate, setMoveDate] = useState(getTodayStr());
  const [moveQty, setMoveQty] = useState("");
  const [moveRate, setMoveRate] = useState("");
  const [moveNotes, setMoveNotes] = useState("");
  const [isSavingMove, setIsSavingMove] = useState(false);

  // Add / Edit Item Modal
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PackingItem | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemUnit, setItemUnit] = useState("Pcs");
  const [itemMinStock, setItemMinStock] = useState("0");
  const [isSavingItem, setIsSavingItem] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [itemsRes, logsRes] = await Promise.all([
        supabase.from("packing_items").select("*").order("created_at", { ascending: true }),
        supabase
          .from("packing_stock_logs")
          .select("*")
          .order("date", { ascending: false })
          .order("created_at", { ascending: false }),
      ]);

      if (isMissingTableError(itemsRes.error) || isMissingTableError(logsRes.error)) {
        setNeedsSetup(true);
        setItems([]);
        setLogs([]);
        return;
      }

      if (itemsRes.error) throw new Error(itemsRes.error.message);
      if (logsRes.error) throw new Error(logsRes.error.message);

      setNeedsSetup(false);
      setItems((itemsRes.data || []) as PackingItem[]);
      setLogs((logsRes.data || []) as PackingStockLog[]);
    } catch (err) {
      console.error("Failed to load packing stock:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed to load packing stock data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchInitial() {
      try {
        const [itemsRes, logsRes] = await Promise.all([
          supabase.from("packing_items").select("*").order("created_at", { ascending: true }),
          supabase
            .from("packing_stock_logs")
            .select("*")
            .order("date", { ascending: false })
            .order("created_at", { ascending: false }),
        ]);

        if (!active) return;

        if (isMissingTableError(itemsRes.error) || isMissingTableError(logsRes.error)) {
          setNeedsSetup(true);
          setItems([]);
          setLogs([]);
          return;
        }

        if (itemsRes.error) throw new Error(itemsRes.error.message);
        if (logsRes.error) throw new Error(logsRes.error.message);

        setNeedsSetup(false);
        setItems((itemsRes.data || []) as PackingItem[]);
        setLogs((logsRes.data || []) as PackingStockLog[]);
      } catch (err) {
        if (!active) return;
        console.error("Failed to load packing stock:", err);
        setErrorMsg(err instanceof Error ? err.message : "Failed to load packing stock data.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchInitial();
    return () => {
      active = false;
    };
  }, []);

  // Derived per-item stats
  const itemStats = useMemo(() => {
    const map = new Map<
      string,
      { totalIn: number; totalOut: number; current: number; totalValue: number; lastDate: string }
    >();

    items.forEach((item) => {
      map.set(item.id, { totalIn: 0, totalOut: 0, current: 0, totalValue: 0, lastDate: "" });
    });

    logs.forEach((log) => {
      const stat = map.get(log.item_id);
      if (!stat) return;
      const qty = Number(log.quantity) || 0;
      const rate = Number(log.rate) || 0;
      if (log.type === "IN") {
        stat.totalIn += qty;
        stat.current += qty;
        stat.totalValue += qty * rate;
      } else {
        stat.totalOut += qty;
        stat.current -= qty;
      }
      if (!stat.lastDate || log.date > stat.lastDate) {
        stat.lastDate = log.date;
      }
    });

    return map;
  }, [items, logs]);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const summary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let lowStockCount = 0;

    items.forEach((item) => {
      const st = itemStats.get(item.id);
      if (!st) return;
      totalIn += st.totalIn;
      totalOut += st.totalOut;
      if (item.min_stock > 0 && st.current <= item.min_stock) {
        lowStockCount += 1;
      }
    });

    return {
      totalItems: items.length,
      totalIn,
      totalOut,
      lowStockCount,
    };
  }, [items, itemStats]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (filterItemId !== "all" && log.item_id !== filterItemId) return false;
      if (filterType !== "ALL" && log.type !== filterType) return false;
      if (filterDate && log.date !== filterDate) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const item = itemMap.get(log.item_id);
        const matchesName = (item?.name || "").toLowerCase().includes(q);
        const matchesNotes = (log.notes || "").toLowerCase().includes(q);
        if (!matchesName && !matchesNotes) return false;
      }
      return true;
    });
  }, [logs, filterItemId, filterType, filterDate, searchQuery, itemMap]);

  const filteredTotals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    filteredLogs.forEach((log) => {
      const qty = Number(log.quantity) || 0;
      if (log.type === "IN") totalIn += qty;
      else totalOut += qty;
    });
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [filteredLogs]);

  // Helpers to open modals
  const openMoveModal = (type: "IN" | "OUT", preselectedItemId?: string) => {
    setMoveType(type);
    setMoveItemId(preselectedItemId || items[0]?.id || "");
    setMoveDate(getTodayStr());
    setMoveQty("");
    setMoveRate("");
    setMoveNotes("");
    setIsMoveModalOpen(true);
  };

  const openAddItemModal = () => {
    setEditingItem(null);
    setItemName("");
    setItemUnit("Pcs");
    setItemMinStock("0");
    setIsItemModalOpen(true);
  };

  const openEditItemModal = (item: PackingItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemUnit(item.unit || "Pcs");
    setItemMinStock(String(item.min_stock ?? 0));
    setIsItemModalOpen(true);
  };

  // Actions
  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      alert("Could not copy automatically. Please copy from supabase/migrations/00014_packaging_stock.sql");
    }
  };

  const handleSeedDefaults = async () => {
    try {
      const { error } = await supabase
        .from("packing_items")
        .upsert(DEFAULT_ITEMS, { onConflict: "name", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      await loadData();
    } catch (err) {
      alert("Failed to add default items: " + (err instanceof Error ? err.message : "Unknown error"));
    }
  };

  const handleSaveMove = async (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = Number(moveQty);
    if (!moveItemId) {
      alert("Please select an item.");
      return;
    }
    if (!qtyNum || qtyNum <= 0) {
      alert("Please enter a valid quantity greater than 0.");
      return;
    }

    const currentStock = itemStats.get(moveItemId)?.current || 0;
    if (moveType === "OUT" && currentStock <= 0) {
      const item = itemMap.get(moveItemId);
      alert(`${item?.name || "This item"} has no stock available (0 ${item?.unit || ""}). Please add stock first.`);
      return;
    }
    if (moveType === "OUT" && qtyNum > currentStock) {
      const item = itemMap.get(moveItemId);
      const ok = confirm(
        `Available stock for ${item?.name || "this item"} is ${currentStock} ${item?.unit || ""}.\n\nUsing ${qtyNum} will make the stock negative (${currentStock - qtyNum}). Do you still want to record it?`
      );
      if (!ok) return;
    }

    setIsSavingMove(true);
    try {
      const { data, error } = await supabase
        .from("packing_stock_logs")
        .insert([
          {
            item_id: moveItemId,
            date: moveDate || getTodayStr(),
            type: moveType,
            quantity: qtyNum,
            rate: moveType === "IN" ? Number(moveRate) || 0 : 0,
            notes: moveNotes.trim() || null,
          },
        ])
        .select()
        .single();

      if (error) throw new Error(error.message);
      if (data) {
        setLogs((prev) =>
          [data as PackingStockLog, ...prev].sort((a, b) => b.date.localeCompare(a.date))
        );
      }
      setIsMoveModalOpen(false);
    } catch (err) {
      alert("Failed to record stock entry: " + (err instanceof Error ? err.message : "Unknown error"));
    } finally {
      setIsSavingMove(false);
    }
  };

  const handleDeleteLog = async (log: PackingStockLog) => {
    const item = itemMap.get(log.item_id);
    if (
      !confirm(
        `Delete this ${log.type === "IN" ? "Stock Added" : "Used Qty"} entry of ${log.quantity} ${item?.unit || ""} (${item?.name || "Item"})?`
      )
    ) {
      return;
    }

    const { error } = await supabase.from("packing_stock_logs").delete().eq("id", log.id);
    if (error) {
      alert("Failed to delete entry: " + error.message);
      return;
    }
    setLogs((prev) => prev.filter((l) => l.id !== log.id));
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = itemName.trim();
    if (!trimmed) {
      alert("Item name is required.");
      return;
    }

    setIsSavingItem(true);
    try {
      if (editingItem) {
        const { data, error } = await supabase
          .from("packing_items")
          .update({
            name: trimmed,
            unit: itemUnit || "Pcs",
            min_stock: Math.max(0, Number(itemMinStock) || 0),
          })
          .eq("id", editingItem.id)
          .select()
          .single();

        if (error) throw new Error(error.message);
        if (data) {
          setItems((prev) => prev.map((i) => (i.id === editingItem.id ? (data as PackingItem) : i)));
        }
      } else {
        const { data, error } = await supabase
          .from("packing_items")
          .insert([
            {
              name: trimmed,
              unit: itemUnit || "Pcs",
              min_stock: Math.max(0, Number(itemMinStock) || 0),
            },
          ])
          .select()
          .single();

        if (error) throw new Error(error.message);
        if (data) {
          setItems((prev) => [...prev, data as PackingItem]);
        }
      }
      setIsItemModalOpen(false);
    } catch (err) {
      alert("Failed to save item: " + (err instanceof Error ? err.message : "Unknown error"));
    } finally {
      setIsSavingItem(false);
    }
  };

  const handleDeleteItem = async (item: PackingItem) => {
    const logCount = logs.filter((l) => l.item_id === item.id).length;
    if (
      !confirm(
        `Delete "${item.name}"?${logCount > 0 ? ` This will also delete its ${logCount} stock history entries.` : ""}`
      )
    ) {
      return;
    }

    const { error } = await supabase.from("packing_items").delete().eq("id", item.id);
    if (error) {
      alert("Failed to delete item: " + error.message);
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    setLogs((prev) => prev.filter((l) => l.item_id !== item.id));
  };

  const selectedMoveItem = itemMap.get(moveItemId);
  const selectedMoveCurrent = moveItemId ? itemStats.get(moveItemId)?.current || 0 : 0;
  const parsedMoveQty = Number(moveQty) || 0;
  const previewStock =
    moveType === "IN" ? selectedMoveCurrent + parsedMoveQty : selectedMoveCurrent - parsedMoveQty;

  return (
    <div className="w-full space-y-5 pb-12 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E7EAF0] pb-4 min-h-[58px]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[26px] font-black text-slate-900 tracking-tight">
              Packing Stock
            </h1>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
              स्टॉक मेन्टेन करणे
            </span>
          </div>
          <p className="text-[13px] text-slate-500 font-medium mt-0.5">
            Track Bardana, Red Bag, Brown Bag, Tangus &amp; other yard packing materials (stock in &amp; used qty).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={openAddItemModal}
            disabled={needsSetup}
            className="flex-1 sm:flex-none bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-300 text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5"
          >
            + Add Item
          </button>
          <button
            type="button"
            onClick={() => openMoveModal("IN")}
            disabled={needsSetup || items.length === 0}
            className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5"
          >
            + Add Stock
          </button>
          <button
            type="button"
            onClick={() => openMoveModal("OUT")}
            disabled={needsSetup || items.length === 0}
            className="flex-1 sm:flex-none bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5"
          >
            − Use Qty
          </button>
        </div>
      </div>

      {/* Supabase Setup Notice if Migration Not Yet Run */}
      {needsSetup && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-amber-900">
                One-Time Database Setup Required
              </h2>
              <p className="text-xs text-amber-800 mt-0.5">
                Please run <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">supabase/migrations/00014_packaging_stock.sql</code> in your Supabase SQL Editor to create the tables and add default items (Bardana, Red Bag, Brown Bag, Tangus).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopySql}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
              >
                {copiedSql ? "Copied SQL!" : "Copy SQL"}
              </button>
              <button
                type="button"
                onClick={loadData}
                className="px-3.5 py-2 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-xl transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
          <pre className="bg-slate-900 text-slate-100 text-[11px] rounded-xl p-3.5 overflow-x-auto max-h-56 font-mono">
            {SETUP_SQL}
          </pre>
        </div>
      )}

      {/* Generic Error Banner */}
      {errorMsg && !needsSetup && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs text-rose-800">
          <span className="font-semibold">{errorMsg}</span>
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1.5 bg-white border border-rose-200 hover:bg-rose-100 rounded-lg font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading packing stock...</p>
        </div>
      )}

      {!loading && !needsSetup && (
        <>
          {/* 4-KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Tracked Items
              </span>
              <span className="text-[20px] font-black text-slate-900 mt-1 block">
                {summary.totalItems} Items
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                Packing &amp; store inventory
              </span>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs">
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block">
                Total Stock Added (IN)
              </span>
              <span className="text-[20px] font-black text-emerald-600 mt-1 block">
                {summary.totalIn.toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] font-semibold text-emerald-600/70">
                Cumulative quantity added
              </span>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs">
              <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">
                Total Used Qty (OUT)
              </span>
              <span className="text-[20px] font-black text-amber-600 mt-1 block">
                {summary.totalOut.toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] font-semibold text-amber-600/70">
                Cumulative quantity used
              </span>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs">
              <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider block">
                Low Stock Alerts
              </span>
              <span
                className={`text-[20px] font-black mt-1 block ${
                  summary.lowStockCount > 0 ? "text-rose-600" : "text-slate-900"
                }`}
              >
                {summary.lowStockCount} {summary.lowStockCount === 1 ? "Item" : "Items"}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                At or below min alert qty
              </span>
            </div>
          </div>

          {/* Empty Items State */}
          {items.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <h3 className="text-base font-extrabold text-slate-800">No Stock Items Yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click below to add the default items (Bardana, Red Bag, Brown Bag, Tangus) or create your own item.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleSeedDefaults}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs"
                >
                  Add Default Items (Bardana, Red Bag, Brown Bag, Tangus)
                </button>
                <button
                  type="button"
                  onClick={openAddItemModal}
                  className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl"
                >
                  + Add Custom Item
                </button>
              </div>
            </div>
          ) : (
            /* Live Item Stock Cards */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {items.map((item) => {
                const st = itemStats.get(item.id) || {
                  totalIn: 0,
                  totalOut: 0,
                  current: 0,
                  totalValue: 0,
                  lastDate: "",
                };
                const meta = getItemMeta(item.name);
                const isLow = item.min_stock > 0 && st.current <= item.min_stock;
                const isNegative = st.current < 0;

                return (
                  <div
                    key={item.id}
                    className={`bg-white border rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3 transition-all hover:shadow-md ${
                      isNegative
                        ? "border-rose-300 ring-1 ring-rose-100"
                        : isLow
                        ? "border-amber-300 ring-1 ring-amber-100"
                        : "border-slate-200/90"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-base font-black text-slate-900 truncate">
                            {item.name}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${meta.badge}`}
                          >
                            {meta.marathi}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                          Unit: {item.unit} • Min Alert: {Number(item.min_stock || 0)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditItemModal(item)}
                          title="Edit Item"
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item)}
                          title="Delete Item"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                        </button>
                      </div>
                    </div>

                    <div className={`rounded-xl border p-3 ${meta.accent}`}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Available Stock
                        </span>
                        {(isLow || isNegative) && (
                          <span
                            className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded uppercase ${
                              isNegative
                                ? "bg-rose-600 text-white"
                                : "bg-amber-500 text-white"
                            }`}
                          >
                            {isNegative ? "Negative" : "Low Stock"}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-2xl font-black mt-0.5 ${
                          isNegative
                            ? "text-rose-700"
                            : isLow
                            ? "text-amber-700"
                            : "text-slate-900"
                        }`}
                      >
                        {st.current.toLocaleString("en-IN")}{" "}
                        <span className="text-xs font-bold text-slate-500">{item.unit}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-black/5 text-[11px]">
                        <div>
                          <span className="text-slate-500 font-medium block">Added (IN)</span>
                          <span className="font-extrabold text-emerald-700">
                            +{st.totalIn.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">Used (OUT)</span>
                          <span className="font-extrabold text-amber-700">
                            −{st.totalOut.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openMoveModal("IN", item.id)}
                        className="py-2 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-emerald-600 rounded-xl text-xs font-bold transition-all"
                      >
                        + Add Stock
                      </button>
                      <button
                        type="button"
                        onClick={() => openMoveModal("OUT", item.id)}
                        disabled={st.current <= 0}
                        title={st.current <= 0 ? "Out of stock" : "Record used quantity"}
                        className="py-2 bg-amber-50 hover:bg-amber-600 text-amber-800 hover:text-white border border-amber-200 hover:border-amber-600 rounded-xl text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-amber-50 disabled:hover:text-amber-800 disabled:hover:border-amber-200"
                      >
                        − Use Qty
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Stock History & Usage Log */}
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Stock In / Used History
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  Complete log of stock additions and daily usage ({filteredLogs.length} entries)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Search item or note..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-emerald-500 text-slate-800 placeholder:text-slate-400"
                />
                <select
                  value={filterItemId}
                  onChange={(e) => setFilterItemId(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-emerald-500 text-slate-700"
                >
                  <option value="all">All Items</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
                  {(["ALL", "IN", "OUT"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setFilterType(t)}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        filterType === t
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {t === "ALL" ? "All" : t === "IN" ? "Added" : "Used"}
                    </button>
                  ))}
                </div>
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-emerald-500 text-slate-700"
                />
                {(searchQuery || filterItemId !== "all" || filterType !== "ALL" || filterDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setFilterItemId("all");
                      setFilterType("ALL");
                      setFilterDate("");
                    }}
                    className="px-2.5 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#F8FAFC] border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider">Date</th>
                    <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider">Item</th>
                    <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider">Type</th>
                    <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-right">Quantity</th>
                    <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-right">Rate (₹)</th>
                    <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider">Notes / Purpose</th>
                    <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((log) => {
                    const item = itemMap.get(log.item_id);
                    const isIn = log.type === "IN";
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-700 whitespace-nowrap">
                          {formatDate(log.date)}
                        </td>
                        <td className="px-4 py-3 font-extrabold text-slate-900 whitespace-nowrap">
                          {item?.name || "Deleted Item"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border ${
                              isIn
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                            }`}
                          >
                            {isIn ? "+ Stock Added" : "− Used Qty"}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-black whitespace-nowrap ${
                            isIn ? "text-emerald-700" : "text-amber-700"
                          }`}
                        >
                          {isIn ? "+" : "−"}
                          {Number(log.quantity).toLocaleString("en-IN")}{" "}
                          <span className="text-[10px] font-bold text-slate-400">
                            {item?.unit || ""}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                          {isIn && Number(log.rate) > 0
                            ? `₹ ${Number(log.rate).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : "-"}
                        </td>
                        <td className="px-4 py-3 text-slate-600 max-w-xs">
                          {log.notes || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleDeleteLog(log)}
                            className="p-1.5 text-rose-500 hover:text-white hover:bg-rose-500 rounded-lg transition-colors border border-rose-200 hover:border-rose-500"
                            title="Delete Entry"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredLogs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400 font-medium">
                        No stock entries found. Use &ldquo;+ Add Stock&rdquo; or &ldquo;− Use Qty&rdquo; to start tracking.
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredLogs.length > 0 && (
                  <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-xs font-bold">
                    <tr>
                      <td colSpan={7} className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-5">
                          <span className="text-emerald-700">
                            Added (IN): +{filteredTotals.totalIn.toLocaleString("en-IN")}
                          </span>
                          <span className="text-amber-700">
                            Used (OUT): −{filteredTotals.totalOut.toLocaleString("en-IN")}
                          </span>
                          <span className="text-slate-900">
                            Net Change: {filteredTotals.net >= 0 ? "+" : ""}
                            {filteredTotals.net.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </>
      )}

      {/* Stock IN / OUT Modal */}
      <Modal
        isOpen={isMoveModalOpen}
        onClose={() => setIsMoveModalOpen(false)}
        title={moveType === "IN" ? "Add Stock (IN)" : "Record Used Quantity (OUT)"}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveMove} className="space-y-4">
          {/* Type Switch */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMoveType("IN")}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                moveType === "IN"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              + Stock Added (IN)
            </button>
            <button
              type="button"
              onClick={() => setMoveType("OUT")}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                moveType === "OUT"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              − Used Qty (OUT)
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Select Item <span className="text-rose-500">*</span>
            </label>
            <select
              value={moveItemId}
              onChange={(e) => setMoveItemId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-sm font-semibold text-slate-900 outline-none"
              required
            >
              <option value="">Choose item...</option>
              {items.map((item) => {
                const avail = itemStats.get(item.id)?.current || 0;
                const isDisabled = moveType === "OUT" && avail <= 0;
                return (
                  <option key={item.id} value={item.id} disabled={isDisabled}>
                    {item.name} ({isDisabled ? "Out of stock" : `Available: ${avail.toLocaleString("en-IN")} ${item.unit}`})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={moveDate}
                onChange={(e) => setMoveDate(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-sm font-semibold text-slate-900 outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Qty ({selectedMoveItem?.unit || "Pcs"}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                disabled={moveType === "OUT" && selectedMoveCurrent <= 0}
                value={moveQty}
                onChange={(e) => setMoveQty(e.target.value)}
                placeholder={moveType === "OUT" && selectedMoveCurrent <= 0 ? "Out of stock" : "e.g. 50"}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-sm font-bold text-slate-900 outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                required
              />
            </div>
          </div>

          {moveType === "IN" && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Rate per {selectedMoveItem?.unit || "Unit"} (₹ Optional)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={moveRate}
                onChange={(e) => setMoveRate(e.target.value)}
                placeholder="e.g. 12.50"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-sm font-semibold text-slate-900 outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Notes / Purpose (Optional)
            </label>
            <input
              type="text"
              value={moveNotes}
              onChange={(e) => setMoveNotes(e.target.value)}
              placeholder={
                moveType === "IN"
                  ? "e.g. Purchased from supplier / opening stock"
                  : "e.g. Used for Onion dispatch / Vehicle MH12..."
              }
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-sm font-medium text-slate-900 outline-none"
            />
          </div>

          {/* Live Stock Preview */}
          {selectedMoveItem && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-500 font-medium block">Current Stock</span>
                <span className="font-extrabold text-slate-800">
                  {selectedMoveCurrent.toLocaleString("en-IN")} {selectedMoveItem.unit}
                </span>
              </div>
              <span className="text-slate-400 font-black">→</span>
              <div className="text-right">
                <span className="text-slate-500 font-medium block">After Save</span>
                <span
                  className={`font-black ${
                    previewStock < 0
                      ? "text-rose-600"
                      : moveType === "IN"
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }`}
                >
                  {previewStock.toLocaleString("en-IN")} {selectedMoveItem.unit}
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsMoveModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingMove}
              className={`px-5 py-2 text-xs font-bold text-white rounded-xl shadow-xs disabled:opacity-50 ${
                moveType === "IN"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-amber-600 hover:bg-amber-700"
              }`}
            >
              {isSavingMove
                ? "Saving..."
                : moveType === "IN"
                ? "Save Stock Added"
                : "Save Used Qty"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Item Modal */}
      <Modal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title={editingItem ? "Edit Stock Item" : "Add Stock Item"}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          {!editingItem && (
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Quick Select
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_ITEMS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setItemName(preset.name);
                      setItemUnit(preset.unit);
                      setItemMinStock(String(preset.min_stock));
                    }}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-200 rounded-lg transition-colors"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Item Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. Bardana, Red Bag, Brown Bag, Tangus"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-sm font-semibold text-slate-900 outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Unit
              </label>
              <select
                value={itemUnit}
                onChange={(e) => setItemUnit(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-sm font-semibold text-slate-900 outline-none"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Low Stock Alert At
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={itemMinStock}
                onChange={(e) => setItemMinStock(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-sm font-semibold text-slate-900 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsItemModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingItem}
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs disabled:opacity-50"
            >
              {isSavingItem ? "Saving..." : editingItem ? "Save Changes" : "Add Item"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
