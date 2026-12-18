import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { AccountView } from "@/features/auth/components/account/account-view";

export const metadata: Metadata = { title: "Account · AWS Roadmaps" };

export default function AccountPage() {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader title="Account" description="Your profile, sign-in details and sessions." />
      <AccountView />
    </div>
  );
}
