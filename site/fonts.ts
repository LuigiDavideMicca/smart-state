import { defineFont } from "borgo-framework";

// Bricolage Grotesque 5.3.1 from Fontsource (@fontsource-variable/bricolage-grotesque), OFL-1.1: fonts/bricolage-grotesque/LICENSE.txt
export const display = defineFont({
  family: "Bricolage Grotesque",
  variable: "--font-display",
  src: [
    { path: "fonts/bricolage-grotesque/bricolage-grotesque-latin-wght-normal.woff2", weight: "200 800", unicodeRange: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", preload: true },
  ],
  fallback: ["sans-serif"],
});

// Inter 5.3.1 from Fontsource (@fontsource-variable/inter), OFL-1.1: fonts/inter/LICENSE.txt
export const sans = defineFont({
  family: "Inter",
  variable: "--font-sans",
  src: [
    { path: "fonts/inter/inter-latin-wght-normal.woff2", weight: "100 900", unicodeRange: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", preload: true },
  ],
  fallback: ["sans-serif"],
});

// JetBrains Mono 5.3.1 from Fontsource (@fontsource-variable/jetbrains-mono), OFL-1.1: fonts/jetbrains-mono/LICENSE.txt
export const mono = defineFont({
  family: "JetBrains Mono",
  variable: "--font-mono",
  src: [
    { path: "fonts/jetbrains-mono/jetbrains-mono-latin-wght-normal.woff2", weight: "100 800", unicodeRange: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" },
  ],
  fallback: ["monospace"],
});

// Instrument Serif 5.3.1 from Fontsource (@fontsource/instrument-serif), OFL-1.1: fonts/instrument-serif/LICENSE.txt
export const serif = defineFont({
  family: "Instrument Serif",
  variable: "--font-serif",
  src: [
    { path: "fonts/instrument-serif/instrument-serif-latin-400-italic.woff2", weight: 400, style: "italic", unicodeRange: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" },
  ],
  fallback: ["serif"],
});
