"use client";

import Link from "next/link";
import { NewSiteForm } from "@/components/NewSiteForm";
import { SiteList } from "@/components/SiteList";
import type { Site } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function Home() {
  const { data, error, reload } = useApi<Site[]>("/sites");
  return (
    <>
      <section className="hero">
        <h1>Turn a phone video into proof of speeding.</h1>
        <p>Film the road near your school or market. Get each vehicle&rsquo;s speed and a letter for the District Road Safety Committee.</p>
        <p><Link href="/record" className="button big">Record a video</Link></p>
        <ol className="steps">
          <li><strong>Film</strong>Hold the phone still, off the road, for a few minutes of traffic.</li>
          <li><strong>Mark two lines</strong>Tap them on the first frame and enter the tape-measured distance.</li>
          <li><strong>Send the letter</strong>Print it in English or Hindi with the measured figures.</li>
        </ol>
      </section>
      <div className="split">
        <section className="stack">
          <h2>Your sites</h2>
          {error && <p className="error" role="alert">{error}</p>}
          {data && <SiteList sites={data} />}
        </section>
        <section className="card stack">
          <h2>Add a site</h2>
          <NewSiteForm onCreated={reload} />
        </section>
      </div>
    </>
  );
}
