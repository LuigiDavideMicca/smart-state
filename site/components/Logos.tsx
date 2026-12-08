import type { Fw } from "@/widgets/shared";

// Small marks for the six ways to use smart-state: drawn here, in one colour
// each (currentColor), so the page loads nothing from anywhere else. Simple
// nods to each project's mark, not copies of it.
const PATHS: Record<Fw, React.ReactNode> = {
  react: (
    <g fill="none" stroke="currentColor" strokeWidth="1.6">
      <ellipse cx="12" cy="12" rx="10" ry="3.9" />
      <ellipse cx="12" cy="12" rx="10" ry="3.9" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="10" ry="3.9" transform="rotate(120 12 12)" />
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
    </g>
  ),
  vue: (
    <g fill="currentColor">
      <path d="M2 3.5h4.2L12 13.6l5.8-10.1H22L12 20.8 2 3.5Z" opacity="0.55" />
      <path d="M6.2 3.5h3.5L12 7.6l2.3-4.1h3.5L12 13.6 6.2 3.5Z" />
    </g>
  ),
  nuxt: (
    <g fill="currentColor">
      <path d="M13.4 19.5h6.9c.6 0 1-.6.7-1.2l-4.6-8a.8.8 0 0 0-1.4 0l-1.6 2.8" opacity="0.6" />
      <path d="M10.5 5.3a.8.8 0 0 1 1.4 0l6.4 11.1c.3.5-.1 1.2-.7 1.2H3.8c-.6 0-1-.7-.7-1.2l7.4-11.1Z" />
    </g>
  ),
  solid: (
    <g fill="currentColor">
      <path d="M6.6 4.2 19.4 7.9c.9.3 1.2 1.3.6 2l-1.6 1.9a1.6 1.6 0 0 1-1.7.5L3.9 8.6c-.9-.3-1.2-1.3-.6-2l1.6-1.9a1.6 1.6 0 0 1 1.7-.5Z" opacity="0.6" />
      <path d="M7.6 12.7 20.1 16.4c.9.3 1.2 1.3.6 2L19 20.3a1.6 1.6 0 0 1-1.7.5L4.8 17.1c-.9-.3-1.2-1.3-.6-2l1.7-1.9a1.6 1.6 0 0 1 1.7-.5Z" />
    </g>
  ),
  svelte: (
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M16.8 5.2c-1.9-2.1-5.2-2.3-7.4-.7L6.3 6.7a4.2 4.2 0 0 0-1.2 5.6m2.1 6.5c1.9 2.1 5.2 2.3 7.4.7l3.1-2.2a4.2 4.2 0 0 0 1.2-5.6M9.7 9.3l4.6 5.4"
    />
  ),
  vanilla: (
    <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8.5 4.5c-2 0-3 1-3 2.6v2.2c0 1.3-.8 2.2-2 2.7 1.2.5 2 1.4 2 2.7v2.2c0 1.6 1 2.6 3 2.6" />
      <path d="M15.5 4.5c2 0 3 1 3 2.6v2.2c0 1.3.8 2.2 2 2.7-1.2.5-2 1.4-2 2.7v2.2c0 1.6-1 2.6-3 2.6" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </g>
  ),
};

export function Logo({ fw, size = 20 }: { fw: Fw; size?: number }) {
  return (
    <svg className="logo" data-logo={fw} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {PATHS[fw]}
    </svg>
  );
}
