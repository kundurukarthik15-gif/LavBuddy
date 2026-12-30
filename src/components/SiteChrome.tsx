import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import BrandMark from "./BrandMark";
import GithubIcon from "./GithubIcon";
import ThemeToggle from "./ThemeToggle";
import { TOOLS } from "./tools";
import { authClient, signInWithGithub } from "../lib/authClient";
import { onNavClick } from "../lib/navClick";
import { buildPath } from "../lib/router";

const REPO_URL = "https://github.com/kundurukarthik15-gif/lavbuddy";
const YEAR = new Date().getFullYear();

/** Primary call to action: GitHub sign-in when signed out, the app when signed in. */
export function PrimaryCta({ size = "lg", label, github = false }: { size?: "sm" | "lg"; label?: string; github?: boolean }) {
  const { data } = authClient.useSession();
  const signedIn = !!data?.user;
  const cls = `btn ${github ? "btn--github" : "btn--primary"} btn--${size}`;
  if (signedIn) {
    return (
      <a className={cls} href="/app" onClick={onNavClick({ name: "home" })}>
        Open the app
        <ArrowRight size={size === "lg" ? 16 : 14} aria-hidden />
      </a>
    );
  }
  return (
    <button type="button" className={cls} onClick={() => void signInWithGithub("/app")}>
      <GithubIcon size={size === "lg" ? 17 : 14} /> {label ?? "Sign in with GitHub"}
    </button>
  );
}

const SECTIONS = [
  ["features", "Features"],
  ["repo-buddy", "Repo Buddy"],
  ["how", "How it works"],
  ["faq", "FAQ"],
] as const;

/** Top navbar of the public landing page. */
export function SiteNav({ current = "landing" }: { current?: "landing" }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Section anchors scroll in place on the landing page and go back to it elsewhere.
  const prefix = current === "landing" ? "" : "/";

  return (
    <header className={`lp-nav${scrolled ? " is-scrolled" : ""}`}>
      <div className="lp-container lp-nav__inner">
        <a href="/" className="lp-brand" onClick={current === "landing" ? undefined : onNavClick({ name: "landing" })}>
          <BrandMark />
          <span>
            Lav<strong>Buddy</strong>
          </span>
        </a>
        <nav className="lp-nav__links" aria-label="Sections">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`${prefix}#${id}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="lp-nav__actions">
          <a className="icon-button lp-nav__gh" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="Source on GitHub">
            <GithubIcon />
          </a>
          <ThemeToggle />
          <PrimaryCta size="sm" label="Sign in" />
        </div>
      </div>
    </header>
  );
}

/** Footer of the public pages. */
export function SiteFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-container lp-footer__inner">
        <div className="lp-footer__brand">
          <a href="/" className="lp-brand">
            <BrandMark />
            <span>
              Lav<strong>Buddy</strong>
            </span>
          </a>
          <p>Profile analytics and open-source discovery, built on the GitHub REST API.</p>
        </div>
        <div className="lp-footer__cols">
          <div>
            <strong>Product</strong>
            {TOOLS.map((t) => (
              <a key={t.id} href={buildPath(t.to)} onClick={onNavClick(t.to)}>
                {t.title}
              </a>
            ))}
          </div>
          <div>
            <strong>Project</strong>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              Source code
            </a>
            <a href={`${REPO_URL}/issues`} target="_blank" rel="noopener noreferrer">
              Report an issue
            </a>
            <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer">
              Contributing
            </a>
          </div>
        </div>
      </div>
      <div className="lp-container lp-footer__legal">
        <span>© {YEAR} LavBuddy · Built by Karthik</span>
      </div>
    </footer>
  );
}
