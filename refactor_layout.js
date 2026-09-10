const fs = require('fs');

let content = fs.readFileSync('src/app/transactions/page.tsx', 'utf-8');

const modalsStr = `      <NewPurchaseModal isOpen={isPurchaseModalOpen} onClose={() => setIsPurchaseModalOpen(false)} />\n      <NewSaleModal isOpen={isSaleModalOpen} onClose={() => setIsSaleModalOpen(false)} />\n      <NewConsignmentModal isOpen={isConsignmentModalOpen} onClose={() => setIsConsignmentModalOpen(false)} />\n\n`;

content = content.replace(modalsStr, "");

content = content.replace("    </div>\n  );\n}", "    </div>\n" + modalsStr + "  );\n}");

const purchasesStart = `      {activeTab === "Purchases" && (
        <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr>`;

const purchasesEnd = `              </tbody>
            </table>
          </div>
        </div>
      )}`;

content = content.replace(purchasesStart, `      {/* Outer Shared Layout */}
      <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF] mb-8">
        <div className="overflow-x-auto">
          {activeTab === "Purchases" && (
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr className="h-[44px]">`);

content = content.replace(purchasesEnd, `              </tbody>
            </table>
          )}`);

const salesStart = `      {activeTab === "Sales" && (
        <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr>`;

const salesEnd = `              </tbody>
            </table>
          </div>
        </div>
      )}`;

content = content.replace(salesStart, `          {activeTab === "Sales" && (
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr className="h-[44px]">`);

content = content.replace(salesEnd, `              </tbody>
            </table>
          )}`);

const consignStart = `      {activeTab === "Consignments" && (
        <>
          <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF] mb-8">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
                <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                  <tr>`;

const consignEnd = `                </tbody>
              </table>
            </div>
          </div>`;

content = content.replace(consignStart, `          {activeTab === "Consignments" && (
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr className="h-[44px]">`);

content = content.replace(consignEnd, `                </tbody>
              </table>
          )}
        </div>
      </div>
      
      {activeTab === "Consignments" && (
        <>`);

content = content.replace(`<thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">\n                          <tr>`, `<thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">\n                          <tr className="h-[44px]">`);

fs.writeFileSync('src/app/transactions/page.tsx', content, 'utf-8');
console.log('done');
