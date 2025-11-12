// Force Node runtime & no caching
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

type Job = {
  title: string;
  company: string;
  location: string;
  url: string;
  dateISO: string | null;
  postedText?: string;
  jobId?: string;
};

const BASE   = "https://deloitteie.wd3.myworkdayjobs.com";
const TENANT = "deloitteie";
const SITE   = "experienced_professionals";
const LOCALE = "en-IE"; // needed in the public job URL

function pickDateISO(p: any): string | null {
  if (p.postedDateTime) return new Date(p.postedDateTime).toISOString();
  const d = p.postedOn || p.postedDate;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    return new Date(d + "T00:00:00Z").toISOString();
  }
  return null;
}

async function fetchPage(offset: number, limit: number, debug = false): Promise<Job[]> {
  const url = `${BASE}/wday/cxs/${TENANT}/${SITE}/jobs`;
  const body = JSON.stringify({ limit, offset });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "Origin": BASE,
      "Referer": `${BASE}/${SITE}`,
      "User-Agent": "Mozilla/5.0",
      "Accept-Language": "en-IE,en;q=0.9",
    },
    body,
    cache: "no-store",
  });

  if (debug) console.log(`[Deloitte] HTTP ${res.status} offset=${offset}`);

  const text = await res.text();
  if (!res.ok) {
    if (debug) console.log(`[Deloitte] ERROR body sample:`, text.slice(0, 400));
    throw new Error(`HTTP ${res.status}`);
  }

  let json: any;
  try {
    json = JSON.parse(text);
  } catch (e) {
    if (debug) console.log(`[Deloitte] JSON parse error, first 400 chars:`, text.slice(0, 400));
    throw new Error("Bad JSON");
  }

  const postings: any[] = json?.jobPostings || [];
  if (debug) console.log(`[Deloitte] got ${postings.length} postings`);

  return postings.map((p) => ({
    title: (p.title || "").trim(),
    company: "Deloitte Ireland",
    location: (p.locationsText || "").trim(),
    // externalPath already starts with "/job/..."; don't add another "/job/"
    url: `${BASE}/${LOCALE}/${SITE}${p.externalPath || ""}`,
    dateISO: pickDateISO(p),
    postedText: p.postedText || p.postedOn || p.postedDate || "",
    jobId:
      Array.isArray(p.bulletFields)
        ? p.bulletFields.find((x: string) => /^JR-|^Req|^Ref|^\d{5,}$/i.test(x)) || undefined
        : undefined,
  }));
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const limit = Math.min(Math.max(Number(searchParams.get("limit") || "50"), 1), 100);
  const pages = Math.min(Math.max(Number(searchParams.get("pages") || "2"), 1), 10);
  const debug = (searchParams.get("debug") || "0") === "1";

  try {
    const all: Job[] = [];
    for (let i = 0; i < pages; i++) {
      const page = await fetchPage(i * limit, limit, debug);
      all.push(...page);
      if (page.length < limit) break; // no more pages
      // small delay to be polite
      await new Promise((r) => setTimeout(r, 300 + Math.random() * 300));
    }
    
    return NextResponse.json(all);
  } catch (e: any) {
    console.error("Deloitte IE fetch failed:", e?.message || e);
    return NextResponse.json({ error: "Failed to fetch Deloitte Ireland jobs" }, { status: 500 });
  }
}