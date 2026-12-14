"use client";

import Link from "next/link";
import { useState } from "react";
import { letterText } from "@/lib/letter";
import type { Lang, SiteDetail, Stats } from "@/lib/types";

function asText(lang: Lang, site: SiteDetail, stats: Stats, date: string) {
  const t = letterText(lang, site, stats, date);
  const fixes = site.fixes.length
    ? [t.fixes, ...site.fixes.map((f) => `- ${f.measure[lang]} (${f.reference})`)].join("\n")
    : "";
  const body = [t.to, t.subject, t.greeting, ...t.body, fixes, t.method, t.closing, t.signature];
  return { subject: t.subject.replace(/^[^:]+:\s*/, ""), body: body.filter(Boolean).join("\n\n") };
}

export function SendLetter({ site, stats, date }: { site: SiteDetail; stats: Stats; date: string }) {
  const [lang, setLang] = useState<Lang>("en");
  const [note, setNote] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const letter = asText(lang, site, stats, date);
  const body = draft ?? letter.body;

  async function send() {
    try {
      if (navigator.share) await navigator.share({ title: letter.subject, text: body });
      else window.location.href = `mailto:?subject=${encodeURIComponent(letter.subject)}&body=${encodeURIComponent(body)}`;
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) setNote("Could not open sharing. Copy the text instead.");
    }
  }

  return (
    <section className="card stack">
      <h2>Your letter is drafted</h2>
      <label>Language
        <select value={lang} onChange={(e) => { setLang(e.target.value as Lang); setDraft(null); }}>
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
        </select>
      </label>
      <textarea lang={lang} rows={14} value={body} onChange={(e) => setDraft(e.target.value)} aria-label="Letter text" />
      <button type="button" className="big" onClick={send}>Send letter</button>
      <div className="row">
        <button type="button" className="secondary"
          onClick={() => navigator.clipboard.writeText(body).then(() => setNote("Copied."), () => setNote("Could not copy."))}>
          Copy text
        </button>
        <Link href={`/sites/${site.id}/letter?lang=${lang}`} className="button secondary">Print or save PDF</Link>
      </div>
      {note && <p className="muted" role="status">{note}</p>}
      <p className="muted">Nothing is sent until you choose the app and the recipient and press send there.</p>
    </section>
  );
}
