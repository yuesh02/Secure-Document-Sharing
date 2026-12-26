FROM ubuntu:26.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
       libreoffice-writer-nogui python3 fonts-liberation \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/converter
COPY convert.py worker.py ./
# The base image bundles Pebble. This container starts its single process directly.
RUN rm -f /usr/bin/pebble
USER 65534:65534
ENV HOME=/tmp PORT=8090 PYTHONDONTWRITEBYTECODE=1
EXPOSE 8090
CMD ["python3","worker.py"]
