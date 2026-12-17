import { createFileRoute } from "@tanstack/react-router";

import { AdvisorFormProvider } from "@/components/advisor-form";
import { DiscoveryExperience } from "@/components/discovery-experience";
import { FloatingConnect } from "@/components/floating-connect";
import { IntroLoader } from "@/components/intro-loader";

const title = "Arthaprakriya | Find the College That Shapes Your Future";
const description =
  "Discover colleges matched to your academic goals, interests, location and budget with thoughtful guidance from Arthaprakriya Advisors LLP.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <AdvisorFormProvider>
      <IntroLoader />
      <DiscoveryExperience />
      <FloatingConnect />
    </AdvisorFormProvider>
  );
}
