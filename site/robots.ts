import { defineRobots } from "borgo-framework";

// everything is public but /_vitals, where the visitors' browsers post their
// web vitals: a crawler that reads the address in the script asks it with a
// GET, is answered 405, and Search Console lists it as a page in error. The
// sitemap is named under the origin of sitemap.ts
export const robots = defineRobots({
  rules: [{ userAgent: "*", allow: "/", disallow: "/_vitals" }],
});
