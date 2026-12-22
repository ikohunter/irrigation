import React from "react";

interface GgfLogoProps {
  className?: string;
  height?: number;
}

/**
 * Logo resmi Great Giant Foods (GGF) dari `public/images/ggf-logo.png`.
 * Proporsi asli dipertahankan (width: auto) tanpa efek 3D, gradient, atau shadow.
 */
export function GgfLogo({ className = "", height = 38 }: GgfLogoProps) {
  return (
    <img
      src="/images/ggf-logo.png"
      alt="Logo Resmi Great Giant Foods (GGF)"
      style={{ height: `${height}px`, width: "auto" }}
      className={`object-contain shrink-0 select-none ${className}`}
    />
  );
}
