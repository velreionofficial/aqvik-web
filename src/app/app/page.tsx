import type { Metadata } from "next";

import { Dashboard } from "./dashboard";

export const metadata: Metadata = {
  title: "Your AQVIK",
  robots: { index: false, follow: false },
};

// The signed-in pages draw their own frame, from edge to edge (S109).
export default function AppPage() {
  return <Dashboard />;
}
