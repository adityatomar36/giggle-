import React from "react";

interface GiggleLogoProps {
  size?: "large" | "small";
}

export default function GiggleLogo({ size = "large" }: GiggleLogoProps) {
  const textSize = size === "large" ? "text-7xl md:text-8xl" : "text-2xl md:text-3xl";

  return (
    <h1 className={`${textSize} font-semibold tracking-tight select-none flex items-center`}>
      <span className="text-[#4285F4]">G</span>
      <span className="text-[#EA4335]">i</span>
      <span className="text-[#FBBC05]">g</span>
      <span className="text-[#4285F4]">g</span>
      <span className="text-[#34A853]">l</span>
      <span className="text-[#EA4335]">e</span>
    </h1>
  );
}