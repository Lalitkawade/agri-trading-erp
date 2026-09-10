export default function Loading() {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center min-h-[400px]">
      <div className="relative flex items-center justify-center">
        {/* Outer glowing ring */}
        <div className="absolute w-16 h-16 rounded-full border-4 border-[#16A34A]/20 border-t-[#16A34A] animate-spin"></div>
        {/* Inner pulse */}
        <div className="w-8 h-8 rounded-full bg-[#16A34A]/20 animate-pulse flex items-center justify-center">
          <div className="w-3 h-3 rounded-full bg-[#16A34A]"></div>
        </div>
      </div>
      <p className="mt-4 text-[13px] font-semibold text-[#64748B] uppercase tracking-wider animate-pulse">
        Loading...
      </p>
    </div>
  );
}
