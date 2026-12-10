FROM python:3.11-slim

ENV DEBIAN_FRONTEND=noninteractive
ENV CHROME_BIN=/usr/bin/chromium

RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium chromium-driver \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /tests

COPY tests/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY tests/ ./
RUN mkdir -p /reports

CMD ["pytest", "-v", "--junitxml=/reports/report.xml", "test_app.py"]
