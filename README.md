# Snowline

**[Try the live demo](https://codename-harsh.github.io/snow-scroll-rendering-investigation/)** · [Measurements](measurements.csv) · [Playwright tests](tests/demo.spec.js)

I was reading a solution on LeetCode when a strip of snow slid across a line of C++. The moment I stopped scrolling, it snapped back. I wanted to keep the winter effect and figure out why the two layers could get out of sync.

Try **Run scroll**, then **Run resize**. You can also scroll either pane or drag the width slider. Both cards receive the same input. Watch the white ridge and compare the peak offsets.

[![In the demo, snow covers the function on the left. It stays on the header on the right.](comparison.png)](https://codename-harsh.github.io/snow-scroll-rendering-investigation/)

*This screenshot shows the independent demo mid-scroll. It intentionally waits 220 ms between overlay updates to make the effect easy to see. The numbers below come from separate browser recordings of the original site and local patches.*

## Two things went wrong

In one Edge frame, the card had moved to y=381 while the snow was still at y=477. All 79 sampled canvas translations matched the card when they ran. The gap opened **between draws**. The card moved in a nested scroll container. The old snow pixels were on a viewport canvas.

I kept the airborne flakes separate and moved the settled snow into the card’s scrolling container. That fixed the vertical slip. Dragging the pane divider then revealed a second problem. The left edge moved with the card while the canvas kept its old width. In Brave, the other end fell 34 px short.

My next attempt used `ResizeObserver` and pixel widths. It worked in the Chromium captures, but I could still see overhang in Firefox. The final prototype lets CSS size the canvas to `100%` when the card fills its parent. A border-box observer updates positioning and handles inset or narrower cards. The bitmap stays visible until the renderer draws again. On the original page the card clips its children, so the prototype uses a sibling inside a positioned wrapper. This demo can use a simpler child with `width: 100%` and redraw on resize. See [lab.js](docs/lab.js) and [the CSS](docs/style.css).

## Measurements

Peak absolute displacement from the resting position, in CSS pixels. Each row compares one pair of recorded runs on Windows, with three input cycles per run.

| Test | Original positioning | Local patch |
| --- | ---: | ---: |
| Edge 159 · scroll | 96 | <1 |
| Brave 1.101.66 · scroll | 96 | <1 |
| Firefox 162 · scroll | 77.5 | 1 |
| Firefox 162 · reduced motion scroll | 230.5 | 0.5 |
| Edge 159 · pane resize | 35 | 1 |
| Brave 1.101.66 · pane resize | 35 | 1 |

- **Scroll** — 18 Playwright wheel inputs per run, native snow buildup and the first patch. A small marker identified the card in video. The detector measured the bright ridge relative to the marker and subtracted the resting offset. Subpixel estimates in [the CSV](measurements.csv) reflect calibration and rounding.
- **Resize** — 60 pointer moves, dragging the divider 168 px and back three times. Both versions started at 72% snow depth for visibility. The detector compared the left, top and right edges in CDP frames. It could resolve 270/282 Brave and 337/338 Edge baseline frames. Those 13 missing observations are excluded. All 706 Brave and 683 Edge frames with the final width rule were measurable. Each run used the initial resting inset at either end to calibrate the measurement.
- **Firefox resize** — A separate, slower Playwright screenshot check saw at least 16 px of drift before and a peak of 1 px after. Only 16 baseline and 18 final screenshots were captured. Two baseline samples reached the crop edge, so the true maximum might be larger. These samples are too sparse for a direct comparison with Chromium.
- **Detector checks** — I caught two mistakes by looking at the screenshots. An early scan stopped short of the Firefox scrollbar. Another mistook text artifacts around the language label for the card boundary. I widened the scan, marked clipped observations as lower bounds and looked for the header and code background together from outside the card. I reran the same detector on every resize recording. The difference between 1 and 2 px is within the sensitivity of this method.
- **Visibility** — A blank layer could appear perfectly aligned. I repeated the scroll check in Edge with the final patch and the same 72% head start. All 683 sampled columns showed snow in each of 227 captured frames. No vertical gap was detected in that run.

The CSV uses `before` for original positioning, `local` for the scrolling patch and `local-observer` for pixel sizing with a resize observer and `css-width` for the final revision. The `clipped` column counts observations with only a lower bound at the right crop edge. Tracked frames are marked frames in the wheel recordings and all captured samples in the resize and visibility checks. Counts vary with run length. Capture can miss presented frames. These are observations from one solution, one viewport (1536 × 800) and one build. Brave logged 26 dropped-frame events after the first patch versus 9 before, over different durations. Performance needs a separate profile.

## Run it locally

Open [docs/index.html](docs/index.html) directly. The demo runs offline with no build step. Its live counters use the card and canvas bounding boxes. The browser tests also read the canvas pixels to catch an empty strip.

With Node.js 20+ installed, run the following from the repository root.

```sh
npm ci
npx playwright install chromium firefox
npm test
```

Set `ENGINE=firefox` to test Firefox, `CHANNEL=msedge` for installed Edge, or `BROWSER_PATH` to your Brave executable. Use one at a time. Set `DEMO_URL` to the Pages URL to test the deployed version. The tests exercise this model only.

Independent project by [Harshvardhan Singh](https://github.com/codename-harsh) · [LinkedIn](https://www.linkedin.com/in/codenameharsh07/). I used Codex to help develop the prototype and automate the tests. This is a locally tested proposal. LeetCode has not reviewed or deployed it as part of this project.
