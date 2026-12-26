FROM mysql:8.4 AS upstream
FROM ubuntu:26.04
# Keep the server and the existing named volume on MySQL 8.4.
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y \
    && DEBIAN_FRONTEND=noninteractive apt-get install --no-install-recommends -y \
       mysql-server-core mysql-client-core tzdata openssl ca-certificates \
    && mysqld --version | grep -F 'Ver 8.4.' \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 999 mysql && useradd --uid 999 --gid 999 -M -d /var/lib/mysql mysql \
    && mkdir -p /var/lib/mysql /var/run/mysqld /docker-entrypoint-initdb.d \
    && chown mysql:mysql /var/lib/mysql /var/run/mysqld
COPY --from=upstream /usr/local/bin/docker-entrypoint.sh /usr/local/bin/
# The base image bundles Pebble. This container starts its single process directly.
RUN rm -f /usr/bin/pebble
USER mysql
EXPOSE 3306
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["mysqld","--datadir=/var/lib/mysql","--socket=/var/run/mysqld/mysqld.sock","--pid-file=/var/run/mysqld/mysqld.pid","--secure-file-priv=NULL"]
