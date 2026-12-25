"use client";

import { useId } from "react";
import { ANGEL, CHECK, LogoMark } from "@/components/AnimatedLogo";

/** The logo stacked for the opening screen: the heart and halo, with "AngelCheck" on one line beneath. Motion is in connect.css. */
export function SplashLogo() {
  const light = `${useId()}-light`;
  return (
    <svg viewBox="0 0 1178 752" className="ac-logo cx-splash-logo">
      <defs>
        <radialGradient id={light}>
          <stop offset="0" stopColor="#dff58a" stopOpacity="0.5" />
          <stop offset="0.45" stopColor="#b5e618" stopOpacity="0.16" />
          <stop offset="1" stopColor="#b5e618" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="cx-splash-up">
        <g className="cx-splash-in">
          <g transform="translate(344 0)">
            <ellipse className="cx-splash-halo" cx="214" cy="49" rx="560" ry="380" fill={`url(#${light})`} />
            <LogoMark />
          </g>
        </g>
      </g>
      <g className="cx-splash-text">
        {/* The logo's own letters: "Check" is moved up beside "Angel", with the same gap as between the other letters */}
        <g transform="translate(0 621) scale(0.59) translate(-510 -111)">
          <path d={ANGEL} fill="#fff" />
          <path d={CHECK} fill="#b3d334" transform="translate(976 -181)" />
        </g>
      </g>
    </svg>
  );
}
