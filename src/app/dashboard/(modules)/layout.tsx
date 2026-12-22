import React from "react";
import { InternalShell } from "@/components/layout/InternalShell";

export default function InternalModulesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <InternalShell>{children}</InternalShell>;
}
