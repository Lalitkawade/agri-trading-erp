import re

with open('src/app/transactions/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Move Modals to bottom
modals_str = """      <NewPurchaseModal isOpen={isPurchaseModalOpen} onClose={() => setIsPurchaseModalOpen(false)} />\n      <NewSaleModal isOpen={isSaleModalOpen} onClose={() => setIsSaleModalOpen(false)} />\n      <NewConsignmentModal isOpen={isConsignmentModalOpen} onClose={() => setIsConsignmentModalOpen(false)} />"""

content = content.replace(modals_str, "")

# Find the closing tag of the main div
content = content.replace("    </div>\n  );\n}", "    </div>\n" + modals_str + "\n  );\n}")

# Now consolidate the tables
# Replace the outer divs of Purchases, Sales, and Consignments
# Purchases block starts:
purchases_start = """      {activeTab === "Purchases" && (
        <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr>"""

purchases_end = """              </tbody>
            </table>
          </div>
        </div>
      )}"""

content = content.replace(purchases_start, """      <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF] mb-8">
        <div className="overflow-x-auto">
          {activeTab === "Purchases" && (
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr className="h-[44px]">""")

content = content.replace(purchases_end, """              </tbody>
            </table>
          )}""")

sales_start = """      {activeTab === "Sales" && (
        <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr>"""

sales_end = """              </tbody>
            </table>
          </div>
        </div>
      )}"""

content = content.replace(sales_start, """          {activeTab === "Sales" && (
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr className="h-[44px]">""")

content = content.replace(sales_end, """              </tbody>
            </table>
          )}""")

consign_start = """      {activeTab === "Consignments" && (
        <>
          <div className="border border-[#E7EAF0] rounded-[14px] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)] bg-[#FFFFFF] mb-8">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
                <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                  <tr>"""

consign_end = """                </tbody>
              </table>
            </div>
          </div>"""

content = content.replace(consign_start, """          {activeTab === "Consignments" && (
            <table className="w-full text-left border-collapse whitespace-nowrap table-fixed">
              <thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">
                <tr className="h-[44px]">""")

content = content.replace(consign_end, """                </tbody>
              </table>
          )}
        </div>
      </div>
      
      {activeTab === "Consignments" && (
        <>""")

# Ensure the Consignments P&L table also has h-[44px]
content = content.replace("""<thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">\n                          <tr>""", """<thead className="bg-[#F6F7FB] border-b border-[#E7EAF0]">\n                          <tr className="h-[44px]">""")


with open('src/app/transactions/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Done")
