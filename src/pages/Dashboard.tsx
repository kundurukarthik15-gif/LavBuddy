import { FileDown, UserRoundSearch } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import EmptyState from "../components/EmptyState";
import { useEffect, useRef, useState } from "react";
import SearchBar from "../components/SearchBar";
import ProfileCard from "../components/ProfileCard";
import ExportPdfButton from "../components/ExportPdfButton";
import ShareButton from "../components/ShareButton";
import ExportDataButton from "../components/ExportDataButton";
import { RecentProfiles } from "../components/RecentSearches";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { computeStreaks } from "../lib/analytics";
import { buildCvData, downloadDeveloperCvPdf } from "../lib/cv";
import { absoluteUrl, navigate } from "../lib/router";
import { useRecents } from "../stores/recents";
import { safeFilenameSegment } from "../utils/exportPdf";

export default function Dashboard({ username }: { username: string | null }) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const [exportReady, setExportReady] = useState(false);
  const [exportingCv, setExportingCv] = useState(false);
  const { data } = useGithubProfile(username);
  const addProfile = useRecents((s) => s.addProfile);

  const user = data?.user;
  const { data: contribData, isError: contribError } = useQuery<{ contributions: { date: string; count: number }[] }>({
    queryKey: ["contributions", user?.login.toLowerCase() ?? ""],
    enabled: false,
  });

  useDocumentTitle(user ? `${user.name || user.login} (@${user.login})` : username ? `@${username}` : "Analyze");

  useEffect(() => {
    if (user) addProfile({ login: user.login, avatarUrl: user.avatar_url, name: user.name });
  }, [user, addProfile]);

  const handleExportCv = async () => {
    if (!data || exportingCv) return;
    setExportingCv(true);
    try {
      const streaks =
        !contribError && contribData?.contributions?.length
          ? computeStreaks(contribData.contributions)
          : null;
      const cv = buildCvData(data, { streaks });
      await downloadDeveloperCvPdf(cv);
    } finally {
      setExportingCv(false);
    }
  };

  return (
    <div className="dashboard">
      <section className={`hero${username ? " hero--compact" : ""}`}>
        <span className="eyebrow">Profile analyzer</span>
        <h1>Analyze a GitHub profile</h1>
        <p>Developer score, languages, activity and repository quality for any public account.</p>

        <SearchBar
          key={username ?? ""}
          initialValue={username ?? ""}
          autoFocus={!username}
          onSearch={(u) => navigate({ name: "analyze", username: u })}
        />
        <RecentProfiles exclude={username} />

        {username && (
          <div className="hero-pdf-row">
            {user && <ShareButton url={absoluteUrl({ name: "analyze", username: user.login })} title={`${user.login} on LavBuddy`} />}
            {data && <ExportDataButton profile={data} />}
            <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "contributions", username })}>
              Contributions →
            </button>
            <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "devcard", username })}>
              Card Buddy →
            </button>
            {data && (
              <button
                type="button"
                className="pdf-export-btn"
                disabled={exportingCv}
                onClick={() => void handleExportCv()}
                title="Download a clean one-page A4 developer CV PDF"
                style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
              >
                <FileDown size={14} aria-hidden />
                {exportingCv ? "Generating CV…" : "Export CV (A4)"}
              </button>
            )}
            <ExportPdfButton
              targetRef={pdfRef}
              filename={`${safeFilenameSegment(username)}-github-profile-analysis.pdf`}
              subtitle={`Analysis · ${username}`}
              disabled={!exportReady}
            />
          </div>
        )}
      </section>

      {username ? (
        <section className="content">
          <div ref={pdfRef} className="pdf-capture-root">
            <ProfileCard username={username} onExportReady={setExportReady} />
          </div>
        </section>
      ) : (
        <EmptyState
          icon={UserRoundSearch}
          title="Look up any developer"
          text="Enter a GitHub username, @handle or profile link. Press / to jump to the search box."
          examples={["torvalds", "gaearon", "sindresorhus", "yyx990803"].map((u) => ({ label: u, to: { name: "analyze", username: u } }))}
          points={["Developer score and tier", "Languages and persona", "Activity timeline", "Repository health audit", "PDF and JSON export"]}
        />
      )}
    </div>
  );
}
