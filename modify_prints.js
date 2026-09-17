const fs = require('fs');
const path = require('path');

function replaceBlock(filePath, isModal) {
  let content = fs.readFileSync(filePath, 'utf8');

  const generateBlock = (title, type) => {
    let receiptNo = isModal ? '{Math.floor(1000 + Math.random() * 9000)}' : '{selectedPurchase.id}';
    let dateVal = isModal ? '{new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}' : '{selectedPurchase.date}';
    let farmerVal = isModal ? '{farmers.find(f => f.id === selectedFarmerId)?.name || "---"}' : '{selectedPurchase.farmer}';
    let cropVal = isModal ? '{commodity || "---"}' : '{selectedPurchase.commodity}';
    let grossVal = isModal ? '{gWeight.toFixed(2)}' : '{selectedPurchase.gross.toLocaleString()}';
    let unitVal = isModal ? '{unit}' : "{selectedPurchase.unit || 'Kgs'}";
    let rateVal = isModal ? '{uPrice}' : '{selectedPurchase.rate}';
    let totalVal = isModal ? '{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}' : '{selectedPurchase.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}';

    let hamaliDeductionExp = isModal ? 'hamaliDeduction' : '(selectedPurchase.amount * 0.0173)';
    let commissionDeductionExp = isModal ? 'commissionDeduction' : '(selectedPurchase.amount * 0.0074)';
    let netPayableExp = isModal ? 'netPayable' : '(selectedPurchase.amount - (selectedPurchase.amount * 0.0173) - (selectedPurchase.amount * 0.0074))';

    return `                  <div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-[195mm] h-[135mm] relative text-black flex flex-col font-sans">
                    <div className="absolute top-1 right-2 text-[9px] font-bold border border-black px-1 rounded uppercase">${title}</div>
                    
                    <div className="text-center border-b-2 border-black pb-2 mb-2 flex items-center justify-between">
                      <div className="w-[60px] h-[60px] shrink-0">
                        <img src="/Images/dtc-logo.jpeg" alt="Logo" className="w-full h-full object-contain grayscale" />
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-bold">|| श्री ||</p>
                        <h2 className="text-xl font-bold">दुर्वालक्ष्मी ट्रेडिंग कंपनी</h2>
                        <p className="text-xs font-semibold">शेतमाल खरेदी पावती / पट्टी</p>
                      </div>
                      <div className="w-[60px] shrink-0"></div>
                    </div>

                    <div className="flex justify-between font-bold text-xs mb-2">
                      <span>पावती क्र. (Receipt No): PUR-${receiptNo}</span>
                      <span>दिनांक (Date): ${dateVal}</span>
                    </div>
                    
                    <div className="border border-black p-2 mb-3 text-xs">
                      <div className="grid grid-cols-2 gap-2 mb-1">
                        <p><span className="font-bold">शेतकरी (Farmer):</span> ${farmerVal}</p>
                        <p><span className="font-bold">शेतमालाचा प्रकार (Crop):</span> ${cropVal}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <p><span className="font-bold">एकूण वजन (Weight):</span> ${grossVal} ${unitVal}</p>
                        <p><span className="font-bold">दर (Rate):</span> ₹ ${rateVal} / ${unitVal}</p>
                      </div>
                    </div>
                    
                    <table className="w-full border-collapse border border-black text-xs font-bold mb-3">
                      <thead>
                        <tr className="border-b border-black">
                          <th className="border-r border-black p-1 text-left">तपशील (Particulars)</th>
                          <th className="p-1 text-right">रक्कम (Amount)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-black">
                          <td className="border-r border-black p-1">एकूण रक्कम (Gross Amount)</td>
                          <td className="p-1 text-right">₹ ${totalVal}</td>
                        </tr>
                        <tr>
                          <td className="border-r border-black p-1 border-b border-black bg-gray-50 text-center" colSpan={2}>
                            कपाती (Deductions)
                          </td>
                        </tr>
                        {${hamaliDeductionExp} > 0 && (
                          <tr className="border-b border-gray-400 border-dashed">
                            <td className="border-r border-black p-1 pl-4">हमाली (Hamali)</td>
                            <td className="p-1 text-right text-red-600">- ₹ {${hamaliDeductionExp}.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
                        )}
                        {${commissionDeductionExp} > 0 && (
                          <tr className="border-b border-black">
                            <td className="border-r border-black p-1 pl-4">तोलाई (Tolai )</td>
                            <td className="p-1 text-right text-red-600">- ₹ {${commissionDeductionExp}.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
                        )}
` + (isModal ? `                        {appliedDeduction > 0 && (
                          <tr className="border-b border-black">
                            <td className="border-r border-black p-1 pl-4">Advance Deducted</td>
                            <td className="p-1 text-right text-red-600">- ₹ {appliedDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
                        )}
` : ``) + `                        <tr className="border-b-2 border-black text-sm">
                          <td className="border-r border-black p-2 font-black uppercase text-right">निव्वळ देय रक्कम (Net Payable):</td>
                          <td className="p-2 text-right font-black">₹ {${netPayableExp}.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
` + (isModal ? `                        {(Number(amountPaid) > 0) && (
                          <>
                            <tr className="border-b border-black text-sm text-green-700">
                              <td className="border-r border-black p-2 font-black uppercase text-right">दिलेली रक्कम (Paid Now):</td>
                              <td className="p-2 text-right font-black">₹ {(Number(amountPaid) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                            <tr className="text-sm">
                              <td className="border-r border-black p-2 font-black uppercase text-right">उर्वरित रक्कम (Remaining):</td>
                              <td className="p-2 text-right font-black">₹ {(netPayable - (Number(amountPaid) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          </>
                        )}
` : ``) + `                      </tbody>
                    </table>

                    <div className="mt-auto flex justify-between text-[11px] font-bold pt-6 shrink-0">
                      <div className="text-center w-32 border-t border-black pt-1">
                        शेतकऱ्याची सही
                      </div>
                      <div className="text-center w-32 border-t border-black pt-1">
                        व्यापाऱ्याची सही
                      </div>
                    </div>
                  </div>`;
  };

  const originalRegex = /<div className="bg-white shadow-2xl print:shadow-none shrink-0 p-4 border-2 border-black w-\[195mm\] h-\[135mm\] relative text-black flex flex-col">[\s\S]*?(?=<!-- Separation Line -->|<div className="w-full flex items-center justify-center)/;
  const separatorRegex = /<div className="w-full flex items-center justify-center my-1 print:my-0 text-black font-bold text-\[10px\]">\s*<span className="px-2">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - ✂<\/span>\s*<\/div>/;

  // We will do a full manual replace to avoid regex complexity
  const parts = content.split('<!-- Original Copy -->');
  if (parts.length > 1) {
    const afterOriginal = parts[1].split('<!-- Separation Line -->');
    if (afterOriginal.length > 1) {
      let p1 = parts[0];
      let p2 = afterOriginal.slice(1).join('<!-- Separation Line -->');

      const parts2 = p2.split('<!-- Duplicate Copy -->');
      let afterDup = parts2[1].split('</div>\n                  \n                </div>');
      if (afterDup.length === 1) {
        afterDup = parts2[1].split('</div>\n                </div>'); // alternative
      }
      if (afterDup.length > 1) {
        // Actually easier to just find the boundary comments!
        // Wait, they are inside {/* Original Copy */} 
      }
    }
  }

  // Let's use string manipulation based on {/* Original Copy */}
  let result = content;

  // Replace Original Copy
  let origStart = result.indexOf('{/* Original Copy */}');
  let sepStart = result.indexOf('{/* Separation Line */}');

  if (origStart !== -1 && sepStart !== -1) {
    result = result.substring(0, origStart + 21) + '\n' + generateBlock('शेतकरी प्रत (Original)', 'original') + '\n                  ' + result.substring(sepStart);
  }

  // Replace Duplicate Copy
  let dupStart = result.indexOf('{/* Duplicate Copy */}');
  let dupEnd = result.indexOf('</div>\n                </div>', dupStart);
  if (dupEnd === -1) {
    dupEnd = result.indexOf('</div>\n                  \n                </div>', dupStart);
  }
  if (dupEnd === -1) {
    dupEnd = result.indexOf('</div>\n              </div>\n            </div>', dupStart); // Fallback
  }

  if (dupStart !== -1 && dupEnd !== -1) {
    result = result.substring(0, dupStart + 22) + '\n' + generateBlock('कार्यालयीन प्रत (For Office)', 'duplicate') + '\n                  ' + result.substring(dupEnd);
  }

  fs.writeFileSync(filePath, result, 'utf8');
}

replaceBlock('./src/components/modals/NewPurchaseModal.tsx', true);
replaceBlock('./src/app/(dashboard)/transactions/page.tsx', false);
