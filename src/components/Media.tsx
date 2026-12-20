"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { mediaKind } from "@/lib/media-kind";

type Props = { src: string; alt: string; sizes?: string; priority?: boolean; className?: string };

/**
 * Fills a picture slot with whatever the CMS holds: a photo, an animated GIF or a short video.
 * Videos play silently on a loop (like a moving photo) and stay still for people who turn off motion.
 */
export function Media({ src, alt, sizes, priority, className = "" }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const kind = mediaKind(src);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      if (mq.matches) v.pause();
      else v.play().catch(() => undefined);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [src]);

  if (kind === "video")
    return (
      <video
        ref={ref}
        src={src}
        muted
        loop
        playsInline
        autoPlay
        preload={priority ? "auto" : "metadata"}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`absolute inset-0 h-full w-full ${className}`}
      />
    );
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={kind === "gif"} className={className} />;
}
