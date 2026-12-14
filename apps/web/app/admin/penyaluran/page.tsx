import { headers } from "next/headers";

import DistributionDashboard from "./components/DistributionDashboard";

export default async function DistributionPage() {
  const requestHeaders = await headers();
  const role =
    requestHeaders.get("x-pethub-admin-role") === "FEEDCARE_DISTRIBUTOR"
      ? "FEEDCARE_DISTRIBUTOR"
      : "ADMIN";

  return <DistributionDashboard role={role} />;
}
