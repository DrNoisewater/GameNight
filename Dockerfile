# Stage 1: build the old-TV version of the pages (LG webOS 5 = Chromium 68). The app itself has no dependencies.
FROM public.ecr.aws/docker/library/node:22-alpine AS legacy
WORKDIR /b
COPY public ./public
COPY tools ./tools
RUN sh tools/build-legacy.sh

FROM public.ecr.aws/docker/library/node:22-alpine
ARG APP_VERSION=dev
LABEL org.opencontainers.image.source=https://github.com/DrNoisewater/GameNight
# Auto-updates wait until nobody is playing (see tools/pre-update.sh).
LABEL com.centurylinklabs.watchtower.lifecycle.pre-update="/bin/sh /app/pre-update.sh"
WORKDIR /app
# No npm install needed: Game Night has zero dependencies.
COPY server.js tools/pre-update.sh ./
COPY games ./games
COPY vendor ./vendor
COPY lib ./lib
COPY data ./data
COPY public ./public
COPY --from=legacy /b/public/js/legacy/tv.js /b/public/js/legacy/play.js ./public/js/legacy/
ENV PORT=8080 NODE_ENV=production APP_VERSION=$APP_VERSION
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
CMD ["node", "server.js"]
