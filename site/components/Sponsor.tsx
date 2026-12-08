import { REPO, SPONSOR } from "@/lib/site";

// the heart GitHub Sponsors is known by, drawn here rather than fetched: the
// page loads nothing from anywhere else
export const Heart = ({ size = 16 }: { size?: number }) => (
  <svg className="heart" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
    <path d="M8 14.2S1.6 10.4 1.6 5.9A3.3 3.3 0 0 1 8 4.6a3.3 3.3 0 0 1 6.4 1.3c0 4.5-6.4 8.3-6.4 8.3Z" fill="currentColor" />
  </svg>
);

// the band before the closing one: what sponsoring pays for, how to do it,
// and the seat the first sponsor takes, with the layers of the family's
// design trailing behind it
export function SponsorBand({ name, siblings }: { name: string; siblings: string }) {
  return (
    <section className="band sponsor-band" id="sponsor" aria-labelledby="sponsor-h">
      <div className="wrap sponsor">
        <div className="sponsor-text">
          <p className="eyebrow" data-reveal>
            Sponsors
          </p>
          <h2 id="sponsor-h" data-reveal>
            Free. If you build on it, help keep it <em>maintained</em>.
          </h2>
          <p className="sub" data-reveal>
            {name} is free and MIT-licensed. If your app depends on it, sponsoring pays for the time that goes into it: the releases, the fixes, the docs,
            and its sister packages for {siblings}.
          </p>
          <div className="actions" data-reveal>
            <a className="btn primary big" href={SPONSOR} rel="noopener">
              <Heart />
              Sponsor on GitHub
            </a>
            <a className="btn big ghost" href={REPO} rel="noopener">
              Star it on GitHub
            </a>
          </div>
        </div>
        <div className="sponsors" data-reveal>
          <span className="sponsors-ghost g1" aria-hidden="true" />
          <span className="sponsors-ghost g2" aria-hidden="true" />
          <div className="sponsors-card">
            <p className="sponsors-h">
              <span className="dot" aria-hidden="true" />
              The sponsors
            </p>
            <a className="sponsors-seat" href={SPONSOR} rel="noopener">
              <span className="seat-plus" aria-hidden="true">
                +
              </span>
              <span>
                <b>Nobody yet.</b> Be the first, and your name goes here.
                <span className="sr-only"> Sponsor {name} on GitHub.</span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

// the line at the foot of the docs index: said once, and quietly
export function SponsorNote({ name }: { name: string }) {
  return (
    <p className="docs-sponsor">
      <Heart size={14} />
      <span>
        {name} is free and MIT-licensed. If it saves you time,{" "}
        <a href={SPONSOR} rel="noopener">
          you can sponsor it on GitHub
        </a>
        .
      </span>
    </p>
  );
}
