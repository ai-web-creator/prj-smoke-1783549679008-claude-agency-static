import { ActivityIcon, FileUpIcon, type LucideIcon, TrashIcon, UserPlusIcon } from "lucide-react";

import type { MessageKey } from "@/lib/i18n-keys";

export type DateRange = "7d" | "30d" | "90d";

export type Kpi = {
  id: string;
  labelKey: MessageKey;
  value: string;
  delta: number; // percentage, positive or negative
};

export type SeriesPoint = { label: string; current: number; previous: number };

export type StorageSlice = { type: string; value: number; fill: string };

export type ActivityItem = {
  id: string;
  icon: LucideIcon;
  text: string;
  meta: string;
  at: string;
};

// Deterministic pseudo-data per range, so the dashboard looks alive without a
// backend. Swap these functions for real queries when wiring an API.
const KPIS: Record<DateRange, Kpi[]> = {
  "7d": [
    { id: "revenue", labelKey: "DASHBOARD_KPI_REVENUE", value: "$48,210", delta: 12.4 },
    { id: "users", labelKey: "DASHBOARD_KPI_USERS", value: "2,318", delta: 8.1 },
    { id: "files", labelKey: "DASHBOARD_KPI_FILES", value: "1,094", delta: 4.6 },
    { id: "tasks", labelKey: "DASHBOARD_KPI_TASKS", value: "372", delta: -2.3 },
  ],
  "30d": [
    { id: "revenue", labelKey: "DASHBOARD_KPI_REVENUE", value: "$189,540", delta: 27.9 },
    { id: "users", labelKey: "DASHBOARD_KPI_USERS", value: "9,847", delta: 18.4 },
    { id: "files", labelKey: "DASHBOARD_KPI_FILES", value: "4,975", delta: 20.8 },
    { id: "tasks", labelKey: "DASHBOARD_KPI_TASKS", value: "1,640", delta: 6.2 },
  ],
  "90d": [
    { id: "revenue", labelKey: "DASHBOARD_KPI_REVENUE", value: "$612,880", delta: 31.2 },
    { id: "users", labelKey: "DASHBOARD_KPI_USERS", value: "27,431", delta: 22.7 },
    { id: "files", labelKey: "DASHBOARD_KPI_FILES", value: "15,302", delta: 19.1 },
    { id: "tasks", labelKey: "DASHBOARD_KPI_TASKS", value: "5,212", delta: -1.4 },
  ],
};

const POINTS: Record<DateRange, number> = { "7d": 7, "30d": 12, "90d": 12 };

function revenueSeries(range: DateRange): SeriesPoint[] {
  const n = POINTS[range];
  const base = range === "7d" ? 6 : range === "30d" ? 16 : 52;
  return Array.from({ length: n }, (_, i) => {
    const wave = Math.sin(i / 1.7) * 0.18 + Math.cos(i / 3) * 0.1;
    const current = Math.round(base * (1000 + i * 60) * (1 + wave));
    return {
      label: `${i + 1}`,
      current,
      previous: Math.round(current * (0.78 + (i % 4) * 0.03)),
    };
  });
}

const TRAFFIC: SeriesPoint[] = [
  { label: "Direct", current: 4200, previous: 3600 },
  { label: "Organic", current: 3100, previous: 2400 },
  { label: "Referral", current: 1800, previous: 1900 },
  { label: "Social", current: 1200, previous: 800 },
  { label: "Email", current: 900, previous: 1100 },
];

const STORAGE: StorageSlice[] = [
  { type: "Images", value: 42, fill: "var(--chart-1)" },
  { type: "Documents", value: 28, fill: "var(--chart-2)" },
  { type: "Video", value: 18, fill: "var(--chart-3)" },
  { type: "Other", value: 12, fill: "var(--chart-4)" },
];

const ACTIVITY: ActivityItem[] = [
  { id: "1", icon: FileUpIcon, text: "Sarah uploaded Q3-report.pdf", meta: "Files", at: "2m ago" },
  {
    id: "2",
    icon: UserPlusIcon,
    text: "New member joined the workspace",
    meta: "Team",
    at: "1h ago",
  },
  {
    id: "3",
    icon: ActivityIcon,
    text: "Deployment v2.4.0 succeeded",
    meta: "System",
    at: "3h ago",
  },
  { id: "4", icon: TrashIcon, text: "old-draft.docx moved to trash", meta: "Files", at: "5h ago" },
  {
    id: "5",
    icon: UserPlusIcon,
    text: "Mark invited 3 collaborators",
    meta: "Team",
    at: "Yesterday",
  },
];

export function dashboardData(range: DateRange) {
  return {
    kpis: KPIS[range],
    revenue: revenueSeries(range),
    traffic: TRAFFIC,
    storage: STORAGE,
    storageUsed: "6.4 GB",
    storageTotal: "10 GB",
    activity: ACTIVITY,
  };
}
