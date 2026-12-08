import { defineCard } from "borgo-framework";
import { display, mono } from "@/fonts";
import { ORIGIN } from "@/lib/site";

// The image a shared link unfolds into: the page's title over the three
// layers of the mark, in the site's night colours. One drawing for every
// page; each page hands it its own words.
const INK = "#08090D";
const GLOW = "#5CC8F5";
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
        backgroundImage: "radial-gradient(circle at 88% 12%, rgba(92,200,245,0.28), rgba(8,9,13,0) 52%), radial-gradient(circle at 8% 110%, rgba(255,181,71,0.16), rgba(8,9,13,0) 46%)",
        color: TEXT,
        fontFamily: display.family,
        position: "relative",
      }}
    >
      <div style={{ position: "absolute", right: 80, top: 70, display: "flex", width: 220, height: 220 }}>
        <div style={{ position: "absolute", left: 60, top: 0, width: 150, height: 150, borderRadius: 40, backgroundColor: GLOW, opacity: 0.18 }} />
        <div style={{ position: "absolute", left: 32, top: 26, width: 150, height: 150, borderRadius: 40, backgroundColor: GLOW, opacity: 0.4 }} />
        <div style={{ position: "absolute", left: 4, top: 52, width: 150, height: 150, borderRadius: 40, backgroundColor: GLOW, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: INK }} />
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", fontFamily: mono.family, fontSize: 30, color: GLOW, letterSpacing: 1 }}>{kicker}</div>
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 880 }}>
        <div style={{ fontSize: size, lineHeight: 1.02, letterSpacing: -2, fontWeight: 700 }}>{title}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: mono.family, fontSize: 26, color: MUTED }}>
        <span>{foot}</span>
        <span style={{ color: TEXT }}>npm install smart-state</span>
      </div>
    </div>
  );
}

export const pageCard = <P,>(words: (props: P) => { kicker: string; title: string; foot?: string }) =>
  defineCard<P>({
    render: (props) => {
      const w = words(props);
      return <Card kicker={w.kicker} title={w.title} foot={w.foot ?? "smart-state"} />;
    },
    alt: (props) => {
      const w = words(props);
      return `smart-state: ${w.title}`;
    },
    fonts: [display, mono],
    origin: ORIGIN,
  });
