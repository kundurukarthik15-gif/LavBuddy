import { useState, type CSSProperties } from "react";
import { Flame, IdCard, Target } from "lucide-react";
import { DEVCARD_THEMES, type DevCardTheme } from "../lib/devcard";

type ShowcaseTab = "card" | "match" | "streak";

const TABS: { id: ShowcaseTab; label: string; icon: typeof IdCard }[] = [
  { id: "card", label: "Card Buddy", icon: IdCard },
  { id: "match", label: "Matchmaker", icon: Target },
  { id: "streak", label: "Streak & Goals", icon: Flame },
];

const CARD_THEME_DOTS: { id: DevCardTheme; label: string }[] = [
  { id: "dark", label: "Dark theme" },
  { id: "light", label: "Light theme" },
  { id: "neon", label: "Neon theme" },
];

const SKILLS = ["TypeScript", "React", "Python"] as const;

export default function LandingToolkitShowcase() {
  const [tab, setTab] = useState<ShowcaseTab>("card");
  const [cardTheme, setCardTheme] = useState<DevCardTheme>("dark");

  const palette = DEVCARD_THEMES[cardTheme];
  const cardVars = {
    "--dc-bg": palette.bg,
    "--dc-panel": palette.panel,
    "--dc-border": palette.border,
    "--dc-text": palette.text,
    "--dc-muted": palette.muted,
    "--dc-brand": palette.brand,
    "--dc-accent": palette.accent,
    "--dc-glow": palette.glow,
  } as CSSProperties;

  return (
    <div className="lp-toolkit">
      <div className="lp-toolkit__tabs" role="tablist" aria-label="LavBuddy toolkit preview">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`lp-toolkit__tab${tab === id ? " is-active" : ""}`}
            onClick={() => setTab(id)}
          >
            <Icon size={14} aria-hidden />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="lp-toolkit__stage">
        {tab === "card" && (
          <div className="lp-toolkit__card" style={cardVars} role="tabpanel" aria-label="Card Buddy preview">
            <div className="lp-toolkit__card-glow" aria-hidden />
            <div className="lp-toolkit__card-head">
              <div className="lp-toolkit__avatar" aria-hidden>
                AR
              </div>
              <div className="lp-toolkit__identity">
                <strong>Alex Rivera</strong>
                <span>@alexrivera</span>
              </div>
              <div className="lp-toolkit__dots" role="group" aria-label="Preview card theme">
                {CARD_THEME_DOTS.map((dot) => (
                  <button
                    key={dot.id}
                    type="button"
                    className={`lp-toolkit__dot${cardTheme === dot.id ? " is-active" : ""}`}
                    aria-label={dot.label}
                    aria-pressed={cardTheme === dot.id}
                    style={{ background: DEVCARD_THEMES[dot.id].brand, boxShadow: `inset 0 0 0 2px ${DEVCARD_THEMES[dot.id].bg}` }}
                    onClick={() => setCardTheme(dot.id)}
                  />
                ))}
              </div>
            </div>

            <p className="lp-toolkit__vibe">
              &ldquo;Frontend Architect shipping mostly TypeScript — OSS Legend.&rdquo;
            </p>

            <div className="lp-toolkit__skills">
              {SKILLS.map((skill) => (
                <span key={skill}>{skill}</span>
              ))}
            </div>

            <div className="lp-toolkit__stats">
              <div>
                <strong>42</strong>
                <span>Repos</span>
              </div>
              <div>
                <strong>3.9k</strong>
                <span>Followers</span>
              </div>
              <div>
                <strong>6</strong>
                <span>Languages</span>
              </div>
            </div>

            <div className="lp-toolkit__card-foot">
              <span className="lp-toolkit__export-chip">PNG · PDF</span>
              <span className="lp-toolkit__muted-meta">Ready to share</span>
            </div>
          </div>
        )}

        {tab === "match" && (
          <div className="lp-toolkit__match" role="tabpanel" aria-label="Matchmaker preview">
            <div className="lp-toolkit__match-head">
              <span className="lp-toolkit__match-pill">94% Match</span>
              <span className="lp-toolkit__match-label">good first issue</span>
            </div>
            <div className="lp-toolkit__match-repo">vercel/next.js</div>
            <h3 className="lp-toolkit__match-title">Fix hydration mismatch in docs</h3>
            <ul className="lp-toolkit__reasons">
              <li>Matches TypeScript (46% of your code)</li>
              <li>Opened 2 days ago · 0 comments</li>
            </ul>
            <div className="lp-toolkit__match-foot">
              <span className="lp-toolkit__match-cta">View issue →</span>
            </div>
          </div>
        )}

        {tab === "streak" && (
          <div className="lp-toolkit__streak-grid" role="tabpanel" aria-label="Streak and goals preview">
            <div className="lp-toolkit__streak-card">
              <div className="lp-toolkit__streak-value">
                <span aria-hidden>🔥</span> 12-day streak
              </div>
              <div className="lp-toolkit__streak-meta">Longest 47 · Consistency 78%</div>
            </div>

            <div className="lp-toolkit__goal-card">
              <div className="lp-toolkit__goal-ring" style={{ "--goal-pct": "80%" } as CSSProperties}>
                <span>8 / 10</span>
              </div>
              <div className="lp-toolkit__goal-copy">
                <strong>commits this week</strong>
                <span className="lp-toolkit__goal-pill">On track</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
