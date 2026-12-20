export function PageTitle({ title, lead, children }: { title: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-navy-900 sm:text-[32px]">{title}</h1>
        {lead ? <p className="mt-1 max-w-2xl text-[15px] text-navy-900/65">{lead}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function Notice({ tone = "ok", children }: { tone?: "ok" | "error" | "info"; children: React.ReactNode }) {
  const c = tone === "ok" ? "bg-lime-300 text-navy-900" : tone === "error" ? "bg-[#fde3e3] text-[#9b1c1f]" : "bg-white text-navy-900";
  return <div className={`mb-5 rounded-2xl px-4 py-3 text-[14.5px] font-medium ${c}`}>{children}</div>;
}

export const card = "rounded-[1.25rem] bg-white p-5 shadow-[0_1px_0_rgba(8,21,64,0.04)] sm:p-6";
export const btn = "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-semibold transition";
export const btnNavy = `${btn} bg-navy-800 text-white hover:bg-navy-700`;
export const btnLime = `${btn} bg-lime-500 text-navy-900 hover:bg-lime-400`;
export const btnGhost = `${btn} border border-navy-900/15 bg-white text-navy-900 hover:border-navy-900/40`;
export const label = "block text-[13px] font-semibold text-navy-900";

export function param(v: string | string[] | undefined) {
  return typeof v === "string" ? v : undefined;
}
