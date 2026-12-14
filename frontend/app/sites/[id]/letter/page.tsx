import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { api, ApiError } from "@/lib/api";
import { letterText } from "@/lib/letter";
import type { Lang, SiteDetail } from "@/lib/types";

async function loadSite(id: string): Promise<SiteDetail> {
  try {
    return await api<SiteDetail>(`/sites/${encodeURIComponent(id)}`);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 422)) notFound();
    throw err;
  }
}

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}

export default async function Letter({ params, searchParams }: Props) {
  const site = await loadSite((await params).id);
  const lang: Lang = (await searchParams).lang === "hi" ? "hi" : "en";
  const run = site.latest;
  if (!run?.stats || run.stats.overall.n === 0) return <p>No measured vehicles yet, so there is no letter to write.</p>;
  const text = letterText(lang, site, run.stats, run.created_at.slice(0, 10));
  return (
    <article className="letter" lang={lang}>
      <PrintButton />
      <p>{text.to}</p>
      <p><strong>{text.subject}</strong></p>
      <p>{text.greeting}</p>
      {text.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {site.fixes.length > 0 && (
        <>
          <p>{text.fixes}</p>
          <ul>{site.fixes.map((f) => <li key={f.id}>{f.measure[lang]} ({f.reference})</li>)}</ul>
        </>
      )}
      <p style={{ fontSize: "0.85em", wordBreak: "break-word" }}>{text.method}</p>
      <p>{text.closing}</p>
      <p style={{ whiteSpace: "pre-line" }}>{text.signature}</p>
    </article>
  );
}
