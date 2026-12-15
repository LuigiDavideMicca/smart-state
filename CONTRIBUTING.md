# Contributing

Thank you for helping. Issues and pull requests are welcome.

## Setup

```bash
bun install
bun run verify   # build, typecheck, tests, size budget, pack
```

Bun 1.4.5 or later. `bun run smoke` installs the packed tarballs into fresh apps for every framework, and `cd packages/browser && npx playwright test` runs every binding in real browsers.

## Where things are

- `packages/core`: the engine every binding uses.
- `packages/react`, `vue`, `nuxt`, `solid`, `svelte`: the bindings.
- `packages/conformance`: one behaviour suite run against every binding. A change of behaviour belongs here first.
- `packages/browser`: the real-browser suite.
- `site`: the documentation site.

## Pull requests

- One change per pull request, with a test that fails without it.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`fix:`, `feat:`, `docs:`…): releases are made from them.
- The stored format is a promise across majors (see the [stability policy](https://smart-state.luigimicca.com/docs/stability)): the fixtures in `packages/core/tests/fixtures` must keep passing unchanged.
- Keep each binding within its size budget (`bun run size`).
