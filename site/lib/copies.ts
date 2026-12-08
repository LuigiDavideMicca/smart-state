import type { SiteCopy } from "@/lib/copy";
import type { ChildId } from "@/lib/sites";
import { copy as react } from "@/sites/react/copy";
import { copy as vue } from "@/sites/vue/copy";
import { copy as nuxt } from "@/sites/nuxt/copy";
import { copy as solid } from "@/sites/solid/copy";
import { copy as svelte } from "@/sites/svelte/copy";

// the words of the five framework sites, by site (server only)
export const COPY: Record<ChildId, SiteCopy> = { react, vue, nuxt, solid, svelte };
