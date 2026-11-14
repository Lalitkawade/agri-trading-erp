import { useState, useEffect } from "react";
import Modal from "../Modal";
import { useStore } from "@/store/StoreContext";
import DispatchChallanLayout from "../DispatchChallanLayout";

interface ViewDispatchesModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement: any;
}

export default function ViewDispatchesModal({ isOpen, onClose, requirement }: ViewDispatchesModalProps) {
  const { agents, agentDispatches, deleteAgentDispatch, commodities } = useStore();
  const [printDispatchId, setPrintDispatchId] = useState<string | null>(null);
  const [isWhatsAppMode, setIsWhatsAppMode] = useState<boolean>(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [copyMode, setCopyMode] = useState<"ORIGINAL FOR BUYER" | "BOTH">("ORIGINAL FOR BUYER");

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!document.getElementById("html-to-image-script")) {
        const script1 = document.createElement("script");
        script1.id = "html-to-image-script";
        script1.src = "https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.js";
        script1.async = true;
        document.body.appendChild(script1);
      }
      if (!document.getElementById("jspdf-script")) {
        const script2 = document.createElement("script");
        script2.id = "jspdf-script";
        script2.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
        script2.async = true;
        document.body.appendChild(script2);
      }
    }
  }, []);
  
  if (!requirement) return null;

  const agent = agents.find(a => a.id === requirement.agent_id);
  const agentName = agent?.name || "Unknown Agent";
  const dispatches = agentDispatches.filter(d => d.agent_requirement_id === requirement.id);
  const printDispatch = agentDispatches.find(d => d.id === printDispatchId);

  const totalDispatchedQty = dispatches.reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);
  const totalWasteKg = dispatches.reduce((sum, d) => sum + (Number(d.waste_kg) || 0), 0);
  const totalBilledAmount = dispatches.reduce((sum, d) => sum + (Number(d.total_amount) || 0), 0);
  const totalFreight = dispatches.reduce((sum, d) => sum + (Number(d.freight_cost) || 0), 0);
  const reqUnit = requirement?.unit || commodities?.find((c: any) => c.name === requirement?.commodity)?.unit || 'Kg';

  const handleDownloadPdf = async () => {
    if (!printDispatch) return;
    
    // @ts-ignore
    if (typeof window === "undefined" || !window.htmlToImage || !window.jspdf) {
      alert("PDF generator is loading. Please wait a moment.");
      return;
    }

    setIsGeneratingPdf(true);
    
    try {
      const element = document.getElementById("dispatches-challan-target");
      if (!element) throw new Error("Challan content not found");
      
      const invoiceNo = `DC-${printDispatch.id.slice(0, 4).toUpperCase()}`;
      
      // @ts-ignore
      const dataUrl = await window.htmlToImage.toJpeg(element, { 
        quality: 0.98, 
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        style: {
          overflow: 'visible',
          scrollbarWidth: 'none',
        }
      });

      // @ts-ignore
      const pdf = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (element.offsetHeight * pdfWidth) / element.offsetWidth;
      
      pdf.addImage(dataUrl, 'JPEG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`${invoiceNo}.pdf`);
    } catch (error: any) {
      console.error("Error generating PDF:", error);
      alert(`Failed to save PDF: ${error?.message || error}`);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDirectWhatsAppShare = async () => {
    if (!printDispatch) return;
    
    // @ts-ignore
    if (typeof window === "undefined" || !window.htmlToImage || !window.jspdf) {
      alert("PDF generator libraries are still loading. Please try again in a moment.");
      return;
    }

    setIsGeneratingPdf(true);
    
    try {
      const element = document.getElementById("dispatches-challan-target");
      if (!element) throw new Error("Bill content not found");
      
      const invoiceNo = `DC-${printDispatch.id.slice(0, 4).toUpperCase()}`;
      
      // Use html-to-image (which handles modern CSS like oklch natively)
      // @ts-ignore
      const dataUrl = await window.htmlToImage.toJpeg(element, { 
        quality: 0.98, 
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        style: {
          overflow: 'visible',
          scrollbarWidth: 'none',
        }
      });

      // @ts-ignore
      const pdf = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (element.offsetHeight * pdfWidth) / element.offsetWidth;
      
      pdf.addImage(dataUrl, 'JPEG', 0, 0, pdfWidth, pdfHeight);
      const pdfBlob = pdf.output('blob');
      const file = new File([pdfBlob], `${invoiceNo}.pdf`, { type: 'application/pdf' });
      const textMessage = `Hello ${agentName},\n\nPlease find the attached Dispatch Invoice (${invoiceNo}) for ${printDispatch.quantity} ${requirement?.unit || commodities?.find((c:any) => c.name === requirement?.commodity)?.unit || 'Kg'} of ${requirement?.commodity || ''}.`;

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Invoice ${invoiceNo}`,
          text: textMessage
        });
      } else {
        const url = URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${invoiceNo}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        alert("The PDF has been downloaded to your device. Opening WhatsApp now—please attach the downloaded PDF manually.");
        
        const phone = (agent?.phone || '').replace(/\D/g,'');
        window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(textMessage)}`, '_blank');
      }
    } catch (error: any) {
      console.error("Error generating PDF:", error);
      alert(`Failed to generate PDF. Details: ${error?.message || error}`);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={() => {
      setPrintDispatchId(null);
      setIsWhatsAppMode(false);
      onClose();
    }} title={printDispatchId ? (isWhatsAppMode ? "Share to WhatsApp (PDF Mode)" : "Print Dispatch Challan") : "Dispatch History"} maxWidth={printDispatchId ? "max-w-5xl" : "max-w-6xl"}>
      <div className="w-full print:p-0">
        {printDispatchId && printDispatch ? (
          <div className="flex flex-col bg-slate-100 min-h-[500px] -m-6 md:-m-8 rounded-b-xl overflow-hidden print:m-0 print:bg-white print:overflow-visible">
            {/* Print & PDF Controls */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 p-4 bg-white border-b border-slate-200 print:hidden shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button 
                  type="button"
                  onClick={() => {
                    setPrintDispatchId(null);
                    setIsWhatsAppMode(false);
                  }}
                  className="text-slate-600 hover:text-slate-900 font-bold text-xs flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                  Back to History
                </button>

                {/* Copy Mode Toggle */}
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCopyMode("ORIGINAL FOR BUYER")}
                    className={`px-3 py-1 rounded-md transition-all ${copyMode === "ORIGINAL FOR BUYER" ? "bg-white text-indigo-700 font-bold shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
                    title="Single copy challan (1 Page)"
                  >
                    Single Copy (1 Page)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCopyMode("BOTH")}
                    className={`px-3 py-1 rounded-md transition-all ${copyMode === "BOTH" ? "bg-white text-indigo-700 font-bold shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
                    title="Both Buyer & Office copies"
                  >
                    2 Copies
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button 
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isGeneratingPdf}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm text-xs"
                >
                  {isGeneratingPdf ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                      <span>Saving PDF...</span>
                    </>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                      <span>Save PDF</span>
                    </>
                  )}
                </button>

                <button 
                  type="button"
                  onClick={handleDirectWhatsAppShare}
                  disabled={isGeneratingPdf}
                  className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-400 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm text-xs"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                  <span>WhatsApp</span>
                </button>

                <button 
                  type="button"
                  onClick={() => window.print()}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm text-xs"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                  <span>Print Challan</span>
                </button>
              </div>
            </div>

            {/* Bill View */}
            <div className="flex-1 overflow-auto p-4 flex justify-center bg-slate-50 print:p-0 print:bg-white" id="bill-content">
              <div className="w-[210mm] max-w-full bg-white print:shadow-none shadow-sm flex flex-col gap-4 py-4 print:py-0 print:m-0" id="dispatches-challan-target" style={{ fontFamily: "sans-serif" }}>
                <DispatchChallanLayout
                  agentName={agentName}
                  agentLocation={agent?.location || ""}
                  agentPhone={agent?.phone || ""}
                  invoiceNo={`DC-${printDispatch.id.slice(0, 4).toUpperCase()}`}
                  date={printDispatch.date}
                  vehicleNo={printDispatch.vehicle_no || ""}
                  driverName={printDispatch.driver_name}
                  commodity={requirement?.commodity || ''}
                  quantity={printDispatch.quantity}
                  rate={printDispatch.rate}
                  unit={requirement?.unit || commodities?.find(c => c.name === requirement?.commodity)?.unit || 'Kg'}
                  wasteKg={printDispatch.waste_kg}
                  freightCost={printDispatch.freight_cost || 0}
                  bags={printDispatch.bags}
                  brokerName={printDispatch.broker_name}
                  vehicleOwner={printDispatch.vehicle_owner}
                  transportName={printDispatch.transport_name}
                  driverMobile={printDispatch.driver_mobile}
                  licenseNo={printDispatch.license_no}
                  extraCharges={printDispatch.extra_charges}
                  agentCommission={printDispatch.agent_commission}
                  singleCopy={copyMode}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Order & Dispatch Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Commodity</span>
                <div className="mt-1">
                  <span className="text-lg font-black text-slate-800 block truncate">{requirement.commodity}</span>
                  <span className="text-xs font-semibold text-slate-500">Target: {requirement.required_quantity} {reqUnit}</span>
                </div>
              </div>

              <div className="bg-blue-50/70 border border-blue-200/70 rounded-2xl p-4 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">Total Dispatched</span>
                <div className="mt-1">
                  <span className="text-lg font-black text-blue-800 block">
                    {totalDispatchedQty.toLocaleString()} <span className="text-xs font-bold text-blue-600">{reqUnit}</span>
                  </span>
                  <span className="text-xs font-medium text-blue-700/80">
                    {dispatches.length} {dispatches.length === 1 ? 'Dispatch' : 'Dispatches'} Recorded
                  </span>
                </div>
              </div>

              <div className="bg-amber-50/70 border border-amber-200/70 rounded-2xl p-4 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Total Waste Loss</span>
                <div className="mt-1">
                  <span className="text-lg font-black text-amber-900 block">
                    {totalWasteKg.toLocaleString()} <span className="text-xs font-bold text-amber-700">Kg</span>
                  </span>
                  <span className="text-xs font-medium text-amber-700/80">
                    Borne by Agent
                  </span>
                </div>
              </div>

              <div className="bg-emerald-50/70 border border-emerald-200/70 rounded-2xl p-4 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Total Billed</span>
                <div className="mt-1">
                  <span className="text-lg font-black text-emerald-900 block truncate">
                    ₹ {totalBilledAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-xs font-medium text-emerald-700/80">
                    Freight (To Pay): ₹ {totalFreight.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Table Container with proper horizontal overflow and spacing */}
            <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full min-w-[800px] text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Date</th>
                    <th className="px-4 py-3.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Vehicle No</th>
                    <th className="px-4 py-3.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Driver</th>
                    <th className="px-4 py-3.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider text-right">Dispatched Qty</th>
                    <th className="px-4 py-3.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider text-right">Waste (Kg)</th>
                    <th className="px-4 py-3.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider text-right">Billed Amount</th>
                    <th className="px-4 py-3.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider text-right">Freight</th>
                    <th className="px-4 py-3.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider text-center w-28">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {dispatches.map((dispatch) => (
                    <tr key={dispatch.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 font-bold text-slate-700 whitespace-nowrap">
                        {new Date(dispatch.date).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {dispatch.vehicle_no ? (
                          <span className="inline-flex items-center gap-1 font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded-md border border-slate-200">
                            {dispatch.vehicle_no}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-medium">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-700 font-medium">
                        {dispatch.driver_name || <span className="text-slate-400">-</span>}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <span className="font-extrabold text-blue-700 text-sm">{Number(dispatch.quantity).toLocaleString()}</span>
                        <span className="text-xs text-slate-400 font-bold ml-1">{reqUnit}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {dispatch.waste_kg ? (
                          <span className="inline-block font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 text-xs">
                            {dispatch.waste_kg} Kg
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">0 Kg</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <span className="font-black text-slate-900 text-[14px]">
                          ₹ {Number(dispatch.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap text-slate-600 font-bold text-xs">
                        ₹ {Number(dispatch.freight_cost || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPrintDispatchId(dispatch.id);
                              setIsWhatsAppMode(false);
                            }}
                            className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors border border-slate-200 hover:border-indigo-200 shadow-sm"
                            title="Print Challan"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPrintDispatchId(dispatch.id);
                              setIsWhatsAppMode(true);
                            }}
                            className="p-1.5 text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors border border-slate-200 hover:border-emerald-200 shadow-sm"
                            title="Share to WhatsApp"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (confirm(`Are you sure you want to delete this dispatch?`)) {
                                await deleteAgentDispatch(dispatch.id);
                                alert("Dispatch deleted successfully.");
                              }
                            }}
                            className="p-1.5 text-rose-500 hover:text-white hover:bg-rose-500 rounded-lg transition-colors border border-rose-200 hover:border-rose-500 shadow-sm"
                            title="Delete Dispatch"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {dispatches.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-slate-400 font-medium">
                        No dispatches recorded for this order yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      <style dangerouslySetInnerHTML={{__html: `
        #dispatches-challan-target,
        #dispatches-challan-target * {
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        #dispatches-challan-target::-webkit-scrollbar,
        #dispatches-challan-target *::-webkit-scrollbar {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }
        @media print {
          body * { visibility: hidden; }
          #bill-content, #bill-content * { visibility: visible; }
          #bill-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 0;
            display: flex;
            justify-content: center;
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
          .print\\:hidden { display: none !important; }
          .print\\:p-0 { padding: 0 !important; }
          .print\\:bg-white { background-color: white !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          @page { size: A4 portrait; margin: 8mm; }
        }
      `}} />
    </Modal>
  );
}
