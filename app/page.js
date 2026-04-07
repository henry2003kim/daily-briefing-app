"use client";

import { useState } from "react";

const SOURCES = ["WSJ", "NYT", "Bloomberg"];

const SOURCE_STYLES = {
  WSJ: { color: "#C41230", label: "Wall Street Journal" },
  NYT: { color: "#222222", label: "New York Times" },
  Bloomberg: { color: "#F77F00", label: "Bloomberg Business" },
};

const categoryColors = {
  Markets: "#0ea5e9",
  Geopolitics: "#dc2626",
  Economy: "#16a34a",
  Trade: "#9333ea",
  Energy: "#ea580c",
  Finance: "#0891b2",
};

const TODAY = new Date().toLocaleDateString("en-US", {
  weekday: "long", year: "numeric", month: "long", day: "numeric",
});

// ─── Agentic loop ─────────────────────────────────────────────────────────────
async function runAgenticLoop(systemPrompt, userMessage, maxTokens = 4000) {
  const messages = [{ role: "user", content: userMessage }];
  const MAX_ITERS = 15;

  for (let iter = 0; iter < MAX_ITERS; iter++) {
    const res = await fetch("/api/anthropic", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: maxTokens,
        system: systemPrompt,
        tools: [{ type: "web_search_20250305", name: "web_search" }],
        messages,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error("HTTP " + res.status + ": " + errText.slice(0, 400));
    }

    const data = await res.json();
    if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));

    const content = data.content || [];
    messages.push({ role: "assistant", content });

    if (data.stop_reason === "end_turn") {
      return content.filter((b) => b.type === "text").map((b) => b.text).join("\n\n").trim();
    }

    if (data.stop_reason === "tool_use") {
      const toolResultBlocks = content
        .filter((b) => b.type === "tool_use")
        .map((b) => ({
          type: "tool_result",
          tool_use_id: b.id,
          content: b.content != null ? b.content : "Search completed.",
        }));

      if (toolResultBlocks.length === 0) throw new Error("tool_use with no tool_use blocks.");
      messages.push({ role: "user", content: toolResultBlocks });
      continue;
    }

    throw new Error("Unexpected stop_reason: " + data.stop_reason);
  }

  throw new Error("Agentic loop hit max iterations.");
}

// ─── Prompts ──────────────────────────────────────────────────────────────────
const COMBINED_SYSTEM_PROMPT = `You are a senior financial and geopolitical analyst and research assistant.

You will perform TWO tasks in one response:

TASK 1 — Find today's top 10 news stories from WSJ, NYT, and Bloomberg Business (3-4 from each). Focus on stories at the intersection of geopolitics and economic/market implications.

TASK 2 — For each of those 10 stories, write a 2-paragraph analysis:
• Paragraph 1: Key facts — what happened, who is involved, immediate context.
• Paragraph 2: Geopolitical and market implications — impact on U.S. and global markets, trade, monetary policy, currencies, equities, or commodities.

Output ONLY a raw JSON array — no markdown, no explanation, nothing before [ or after ]. Each element must have:
{
  "source": "WSJ" | "NYT" | "Bloomberg",
  "headline": "exact headline",
  "url": "article url or empty string",
  "snippet": "1-2 sentence description",
  "category": "Markets" | "Geopolitics" | "Economy" | "Trade" | "Energy" | "Finance",
  "summary": "Paragraph 1 text\\n\\nParagraph 2 text"
}`;

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [error, setError] = useState(null);
  const [fetched, setFetched] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    setArticles([]);
    setExpanded(null);
    setLoadingStep("Searching WSJ, NYT & Bloomberg…");

    try {
      const userMsg =
        "Today is " + TODAY + ". " +
        "Search for the 10 most important financial and geopolitical stories published TODAY by WSJ, NYT, or Bloomberg Business. " +
        "Then write 2-paragraph analyses for all 10 stories. " +
        "Output ONLY the raw JSON array starting with [ — no preamble, no markdown.";

      setLoadingStep("Generating analyses (this takes ~30 seconds)…");
      const text = await runAgenticLoop(COMBINED_SYSTEM_PROMPT, userMsg, 5000);

      const start = text.indexOf("[");
      const end = text.lastIndexOf("]");
      if (start === -1 || end === -1) throw new Error("No JSON array found. Got: " + text.slice(0, 200));

      const parsed = JSON.parse(text.slice(start, end + 1));
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Empty array returned.");

      setArticles(parsed);
      setFetched(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setLoadingStep("");
    }
  };

  const toggle = (i) => setExpanded(expanded === i ? null : i);

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", fontFamily: "'Georgia','Times New Roman',serif", color: "#e8e4dc", paddingBottom: 80 }}>

      {/* ── Header ── */}
      <div style={{ borderBottom: "1px solid #1e1e2e", background: "linear-gradient(180deg,#0d0d1a 0%,#0a0a0f 100%)", padding: "36px 32px 28px", position: "sticky", top: 0, zIndex: 100, backdropFilter: "blur(16px)" }}>
        <div style={{ maxWidth: 880, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
            <div>
              <div style={{ fontFamily: "'Courier New',monospace", fontSize: 10, letterSpacing: "0.35em", color: "#C41230", marginBottom: 8, textTransform: "uppercase" }}>
                Global Market Intelligence
              </div>
              <h1 style={{ fontSize: "clamp(22px,3.5vw,34px)", fontWeight: 700, letterSpacing: "-0.02em", margin: 0, lineHeight: 1.1, color: "#f0ece4" }}>
                Daily Briefing
              </h1>
              <div style={{ fontFamily: "'Courier New',monospace", fontSize: 11, color: "#555", marginTop: 6 }}>
                {TODAY}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", paddingTop: 4 }}>
              {SOURCES.map((s) => (
                <span key={s} style={{ background: SOURCE_STYLES[s].color + "20", border: "1px solid " + SOURCE_STYLES[s].color + "50", color: SOURCE_STYLES[s].color, padding: "3px 10px", borderRadius: 3, fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: "0.12em" }}>
                  {s}
                </span>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <button
              onClick={fetchAll}
              disabled={loading}
              style={{ background: loading ? "#1c1c2c" : "#C41230", color: "#fff", border: "none", padding: "11px 26px", borderRadius: 4, cursor: loading ? "not-allowed" : "pointer", fontFamily: "'Courier New',monospace", fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase", display: "inline-flex", alignItems: "center", gap: 10 }}
            >
              {loading
                ? <><span style={{ display: "inline-block", animation: "spin 1s linear infinite" }}>◌</span> Loading…</>
                : fetched ? "↻  Refresh Briefing" : "⬡  Generate Today's Briefing"
              }
            </button>
            {loading && loadingStep && (
              <span style={{ fontFamily: "'Courier New',monospace", fontSize: 11, color: "#555", letterSpacing: "0.1em", animation: "pulse 2s ease-in-out infinite" }}>
                {loadingStep}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "0 32px" }}>

        {error && (
          <div style={{ marginTop: 28, background: "#1a0808", border: "1px solid #5a1414", borderRadius: 6, padding: "14px 18px", color: "#ff9090", fontFamily: "'Courier New',monospace", fontSize: 12, wordBreak: "break-word", lineHeight: 1.7 }}>
            <div style={{ marginBottom: 6, letterSpacing: "0.15em", textTransform: "uppercase", fontSize: 10 }}>Error</div>
            {error}
          </div>
        )}

        {!fetched && !loading && (
          <div style={{ marginTop: 100, textAlign: "center" }}>
            <div style={{ fontSize: 44, opacity: 0.08, marginBottom: 20 }}>◎</div>
            <div style={{ fontFamily: "'Courier New',monospace", fontSize: 11, letterSpacing: "0.25em", color: "#333", textTransform: "uppercase" }}>
              Press Generate to pull today's top stories
            </div>
            <div style={{ marginTop: 10, fontSize: 13, color: "#2a2a3a", maxWidth: 380, margin: "10px auto 0", lineHeight: 1.7 }}>
              Searches WSJ, NYT &amp; Bloomberg and pre-generates all geopolitical-economic analyses in one go.
            </div>
          </div>
        )}

        {loading && (
          <div style={{ marginTop: 70, textAlign: "center" }}>
            <div style={{ fontFamily: "'Courier New',monospace", fontSize: 11, letterSpacing: "0.25em", color: "#3a3a5a", animation: "pulse 2s ease-in-out infinite", textTransform: "uppercase", marginBottom: 28 }}>
              {loadingStep || "Working…"}
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 7 }}>
              {[0,1,2,3,4].map((i) => (
                <div key={i} style={{ width: 5, height: 5, background: "#C41230", borderRadius: "50%", animation: "bounce 1.2s ease-in-out " + (i * 0.18) + "s infinite" }} />
              ))}
            </div>
            <div style={{ marginTop: 24, fontSize: 12, color: "#2a2a3a", fontStyle: "italic" }}>
              Searches and writes all 10 analyses in a single pass — usually takes 30–60 seconds.
            </div>
          </div>
        )}

        {articles.length > 0 && (
          <div style={{ marginTop: 36 }}>
            <div style={{ fontFamily: "'Courier New',monospace", fontSize: 10, letterSpacing: "0.3em", color: "#404050", marginBottom: 20, textTransform: "uppercase" }}>
              {articles.length} stories — click any headline to read analysis
            </div>

            {articles.map((article, i) => {
              const src = SOURCE_STYLES[article.source] || SOURCE_STYLES.WSJ;
              const isOpen = expanded === i;
              const catColor = categoryColors[article.category] || "#666";
              const paras = (article.summary || "").split(/\n\n+/).filter((p) => p.trim().length > 0);

              return (
                <div key={i} style={{ borderBottom: "1px solid #141424", background: isOpen ? "#0c0c1c" : "transparent", transition: "background 0.25s", borderRadius: isOpen ? 6 : 0 }}>
                  <button
                    onClick={() => toggle(i)}
                    style={{ width: "100%", background: "none", border: "none", cursor: "pointer", padding: "18px 0", textAlign: "left", display: "grid", gridTemplateColumns: "32px 1fr 20px", gap: "0 14px", alignItems: "start" }}
                  >
                    <div style={{ fontFamily: "'Courier New',monospace", fontSize: 10, color: "#2e2e3e", paddingTop: 4, textAlign: "right" }}>
                      {String(i + 1).padStart(2, "0")}
                    </div>
                    <div>
                      <div style={{ display: "flex", gap: 6, marginBottom: 7, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ background: src.color + "25", color: src.color, fontSize: 9, padding: "2px 8px", borderRadius: 2, fontFamily: "'Courier New',monospace", letterSpacing: "0.12em", textTransform: "uppercase" }}>
                          {article.source}
                        </span>
                        {article.category && (
                          <span style={{ background: catColor + "1e", color: catColor, fontSize: 9, padding: "2px 8px", borderRadius: 2, fontFamily: "'Courier New',monospace", letterSpacing: "0.1em", textTransform: "uppercase" }}>
                            {article.category}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: "clamp(14px,2vw,17px)", fontWeight: 600, lineHeight: 1.4, color: isOpen ? "#f0ece4" : "#9a9690", transition: "color 0.2s" }}>
                        {article.headline}
                      </div>
                      {article.snippet && !isOpen && (
                        <div style={{ marginTop: 5, fontSize: 12, color: "#383848", lineHeight: 1.6, fontStyle: "italic" }}>
                          {article.snippet.length > 180 ? article.snippet.slice(0, 180) + "…" : article.snippet}
                        </div>
                      )}
                    </div>
                    <div style={{ paddingTop: 6, color: "#444", fontSize: 12, transition: "transform 0.2s", transform: isOpen ? "rotate(180deg)" : "none" }}>
                      ▾
                    </div>
                  </button>

                  {isOpen && (
                    <div style={{ paddingLeft: 46, paddingRight: 20, paddingBottom: 28, paddingTop: 16, borderTop: "1px solid " + src.color + "28" }}>
                      {paras.length > 0 ? (
                        <div>
                          {paras.map((para, pi) => (
                            <p key={pi} style={{ fontSize: 14, lineHeight: 1.85, color: pi === 0 ? "#a0a098" : "#808078", margin: "0 0 16px 0", borderLeft: pi === 1 ? "2px solid " + src.color + "50" : "none", paddingLeft: pi === 1 ? 14 : 0 }}>
                              {para.trim()}
                            </p>
                          ))}
                          {article.url && article.url.startsWith("http") && (
                            <a href={article.url} target="_blank" rel="noopener noreferrer" style={{ fontFamily: "'Courier New',monospace", fontSize: 10, color: src.color, textDecoration: "none", letterSpacing: "0.18em", textTransform: "uppercase", opacity: 0.7 }}>
                              Read full article →
                            </a>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontFamily: "'Courier New',monospace", fontSize: 11, color: "#444" }}>
                          No summary available for this article.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes pulse { 0%,100%{opacity:.3} 50%{opacity:1} }
        @keyframes bounce { 0%,100%{transform:translateY(0);opacity:.25} 50%{transform:translateY(-7px);opacity:1} }
      `}</style>
    </div>
  );
}
