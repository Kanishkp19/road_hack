import { percent } from "./format";
import type { Lang, SiteDetail, Stats } from "./types";

/** Measured accuracy of the method. Replace with the local ride-test result once it is done. */
export const VALIDATION: Record<Lang, string> | null = {
  en: "on public test videos of city traffic (306 vehicles, 16–62 km/h, daytime) the mean error was 2.7 km/h, 9 in 10 were within 5 km/h and the worst was off by 11 km/h; a one-car test with longer line distance gave 1.0 km/h. This site has not been separately validated",
  hi: "शहरी यातायात के सार्वजनिक परीक्षण वीडियो (306 वाहन, 16–62 किमी/घंटा, दिन का समय) पर औसत त्रुटि 2.7 किमी/घंटा रही, 10 में से 9 वाहन 5 किमी/घंटा के भीतर थे और सबसे बड़ी त्रुटि 11 किमी/घंटा थी; रेखाओं की अधिक दूरी वाले एक-कार परीक्षण में त्रुटि 1.0 किमी/घंटा रही। इस स्थान की अलग से जाँच नहीं हुई है",
};

export interface LetterText {
  to: string;
  subject: string;
  greeting: string;
  body: string[];
  fixes: string;
  method: string;
  closing: string;
  signature: string;
}

function english(site: SiteDetail, s: Stats, date: string): LetterText {
  const o = s.overall;
  return {
    to: `The Chairperson, District Road Safety Committee, ${site.district || "__________"}`,
    subject: `Subject: Measured vehicle speeds at ${site.name}`,
    greeting: "Sir / Madam,",
    body: [
      `I recorded traffic at ${site.name} (uploaded ${date}) and measured the speed of ${o.n} ${o.n === 1 ? "vehicle" : "vehicles"}. The speed limit used is ${s.limit_kmh} km/h.`,
      `Mean speed was ${o.mean} km/h. 85 out of 100 vehicles travelled at or below ${o.p85} km/h (90% interval ${o.p85_ci90?.join(" to ")}). ${percent(o.share_over_limit)} of vehicles were over the limit.`,
      ...(o.low_sample ? ["Fewer than 50 vehicles were measured, so these figures are only indicative."] : []),
      "I request the Committee to inspect this spot and take suitable action.",
    ],
    fixes: "Measures suggested for examination by the road authority:",
    method: `Method: speeds were computed from video using two lines ${s.distance_m} m apart (model ${s.model}). ${VALIDATION ? `Measured accuracy: ${VALIDATION.en}.` : "This setup has not yet been validated against ground truth; please treat speeds as estimates."} No number plate was read; faces and plate areas are blurred. SHA-256 of the original video: ${s.video_sha256}`,
    closing: "Yours faithfully,",
    signature: "Name:\nAddress:\nPhone:\nDate:",
  };
}

function hindi(site: SiteDetail, s: Stats, date: string): LetterText {
  const o = s.overall;
  return {
    to: `अध्यक्ष, ज़िला सड़क सुरक्षा समिति, ${site.district || "__________"}`,
    subject: `विषय: ${site.name} पर वाहनों की मापी गई गति`,
    greeting: "महोदय / महोदया,",
    body: [
      `मैंने ${site.name} पर यातायात का वीडियो बनाया (अपलोड दिनांक ${date}) और ${o.n} वाहनों की गति मापी। उपयोग की गई गति सीमा ${s.limit_kmh} किमी/घंटा है।`,
      `औसत गति ${o.mean} किमी/घंटा थी। 100 में से 85 वाहन ${o.p85} किमी/घंटा या उससे कम गति पर थे (90% अंतराल ${o.p85_ci90?.join(" से ")})। ${percent(o.share_over_limit)} वाहन गति सीमा से तेज़ थे।`,
      ...(o.low_sample ? ["50 से कम वाहन मापे गए हैं, इसलिए ये आँकड़े केवल संकेतात्मक हैं।"] : []),
      "समिति से अनुरोध है कि इस स्थान का निरीक्षण कर उचित कार्रवाई करें।",
    ],
    fixes: "सड़क प्राधिकरण द्वारा विचार हेतु सुझाए गए उपाय:",
    method: `विधि: ${s.distance_m} मीटर दूरी वाली दो रेखाओं से वीडियो द्वारा गति की गणना की गई (मॉडल ${s.model})। ${VALIDATION ? `मापी गई सटीकता: ${VALIDATION.hi}।` : "इस व्यवस्था की सटीकता की अभी वास्तविक गति से जाँच नहीं हुई है; गति को अनुमान माना जाए।"} कोई नंबर प्लेट नहीं पढ़ी गई; चेहरे और प्लेट वाले भाग धुंधले किए गए हैं। मूल वीडियो का SHA-256: ${s.video_sha256}`,
    closing: "भवदीय,",
    signature: "नाम:\nपता:\nफ़ोन:\nदिनांक:",
  };
}

export function letterText(lang: Lang, site: SiteDetail, stats: Stats, date: string): LetterText {
  return (lang === "hi" ? hindi : english)(site, stats, date);
}
