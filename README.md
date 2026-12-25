# mal-hide-score

Chrome extension that hides anime scores on [MyAnimeList](https://myanimelist.net) to avoid spoilers.

![](docs/demo.gif)

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/myanimelist-hide-score/fcahfldkeomchlpdcohjnmfpemmjbhnb).

## Usage

- Scores are replaced with `-` on anime pages and on the season and genre lists.
- The score distribution on the stats page is hidden too.
- Hover over anything hidden for 2 seconds to reveal it. Click it to hide it again.
- In the extension popup:
  - **Cutoff** shows whether the score is below (`< 7`) or at least (`≥ 7`) the number you choose.
  - **Hide ranking** also replaces the anime's ranking with `-`.

## Development

Open `chrome://extensions`, enable developer mode, choose "Load unpacked" and select `src/`.

`make dist` builds the zip for the Chrome Web Store.
