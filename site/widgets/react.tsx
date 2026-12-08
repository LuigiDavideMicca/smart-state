// The demos in React, with @smart-state/react: the components the islands
// render when React is the framework picked (and in the hero, always).
import { useEffect, useState } from "react";
import { useSmartState } from "@smart-state/react";
import {
  ACCENTS,
  OTP_TTL,
  bump,
  greet,
  left,
  memoryInitial,
  memoryOptions,
  newCode,
  otpOptions,
  prefsInitial,
  prefsOptions,
  ring,
  tabsOptions,
  type Memory,
  type Otp,
  type Prefs,
} from "./shared";

export function MemoryNode() {
  const [memory, setMemory] = useSmartState<Memory>(memoryInitial, memoryOptions);
  return (
    <>
      <output className="mnode-n">{memory.n}</output>
      <button type="button" className="mnode-plus" aria-label="Add one, from React" onClick={() => setMemory(bump("react"))}>
        +1
      </button>
    </>
  );
}

export function PrefsDemo() {
  const [prefs, setPrefs] = useSmartState<Prefs>(prefsInitial, prefsOptions);
  return (
    <div className="prefs">
      <div className="swatches" role="group" aria-label="Accent">
        {ACCENTS.map((accent) => (
          <button
            key={accent}
            type="button"
            className="swatch"
            data-accent={accent}
            aria-pressed={prefs.accent === accent}
            aria-label={accent}
            onClick={() => setPrefs((p) => ({ ...p, accent }))}
          />
        ))}
      </div>
      <label className="field">
        <span className="lbl">Your name</span>
        <input
          className="input"
          maxLength={40}
          placeholder="Type it, then reload"
          value={prefs.name}
          onChange={(e) => setPrefs((p) => ({ ...p, name: e.target.value }))}
        />
      </label>
      <div className="pcard" data-accent={prefs.accent}>
        <p className="pcard-hi">{greet(prefs.name)}</p>
        <p className="pcard-say">Kept in this browser, and the same in every framework on this page.</p>
      </div>
    </div>
  );
}

export function TabsDemo() {
  const [n, setN, { reset }] = useSmartState(0, tabsOptions);
  return (
    <div className="tabs">
      <output className="tabs-n" key={n} aria-live="polite">
        {n}
      </output>
      <div className="tabs-btns">
        <button type="button" className="btn" onClick={() => setN((x) => x - 1)} aria-label="Minus one">
          −1
        </button>
        <button type="button" className="btn primary" onClick={() => setN((x) => x + 1)} aria-label="Plus one">
          +1
        </button>
        <button type="button" className="btn ghost" onClick={reset}>
          Reset
        </button>
      </div>
    </div>
  );
}

export function OtpDemo() {
  const [otp, setOtp, { clear }] = useSmartState<Otp>(null, otpOptions);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const { share, seconds } = otp ? left(now) : { share: 0, seconds: 0 };
  const { c, offset } = ring(share);
  return (
    <div className="otp" data-live={otp ? "" : undefined}>
      <div className="otp-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle className="otp-track" cx="50" cy="50" r="44" />
          <circle className="otp-left" cx="50" cy="50" r="44" strokeDasharray={c} strokeDashoffset={offset} />
        </svg>
        <div className="otp-center">
          <code className="otp-code">{otp ? otp.code : "––––––"}</code>
          <span className="otp-s">{otp ? `${seconds}s left` : "no code"}</span>
        </div>
      </div>
      <div className="otp-side">
        <p className="otp-say" aria-live="polite">
          {otp ? "Valid for every tab until the ring runs out. Then it is gone, from memory and from storage." : `Codes last ${OTP_TTL / 1000} seconds.`}
        </p>
        <div className="otp-btns">
          <button type="button" className="btn primary" onClick={() => setOtp(newCode())}>
            {otp ? "New code" : "Send me a code"}
          </button>
          <button type="button" className="btn ghost" onClick={clear} disabled={!otp}>
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
