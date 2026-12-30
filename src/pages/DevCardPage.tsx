import { IdCard } from "lucide-react";
import DevCard from "../components/DevCard";
import EmptyState from "../components/EmptyState";
import SearchBar from "../components/SearchBar";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient } from "../lib/authClient";
import { navigate } from "../lib/router";

export default function DevCardPage({ username }: { username?: string }) {
  const session = authClient.useSession();
  const signedInLogin = (session.data?.user as { login?: string | null } | undefined)?.login ?? undefined;
  const activeUsername = username ?? signedInLogin;

  useDocumentTitle(activeUsername ? `Card Buddy · @${activeUsername}` : "Card Buddy");

  return (
    <div className="dashboard">
      <section className={`hero${activeUsername ? " hero--compact" : ""}`}>
        <span className="eyebrow">Dev Card Generator</span>
        <h1>Card Buddy</h1>
        <p>Create a shareable developer identity card with Dark, Light, and Neon themes — export as PNG or PDF.</p>

        <SearchBar
          key={activeUsername ?? ""}
          initialValue={activeUsername ?? ""}
          autoFocus={!activeUsername}
          onSearch={(u) => navigate({ name: "devcard", username: u })}
        />
      </section>

      {activeUsername ? (
        <section className="content">
          <DevCard username={activeUsername} />
        </section>
      ) : (
        <EmptyState
          icon={IdCard}
          title="Generate a Dev Card"
          text="Sign in with GitHub or enter any public username to preview and export a styled developer card."
          examples={["octocat", "torvalds", "gaearon"].map((u) => ({
            label: u,
            to: { name: "devcard", username: u },
          }))}
          points={[
            "Dark, Light, and Neon card themes",
            "Top skills, languages, stats, and top projects",
            "Deterministic vibe and fun fact (no AI key needed)",
            "Download as PNG or export as PDF",
          ]}
        />
      )}
    </div>
  );
}
