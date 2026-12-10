import { defineCard } from "borgo-framework";
import { display, mono } from "@/fonts";
import { here, type Here } from "@/sites";

// The image a shared link unfolds into: the page's title over the family's
// mark, five layers in five frameworks' colours, on the night ground. One
// drawing for every page; each page hands it its own words, and a framework's
// page its own colour.
const INK = "#07080c";
const TEXT = "#EDEFF5";
const MUTED = "#8D94A8";
export const CARD_COLORS: Record<string, string> = {
  family: "#b9a6ff",
  react: "#5cc8f5",
  vue: "#42d392",
  nuxt: "#c5f23d",
  solid: "#6f9be0",
  svelte: "#ff6a3d",
  vanilla: "#f2d84b",
};
const LAYERS = ["#ff6a3d", "#6f9be0", "#42d392", "#5cc8f5"];

function Card({ kicker, title, foot, tint, host }: { kicker: string; title: string; foot: string; tint: string; host: string }) {
  const size = title.length > 46 ? 64 : title.length > 28 ? 78 : 96;
  const glow = CARD_COLORS[tint] ?? CARD_COLORS.family!;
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
        backgroundImage: `radial-gradient(circle at 88% 12%, ${glow}55, rgba(7,8,12,0) 52%), radial-gradient(circle at 6% 110%, #ff6a3d33, rgba(7,8,12,0) 44%), radial-gradient(circle at 50% 120%, #42d39226, rgba(7,8,12,0) 50%)`,
        color: TEXT,
        fontFamily: display.family,
        position: "relative",
      }}
    >
      <div style={{ position: "absolute", right: 80, top: 64, display: "flex", width: 230, height: 230 }}>
        {LAYERS.map((c, i) => (
          <div key={c} style={{ position: "absolute", left: 66 - i * 18, top: i * 18, width: 150, height: 150, borderRadius: 40, backgroundColor: c, opacity: 0.22 + i * 0.16 }} />
        ))}
        <div style={{ position: "absolute", left: 0, top: 72, width: 156, height: 156, borderRadius: 42, backgroundColor: glow, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: INK }} />
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", fontFamily: mono.family, fontSize: 30, color: glow, letterSpacing: 1 }}>{kicker}</div>
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 860 }}>
        <div style={{ fontSize: size, lineHeight: 1.02, letterSpacing: -2, fontWeight: 700 }}>{title}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: mono.family, fontSize: 26, color: MUTED }}>
        <span>{foot}</span>
        <span style={{ color: TEXT }}>{host}</span>
      </div>
    </div>
  );
}

// each page hands the card its words, and is told the site it is drawn for
export const pageCard = <P,>(words: (props: P, site: Here) => { kicker: string; title: string; foot?: string; tint?: string }) =>
  defineCard<P>({
    render: (props, context) => {
      const site = here(context.site);
      const w = words(props, site);
      return (
        <Card
          kicker={w.kicker}
          title={w.title}
          foot={w.foot ?? (site.id === "family" ? "React · Vue · Nuxt · Solid · Svelte · JS" : `${site.pkg} · smart-state family`)}
          tint={w.tint ?? site.id}
          host={site.host}
        />
      );
    },
    alt: (props, context) => `${here(context.site).brand}: ${words(props, here(context.site)).title}`,
    fonts: [display, mono],
  });
