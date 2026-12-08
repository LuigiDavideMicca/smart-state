import { defineCard } from "borgo-framework";
import { display, mono } from "@/fonts";
import { ORIGIN } from "@/lib/site";

// The image a shared link unfolds into: the page's title beside the peak of
// the mark and the two it leaves behind, in the site's night colours. One
// drawing for every page; each page hands it its own words.
const INK = "#08090D";
const GLOW = "#C5F23D";
const TEXT = "#EDEFF5";
const MUTED = "#8F96AA";

// the mark, drawn inline: a card fetches nothing, an image included
const Mark = () => (
  <svg width={230} height={230} viewBox="0 0 64 64" style={{ position: "absolute", right: 70, top: 56 }}>
    <path d="M34 8 56 44H12Z" fill={GLOW} stroke={GLOW} strokeWidth={5} strokeLinejoin="round" opacity={0.2} />
    <path d="M30 13 52 49H8Z" fill={GLOW} stroke={GLOW} strokeWidth={5} strokeLinejoin="round" opacity={0.45} />
    <path d="M26 18 48 54H4Z" fill={GLOW} stroke={GLOW} strokeWidth={5} strokeLinejoin="round" />
    <circle cx={26} cy={42} r={5.5} fill={INK} />
  </svg>
);

function Card({ kicker, title, foot }: { kicker: string; title: string; foot: string }) {
  const size = title.length > 46 ? 64 : title.length > 28 ? 78 : 96;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        boxSizing: "border-box",
        backgroundColor: INK,
        backgroundImage:
          "radial-gradient(circle at 88% 12%, rgba(197,242,61,0.24), rgba(8,9,13,0) 52%), radial-gradient(circle at 8% 110%, rgba(255,181,71,0.14), rgba(8,9,13,0) 46%)",
        color: TEXT,
        fontFamily: display.family,
        position: "relative",
      }}
    >
      <Mark />
      <div style={{ display: "flex", alignItems: "center", fontFamily: mono.family, fontSize: 30, color: GLOW, letterSpacing: 1 }}>{kicker}</div>
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 860 }}>
        <div style={{ fontSize: size, lineHeight: 1.02, letterSpacing: -2, fontWeight: 700 }}>{title}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: mono.family, fontSize: 24, color: MUTED, gap: 32 }}>
        <span>{foot}</span>
        <span style={{ color: TEXT, whiteSpace: "nowrap" }}>npm install nuxt-smart-state</span>
      </div>
    </div>
  );
}

export const pageCard = <P,>(words: (props: P) => { kicker: string; title: string; foot?: string }) =>
  defineCard<P>({
    render: (props) => {
      const w = words(props);
      return <Card kicker={w.kicker} title={w.title} foot={w.foot ?? "nuxt-smart-state"} />;
    },
    alt: (props) => {
      const w = words(props);
      return `nuxt-smart-state: ${w.title}`;
    },
    fonts: [display, mono],
    origin: ORIGIN,
  });
