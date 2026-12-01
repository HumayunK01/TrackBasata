import type { ReactNode } from "react";
import {
  Shimmer,
  ShimmerProvider,
  type ShimmerProps,
} from "@shimmer-from-structure/react";

export const APP_SHIMMER_CONFIG = {
  backgroundColor: "var(--shimmer-base, hsl(var(--skeleton-base)))",
  shimmerColor: "var(--shimmer-wave, hsl(var(--skeleton-highlight)))",
  duration: 1.45,
  fallbackBorderRadius: 6,
} as const;

export function AppShimmerProvider({ children }: { children: ReactNode }) {
  return <ShimmerProvider config={APP_SHIMMER_CONFIG}>{children}</ShimmerProvider>;
}

export { Shimmer, type ShimmerProps };
