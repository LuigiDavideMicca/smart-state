import { defineCard } from "borgo-framework";
import { display, mono } from "@/fonts";
import { ORIGIN } from "@/lib/site";

// The image a shared link unfolds into: the page's title beside the three
// layers of the V, in the site's night colours. One drawing for every
// page; each page hands it its own words.
const INK = "#08090D";
const GLOW = "#42D392";
const SLATE = "#6B8AB3";
const TEXT = "#EDEFF5";
const MUTED = "#8D94A8";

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
        backgroundImage: "radial-gradient(circle at 88% 12%, rgba(66,211,146,0.26), rgba(8,9,13,0) 52%), radial-gradient(circle at 8% 110%, rgba(107,138,179,0.24), rgba(8,9,13,0) 46%)",
        color: TEXT,
        fontFamily: display.family,
        position: "relative",
      }}
    >
      <svg width="220" height="220" viewBox="0 0 64 64" style={{ position: "absolute", right: 80, top: 64 }}>
        <path d="M15 12h42L36 44Z" fill={GLOW} stroke={GLOW} strokeWidth="6" strokeLinejoin="round" opacity="0.2" />
        <path d="M10 19h42L31 51Z" fill={GLOW} stroke={GLOW} strokeWidth="6" strokeLinejoin="round" opacity="0.42" />
        <path d="M5 26h42L26 58Z" fill={GLOW} stroke={GLOW} strokeWidth="6" strokeLinejoin="round" />
        <circle cx="26" cy="37" r="5.5" fill={INK} />
      </svg>
      <div style={{ display: "flex", alignItems: "center", fontFamily: mono.family, fontSize: 30, color: GLOW, letterSpacing: 1 }}>{kicker}</div>
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 880 }}>
        <div style={{ fontSize: size, lineHeight: 1.02, letterSpacing: -2, fontWeight: 700 }}>{title}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: mono.family, fontSize: 26, color: MUTED }}>
        <span>{foot}</span>
        <span style={{ color: TEXT, flexShrink: 0, marginLeft: 40 }}>npm install vue-smart-state</span>
      </div>
    </div>
  );
}

export const pageCard = <P,>(words: (props: P) => { kicker: string; title: string; foot?: string }) =>
  defineCard<P>({
    render: (props) => {
      const w = words(props);
      return <Card kicker={w.kicker} title={w.title} foot={w.foot ?? "vue-smart-state"} />;
    },
    alt: (props) => {
      const w = words(props);
      return `vue-smart-state: ${w.title}`;
    },
    fonts: [display, mono],
    origin: ORIGIN,
  });
