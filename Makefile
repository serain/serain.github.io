# Local preview in a container with the same gems GitHub Pages uses.
# GitHub Pages itself builds and deploys the site on every push to master.
#   make serve    http://localhost:4000
#   make drafts   same, including _drafts/
IMAGE := serain-blog

.PHONY: image serve drafts
image:
	docker build -q -t $(IMAGE) .

serve: image
	docker run --rm -it -p 4000:4000 -v "$(CURDIR):/site" $(IMAGE) \
		jekyll serve --host 0.0.0.0

drafts: image
	docker run --rm -it -p 4000:4000 -v "$(CURDIR):/site" $(IMAGE) \
		jekyll serve --host 0.0.0.0 --drafts
