import React from 'react';
import { numberToWords } from "@/utils/numberToWords";

interface DispatchChallanLayoutProps {
  agentName: string;
  agentLocation: string;
  agentPhone: string;
  invoiceNo: string;
  date: string;
  vehicleNo: string;
  driverName: string;
  commodity: string;
  quantity: string | number;
  unit: string;
  freightCost: number;
  rate?: number;
  wasteKg?: number | "";
  bags?: number | "";
  brokerName?: string;
  vehicleOwner?: string;
  transportName?: string;
  driverMobile?: string;
  licenseNo?: string;
  extraCharges?: {name: string, amount: number}[];
  agentCommission?: number;
  singleCopy?: "ORIGINAL FOR BUYER" | "DUPLICATE FOR OFFICE" | "BOTH" | boolean;
}

export default function DispatchChallanLayout({
  agentName,
  agentLocation,
  agentPhone,
  invoiceNo,
  date,
  vehicleNo,
  driverName,
  commodity,
  quantity,
  unit,
  freightCost,
  rate = 0,
  wasteKg = 0,
  bags,
  brokerName,
  vehicleOwner,
  transportName,
  driverMobile,
  licenseNo,
  extraCharges = [],
  agentCommission = 0,
  singleCopy = "ORIGINAL FOR BUYER"
}: DispatchChallanLayoutProps) {
  const formattedDate = new Date(date).toLocaleDateString("en-GB", { day: '2-digit', month: '2-digit', year: 'numeric' });
  const formattedFreight = (Number(freightCost) || 0).toFixed(2);
  const subTotal = (Number(quantity) || 0) * rate;

  const numWasteKg = Number(wasteKg) || 0;
  let wasteQtyInUnit = numWasteKg;
  if (unit === 'Qtl' || unit === 'Quintal') {
    wasteQtyInUnit = numWasteKg / 100;
  } else if (unit === 'Tonn' || unit === 'Ton') {
    wasteQtyInUnit = numWasteKg / 1000;
  }
  const wasteAmount = numWasteKg > 0 && rate > 0 ? wasteQtyInUnit * rate : 0;

  const totalExtraCharges = extraCharges.reduce((acc, charge) => acc + (Number(charge.amount) || 0), 0);
  const grandTotal = subTotal + wasteAmount + totalExtraCharges + (Number(freightCost) || 0) + Number(agentCommission);
  const formattedGrandTotal = grandTotal.toFixed(2);

  const InvoiceCopy = ({ type }: { type: 'ORIGINAL FOR BUYER' | 'DUPLICATE FOR OFFICE' }) => (
    <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-3 border border-black w-[195mm] h-[132mm] relative text-black flex flex-col mx-auto leading-tight print:break-inside-avoid print:page-break-inside-avoid">
      <div className="flex items-center justify-between border-b border-black pb-1 mb-1.5 shrink-0">
        <div className="w-[60px] h-[60px] shrink-0 ml-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Images/dtc-logo.jpeg" alt="Logo" className="w-full h-full object-contain" />
        </div>

        <div className="flex-1 text-center">
          <h2 className="text-lg font-black uppercase tracking-wide leading-tight">DURVALAKSHMI TRADING COMPANY</h2>
          <p className="mt-0.5 text-[9px] font-semibold leading-tight">APMC Market Yard, Chatrapati Sambhajinagar, Lasur Station, Maharashtra-423702</p>
          <div className="flex justify-center gap-4 mt-0.5 text-[9px] font-bold">
            <span>GSTIN: XXXXXXXXXXXXXXX</span>
            <span>State: Maharashtra</span>
            <span>State Code: 27</span>
          </div>
          <div className="flex justify-center gap-4 text-[9px] font-bold">
            <span>Contact: 9921394183</span>
            <span>Email: durvalakshmitc2005@gmail.com</span>
          </div>
        </div>

        <div className="w-[60px] shrink-0 mr-2"></div>
      </div>
      
      <div className="flex border-b border-black pb-1 mb-1.5">
        <div className="w-1/3 border-r border-black pr-1.5">
          <h3 className="text-[10px] font-black uppercase mb-0.5">Bill To / Ship To:</h3>
          <p className="text-xs font-bold">{agentName}</p>
          <p className="text-[9px]">Address: {agentLocation || "[Masked Placeholder]"}</p>
          <p className="text-[9px]">Contact No: {agentPhone || "[Masked]"}</p>
          <div className="text-[9px] mt-0.5">
            <p>GSTIN: [Masked Placeholder]</p>
            <p>State: [Masked] Code: XX</p>
          </div>
        </div>
        <div className="w-1/3 border-r border-black px-1.5 text-[9px] grid grid-cols-[auto_1fr] gap-x-1.5 gap-y-0.5 content-start">
          <div className="font-bold">Invoice No:</div><div>{invoiceNo}</div>
          <div className="font-bold">Invoice Date:</div><div>{formattedDate}</div>
          <div className="font-bold whitespace-nowrap">Broker Name:</div><div>{brokerName || "-"}</div>
          <div className="font-bold whitespace-nowrap">Vehicle Owner:</div><div>{vehicleOwner || "-"}</div>
          <div className="font-bold whitespace-nowrap">Vehicle No:</div><div className="uppercase">{vehicleNo || "-"}</div>
        </div>
        <div className="w-1/3 pl-1.5 text-[9px] grid grid-cols-[auto_1fr] gap-x-1.5 gap-y-0.5 content-start">
          <div className="font-bold whitespace-nowrap">Transport Name:</div><div>{transportName || "-"}</div>
          <div className="font-bold whitespace-nowrap">Driver Name:</div><div>{driverName || "-"}</div>
          <div className="font-bold whitespace-nowrap">Driver Mobile:</div><div>{driverMobile || "-"}</div>
          <div className="font-bold whitespace-nowrap">License No:</div><div>{licenseNo || "-"}</div>
        </div>
      </div>
      
      {/* Main Item Table */}
      <div className="flex-1 flex flex-col border border-black text-[9px] mb-1.5 overflow-hidden">
        <div className="w-full text-left h-full flex flex-col">
          <div className="border-b border-black block shrink-0 bg-slate-100 font-bold">
            <div className="flex">
              <div className="p-1 border-r border-black text-center w-8">Sr.</div>
              <div className="p-1 border-r border-black flex-1 text-left">Description of Goods</div>
              <div className="p-1 border-r border-black text-center w-12">HSN</div>
              <div className="p-1 border-r border-black text-center w-12">GST</div>
              <div className="p-1 border-r border-black text-right w-10">Bags</div>
              <div className="p-1 border-r border-black text-right w-16">Qty</div>
              <div className="p-1 border-r border-black text-right w-16">Rate</div>
              <div className="p-1 text-right w-20">Amount</div>
            </div>
          </div>
          <div className="flex-1 block overflow-hidden relative">
            {/* Draw column borders to the bottom using absolute positioning */}
            <div className="absolute inset-0 flex pointer-events-none">
              <div className="w-8 border-r border-black h-full"></div>
              <div className="flex-1 border-r border-black h-full"></div>
              <div className="w-12 border-r border-black h-full"></div>
              <div className="w-12 border-r border-black h-full"></div>
              <div className="w-10 border-r border-black h-full"></div>
              <div className="w-16 border-r border-black h-full"></div>
              <div className="w-16 border-r border-black h-full"></div>
              <div className="w-20 h-full"></div>
            </div>

            <div className="relative z-10 h-full">
              <div className="flex border-b border-gray-300">
                <div className="p-1 text-center w-8">1</div>
                <div className="p-1 flex-1 font-bold">{commodity}</div>
                <div className="p-1 text-center w-12"></div>
                <div className="p-1 text-center w-12"></div>
                <div className="p-1 text-right w-10">{bags || ""}</div>
                <div className="p-1 text-right w-16 font-bold whitespace-nowrap">{quantity} {unit || 'Kg'}</div>
                <div className="p-1 text-right w-16">{rate > 0 ? rate.toFixed(2) : ""}</div>
                <div className="p-1 text-right w-20">{rate > 0 ? subTotal.toFixed(2) : ""}</div>
              </div>
              {wasteAmount > 0 && (
                <div className="flex border-b border-gray-300 text-slate-800">
                  <div className="p-1 text-center w-8">2</div>
                  <div className="p-1 flex-1 font-semibold italic">Waste / Sorting Loss ({commodity})</div>
                  <div className="p-1 text-center w-12"></div>
                  <div className="p-1 text-center w-12"></div>
                  <div className="p-1 text-right w-10">-</div>
                  <div className="p-1 text-right w-16 font-semibold whitespace-nowrap">{numWasteKg} Kg</div>
                  <div className="p-1 text-right w-16">{rate > 0 ? rate.toFixed(2) : ""}</div>
                  <div className="p-1 text-right w-20 font-semibold">{rate > 0 ? wasteAmount.toFixed(2) : ""}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex border-b border-black mb-1.5 shrink-0">
        <div className="w-2/3 border-r border-black pr-1.5 pb-1">
          <div className="text-[9px] mb-1.5">
            <span className="font-bold">Amount In Words: </span><br/>
            <span className="font-bold uppercase italic text-[8px]">INR {numberToWords(Math.round(grandTotal))}</span>
          </div>
          <div className="text-[8px] mb-1.5">
            <p className="font-bold underline mb-0.5">Our Bank Details:</p>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
              <div><span className="font-bold">A/c Name:</span> XXXXXXXXX</div>
              <div><span className="font-bold">Bank Name:</span> XXXXXXXXX</div>
              <div><span className="font-bold">A/c No:</span> XXXXXXXXX</div>
              <div><span className="font-bold">IFSC:</span> XXXXXXXXX</div>
            </div>
          </div>
          <div className="text-[8px]">
            <p className="font-bold underline mb-0.5">Declaration:</p>
            <p>We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.</p>
          </div>
        </div>
        <div className="w-1/3 pl-1.5 flex flex-col justify-between text-[10px] pb-1">
          <div>
            <div className="flex justify-between border-b border-black pb-0.5 mb-0.5">
              <span className="font-bold">Sub Total:</span>
              <span>₹ {subTotal.toFixed(2)}</span>
            </div>
            {wasteAmount > 0 && (
              <div className="flex justify-between border-b border-black pb-0.5 mb-0.5 text-slate-900">
                <span className="font-bold">Waste Cost ({numWasteKg} Kg):</span>
                <span className="font-semibold">₹ {wasteAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between border-b border-black pb-0.5 mb-0.5">
              <span className="font-bold">Freight (To Pay):</span>
              <span>₹ {formattedFreight}</span>
            </div>
            {extraCharges.map((charge, idx) => (
              <div key={idx} className="flex justify-between border-b border-black pb-0.5 mb-0.5">
                <span className="font-bold truncate max-w-[100px]">{charge.name || "Extra Charge"}:</span>
                <span>₹ {(Number(charge.amount) || 0).toFixed(2)}</span>
              </div>
            ))}
            {Number(agentCommission) > 0 && (
              <div className="flex justify-between border-b border-black pb-0.5 mb-0.5">
                <span className="font-bold">Commission:</span>
                <span>₹ {Number(agentCommission).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between border-b border-black pb-0.5 mb-0.5">
              <span className="font-bold">Tax / GST:</span>
              <span>₹ 0.00</span>
            </div>
          </div>
          <div className="flex justify-between font-black text-xs mt-1">
            <span>Grand Total:</span>
            <span>₹ {formattedGrandTotal}</span>
          </div>
        </div>
      </div>
      
      <div className="flex justify-between items-end mt-1 pt-4">
        <div className="text-[9px] font-black uppercase">{type}</div>
        <div className="text-right">
          <div className="text-[9px] font-bold mb-4">For, DURVALAKSHMI TRADING COMPANY</div>
          <div className="text-[9px] font-bold">Authorized Signatory</div>
        </div>
      </div>
    </div>
  );

  const isBoth = singleCopy === "BOTH" || singleCopy === false;
  const showOriginal = isBoth || singleCopy === "ORIGINAL FOR BUYER" || !singleCopy;
  const showDuplicate = isBoth || singleCopy === "DUPLICATE FOR OFFICE";

  return (
    <div className={`flex flex-col ${isBoth ? 'gap-6 print:gap-3' : 'gap-0'} items-center print:m-0`}>
      {showOriginal && (
        <InvoiceCopy type="ORIGINAL FOR BUYER" />
      )}
      {/* Separation Line */}
      {isBoth && (
        <div className="w-full flex items-center justify-center my-1 print:my-0 text-black font-bold text-[9px] print:hidden">
          <span className="px-2">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - ✂</span>
        </div>
      )}
      {showDuplicate && (
        <InvoiceCopy type="DUPLICATE FOR OFFICE" />
      )}
    </div>
  );
}
