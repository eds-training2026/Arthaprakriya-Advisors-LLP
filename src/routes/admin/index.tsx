import { createFileRoute } from "@tanstack/react-router";

import { AdminDashboardView } from "@/components/admin-dashboard";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard | Arthaprakriya Advisors LLP" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminDashboardView,
});
