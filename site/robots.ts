import { defineRobots } from "borgo-framework";

// everything is public; the sitemap is named under the origin of sitemap.ts
export const robots = defineRobots({
  rules: [{ userAgent: "*", allow: "/" }],
});
