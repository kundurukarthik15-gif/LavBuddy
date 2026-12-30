import { Target } from "lucide-react";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import MatchCard from "../components/MatchCard";
import SearchBar from "../components/SearchBar";
import Skeleton from "../components/Skeleton";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useMatchmaker } from "../hooks/useMatchmaker";
import { authClient } from "../lib/authClient";
import { navigate } from "../lib/router";

const EXPERIENCE_LABELS = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
} as const;

export default function Matchmaker({ username }: { username: string | null }) {
  const session = authClient.useSession();
  const signedInLogin = (session.data?.user as { login?: string | null } | undefined)?.login ?? null;
  const activeUsername = username ?? signedInLogin;

  const { profile, skill, matches, isLoading, isError, error, refetch } = useMatchmaker(activeUsername);

  useDocumentTitle(activeUsername ? `Matchmaker · @${activeUsername}` : "Contribution Matchmaker");

  return (
    <div className="dashboard">
      <section className="hero">
        <span className="eyebrow">Smart Contribution Matchmaker</span>
        <h1>Find your next contribution</h1>
        <p>
          Open beginner-friendly GitHub issues ranked against your top languages, experience level, issue freshness, and
          competition.
        </p>
        <SearchBar
          key={activeUsername ?? ""}
          initialValue={activeUsername ?? ""}
          onSearch={(login) => navigate({ name: "matchmaker", username: login })}
        />
      </section>

      <section className="content" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        {!activeUsername ? (
          <EmptyState
            icon={Target}
            title="Enter a GitHub username"
            text="We will analyze their top languages and find open good-first-issue matches."
          />
        ) : isError ? (
          <ErrorState
            error={error}
            subject={profile.isError ? "user" : "repository"}
            onRetry={() => void refetch()}
          />
        ) : isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <Skeleton height="6.5rem" style={{ borderRadius: "var(--radius-lg)" }} />
            <Skeleton height="8.5rem" style={{ borderRadius: "var(--radius-lg)" }} />
            <Skeleton height="8.5rem" style={{ borderRadius: "var(--radius-lg)" }} />
            <Skeleton height="8.5rem" style={{ borderRadius: "var(--radius-lg)" }} />
          </div>
        ) : !skill || skill.topLanguages.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No detected languages yet"
            text={`@${profile.data?.user.login ?? activeUsername} has no public repositories with a primary language to match against.`}
          />
        ) : (
          <>
            <section
              className="card-vignette"
              aria-labelledby="matchmaker-skill-title"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.85rem",
                padding: "1.25rem",
                borderRadius: "var(--radius-lg)",
                border: "1px solid var(--border)",
                background: "var(--surface-2)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                <h2 id="matchmaker-skill-title" style={{ margin: 0, fontSize: "1.05rem", color: "var(--text)" }}>
                  Skill profile · @{profile.data?.user.login ?? activeUsername}
                </h2>
                <span className="repo-label">{EXPERIENCE_LABELS[skill.experienceLevel]}</span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
                {skill.topLanguages.map((lang) => (
                  <span key={lang.name} className="chip chip--active">
                    {lang.name} · {Math.round(lang.percentage)}%
                  </span>
                ))}
              </div>

              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                {skill.repoCount} original repos · {skill.activeRepoCount} active in the last 90 days ·{" "}
                {skill.accountAgeYears} {skill.accountAgeYears === 1 ? "year" : "years"} on GitHub
              </p>
            </section>

            {matches.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No open matches found"
                text="Try another GitHub profile or check back later for newly opened good-first-issue tasks."
              />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
                <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  Showing top {matches.length} ranked {matches.length === 1 ? "match" : "matches"}
                </p>
                {matches.map((match) => (
                  <MatchCard key={match.issue.id} match={match} />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
