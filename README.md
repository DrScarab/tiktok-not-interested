# TikTok Not Interested Button

> **⚠️ Alpha software.** This is an early-stage proof of concept. It is
> experimental, may break, and **currently only works on the For You feed**.

A userscript that adds a direct **Not Interested** button to the action bar of
each video on the TikTok web app. Instead of tapping the share menu and digging
through an overflow menu, you can dismiss a video from your For You feed with a
single click.

## Features

- Injects a **Not interested** button next to each video's share icon.
- Sends the request through TikTok's own `/api/dislike/item/` endpoint, so the
  platform registers the dismissal natively and the video is removed from your
  feed.
- Show a toast confirming the action (or an error if it fails).
- Marks already-dismissed videos with a checkmark and darker styling.

## How it works

1. The script watches for feed data on the page. It seeds its list of videos
   from TikTok's server-rendered state (SSR) and then intercepts the feed API
   responses (`/recommend/item_list`, `/reflow/recommend/item_list`,
   `/preload/item_list`) to keep its internal index in sync as you scroll.
2. For each video article on the page, it reads the React fiber tree to match a
   given `article` element to its position in the feed, looking up the
   corresponding `item_id` and `author_id`.
3. When you click **Not interested**, it POSTs the item to
   `/api/dislike/item/` using the page's CSRF token and your session cookies.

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
- **Feed:** Currently the **For You** feed only, because the script relies on
  TikTok's recommendation feed endpoint to identify videos. Other feeds
  (Following, Search, etc.) are **not supported yet**.

## Known limitations / caveats

- Alpha quality and experimental — expect breakage when TikTok changes its UI
  or the `/api/dislike/item/` endpoint.
- The feed-index matching relies on the internal React fiber structure, which
  is fragile and may break if TikTok updates its components.
- The script's internal feed index is bounded (it only inspects the feed API
  responses it sees), so videos that never appear in a captured feed response
  may not get a button.

## License

Released under the [MIT License](./LICENSE).
