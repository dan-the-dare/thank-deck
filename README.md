# Thank Deck

Thank Deck shows who joined your TikTok LIVE, who sent gifts, and when to announce battle bonuses. Thank someone out loud, then click their name to clear it. **Nothing is posted in chat.**

Use it in a browser on **macOS, Windows, or Linux**. You can stream from your phone while keeping Thank Deck open on your computer. A physical Stream Deck is optional.

## Download Thank Deck

1. On your computer, [download Thank-Deck.zip](https://github.com/dan-the-dare/thank-deck/raw/refs/heads/main/Thank-Deck.zip). If you scanned the QR code on your phone, open **github.com/dan-the-dare/thank-deck** on your computer first.
2. Create a folder called **Thank Deck** in Documents. Move the ZIP into it. The ZIP contains several files that need to stay together.
3. Follow the instructions for [Mac](#macos), [Windows](#windows), or [Linux](#linux). You'll need internet access for setup and LIVE events. You can practice before going live.

## macOS

1. Open [Node.js downloads](https://nodejs.org/en/download). Choose **LTS** and the **macOS Installer (.pkg)**. Open the installer and follow the prompts. Node.js runs Thank Deck on your Mac.
2. In Finder, double-click **Thank-Deck.zip**. Open the extracted folder.
3. Double-click **Start Thank Deck.command**. Keep the Terminal window open. The first launch downloads the files Thank Deck needs and may take a minute.
4. When the controls open in your browser, [try a practice run](#practice-before-going-live). Use the same launcher next time.

If the launcher won't open, open **Terminal** with Spotlight. Type `cd` followed by a space, drag the folder containing **server.js** from Finder into Terminal, then press Return. Follow the [manual start steps](#manual-start).

## Windows

1. Open [Node.js downloads](https://nodejs.org/en/download). Choose **LTS** and the **Windows Installer (.msi)**. Open it and accept the default settings.
2. In File Explorer, right-click **Thank-Deck.zip**, choose **Extract All**, then **Extract**. Open the extracted folder.
3. Double-click **start.bat**. If extensions are hidden, look for **start** with the type **Windows Batch File**. Leave the command window open while using Thank Deck. The first launch downloads the files it needs.
4. When the controls open in your browser, [try a practice run](#practice-before-going-live). Double-click the same file next time.

If the window closes, open the folder containing **server.js**, click File Explorer's address bar, type `cmd`, and press Enter. Follow the [manual start steps](#manual-start) so you can see any error.

## Linux

1. Open [Node.js downloads](https://nodejs.org/en/download). Choose **LTS**, **Linux**, **nvm**, and **npm**. Open Terminal from your applications menu. Copy the installation commands shown on the Node.js page into Terminal, one line at a time, pressing Enter after each. These install Node.js and its helper, npm.
2. Right-click **Thank-Deck.zip** in your file manager and choose **Extract Here**. Open the folder containing **server.js**.
3. Right-click an empty space in that folder and choose **Open in Terminal**. If that option is missing, open Terminal, type `cd` followed by a space, drag the folder into the window and press Enter.
4. Follow the manual steps below. On Linux, use the browser controls. The included Stream Deck plugin is for Mac and Windows.

### Manual start

In the window you opened in the Thank Deck folder, paste each command separately and press Enter. Wait for the first one to finish before starting the second.

1. **First time only**, download the required files.

   ```sh
   npm ci --omit=dev
   ```

2. **Every time**, start Thank Deck.

   ```sh
   npm start
   ```

3. Leave the window open and visit [http://127.0.0.1:3015/](http://127.0.0.1:3015/) in a browser on that computer. This address only works while Thank Deck is running.

## Practice before going live

1. Click **+ Test join** and **+ Test gift**. A green name is a join. Purple and orange are gifts. Gifts move ahead of joins.
2. Click a name to mark it done. Click **Undo** to bring it back.
3. Click **Test doubles** to see a red battle reminder. Read it aloud and click it to dismiss it.
4. Click **Clear all** and confirm to remove the practice items. This also removes any real pending names and undo history, so practice before connecting.

## Use it during a LIVE

1. Start your TikTok LIVE. Enter the broadcasting account's **@username** in Thank Deck and click **Connect**. You don't need your TikTok password.
2. Read the red reminders first, then thank gift senders and welcome new viewers. Click each item as you finish. More names appear as space opens up.
3. Click **Disconnect** when you're done. Pending names stay saved. Use **Clear all** if you want to start the next show with an empty list.
4. To stop Thank Deck, click the Terminal or command window and press **Ctrl+C**, even on Mac. If Windows asks whether to end the batch job, press **Y** and Enter.

## Optional Stream Deck setup for Mac and Windows

1. Plug a 5 × 3 Stream Deck into the computer running Thank Deck. Check [Elgato's system requirements](https://help.elgato.com/hc/en-us/articles/34512594204049-Elgato-Stream-Deck-Software-System-Requirements) and install [Stream Deck software](https://www.elgato.com/downloads) version 7.1 or newer.
2. Open Stream Deck. In the extracted Thank Deck folder, double-click **com.thankdeck.live.streamDeckPlugin** and approve installation.
3. Choose the **Thank Deck** profile. If missing, create an empty 5 × 3 profile and drag **Thank Deck → Thank-you key** onto each of the 15 buttons. Each button's position determines its job.
4. Start Thank Deck as described above. Click **+ Test join** in the browser, then press the lit physical key. If only the browser responds, check the selected profile. **Plugin connected** can appear even when a different profile is showing.

## Troubleshooting

- **No browser window?** Keep the launcher open and visit [the controls](http://127.0.0.1:3015/) on the same computer. If the page won't load, check the launcher window for errors.
- **“node” or “npm” not found?** Close the window and open a new one after installing Node.js. Use Node.js 22 or newer with npm.
- **No names appearing?** Check that the account is live and the username is correct. Try **Disconnect**, then **Connect**. The connection service can miss events.
- **Address already in use?** Thank Deck may already be running. Try opening the controls before launching it again.

## How the keys work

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
