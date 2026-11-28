"use client";

import { MotionConfig } from "motion/react";
import { ContaProvider } from "@/lib/conta";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ContaProvider>{children}</ContaProvider>
    </MotionConfig>
  );
}
