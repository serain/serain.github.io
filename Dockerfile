# Jekyll with GitHub Pages' gem set, for local previews (see Makefile).
FROM ruby:3.1-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential git libssl-dev zlib1g-dev \
 && gem install github-pages webrick \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /site
