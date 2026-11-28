# alxk's stdout

Source for [alex.kaskaso.li](https://alex.kaskaso.li). Jekyll, built and
deployed by GitHub Pages on every push to `master`.

- `make serve` previews the site at http://localhost:4000 in a container
  with GitHub Pages' gem set (`make drafts` includes `_drafts/`).
- Posts live in `_posts/`. A post's abstract goes in its `description`
  (markdown allowed), never in the body: it is the summary on the home page
  and is rendered as the "TL;DR:" line above the post body.
- Post topics are in `_data/tags.yml`; papers, talks and projects in
  `_data/work.yml`.
- `_riffs/` holds the design explorations behind the current theme
  (ignored by Jekyll); `_riffs/build.sh <name> <outdir> [port]` previews one.
