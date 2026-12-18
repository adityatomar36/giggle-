"use client";
import React from "react";

interface GiggleLogoProps {
  size?: "large" | "small";
}

export default function GiggleLogo({
  size = "large",
}: GiggleLogoProps) {

  const textSize =
    size === "large"
      ? "text-7xl md:text-8xl"
      : "text-2xl md:text-3xl";

  return (
    <h1
      className={`
        ${textSize}
        font-semibold
        tracking-tight
        select-none
        flex
        items-center
        justify-center
        cursor-pointer
        scale-x-[1.05]
      `}
      aria-label="Giggle"
    >
      <span className="giggle-letter text-[#4285F4]">G</span>
      <span className="giggle-letter text-[#EA4335]">i</span>
      <span className="giggle-letter text-[#FBBC05]">g</span>
      <span className="giggle-letter text-[#4285F4]">g</span>
      <span className="giggle-letter text-[#34A853]">l</span>
      <span className="giggle-letter text-[#EA4335]">e</span>

      <style jsx>{`
        .giggle-letter {
          display: inline-block;
          transition:
            transform 250ms ease,
            filter 250ms ease;
        }

        h1:hover .giggle-letter {
          transform: translateY(-2px);
          filter: brightness(1.18);
        }

        @media (prefers-reduced-motion: reduce) {
          .giggle-letter {
            transition: none;
          }

          h1:hover .giggle-letter {
            transform: none;
          }
        }
      `}</style>
    </h1>
  );
}
