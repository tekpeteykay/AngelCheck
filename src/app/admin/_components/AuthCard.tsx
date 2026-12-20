export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-navy-900 p-4">
      <div className="w-full max-w-md rounded-[1.6rem] bg-white p-8 sm:p-10">
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-navy-700/70">AngelCheck</p>
        <h1 className="mt-1 text-[28px] font-semibold text-navy-900">{title}</h1>
        {children}
      </div>
    </div>
  );
}
