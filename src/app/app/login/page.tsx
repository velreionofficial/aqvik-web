import type { Metadata } from "next";

import { Container } from "@/components/layout/container";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in · AQVIK",
  robots: { index: false, follow: false },
};

export default function AppLoginPage() {
  return (
    <Container className="py-24">
      <div className="mx-auto max-w-sm">
        <h1 className="text-3xl font-semibold">Sign in to AQVIK</h1>
        <p className="mt-3 text-sm text-muted">
          Use the same email or phone and password as the app. Your profiles, entries, customers, trips and bills open here.
        </p>
        <LoginForm />
      </div>
    </Container>
  );
}
