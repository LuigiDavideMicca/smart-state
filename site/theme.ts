import { defineTheme } from "borgo-framework";

// light, dark, or as the visitor's system says until they choose: the choice
// is a cookie the server reads, so the document leaves already painted right
export const theme = defineTheme({ default: "system" });
