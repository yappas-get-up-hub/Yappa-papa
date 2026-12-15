import { createFileRoute } from "@tanstack/react-router";

import { DiningCircle } from "@/components/dining-circle";

export const Route = createFileRoute("/circle")({
  head: () => ({
    meta: [
      { title: "My Dining Circle — Yappas" },
      { name: "description", content: "Search your friends and other people on Yappas." },
      { property: "og:title", content: "My Dining Circle — Yappas" },
      { property: "og:description", content: "Search your friends and other people on Yappas." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: CirclePage,
});

function CirclePage() {
  return <DiningCircle />;
}
