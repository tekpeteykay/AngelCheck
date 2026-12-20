import Image from "next/image";
import { Icon } from "./Icon";

function Phone({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative w-[250px] shrink-0 rounded-[2.6rem] bg-navy-950 p-2.5 shadow-[0_40px_80px_-30px_rgba(5,13,43,0.7)] ${className}`}>
      <div className="relative h-[500px] overflow-hidden rounded-[2.1rem] bg-mist">
        <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-navy-950" />
        {children}
      </div>
    </div>
  );
}

export function PhoneMockups() {
  return (
    <div className="relative flex justify-center gap-5" aria-label="Illustrative app screens. Fictional sample only." role="img">
      <Phone className="z-10 rotate-[-4deg]">
        <div className="bg-navy-800 px-5 pb-6 pt-10 text-white">
          <Image src="/brand/ac-logo-v2-dark.png" alt="" width={1531} height={546} className="h-6 w-auto" />
          <p className="mt-1 text-[10px] uppercase tracking-[0.15em] text-white/60">AngelCheck Connect</p>
          <p className="mt-4 font-display text-[19px]">Margaret’s wellbeing</p>
        </div>
        <div className="space-y-3 p-4">
          <div className="rounded-2xl bg-lime-500 p-4 text-navy-900">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
              <Icon name="heartCheck" size={15} /> Visit completed
            </div>
            <p className="mt-1.5 text-[13px]">Approved summary available</p>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-navy-700">
              <Icon name="calendarHeart" size={15} /> Next visit
            </div>
            <p className="mt-1.5 text-[14px] font-semibold text-navy-900">Friday, 10:00</p>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-navy-700">
              <Icon name="lockHeart" size={15} /> Permissions
            </div>
            <p className="mt-1.5 text-[13px] text-navy-900/70">Authorised contacts only</p>
          </div>
          <div className="rounded-full bg-navy-800 py-3 text-center text-[13px] font-semibold text-white">View Visit Summary</div>
        </div>
      </Phone>
      <Phone className="-ml-16 mt-12 hidden rotate-[5deg] sm:block">
        <div className="bg-lime-500 px-5 pb-6 pt-10 text-navy-900">
          <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-navy-900/70">AngelCheck Visitor</p>
          <p className="mt-4 font-display text-[19px]">Today’s assignments</p>
        </div>
        <div className="space-y-3 p-4">
          {[
            { t: "10:00", l: "Wellbeing visit", n: "Margaret W." },
            { t: "12:00", l: "Companionship", n: "Robert J." },
          ].map((a) => (
            <div key={a.t} className="rounded-2xl bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-[16px] font-semibold text-navy-900">{a.t}</span>
                <Icon name="clock" size={16} className="text-navy-700" />
              </div>
              <p className="mt-1 text-[13px] text-navy-900/70">
                {a.l} — {a.n}
              </p>
            </div>
          ))}
          <div className="rounded-2xl bg-white p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-navy-700">
              <Icon name="pinCheck" size={15} /> GPS & time check-in
            </div>
          </div>
          <div className="rounded-full bg-navy-800 py-3 text-center text-[13px] font-semibold text-lime-400">Verify Arrival</div>
        </div>
      </Phone>
      <span className="absolute -bottom-4 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-4 py-2 text-[12px] font-semibold text-navy-900 shadow-lg">
        Illustrative — coming soon
      </span>
    </div>
  );
}
