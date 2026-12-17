# Mevein Performance Monitor

This optional Tampermonkey script measures browser animation frame intervals on the play page. It works even when both Toolkit builds are disabled. It is independent of the extension, the main userscript and MeveinX.

## Record a comparison

1. Open the [monitor script](mevein-performance.user.js), click **Raw** and install it in Tampermonkey. Leave the monitor enabled throughout the comparison.
2. Disable **both** the Toolkit extension and the Toolkit userscript. Reload Mevein and enter the game. Turning individual tools off still leaves Toolkit running.
3. Wait for loading to settle. Press **Alt + Shift + P** or choose **Performance monitor** in Tampermonkey. Select **Off**, a scene and a duration. Press **Start**. Hidden tabs pause recording. The run stops automatically. Stop or close early to save a partial run.
4. Enable only the Toolkit userscript or only the extension. Reload the game and repeat. Select the correct build manually. The monitor detects Toolkit presence but cannot distinguish the two builds. Keep window size, zoom, display, graphics settings, location and other extensions unchanged.
5. Repeat at least three times per scene and build, alternating the order. Compare the median of repeated results. **Save JSON** downloads the most recent 18 runs. **Clear** deletes the monitor history. The monitor does not upload data or log player names, chat, items, URLs or network payloads.

A completed Toolkit run compares against the latest completed Off run for the same scene, duration and viewport. The comparison cannot detect changes in enemy density, background load or game settings.

| Scene | Repeatable activity |
| --- | --- |
| Idle | Stay still with the same panels open for 60 seconds. |
| Combat | Repeat the same pull, skill rotation and camera view for 60 seconds. Record crowd size separately. |
| Inventory | Alternate the same two bag pages every two seconds for 60 seconds. Hover the same gear in the same order. |

## Interpret the log

- **FPS** is measured intervals divided by visible sample time. It reflects browser animation callbacks. Game rendering, server ticks and network latency can differ.
- **Median, P95 and P99** report frame intervals in milliseconds. Larger values indicate slower frames. Long frames exceed 50 ms. Each run ends after 65,536 intervals at most.
- **Sampling callback time** estimates time spent inside the monitor's frame callbacks. Timer precision can round this to zero. It excludes rendering, observer delivery, export and final aggregation.
- **Long tasks** count main-thread tasks lasting at least 50 ms. This metric does not measure total CPU use. For CPU analysis record the same interval in Chrome DevTools → Performance and compare Main thread time and Bottom-up self time. Run a control with the monitor closed.
- **Heap** contains the browser's approximate JavaScript heap at start and end where available. Garbage collection affects changes. For process CPU and memory use Chrome Task Manager. Unavailable counters are `null`.
- **Resources** count completed Resource Timing entries started in visible intervals. Transfer bytes may be zero for cached or cross-origin requests. These counts omit WebSocket messages and cannot attribute requests to Toolkit. Use DevTools → Network to inspect request initiators and timings. Do not share private captures.

## Development check

With Playwright and Chromium available, run `node scripts/check-performance.cjs`. The check uses local fixtures for all three scenes with Toolkit off and both builds separately. It compares Chromium's task duration during a short recording to the mean of equal windows before and after. Noise can produce negative differences. Use this to verify collection and estimate overhead, not to predict live gameplay performance.
