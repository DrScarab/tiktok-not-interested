# TikTok Not Interested Button

A userscript that adds a direct **Not interested** button to the action bar of
each video on the TikTok web app. Instead of opening the video's `•••` menu and
finding the **Not interested** item yourself, you can dismiss a video from your
feed with a single click on the 🤮 button.

## Features

- Injects a **Not interested** button under each video's share icon.
- Triggers TikTok's own native **Not interested** flow, so TikTok sends its
  normal signed request and removes the video from the feed itself.
- The dismissed video disappears from the stream and the next video becomes
  active.
- Shows an error toast if TikTok's native menu option cannot be found.

## How it works

1. A `MutationObserver` plus a periodic check keeps a **Not interested** button
   injected into every rendered video article's action bar.
2. When clicked, the script opens the video's native `•••` menu
   (`[data-e2e="more-menu-icon"]`), waits for TikTok's popover, and clicks its
   native **Not interested** menu item
   (`[data-e2e="more-menu-popover_not-interested"]`).
3. TikTok handles the backend dismissal request and updates its own feed state,
   removing the video and advancing to the next one.

## Installation

Requires a userscript manager such as [Tampermonkey](https://www.tampermonkey.net/),
[Violentmonkey](https://violentmonkey.github.io/), or [Greasemonkey](https://greasespot.net/).

1. Install [Tampermonkey](https://www.tampermonkey.net/) for your browser.
2. Add a new script and paste the contents of
   [`tiktok-not-interested.user.js`](./tiktok-not-interested.user.js), **or**
   install directly from the raw URL:

   ```
   https://raw.githubusercontent.com/DrScarab/tiktok-not-interested/main/tiktok-not-interested.user.js
   ```

3. Visit `https://www.tiktok.com/` and scroll the For You feed. The
   **Not interested** button appears in each video's action bar.

## Compatibility

- **Browsers:** Chromium-based (Chrome, Edge, Brave) and Firefox with a
  userscript manager. Tested with Tampermonkey.
- **Site:** `https://www.tiktok.com/*` only.
- **Feed:** Works on feeds where TikTok's native menu offers **Not interested**
  (currently the **For You** feed).

## Known limitations / caveats

- Relies on TikTok's native menu DOM hooks (`more-menu-icon` and
  `more-menu-popover_not-interested`). If TikTok changes its UI, the script may
  need updating.
- If the native menu or its **Not interested** item does not appear within a
  few seconds, the script shows an error toast and leaves the video alone.
- On pages/feeds where TikTok does not offer a native **Not interested** option
  (e.g. some video detail pages), clicking the button will show an error toast.

## License

Released under the [MITNC-1.0 License](./LICENSE).
