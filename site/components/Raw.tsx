import { useEffect, useState } from "react";

// What storage holds under a key, as the browser has it, read again a few
// times a second: the demos show their state and, beside it, the bytes that
// make it survive. Rendered empty on the server and until hydration, since
// the server has no storage to read.
export function useRaw(key: string, area: "local" | "session" = "local"): string | null | undefined {
  const [raw, setRaw] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const read = () => {
      try {
        setRaw((area === "local" ? localStorage : sessionStorage).getItem(key));
      } catch {
        setRaw(null);
      }
    };
    read();
    const timer = setInterval(read, 200);
    window.addEventListener("storage", read);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", read);
    };
  }, [key, area]);
  return raw;
}

export function Raw({ storageKey, label = "localStorage", area = "local" }: { storageKey: string; label?: string; area?: "local" | "session" }) {
  const raw = useRaw(storageKey, area);
  return (
    <div className="raw" aria-live="off">
      <span className="raw-where">
        {label}
        <b>["{storageKey}"]</b>
      </span>
      <code className="raw-value" data-empty={raw === null || raw === undefined ? "" : undefined}>
        {raw === undefined ? "…" : raw === null ? "null  (nothing stored)" : raw}
      </code>
    </div>
  );
}
