import type { Metadata } from "next";

import { Container } from "@/components/layout/container";
import { AccountForm } from "../login/account-form";

export const metadata: Metadata = {
  title: "Forgot your password? · AQVIK",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Container className="py-24">
      <div className="mx-auto max-w-sm">
        <h1 className="text-3xl font-semibold">Forgot your password?</h1>
        <p className="mt-3 text-sm text-muted">Write your email and a new password. We will send a code to check it is you.</p>
        <AccountForm kind="reset" />
      </div>
    </Container>
  );
}
