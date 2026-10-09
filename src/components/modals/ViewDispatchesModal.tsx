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

  const handleDirectWhatsAppShare = async () => {
    if (!printDispatch) return;
    
    // @ts-ignore
    if (typeof window === "undefined" || !window.htmlToImage || !window.jspdf) {
      alert("PDF generator libraries are still loading. Please try again in a moment.");
      return;
    }

    setIsGeneratingPdf(true);
    
    try {
      const element = document.getElementById("bill-content");
      if (!element) throw new Error("Bill content not found");
      
      const invoiceNo = `DC-${printDispatch.id.slice(0, 4).toUpperCase()}`;
      
      // Use html-to-image (which handles modern CSS like oklch natively)
      // @ts-ignore
      const dataUrl = await window.htmlToImage.toJpeg(element, { 
        quality: 0.98, 
        backgroundColor: '#ffffff',
        pixelRatio: 2
      });

      // @ts-ignore
      const pdf = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (element.offsetHeight * pdfWidth) / element.offsetWidth;
      
      pdf.addImage(dataUrl, 'JPEG', 0, 0, pdfWidth, pdfHeight);
      const pdfBlob = pdf.output('blob');
      const file = new File([pdfBlob], `${invoiceNo}.pdf`, { type: 'application/pdf' });
      const textMessage = `Hello ${agentName},\n\nPlease find the attached Dispatch Invoice (${invoiceNo}) for ${printDispatch.quantity} ${requirement?.unit || commodities?.find((c:any) => c.name === requirement?.commodity)?.unit || 'Qtl'} of ${requirement?.commodity || ''}.`;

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
    }} title={printDispatchId ? (isWhatsAppMode ? "Share to WhatsApp (PDF Mode)" : "Print Dispatch Challan") : "Dispatch History"} maxWidth={printDispatchId ? "max-w-5xl" : "max-w-4xl"}>
      <div className="p-6 print:p-0">
        {printDispatchId && printDispatch ? (
          <div className="flex flex-col bg-slate-100 min-h-[500px] -m-6 rounded-b-xl overflow-hidden print:m-0 print:bg-white print:overflow-visible">
            {/* Print Controls */}
            <div className="flex justify-between items-center p-4 bg-white border-b border-slate-200 print:hidden shrink-0">
              <button 
                onClick={() => {
                  setPrintDispatchId(null);
                  setIsWhatsAppMode(false);
                }}
                className="text-slate-600 hover:text-slate-900 font-medium flex items-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                Back to History
              </button>
              <div className="flex gap-3 items-center">
                <button 
                  onClick={() => window.print()}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-5 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                  {isWhatsAppMode ? "Standard Print" : "Print Challan"}
                </button>
                {isWhatsAppMode && (
                  <button 
                    onClick={handleDirectWhatsAppShare}
                    disabled={isGeneratingPdf}
                    className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-400 text-white font-bold py-2 px-5 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
                  >
                    {isGeneratingPdf ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        Generating PDF...
                      </span>
                    ) : (
                      <>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                        Share PDF Directly
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Bill View */}
            <div className="flex-1 overflow-auto p-4 flex justify-center bg-slate-50 print:p-0 print:bg-white" id="bill-content">
              <div className="w-[210mm] min-h-[297mm] bg-white print:shadow-none shadow-sm flex flex-col gap-6 pt-4" style={{ fontFamily: "sans-serif" }}>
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
                  unit={requirement?.unit || commodities?.find(c => c.name === requirement?.commodity)?.unit || 'Qtl'}
                  freightCost={printDispatch.freight_cost || 0}
                  bags={printDispatch.bags}
                  brokerName={printDispatch.broker_name}
                  vehicleOwner={printDispatch.vehicle_owner}
                  transportName={printDispatch.transport_name}
                  driverMobile={printDispatch.driver_mobile}
                  licenseNo={printDispatch.license_no}
                  extraCharges={printDispatch.extra_charges}
                  agentCommission={printDispatch.agent_commission}
                  singleCopy={isWhatsAppMode ? "ORIGINAL FOR BUYER" : undefined}
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <p className="text-sm text-slate-700 font-semibold mb-1">Order Summary</p>
              <div className="flex justify-between items-center text-xs text-slate-600">
                <span>Item: <strong>{requirement.commodity}</strong></span>
                <span>Total Dispatched: <strong className="text-blue-600">
                  {dispatches.reduce((sum, d) => sum + d.quantity, 0)} {requirement.unit || commodities?.find(c => c.name === requirement.commodity)?.unit || 'Qtl'}
                </strong></span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase">Date</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase">Vehicle No</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase">Driver</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase text-right">Qty</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase text-right">Freight</th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase text-center w-20">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dispatches.map((dispatch) => (
                    <tr key={dispatch.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm text-slate-700">{new Date(dispatch.date).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-slate-900 uppercase">{dispatch.vehicle_no || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-700">{dispatch.driver_name || '-'}</td>
                      <td className="px-4 py-3 text-sm font-bold text-slate-900 text-right">{dispatch.quantity}</td>
                      <td className="px-4 py-3 text-sm text-slate-700 text-right">₹ {dispatch.freight_cost.toLocaleString()}</td>
                      <td className="px-4 py-3 text-center flex justify-center items-center gap-2">
                        <button
                          onClick={() => {
                            setPrintDispatchId(dispatch.id);
                            setIsWhatsAppMode(false);
                          }}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors tooltip"
                          title="Print Challan"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                        </button>
                        <button
                          onClick={() => {
                            setPrintDispatchId(dispatch.id);
                            setIsWhatsAppMode(true);
                          }}
                          className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors tooltip"
                          title="Share to WhatsApp"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                        </button>
                        <button
                          onClick={async () => {
                            if (confirm(`Are you sure you want to delete this dispatch?`)) {
                              await deleteAgentDispatch(dispatch.id);
                              alert("Dispatch deleted successfully.");
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors tooltip"
                          title="Delete Dispatch"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {dispatches.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500 text-sm">
                        No dispatches recorded for this order yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          #bill-content, #bill-content * { visibility: visible; }
          #bill-content { position: absolute; left: 0; top: 0; width: 100%; height: 100%; margin: 0; padding: 0; display: flex; justify-content: center; }
          .print\\:hidden { display: none !important; }
          .print\\:p-0 { padding: 0 !important; }
          .print\\:bg-white { background-color: white !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          @page { size: A4; margin: 0; }
        }
      `}} />
    </Modal>
  );
}
