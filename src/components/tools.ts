import { Award, Bookmark, BookOpenCheck, FileText, GitCompareArrows, IdCard, KanbanSquare, Scale, Sparkles, Target, UserRoundSearch, Users, type LucideIcon } from "lucide-react";
import type { Route } from "../lib/router";

export interface Tool {
  id: string;
  title: string;
  text: string;
  icon: LucideIcon;
  to: Route;
  /** CSS colour for the icon tile. */
  tone: string;
}

/** The app's twelve tools, shared by the app home and the landing page. */
export const TOOLS: Tool[] = [
  {
    id: "analyze",
    title: "Analyze a profile",
    text: "Developer score, languages, activity timeline and a repository health audit for any public account.",
    icon: UserRoundSearch,
    to: { name: "analyze", username: null },
    tone: "var(--brand)",
  },
  {
    id: "compare",
    title: "Compare profiles",
    text: "Two developers across ten metrics, with a winner per metric and one scoreboard.",
    icon: Scale,
    to: { name: "compare", first: null, second: null },
    tone: "var(--blue)",
  },
  {
    id: "repo",
    title: "Repo Buddy",
    text: "Activity, maintainers and beginner issues for any repository, with a clear verdict for first-time contributors.",
    icon: Sparkles,
    to: { name: "repo", owner: null, repo: null },
    tone: "var(--purple)",
  },
  {
    id: "repoCompare",
    title: "Compare repositories",
    text: "Two Repo Buddy reports side by side and a recommendation on where to contribute first.",
    icon: GitCompareArrows,
    to: { name: "repoCompare", first: null, second: null },
    tone: "var(--teal)",
  },
  {
    id: "programs",
    title: "Programs & orgs",
    text: "Unclaimed beginner issues from GSoC, GSSoC, CNCF, Hacktoberfest and any GitHub organization.",
    icon: BookOpenCheck,
    to: { name: "programs", id: null, org: null },
    tone: "var(--amber)",
  },
  {
    id: "contributions",
    title: "My contributions",
    text: "Merged pull requests to other people's projects and the programs they count toward, ready for a CV.",
    icon: Award,
    to: { name: "contributions", username: null },
    tone: "var(--pink)",
  },
  {
    id: "devcard",
    title: "Card Buddy",
    text: "Generate shareable Dev Cards from any GitHub profile with Dark, Light and Neon themes, top skills & repos, and PNG/PDF export.",
    icon: IdCard,
    to: { name: "devcard", username: null },
    tone: "var(--purple)",
  },
  {
    id: "readme",
    title: "README Generator",
    text: "Build clean, deterministic Markdown for your GitHub profile README with toggleable sections and instant download.",
    icon: FileText,
    to: { name: "readme", username: null },
    tone: "var(--blue)",
  },
  {
    id: "matchmaker",
    title: "Smart Matchmaker",
    text: "Rank open good-first-issue tasks against your top languages, experience level, freshness and competition.",
    icon: Target,
    to: { name: "matchmaker", username: null },
    tone: "var(--green)",
  },
  {
    id: "bookmarks",
    title: "Watchlist",
    text: "Bookmark favorite developers and repositories with private notes for quick access later.",
    icon: Bookmark,
    to: { name: "bookmarks" },
    tone: "var(--brand)",
  },
  {
    id: "planner",
    title: "Contribution Planner",
    text: "Track saved open-source issues across Saved, Reading, In Progress, PR Opened and Merged columns.",
    icon: KanbanSquare,
    to: { name: "planner" },
    tone: "var(--purple)",
  },
  {
    id: "cohort",
    title: "Team Cohort",
    text: "Compare up to 12 developers side by side with shared language charts, CSV export and saved presets.",
    icon: Users,
    to: { name: "cohort" },
    tone: "var(--teal)",
  },
];
