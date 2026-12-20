// Small SVG flags (country-flag-icons, MIT). Windows does not draw flag emoji, so we use SVGs.
import { GB, IE, US, CA, AU, NZ, NG, GH, KE, ZA, ZW, UG, CM, EG, IN, PK, BD, LK, CN, HK, SG, MY, PH, JP, KR, AE, SA, QA, TR, FR, DE, ES, PT, IT, NL, BE, PL, RO, GR, SE, NO, CH, BR, MX, JM, TT } from "country-flag-icons/react/3x2";
import type { FlagComponent } from "country-flag-icons/react/3x2";

export const flags: Record<string, FlagComponent> = { GB, IE, US, CA, AU, NZ, NG, GH, KE, ZA, ZW, UG, CM, EG, IN, PK, BD, LK, CN, HK, SG, MY, PH, JP, KR, AE, SA, QA, TR, FR, DE, ES, PT, IT, NL, BE, PL, RO, GR, SE, NO, CH, BR, MX, JM, TT };

export function Flag({ code, className = "" }: { code: string; className?: string }) {
  const F = flags[code];
  if (!F) return <span className={`inline-block rounded-[3px] bg-mist-200 ${className}`} aria-hidden />;
  return <F aria-hidden className={`rounded-[3px] shadow-[0_0_0_1px_rgba(12,31,91,0.12)] ${className}`} />;
}
