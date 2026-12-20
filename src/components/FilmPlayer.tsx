"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

/**
 * Homepage film. Never plays on its own and never forces sound: the visitor presses play.
 * Captions are on by default, the play/pause button works with keyboard and screen readers,
 * and phones get the portrait version when one is uploaded.
 */
export function FilmPlayer({
  video,
  videoMobile,
  poster,
  captions,
  title,
  playLabel,
  pauseLabel,
}: {
  video: string;
  videoMobile?: string;
  poster?: string;
  captions?: string;
  title: string;
  playLabel: string;
  pauseLabel: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState(video);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [portrait, setPortrait] = useState(false);

  useEffect(() => {
    if (!videoMobile) return;
    const mq = window.matchMedia("(max-width: 640px)");
    const pick = () => {
      setSrc(mq.matches ? videoMobile : video);
      setPortrait(mq.matches);
    };
    pick();
    mq.addEventListener("change", pick);
    return () => mq.removeEventListener("change", pick);
  }, [video, videoMobile]);

  function toggle() {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      setStarted(true);
      v.play().catch(() => setPlaying(false));
    } else v.pause();
  }

  return (
    <div className={`relative mx-auto overflow-hidden rounded-[1.6rem] bg-navy-950 ${portrait ? "aspect-[9/16] max-w-sm" : "aspect-video"}`}>
      <video
        ref={ref}
        key={src}
        src={src}
        poster={poster || undefined}
        preload="metadata"
        playsInline
        controls={started}
        aria-label={title}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        className="h-full w-full object-cover"
        crossOrigin="anonymous"
      >
        {captions ? <track kind="captions" src={captions} srcLang="en" label="English" default /> : null}
      </video>
      {!started ? (
        <button
          type="button"
          onClick={toggle}
          aria-label={playLabel}
          className="group absolute inset-0 grid cursor-pointer place-items-center bg-navy-950/25 transition hover:bg-navy-950/10 focus-visible:outline-none"
        >
          <span className="grid h-20 w-20 place-items-center rounded-full bg-lime-500 text-navy-900 shadow-xl transition group-hover:scale-105 group-focus-visible:ring-4 group-focus-visible:ring-white sm:h-24 sm:w-24">
            <Icon name="play" size={32} />
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? pauseLabel : playLabel}
          aria-pressed={playing}
          className="absolute right-3 top-3 grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/85 text-navy-900 backdrop-blur hover:bg-white"
        >
          <Icon name={playing ? "pause" : "play"} size={20} />
        </button>
      )}
    </div>
  );
}
