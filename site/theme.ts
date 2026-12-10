import { defineTheme } from "borgo-framework";

// light, dark, or as the visitor's system says until they choose: the choice
// is a cookie the server reads, so the document leaves already painted right
// a choice the site's toggle kept in localStorage before theme.ts is carried
// into the cookie once, by borgo's script (1.4.1), and the entry removed
export const theme = defineTheme({ default: "system", migrateFrom: "smart-state-site:theme" });
