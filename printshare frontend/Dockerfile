FROM node:22-alpine AS build
WORKDIR /build
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public public
COPY src src
ENV VITE_API_BASE_URL=/api
RUN npm run build

FROM caddy:2-alpine
RUN apk upgrade --no-cache
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /build/dist /srv
ENV PORT=8080 API_UPSTREAM=api:8080
CMD ["sh", "-ec", "export SITE_ADDRESS=${SITE_ADDRESS:-:${PORT}}; exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile"]
EXPOSE 8080
