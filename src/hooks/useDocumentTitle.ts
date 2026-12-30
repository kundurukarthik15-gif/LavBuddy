import { useEffect } from "react";

const BASE = "LavBuddy";

export function useDocumentTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · ${BASE}` : `${BASE}: GitHub profiles, beginner-friendly repos and good first issues`;
  }, [title]);
}
