FROM node:22-alpine AS build
WORKDIR /build
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public public
COPY src src
ENV VITE_API_BASE_URL=/api
RUN npm run build

FROM golang:1.27.5-alpine AS proxy
WORKDIR /src
RUN go mod init printshare.local/portal && \
    go get github.com/caddyserver/caddy/v2/cmd/caddy@v2.11.9 \
           golang.org/x/net@v0.64.0 github.com/klauspost/compress@v1.20.2 && \
    CGO_ENABLED=0 go build -trimpath -o /caddy github.com/caddyserver/caddy/v2/cmd/caddy

RUN go get github.com/smallstep/certificates/acme@v0.31.0 golang.org/x/net@v0.65.0 \
           github.com/smallstep/cli-utils@v0.13.0 go.step.sm/crypto@v0.96.1
RUN CGO_ENABLED=0 go build -mod=mod -trimpath -o /caddy github.com/caddyserver/caddy/v2/cmd/caddy

FROM alpine:3.25
RUN apk upgrade --no-cache && apk add --no-cache ca-certificates
COPY --from=proxy /caddy /usr/bin/caddy
ENV XDG_DATA_HOME=/data XDG_CONFIG_HOME=/config
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /build/dist /srv
ENV PORT=8080 API_UPSTREAM=api:8080
CMD ["sh", "-ec", "export SITE_ADDRESS=${SITE_ADDRESS:-:${PORT}}; exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile"]
EXPOSE 8080
