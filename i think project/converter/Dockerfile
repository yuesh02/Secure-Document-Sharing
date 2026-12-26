FROM debian:bookworm-slim
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y && apt-get install -y --no-install-recommends libreoffice-writer python3 fonts-liberation && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/converter
COPY convert.py worker.py ./
USER 65534:65534
ENV HOME=/tmp PORT=8090 PYTHONDONTWRITEBYTECODE=1
EXPOSE 8090
CMD ["python3","worker.py"]
