import type { Metadata } from "next";

import { DriverPage } from "./driver-page";

export const metadata: Metadata = {
  title: "Driver's account · AQVIK",
  description: "Open this with the code your owner sent, and keep your trip account together.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <DriverPage />;
}
