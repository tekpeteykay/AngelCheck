import Image from "next/image";
import Link from "@/components/Link";
import { AnimatedLogo } from "./AnimatedLogo";

const DARK_LOGO = "/brand/ac-logo-v2-dark.png";

export function Logo({ variant = "dark", className = "", priority = false, animated = false, src }: { variant?: "dark" | "light"; className?: string; priority?: boolean; animated?: boolean; src?: string }) {
  // "dark" = for dark backgrounds (white "Angel"), "light" = for light backgrounds
  // Only the built-in logo can move. A logo uploaded in the CMS shows as a still picture.
  const moves = animated && variant === "dark" && (!src || src === DARK_LOGO);
  return (
    <Link href="/" aria-label="AngelCheck home" className={`inline-flex items-center ${className}`}>
      {moves ? (
        <AnimatedLogo className="h-full w-auto" />
      ) : (
        <Image
          src={src || (variant === "dark" ? DARK_LOGO : "/brand/ac-logo-v2-light.png")}
          alt="AngelCheck"
          width={1531}
          height={546}
          priority={priority}
          className="h-full w-auto"
        />
      )}
    </Link>
  );
}
