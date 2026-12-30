import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { languageStats } from "../lib/analytics";
import { searchIssues } from "../lib/github";
import {
  buildSearchQuery,
  extractSkillProfile,
  rankMatches,
  type MatchIssue,
  type RankedMatch,
} from "../lib/matchmaker";
import { useGithubToken } from "../stores/auth";
import { useGithubProfile } from "./useGithubProfile";

const MATCHMAKER_STALE_TIME_MS = 5 * 60 * 1000;

/**
 * Computes a user's SkillProfile from their cached GitHub profile, searches open beginner
 * issues across their top 3 languages in parallel, and returns ranked matches.
 *
 * - `staleTime`: 5 min (open issues change frequently).
 * - `retry: false`: avoids amplifying GitHub search API rate-limit errors (10/min anon, 30/min auth).
 * - No `keepPreviousData`: switching usernames shows a fresh skeleton instead of another user's matches.
 */
export function useMatchmaker(username: string | null) {
  const token = useGithubToken();
  const profile = useGithubProfile(username);

  const skill = useMemo(() => {
    if (!profile.data) return null;
    const langs = languageStats(profile.data.repos);
    return extractSkillProfile(profile.data, langs);
  }, [profile.data]);

  const langKey = skill?.topLanguages.map((l) => l.name).join(",") ?? "";
  const hasLanguages = !!skill && skill.topLanguages.length > 0;

  const matchesQuery = useQuery<RankedMatch[]>({
    queryKey: ["matchmaker", username?.toLowerCase() ?? "", langKey, token ? "auth" : "anon"],
    queryFn: async ({ signal }) => {
      if (!skill || skill.topLanguages.length === 0) return [];
      const pages = await Promise.all(
        skill.topLanguages.map(async (langStat): Promise<MatchIssue[]> => {
          const result = await searchIssues(buildSearchQuery(langStat.name), { signal, token });
          return result.items.map((item) => ({ ...item, language: langStat.name }));
        }),
      );
      return rankMatches(skill, pages.flat());
    },
    enabled: hasLanguages,
    staleTime: MATCHMAKER_STALE_TIME_MS,
    retry: false,
  });

  const isLoading = profile.isPending || (hasLanguages && matchesQuery.isPending);
  const isError = profile.isError || matchesQuery.isError;
  const error = profile.error ?? matchesQuery.error ?? null;

  return {
    profile,
    skill,
    matches: matchesQuery.data ?? [],
    isLoading,
    isError,
    error,
    refetch: () => (profile.isError ? profile.refetch() : matchesQuery.refetch()),
  };
}
