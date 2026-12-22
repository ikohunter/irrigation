"use client";

import React, { useEffect, useState } from "react";
import { GgfLogo } from "@/components/brand/GgfLogo";

interface GgfSplashLoaderProps {
  /** Jika true, tampil terus (mis. saat proses login/redirect) */
  forceShow?: boolean;
  /** Pesan opsional di bawah logo */
  message?: string;
}

export function GgfSplashLoader({
  forceShow = false,
  message = "Memuat Portal Dashboard Irigasi...",
}: GgfSplashLoaderProps) {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (forceShow) return;

    // Hanya tampilkan sekali per sesi tab saat pertama kali masuk ke web
    const alreadyShown =
      typeof window !== "undefined" &&
      sessionStorage.getItem("ggf_splash_shown") === "1";

    if (alreadyShown) {
      const t = setTimeout(() => setVisible(false), 0);
      return () => clearTimeout(t);
    }

    const fadeTimer = setTimeout(() => setFading(true), 850);
    const hideTimer = setTimeout(() => {
      setVisible(false);
      sessionStorage.setItem("ggf_splash_shown", "1");
    }, 1200);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [forceShow]);

  if (!visible && !forceShow) return null;

  return (
    <div
      aria-live="polite"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F6FAF6] transition-opacity duration-300 ${
        fading && !forceShow ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center px-6 text-center">
        {/* Animasi halus Logo GGF tanpa kotak */}
        <div className="relative flex items-center justify-center mb-6">
          <div className="relative animate-bounce [animation-duration:1.6s]">
            <GgfLogo height={60} />
          </div>
        </div>

        <p className="text-sm font-bold text-[#26352A] tracking-tight">
          {message}
        </p>
        <p className="text-xs text-[#737D75] mt-1">
          Estate PG 1 &ndash; Great Giant Pineapple
        </p>

        {/* Progress Bar */}
        <div className="mt-5 w-48 h-1.5 rounded-full bg-[#E8F5E9] overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-[#1B7A3D] animate-[pulse_1s_ease-in-out_infinite]" />
        </div>
      </div>
    </div>
  );
}
