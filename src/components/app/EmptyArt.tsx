import { AppIcon, type AppIconName } from "./AppIcon";

// The small drawings on screens with nothing to show yet. Each draws itself once and stops (.cx-art in connect.css).
// An icon without a drawing of its own gets the halo over the icon, so a new empty screen needs nothing extra.

const HEART = "M0 9C-12 1-11-8-5-8-2-8 0-6 0-4 0-6 2-8 5-8 11-8 12 1 0 9Z";
const at = (i: number) => ({ "--i": i }) as React.CSSProperties;
const line = (d: string, i = 0) => <path key={d} className="cx-art-line" pathLength={1} d={d} style={at(i)} />;
/** Placed on a group of its own, because the movement would replace the placing. */
const heart = (x: number, y: number, i: number, scale = 1) => <g transform={`translate(${x} ${y}) scale(${scale})`}><path className="cx-art-pop" d={HEART} fill="var(--color-lime-500)" stroke="none" style={at(i)} /></g>;
const dot = (x: number, y: number, i: number) => <circle key={x} className="cx-art-pop" cx={x} cy={y} r="3" fill="currentColor" stroke="none" style={at(i)} />;
const halo = (y: number, i: number, x = 60, rx = 17) => <ellipse className="cx-art-line" pathLength={1} cx={x} cy={y} rx={rx} ry={rx * 0.28} stroke="var(--color-lime-500)" strokeWidth="4" style={at(i)} />;

const diary = (
  <>
    {line("M42 24h36a12 12 0 0 1 12 12v36a12 12 0 0 1-12 12H42a12 12 0 0 1-12-12V36a12 12 0 0 1 12-12Z")}
    {line("M30 42h60", 2)}
    {line("M45 17v13", 3)}
    {line("M75 17v13", 3)}
    {heart(60, 63, 5, 1.35)}
  </>
);
const people = (
  <>
    {line("M44 38a10 10 0 1 0 .1 0Z")}
    {line("M24 82c1-15 8-21 20-21s19 6 20 21", 1)}
    {line("M80 44a8.5 8.5 0 1 0 .1 0Z", 2)}
    {line("M75 66c12-3 21 3 22 16", 3)}
    {halo(27, 5, 44, 13)}
    {heart(80, 28, 6, 0.8)}
  </>
);
const drawings: Partial<Record<AppIconName, React.ReactNode>> = {
  diary,
  calendarHeart: diary,
  people,
  chat: (
    <>
      <path className="cx-art-pop" d="M32 20h30a13 13 0 0 1 13 13v6a13 13 0 0 1-13 13H38L26 60l1-10a13 13 0 0 1-8-11v-6a13 13 0 0 1 13-13Z" style={at(0)} />
      <g strokeWidth="0">{[36, 47, 58].map((x, n) => dot(x, 36, 2 + n))}</g>
      <path className="cx-art-pop" d="M62 60h26a11 11 0 0 1 11 11 11 11 0 0 1-8 10l1 8-10-7H62a11 11 0 0 1 0-22Z" fill="var(--color-lime-500)" stroke="none" style={at(5)} />
      <g transform="translate(75 71) scale(.72)" className="text-navy-900"><path className="cx-art-pop" d={HEART} fill="currentColor" stroke="none" style={at(7)} /></g>
    </>
  ),
  bell: (
    <>
      <g className="cx-art-swing">
        {line("M42 68V48a18 18 0 0 1 36 0v20l6 7H36Z")}
        {line("M53 82c4 4 10 4 14 0", 2)}
      </g>
      {halo(19, 4)}
    </>
  ),
  archive: (
    <>
      {line("M34 48v28a7 7 0 0 0 7 7h38a7 7 0 0 0 7-7V48")}
      {line("M28 36h64v12H28Z", 1)}
      {line("M53 60h14", 3)}
      {heart(60, 19, 5)}
    </>
  ),
  teacup: (
    <>
      {line("M32 48h48v14a19 19 0 0 1-19 19H51a19 19 0 0 1-19-19Z")}
      {line("M80 53h5a8 8 0 0 1 0 16h-7", 1)}
      {line("M28 88h56", 2)}
      {line("M46 38c-5-5 5-9 0-15", 4)}
      {line("M57 38c-5-6 5-11 0-19", 5)}
      {line("M68 38c-5-5 5-9 0-15", 6)}
      {heart(56, 62, 7, 0.9)}
    </>
  ),
  search: (
    <g className="cx-art-look">
      {line("M55 24a22 22 0 1 0 .1 0Z")}
      {line("M71 62l17 18", 2)}
      {heart(55, 46, 5)}
    </g>
  ),
};

export function EmptyArt({ icon }: { icon: AppIconName }) {
  return (
    <span aria-hidden className="cx-art mist-lime inline-flex h-32 w-32 items-center justify-center rounded-full text-fg">
      <svg viewBox="0 0 120 100" width={112} height={93} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        {drawings[icon] ?? (
          <>
            <svg x="34" y="34" width="52" height="52" viewBox="0 0 24 24"><g className="cx-art-pop" style={at(0)}><AppIcon name={icon} size={24} /></g></svg>
            {halo(20, 3)}
          </>
        )}
      </svg>
    </span>
  );
}
