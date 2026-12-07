import AppShell from "../components/layout/AppShell";

import FeedCareContent from "./components/FeedCareContent";
import FeedCareCatalog from "./components/FeedCareCatalog";
import FeedCareMemberGate from "./components/FeedCareMemberGate";
import FeedCarePersonalActivity from "./components/FeedCarePersonalActivity";

export default function FeedCarePage() {
  return (
    <AppShell>
      <FeedCareMemberGate>
        <FeedCareContent
          personalActivity={<FeedCarePersonalActivity compact />}
        >
          <FeedCareCatalog />
        </FeedCareContent>
      </FeedCareMemberGate>
    </AppShell>
  );
}
