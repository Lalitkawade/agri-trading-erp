import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";
import AuthGuard from "@/components/AuthGuard";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthGuard>
      <Sidebar />
      <main className="flex-1 h-screen overflow-y-scroll bg-[#F6F7FB] flex flex-col min-w-0">
        <Navbar />
        <div className="px-4 md:px-8 py-4 md:py-7 flex-1 w-full max-w-full">
          {children}
        </div>
      </main>
    </AuthGuard>
  );
}
