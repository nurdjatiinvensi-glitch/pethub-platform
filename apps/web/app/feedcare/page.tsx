import AppShell from "../components/layout/AppShell";

import FeedCareContent from "./components/FeedCareContent";
import FeedCareCatalog from "./components/FeedCareCatalog";
import FeedCareMemberGate from "./components/FeedCareMemberGate";

export default function FeedCarePage() {
  return (
    <AppShell>
      <FeedCareMemberGate>
        <FeedCareContent>
          <FeedCareCatalog />
        </FeedCareContent>
      </FeedCareMemberGate>
    </AppShell>
  );
}
