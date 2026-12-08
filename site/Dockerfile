# The site of the smart-state family, as an image. Built from the root of
# the repository: its demos run the published @smart-state/* packages from
# npm, and its changelog page and version are read from the packages'
# CHANGELOG.md and package.json:
#
#   docker build -f site/Dockerfile -t smart-state-site .
#
# Two stages: go and bun in the builder, a small bun image to run. The render
# service renders pages from source, so the runtime keeps the pages and the
# production node_modules; go ships as one static binary in dist/.
FROM golang:1.27 AS build
COPY --from=oven/bun:1.4 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /repo/site

COPY site/package.json site/bun.lock* ./
RUN bun install --frozen-lockfile

COPY site/go.mod site/go.sum* ./
RUN go mod download

# the site, and what it reads of the packages at build time: their
# changelogs and the version (the code comes from npm)
COPY site /repo/site
COPY packages/core/package.json packages/core/CHANGELOG.m[d] /repo/packages/core/
COPY packages/react/package.json packages/react/CHANGELOG.m[d] /repo/packages/react/
COPY packages/vue/package.json packages/vue/CHANGELOG.m[d] /repo/packages/vue/
COPY packages/nuxt/package.json packages/nuxt/CHANGELOG.m[d] /repo/packages/nuxt/
COPY packages/solid/package.json packages/solid/CHANGELOG.m[d] /repo/packages/solid/
COPY packages/svelte/package.json packages/svelte/CHANGELOG.m[d] /repo/packages/svelte/
ENV CGO_ENABLED=0
RUN bun run build

# everything the render service reads at run time, which is the app's own
# source. Chosen by what is left out, not by a list of what to take: a list
# goes stale the day somebody adds a directory, the image still builds, and
# the page that imports from it fails on its first request
RUN mkdir /out \
 && for f in * .borgo; do \
      case "$f" in \
        node_modules|scripts|docs|deploy|main.go|go.mod|go.sum|Dockerfile*|README.md) ;; \
        *) cp -r "$f" /out/ ;; \
      esac; \
    done \
 && rm -rf /out/.borgo/cache \
 && cd /out && bun install --production --frozen-lockfile

FROM oven/bun:1.4-slim
ARG VERSION=dev
LABEL org.opencontainers.image.title="smart-state-site" \
      org.opencontainers.image.description="The site of the smart-state family, a borgo app" \
      org.opencontainers.image.source="https://github.com/LuigiDavideMicca/smart-state" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="$VERSION"
WORKDIR /app
ENV NODE_ENV=production
# bun's outbound fetch pool defaults to 256 requests, and the render
# service holds one for the life of every api call a loader makes.
# it must be set in the environment: bun reads it when the process starts
ENV BUN_CONFIG_MAX_HTTP_REQUESTS=16384
USER bun
COPY --from=build --chown=bun:bun /out /app
EXPOSE 3000
# borgo start supervises both processes: it renders, and the go binary it
# spawns answers the port exposed above
CMD ["bun", "run", "start"]
