# Security policy

## Supported versions

The latest 1.x release gets security fixes. Older 0.x releases do not.

## Reporting a vulnerability

Please report it privately, through [GitHub's private vulnerability reporting](https://github.com/LuigiDavideMicca/smart-state/security/advisories/new), not in a public issue. Include the package and version, what an attacker can do, and how to reproduce it.

You get an answer within a week. A fix is released as soon as it is ready, with an advisory that credits you unless you prefer otherwise.

## Scope

smart-state reads and writes browser storage and cookies. What it persists can be read by any script on the page: that is how browser storage works, not a vulnerability. See [security notes](https://smart-state.luigimicca.com/docs/security) for what not to persist.
