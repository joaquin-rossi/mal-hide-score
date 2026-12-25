# mal-hide-score

Chrome extension that hides anime and manga scores on [MyAnimeList](https://myanimelist.net) to avoid spoilers.

![Revealing a score by hovering and changing the options in the popup](docs/demo.gif)

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/myanimelist-hide-score/fcahfldkeomchlpdcohjnmfpemmjbhnb).

## Usage

Scores are replaced with `-` on anime and manga pages, the home page, search results, rankings, people pages, and season, genre and studio lists. The score distribution on the stats page is hidden too.

To reveal something, keep the pointer over it (or press and hold on a touchscreen), or focus it and press Enter. Click it to hide it again.

In the extension popup you can:

- Turn the extension off without uninstalling it.
- **Above or below hint**: instead of `-`, show only whether the score is below (`< 7`) or at least (`≥ 7`) the number you choose.
- **Hide ranking**: also replace the ranking with `-`. On by default.
- **Hover to reveal**: choose how long it takes to reveal a score.
- **Don't hide titles I've marked as**: keep scores visible depending on the title's status in your list, by default On hold, Completed and Dropped.

## Development

Open `chrome://extensions`, enable developer mode, choose "Load unpacked" and select `src/`.

```sh
npm install
npx playwright install chromium
npm run lint
npm test
```

The tests load the extension in Chromium and use simplified copies of MyAnimeList pages, in `tests/pages/`.

`make dist` builds the zip for the Chrome Web Store.

To release a version, update `version` in `src/manifest.json`, merge it, and push a matching tag, such as `v1.1.0`. GitHub Actions runs the tests and creates the release with the zip.

## Privacy

The extension does not collect any data. See the [privacy policy](PRIVACY.md).
