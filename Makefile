.PHONY: all dist icons

all:

dist:
	rm -f mal-hide-score.zip
	cd src && zip -r ../mal-hide-score.zip . -x "*.DS_Store"

icons:
	magick src/icons/128.png -resize 16x16 src/icons/16.png
	magick src/icons/128.png -resize 48x48 src/icons/48.png
