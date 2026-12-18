import { createFileRoute } from "@tanstack/react-router";

import { AdminLoginView } from "@/components/admin-login";

export const Route = createFileRoute("/admin/login")({
  head: () => ({
    meta: [
      { title: "Admin Sign In | Arthaprakriya Advisors LLP" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLoginView,
});
