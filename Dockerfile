FROM node:22-alpine
ARG APP_VERSION=dev
LABEL org.opencontainers.image.source=https://github.com/DrNoisewater/GameNight
WORKDIR /app
# No npm install needed: Game Night has zero dependencies.
COPY server.js ./
COPY games ./games
COPY vendor ./vendor
COPY lib ./lib
COPY data ./data
COPY public ./public
# Tables in progress are saved here when the container stops (see docker-compose.yml for the volume).
RUN mkdir -p /app/state && chown node:node /app/state
ENV PORT=8080 NODE_ENV=production APP_VERSION=$APP_VERSION
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
CMD ["node", "server.js"]
