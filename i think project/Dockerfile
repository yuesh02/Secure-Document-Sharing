FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
RUN mvn -B verify && cp target/secure-print-*.jar /app.jar

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y && apt-get install -y --no-install-recommends curl util-linux && rm -rf /var/lib/apt/lists/*     && mkdir storage && chown 10001:10001 storage
COPY --from=build /app.jar app.jar
COPY docker-start.sh /app/docker-start.sh
ENV PORT=8080 STORAGE_DIRECTORY=/app/storage
EXPOSE 8080
ENTRYPOINT ["/bin/sh", "/app/docker-start.sh"]
