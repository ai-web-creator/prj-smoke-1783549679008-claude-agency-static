import { useMemo, useState } from "react";

import { type DateRange, dashboardData } from "@/lib/mock/dashboard";

/**
 * Dashboard view-model: the selected date range plus the (mock) data for it.
 * Replace `dashboardData` with real queries later — the component API stays.
 */
export function useDashboard() {
  const [range, setRange] = useState<DateRange>("30d");
  const data = useMemo(() => dashboardData(range), [range]);

  return { range, setRange, ...data };
}
