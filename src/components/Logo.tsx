import Image from "next/image";
import Link from "next/link";

export function Logo({ variant = "dark", className = "", priority = false }: { variant?: "dark" | "light"; className?: string; priority?: boolean }) {
  // "dark" = for dark backgrounds (white "Angel"), "light" = for light backgrounds
  return (
    <Link href="/" aria-label="AngelCheck home" className={`inline-flex items-center ${className}`}>
      <Image
        src={variant === "dark" ? "/brand/ac-logo-v2-dark.png" : "/brand/ac-logo-v2-light.png"}
        alt="AngelCheck"
        width={1531}
        height={546}
        priority={priority}
        className="h-full w-auto"
      />
    </Link>
  );
}
