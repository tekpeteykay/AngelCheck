"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { photoFocus } from "@/lib/photo-focus";
import { cx } from "../ui";

const EVERY = 6500; // the same pace as the website's hero

/** Which photo is showing. Every card starts together, so a card and the light under it stay in step. */
function useTurn(count: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => { if (!document.hidden) setI((n) => n + 1); }, EVERY);
    return () => clearInterval(t);
  }, [count]);
  return i;
}

function Photo({ src, soft, priority, tall }: { src: string; soft?: boolean; priority?: boolean; tall?: string }) {
  const style = { objectPosition: tall };
  // eslint-disable-next-line @next/next/no-img-element
  if (src.startsWith("/connect/")) return <img src={src} alt="" className="melt-photo" style={style} />;
  return <Image src={src} alt="" fill sizes={soft ? "96px" : "480px"} priority={priority} className="melt-photo" style={style} />;
}

/** Like <Cover>, with up to three photos that take turns behind the words. */
export function CoverSlides({ photos, priority }: { photos: string[]; priority?: boolean }) {
  const turn = useTurn(photos.length);
  return photos.map((src, n) => {
    if (n > turn + 1) return null; // the next photo loads while this one shows, the rest later
    const tall = src.startsWith("/connect/") ? "50% 20%" : photoFocus(src).tall;
    return (
      <span key={src} aria-hidden className={cx("melt-slide", turn % photos.length === n && "is-on")}>
        <Photo src={src} priority={priority && n === 0} tall={tall} />
        <span className="melt-soft"><Photo src={src} soft tall={tall} /></span>
      </span>
    );
  });
}

export function GlowSlides({ photos }: { photos: string[] }) {
  const turn = useTurn(photos.length);
  return photos.map((src, n) => {
    if (n > turn + 1) return null;
    const style = { opacity: turn % photos.length === n ? undefined : 0 };
    // eslint-disable-next-line @next/next/no-img-element
    if (src.startsWith("/connect/")) return <img key={src} src={src} alt="" className="glow-light" style={style} />;
    return <Image key={src} src={src} alt="" width={64} height={80} className="glow-light" style={style} />;
  });
}

/** The opening screen: photos that take turns behind the sign-in card, fading into navy above and below. */
export function WelcomeSlides({ photos }: { photos: { src: string; focus: string }[] }) {
  const turn = useTurn(photos.length);
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[74%] overflow-hidden">
      {photos.map(({ src, focus }, n) =>
        n > turn + 1 ? null : (
          <span key={src} className={cx("melt-slide !z-0", turn % photos.length === n && "is-on")}>
            {/* The photos are wider than a phone, so it is their height that has to be sharp. */}
            <Image src={src} alt="" fill sizes="(orientation: portrait) 130vh, 100vw" priority={n === 0} className="melt-photo object-cover" style={{ objectPosition: focus }} />
          </span>
        ),
      )}
      <span className="absolute inset-0 bg-[linear-gradient(180deg,#081540_0%,rgba(8,21,64,0.5)_9%,rgba(8,21,64,0)_26%,rgba(8,21,64,0)_52%,#081540_100%)]" />
    </div>
  );
}
