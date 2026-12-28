# Thank Deck

A standalone 5 × 3 Stream Deck thank-you queue for TikTok LIVE. No Workday Arcade process or shared files required.

## First run

1. Use the computer with the Stream Deck attached. Install Node.js 22 or newer and Stream Deck 7.1 or newer. The broadcast can run elsewhere.
2. Double-click **com.thankdeck.live.streamDeckPlugin** and approve installation in Stream Deck. Select the **Thank Deck** profile. If it is missing, create an empty 5 × 3 profile and drag **Thank Deck → Thank-you key** onto every key. Each key uses its physical position.
3. Double-click **Start Thank Deck.command** on macOS or **start.bat** on Windows. Keep the terminal open. Alternatively run `npm ci` and `npm start` in this folder. Open [the local controls](http://127.0.0.1:3015/).
4. Click **Test join** and **Test gift**, press the lit keys, try **Undo**, then clear test items before going LIVE. The browser works without hardware. “Plugin connected” indicates the plugin process connected, even when another profile is visible.
5. Enter the broadcasting username and press **Connect**. Disconnect when done. Stop the local server with Ctrl+C.

## Using the keys

| 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Any | Any | Any | Any | Any |
| Any | Any | Any | Any | Any |
| Any | Any | Clear all | Undo | Pending / open controls |

Hold the bottom-center **Clear all** key for two seconds, then release when it says **RELEASE**. Releasing early cancels. In the browser, click **Clear all** and confirm. This permanently removes all pending tasks, including overflow and battle reminders, and clears Undo history. The LIVE connection and viewer join history stay intact.

Join and gift names wrap onto up to two lines. Very long names end in an ellipsis. Hover over a browser key to read its full name. Green means a join. Purple and orange show gifts, with orange starting at 100 reported diamonds. Each viewer gets one join task per LIVE, even if they leave and return, you clear the queue, or the app reconnects or restarts. Matching uses TikTok account ID, falling back to handle and finally display name when necessary. Viewers sharing a display name can be merged if both lack account identifiers. A different LIVE room starts a fresh list. Each completed gift streak still gets a separate task. Repeated gift receipts are filtered for ten minutes within a connection session. All 12 task keys fill left to right, top to bottom. Battle announcements come first, then gifts, then joins, oldest first within each group. New gifts shift joins back into the waiting queue when the deck is full. Completing a task moves the remaining tasks forward. Pending includes overflow. Undo restores up to 50 completions and returns any displaced task to the queue. Pressing a key only updates your local queue.

The server listens only on 127.0.0.1 port 3015. The username, pending names, gifts, undo history, last joined room and room-specific hashes of viewer identifiers are saved locally in data/queue.json. Clear the queue between shows or accounts. Disconnect preserves the queue. Restarting requires clicking Connect again. Test items share the real queue.

TikTok events come from [TikTok-Live-Connector](https://github.com/zerodytrash/TikTok-Live-Connector), an unofficial integration using Euler Stream for signing. Events can be missed, especially during disconnects. The app retries after 30 seconds. If signing requires a key, supply EULER_API_KEY in the server environment. No TikTok password is required.

## Battle reminders

Red **ANNOUNCE** keys prompt you to speak to your viewers. Press to dismiss. Thank Deck sends no chat messages.

- **Target · 500 → 3×** means a goal of 500 could unlock triples. Check TikTok for the unit or gift requirement. A target without a reported amount says **Check LIVE**.
- **Doubles · 2× now** or **Triples · 3× now** appears when a successful task unlocks the reward and its reported start arrives. A reward with no target can also appear at its scheduled start.
- The prompt clears on settlement, expiry, battle end or disconnection. If no usable duration arrives, it expires after 60 seconds. Restarting discards battle prompts. Undo works only while the announcement remains relevant.
- Use **Test target**, **Test doubles** or **Test triples** to preview a red key for a minute. These controls share one test slot, separate from real battle reminders.

Detection uses the connector’s battle task messages. Connecting mid-battle or missing a start event can leave the reward type unknown. In that case no multiplier is inferred from chat or scores.

## Development

Run `npm ci`, then `npm test` for queue and event tests. With the server stopped, `npm run smoke` uses installed Google Chrome, an isolated data folder and a simulated Stream Deck host. Run `npm run pack` to regenerate the profile, validate and package the plugin with Elgato CLI. The plugin runs in Stream Deck's embedded Node runtime.

Gift names and values come from the LIVE events. If TikTok omits those fields, the key shows a generic gift or the default color. The optional paid gift catalog lookup stays disabled.
