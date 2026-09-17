import React from "react";
import { numberToWords } from "@/utils/numberToWords";

export interface InvoiceData {
  invoiceNo: string;
  date: string;
  customer: {
    name: string;
    phone: string;
    address?: string;
    gstin?: string;
    state?: string;
    stateCode?: string;
  };
  items: Array<{
    sr: number;
    description: string;
    hsn: string;
    gstRate: string;
    bags: string;
    qty: number;
    unit: string;
    rate: number;
    amount: number;
  }>;
  transport?: {
    brokerName?: string;
    vehicleOwner?: string;
    vehicleNo?: string;
    engineNo?: string;
    transportName?: string;
    driverName?: string;
    driverMobile?: string;
    licenseNo?: string;
    biltyNo?: string;
  };
  totals: {
    totalBags: number;
    totalQty: number;
    basicAmount: number;
    freight: number;
    extraCharges: number;
    grandTotal: number;
    advanceReceived?: number;
    pendingAmount?: number;
  };
}

const InvoiceCopy = ({ data, copyLabel }: { data: InvoiceData, copyLabel: string }) => {
  const { customer, items, transport, totals } = data;

  return (
    <div className="border border-black flex flex-col h-[125mm] w-[180mm] overflow-hidden bg-white relative mx-auto">
      <div className="absolute top-1 right-2 text-[9px] font-bold border border-black px-1 rounded uppercase">
        {copyLabel}
      </div>

      {/* Company Header */}
      <div className="flex items-center justify-between p-1 border-b border-black shrink-0">
        <div className="w-[72px] h-[72px] shrink-0 ml-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Images/dtc-logo.jpeg" alt="Logo" className="w-full h-full object-contain" />
        </div>

        <div className="flex-1 text-center">
          <h1 className="text-base font-bold uppercase tracking-wide leading-tight">DURVALAKSHMI TRADING COMPANY</h1>
          <p className="mt-0.5 text-[9px] leading-tight">APMC Market Yard, Chatrapati Sambhajinagar, Lasur Station, Maharashtra-423702</p>
          <div className="flex justify-center gap-4 mt-0.5 text-[9px]">
            <span><strong>GSTIN:</strong> XXXXXXXXXXXXXXX</span>
            <span><strong>State:</strong> Maharashtra</span>
            <span><strong>State Code:</strong> 27</span>
          </div>
          <div className="flex justify-center gap-4 text-[9px]">
            <span><strong>Contact:</strong> 9921394183</span>
            <span><strong>Email:</strong> durvalakshmitc2005@gmail.com
            </span>
          </div>
        </div>

        <div className="w-[72px] shrink-0 mr-4"></div>
      </div>

      {/* Invoice Info Section */}
      <div className="grid grid-cols-[1.4fr_1fr_1fr] border-b border-black shrink-0 text-[9px]">
        {/* Col 1: Bill To */}
        <div className="p-1.5 border-r border-black flex flex-col gap-0.5">
          <span className="font-bold underline mb-0.5">Bill To / Ship To:</span>
          <div className="font-bold text-[10px] leading-tight">{customer.name}</div>
          <div className="leading-tight">{customer.address || "Address: [Masked Placeholder]"}</div>
          <div className="leading-tight">Contact No: {customer.phone || "[Masked]"}</div>
          <div className="mt-0.5 leading-tight">
            <strong>GSTIN:</strong> {customer.gstin || "[Masked Placeholder]"} <br />
            <strong>State:</strong> {customer.state || "[Masked]"} | <strong>Code:</strong> {customer.stateCode || "XX"}
          </div>
        </div>

        {/* Col 2: Invoice & Transport Details 1 */}
        <div className="p-1 border-r border-black flex flex-col gap-[1px]">
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>Invoice No:</strong> <span className="truncate">{data.invoiceNo}</span></div>
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>Invoice Date:</strong> <span>{new Date(data.date).toLocaleDateString('en-GB')}</span></div>
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>Broker Name:</strong> <span className="truncate">{transport?.brokerName || " "}</span></div>
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>Vehicle Owner:</strong> <span className="truncate">{transport?.vehicleOwner || " "}</span></div>
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>Vehicle No:</strong> <span className="truncate">{transport?.vehicleNo || " "}</span></div>
        </div>

        {/* Col 3: Invoice & Transport Details 2 */}
        <div className="p-1 flex flex-col gap-[1px]">
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>Transport Name:</strong> <span className="truncate">{transport?.transportName || " "}</span></div>
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>Driver Name:</strong> <span className="truncate">{transport?.driverName || " "}</span></div>
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>Driver Mobile:</strong> <span className="truncate">{transport?.driverMobile || " "}</span></div>
          <div className="flex justify-between gap-1 whitespace-nowrap"><strong>License No:</strong> <span className="truncate">{transport?.licenseNo || " "}</span></div>
        </div>
      </div>

      {/* Main Item Table */}
      <div className="flex-1 flex flex-col border-b border-black text-[9px] overflow-hidden">
        <div className="w-full text-left border-collapse h-full flex flex-col">
          <div className="border-b border-black block shrink-0 bg-gray-50/50 font-bold">
            <div className="flex">
              <div className="p-1 border-r border-black text-center w-8">Sr.</div>
              <div className="p-1 border-r border-black flex-1">Description of Goods</div>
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
              {items.map((item, idx) => (
                <div key={idx} className="flex border-b border-gray-300">
                  <div className="p-1 text-center w-8">{item.sr}</div>
                  <div className="p-1 flex-1 font-semibold">{item.description}</div>
                  <div className="p-1 text-center w-12">{item.hsn || " "}</div>
                  <div className="p-1 text-center w-12">{item.gstRate || " "}</div>
                  <div className="p-1 text-right w-10">{item.bags || " "}</div>
                  <div className="p-1 text-right w-16 whitespace-nowrap">
                    {item.qty.toLocaleString()} {item.unit}
                  </div>
                  <div className="p-1 text-right w-16">{item.rate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                  <div className="p-1 text-right w-20 font-bold">{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="border-t border-black font-bold block shrink-0">
            <div className="flex">
              <div className="p-1 border-r border-black text-right flex-1">Total</div>
              <div className="p-1 border-r border-black text-right w-10">{totals.totalBags || " "}</div>
              <div className="p-1 border-r border-black text-right w-16">{totals.totalQty}</div>
              <div className="p-1 border-r border-black w-16"></div>
              <div className="p-1 text-right w-20 font-bold">
                {totals.basicAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lower Section */}
      <div className="grid grid-cols-2 shrink-0 text-[9px]">
        {/* Left: Bank Details & Declaration */}
        <div className="border-r border-black flex flex-col justify-between">
          <div className="p-1.5 border-b border-black">
            <div className="font-bold mb-0.5">Amount In Words:</div>
            <div className="italic text-[8px] leading-tight">INR {numberToWords(Math.round(totals.grandTotal))}</div>
          </div>

          <div className="p-1.5 border-b border-black">
            <div className="font-bold mb-0.5">Our Bank Details:</div>
            <div className="text-[8px] grid grid-cols-2 gap-x-1 leading-tight">
              <span><strong>A/c Name:</strong> XXXXXXXXX</span>
              <span><strong>Bank Name:</strong> XXXXXXXXX</span>
              <span><strong>A/c No:</strong> XXXXXXXXX</span>
              <span><strong>IFSC:</strong> XXXXXXXXX</span>
            </div>
          </div>

          <div className="p-1.5">
            <div className="font-bold mb-0.5 text-[8px]">Declaration:</div>
            <p className="text-[7px] italic leading-tight">
              We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.
            </p>
          </div>
        </div>

        {/* Right: Summary & Signature */}
        <div className="flex flex-col">
          <div className="p-1.5 border-b border-black flex flex-col gap-0.5 font-semibold">
            <div className="flex justify-between">
              <span>Sub Total:</span>
              <span>₹ {totals.basicAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between">
              <span>Freight / Extra Charges:</span>
              <span>₹ {(totals.freight + totals.extraCharges).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between">
              <span>Tax / GST:</span>
              <span>₹ 0.00</span>
            </div>
            <div className="flex justify-between border-t border-dashed border-gray-400 mt-0.5 pt-0.5 text-[10px] font-bold">
              <span>Grand Total:</span>
              <span>₹ {totals.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            {totals.advanceReceived !== undefined && totals.advanceReceived > 0 && (
              <div className="flex justify-between text-[9px] text-gray-700 mt-1">
                <span>Advance Paid:</span>
                <span>₹ {totals.advanceReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            )}
            {totals.pendingAmount !== undefined && (
              <div className="flex justify-between text-[9px] text-gray-900 font-bold bg-gray-100 px-1 py-0.5 rounded mt-0.5">
                <span>Pending Receivable:</span>
                <span>₹ {totals.pendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            )}
          </div>

          <div className="h-14 p-1.5 flex flex-col justify-between items-end text-right">
            <div className="font-bold text-[8px]">For, DURVALAKSHMI TRADING COMPANY</div>
            <div className="font-bold text-[8px] mt-auto">Authorized Signatory</div>
          </div>
        </div>
      </div>

    </div>
  );
};

export default function PrintInvoice({ data }: { data: InvoiceData }) {
  return (
    <div className="bg-white text-black font-sans text-[10px] w-full h-full p-2 print:p-0 flex flex-col items-center justify-center">
      <div className="w-[195mm] shrink-0 min-h-[285mm] print:h-auto flex flex-col print:w-full max-w-[195mm] mx-auto items-center justify-center">

        {/* Original Copy */}
        <InvoiceCopy data={data} copyLabel="For Buyer" />

        {/* Separation Line (Scissors) */}
        <div className="w-full flex items-center justify-center my-1 print:my-0 text-gray-400 text-[10px]">
          <span className="px-2">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - ✂</span>
        </div>

        {/* Duplicate Copy */}
        <InvoiceCopy data={data} copyLabel="For Office" />

      </div>
    </div>
  );
}
