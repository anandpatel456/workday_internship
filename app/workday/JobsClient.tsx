// app/workday/JobsClient.tsx
"use client";

import React from "react";

type Job = {
  title: string;
  company: string;
  location: string;
  url: string;
  dateISO: string | null;
  postedText?: string;
  jobId?: string;
};

function timeAgo(dateISO?: string | null, fallbackText?: string) {
  if (dateISO) {
    const now = Date.now();
    const t = new Date(dateISO).getTime();
    if (Number.isFinite(t)) {
      const diffMs = Math.max(0, now - t);
      const min = Math.floor(diffMs / 60000);
      const hr = Math.floor(min / 60);
      if (hr >= 24) {
        const d = Math.floor(hr / 24);
        return d === 1 ? "Posted 1 Day Ago" : `Posted ${d} Days Ago`;
      }
      if (hr >= 1) return hr === 1 ? "Posted 1 Hour Ago" : `Posted ${hr} Hours Ago`;
      return min <= 1 ? "Posted Just Now" : `Posted ${min} Mins Ago`;
    }
  }
  return fallbackText || "Posted Recently";
}

function companyBadge(text: string) {
  const letters =
    (text || "•")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || "")
      .join("") || "•";
  return letters.slice(0, 2);
}

export default function JobsClient() {
  const [jobs, setJobs] = React.useState<Job[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [refreshKey, setRefreshKey] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const res = await fetch(`${origin}/api/workday?limit=20&pages=1&hours=24`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as Job[];
        if (!cancelled) setJobs(data);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const filtered = jobs.filter((j) => {
    if (!query.trim()) return true;
    const hay = `${j.title} ${j.company} ${j.location}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });

  // Design tokens
  const COLOR = {
    bg: "#ffffff",
    surface: "#ffffff",
    text: "#111827",
    subtext: "#6b7280",
    border: "#e5e7eb",
    borderHover: "#d1d5db",
    blue: "#2563eb",
    blueHover: "#1d4ed8",
    inputPlaceholder: "#9ca3af",
  };

  return (
    <main className="container">
      <header className="header">
        <h1 className="title">Fresh Workday Jobs</h1>
        <button className="refreshBtn" onClick={() => setRefreshKey((x) => x + 1)} title="Refresh">
          Refresh
        </button>
      </header>

      <div className="tabs">
        {["Software Engineer", "Data Analyst", "Data Engineer", "Business Analyst", "Product Manager"].map((tab, i) => (
          <button key={tab} type="button" className={`chip ${i === 0 ? "chipActive" : ""}`} aria-pressed={i === 0}>
            {tab}
          </button>
        ))}
      </div>

      <div className="searchRow">
        <input
          className="searchInput"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search title, company, location…"
        />
      </div>

      {loading && <p className="status">Loading jobs…</p>}
      {error && <p className="status error">Error: {error}</p>}
      {!loading && !error && filtered.length === 0 && <p className="status">No jobs found.</p>}

      <div className="grid">
        {filtered.map((j, i) => (
          <article key={j.url + i} className="card">
            <div className="companyRow">
              <div className="logo">{companyBadge(j.company || "•")}</div>
              <div className="companyMeta">
                <div className="companyName">{j.company}</div>
                <div className="companyLoc">{j.location || "—"}</div>
              </div>
            </div>

            <h3 className="role">{j.title}</h3>
            <div className="posted">{timeAgo(j.dateISO, j.postedText)}</div>

            <a className="cta" href={j.url} target="_blank" rel="noreferrer">
              View on Workday →
            </a>
          </article>
        ))}
      </div>

      {/* styles */}
      <style jsx>{`
        .container {
          background: ${COLOR.bg};
          padding: 28px 22px 40px;
          max-width: 1200px;
          margin: 0 auto;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }
        .header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 16px;
        }
        .title {
          margin: 0;
          font-size: 36px;
          font-weight: 800;
          letter-spacing: -0.5px;
          color: ${COLOR.text};
        }
        .refreshBtn {
          margin-left: auto;
          padding: 10px 16px;
          border-radius: 12px;
          border: 1px solid ${COLOR.border};
          background: ${COLOR.surface};
          color: ${COLOR.text};
          font-weight: 600;
          cursor: pointer;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .refreshBtn:hover {
          border-color: ${COLOR.borderHover};
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.06);
        }
        .tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 16px;
        }
        .chip {
          padding: 10px 16px;
          border-radius: 22px;
          background: #fff;
          border: 1px solid ${COLOR.border};
          color: ${COLOR.text};
          font-weight: 700;
          cursor: default;
        }
        .chipActive {
          border-width: 2px;
          border-color: ${COLOR.blue};
          color: ${COLOR.blue};
        }
        .searchRow {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 22px;
        }
        .searchInput {
          flex: 1;
          padding: 12px 14px;
          border-radius: 14px;
          border: 1px solid ${COLOR.border};
          outline: none;
          font-size: 14px;
          color: ${COLOR.text};
          background: #fff;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .searchInput::placeholder {
          color: ${COLOR.inputPlaceholder};
        }
        .searchInput:focus {
          border-color: ${COLOR.borderHover};
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.06);
        }
        .status {
          opacity: 0.7;
          margin-top: 4px;
        }
        .status.error {
          color: #b91c1c;
          opacity: 1;
        }
        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
          gap: 22px;
          margin-top: 6px;
        }
        .card {
          border: 1px solid ${COLOR.border};
          border-radius: 20px;
          background: ${COLOR.surface};
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.06);
          padding: 18px;
          display: flex;
          flex-direction: column;
          transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.06s ease;
        }
        .card:hover {
          border-color: ${COLOR.borderHover};
          box-shadow: 0 10px 24px rgba(0, 0, 0, 0.08);
        }
        .companyRow {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .logo {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: #f3f4f6;
          display: grid;
          place-items: center;
          font-weight: 800;
          color: ${COLOR.text};
        }
        .companyMeta {
          line-height: 1.15;
        }
        .companyName {
          font-weight: 700;
          color: ${COLOR.text};
          font-size: 15px;
        }
        .companyLoc {
          font-size: 13px;
          color: ${COLOR.subtext};
        }
        .role {
          margin: 14px 0 6px;
          font-size: 20px;
          line-height: 1.25;
          letter-spacing: -0.2px;
          color: ${COLOR.text};
          font-weight: 700;
        }
        .posted {
          font-size: 13px;
          color: ${COLOR.subtext};
          margin-bottom: 12px;
        }
        .cta {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          text-decoration: none;
          font-weight: 800;
          border-radius: 12px;
          padding: 12px 14px;
          background: #fff;
          border: 1px solid ${COLOR.border};
          color: ${COLOR.blue};
          transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
        }
        .cta:hover {
          border-color: ${COLOR.borderHover};
          color: ${COLOR.blueHover};
        }
      `}</style>
    </main>
  );
}
