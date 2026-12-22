"use client";

import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "@/components/providers/AppProviders";

export function useRequireAuthAction() {
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();

  const isLoggedIn = Boolean(session?.user);

  const ensureAuthenticated = (): boolean => {
    if (isLoggedIn) return true;
    showToast("Silakan login terlebih dahulu untuk menambah atau mengubah data.", "info");
    router.push(`/login?callbackUrl=${encodeURIComponent(pathname || "/dashboard")}`);
    return false;
  };

  return { isLoggedIn, ensureAuthenticated };
}
