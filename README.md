# Thank Deck

Thank Deck shows who joined your TikTok LIVE, who sent gifts, and when to announce battle bonuses. Thank someone out loud, then click their name to clear it. **Nothing is posted in chat.**

Use it in a browser on **macOS, Windows, or Linux**. You can stream from your phone while keeping Thank Deck open on your computer. A physical Stream Deck is optional.

## Install once

Choose [macOS](#macos), [Windows](#windows), or [Linux](#linux). A package manager downloads and installs software for you. Your computer's package manager sets up **npm**, which installs Thank Deck directly from this GitHub project.

Copy one command at a time. Press **Enter** after each and wait for the prompt to return. If you see an error, stop and check [Troubleshooting](#troubleshooting).

### macOS

1. Press **Command + Space**, type **Terminal**, and press Return. If you don't have [Homebrew](https://brew.sh/), follow its **Install Homebrew** instructions first, including the **Next steps** shown in Terminal.
2. Use Homebrew to install Node.js, which includes npm.

   ```sh
   brew install node
   ```

3. Install Thank Deck in your home folder.

   ```sh
   npm install --prefix "$HOME/ThankDeck" https://codeload.github.com/dan-the-dare/thank-deck/tar.gz/refs/heads/main
   ```

4. Go to [Start Thank Deck](#start-thank-deck).

### Windows

1. Open **Start**, type **PowerShell**, and open **Windows PowerShell**. Use WinGet to install the long-term support version of Node.js. Approve the installation if prompted.

   ```powershell
   winget install --id OpenJS.NodeJS.LTS --exact
   ```

2. Close the entire PowerShell or Terminal window and open PowerShell again so Windows can find npm.
3. Install Thank Deck in your home folder.

   ```powershell
   npm.cmd install --prefix "$HOME/ThankDeck" https://codeload.github.com/dan-the-dare/thank-deck/tar.gz/refs/heads/main
   ```

4. Go to [Start Thank Deck](#start-thank-deck).

### Linux

These steps use **APT** on Ubuntu and Debian. Use the browser controls on Linux.

1. Open **Terminal** from your applications menu. Refresh the list of available packages. If asked, type your computer password and press Enter. It's normal for nothing to appear as you type.

   ```sh
   sudo apt update
   ```

2. Install npm. Press **Y** and Enter if asked to continue.

   ```sh
   sudo apt install npm
   ```

3. Install Thank Deck with its own copy of Node.js 24. This lets it run even if APT supplied an older version of Node.js. Run this command without `sudo`.

   ```sh
   npm install --prefix "$HOME/ThankDeck" node@24 https://codeload.github.com/dan-the-dare/thank-deck/tar.gz/refs/heads/main
   ```

## Start Thank Deck

Use these steps every time, including your first run. You only need the command for your computer.

**Mac or Linux** — open Terminal and run

```sh
npm --prefix "$HOME/ThankDeck/node_modules/thank-deck" start
```

**Windows** — open PowerShell and run

```powershell
npm.cmd --prefix "$HOME/ThankDeck/node_modules/thank-deck" start
```

Leave the window open. When you see **Thank Deck** and a web address, open [the controls](http://127.0.0.1:3015/) in a browser on that same computer. Bookmark the page for next time.

## Practice before going live

1. Click **+ Test join**, **+ Test host gift** and **+ Test panelist gift**. A green name is a join. Purple and orange are gifts: a filled key is a gift to the host, and a dashed outline is a gift to a panelist. Gifts move ahead of joins.
2. Click a name to mark it done. Click **Undo** to bring it back.
3. Click **Test doubles** to see a red battle reminder. Read it aloud and click it to dismiss it.
4. Click **Clear all** and confirm to remove the practice items. This also removes any real pending names and undo history, so practice before connecting.

## Use it during a LIVE

1. Start your TikTok LIVE. Enter the broadcasting account's **@username** in Thank Deck and click **Connect**. You don't need your TikTok password.
2. Read the red reminders first, then thank gift senders and welcome new viewers. Click each item as you finish. More names appear as space opens up.
3. Click **Disconnect** when you're done. Pending names stay saved. Use **Clear all** if you want to start the next show with an empty list.
4. To stop Thank Deck, click the Terminal or command window and press **Ctrl+C**, even on Mac. If Windows asks whether to end the batch job, press **Y** and Enter.

### Too many joins?

Turn off **Show a button for each person who joins** above the keys. Join buttons disappear from the browser and the Stream Deck, leaving room for gifts and battle reminders. The setting is on by default and is remembered after a restart. People who join while it's off are skipped. Joins that were already waiting come back when you turn it on again, unless you use **Clear all** first.

### Add your own reminders

Under **Reminders**, type a message such as **Tap, repost, and share**, choose how many minutes to wait, and click **Add**. A yellow button appears right away in the browser and on the Stream Deck. Say it out loud, then press it to clear it. It comes back after the wait, counted from when you cleared it. A reminder you haven't cleared never adds a second button.

Edit the text or minutes at any time, or click **Remove** to stop it. You can have up to 8 reminders of 50 characters each, repeating every 1 to 240 minutes. They are saved between shows and keep running while Thank Deck is open, even when you're not connected to a LIVE. **Clear all** clears reminder buttons and restarts their waits, but keeps the reminders themselves. Nothing is posted in chat.

### Remind viewers about Heart Me and Subscribe

Two minutes after a viewer joins, Thank Deck assumes they're still watching. It shows separate yellow **Daily Heart Me?** and **Subscribe?** buttons with their name for actions it hasn't confirmed. Phrase the reminder as “if you haven’t already,” then tap the button to dismiss it. A Heart Me sent to you that day or a confirmed subscription signal clears its matching prompt automatically. Thank Deck can miss gifts sent before it connected and subscriptions TikTok doesn't report.

Viewer prompts work with join thank-yous turned off. They are held in memory for the current LIVE and hidden when disconnected. Rejoining the same LIVE won't schedule a second reminder while the app is running. **Clear all** also cancels viewer prompts still waiting for their two-minute timer. Daily Heart Me uses the computer's local date.

## Optional Stream Deck setup for Mac and Windows

Connect your Stream Deck to the computer running Thank Deck. If your device already appears in Stream Deck software 7.1 or newer, skip the first step.

1. Install [Elgato's Stream Deck software](https://help.elgato.com/hc/en-us/articles/34512594204049-Elgato-Stream-Deck-Software-System-Requirements) in a second window using the command for your computer.

   **Mac — Terminal**

   ```sh
   brew install --cask elgato-stream-deck
   ```

   **Windows — PowerShell**

   ```powershell
   winget install --id Elgato.StreamDeck --exact
   ```

2. Open the Stream Deck app. Use the command below to open the plugin that npm installed with Thank Deck. Approve the prompt in Stream Deck.

   **Mac — Terminal**

   ```sh
   open "$HOME/ThankDeck/node_modules/thank-deck/com.thankdeck.live.streamDeckPlugin"
   ```

   **Windows — PowerShell**

   ```powershell
   Invoke-Item "$HOME/ThankDeck/node_modules/thank-deck/com.thankdeck.live.streamDeckPlugin"
   ```

3. Select your device in the Stream Deck app, then choose its profile from the table. For Stream Deck Mobile, another model with LCD keys, or a missing profile, create a blank profile and drag **Thank Deck → Thank-you key** onto each display key. Thank Deck uses your device's grid to assign each key a job.
4. [Start Thank Deck](#start-thank-deck). Click **+ Test join** in the browser, then press the lit key. If only the browser responds, check the selected profile. **Plugin connected** can appear even when a different profile is showing.

| Device | Profile | Task keys |
|---|---|---:|
| Mini (6 keys) | Thank Deck (Mini) | 5 |
| Neo (8 keys) | Thank Deck (Neo) | 7 |
| + (8 keys) | Thank Deck (+) | 7 |
| Original and MK.2 (15 keys) | Thank Deck | 12 |
| XL (32 keys) | Thank Deck (XL) | 29 |
| + XL (36 keys) | Thank Deck (+ XL) | 33 |

If you already use the 15-key profile, keep it selected. To use a different size, update Thank Deck and open the updated plugin from step 2.

## Troubleshooting

- **No browser window?** Keep the window running Thank Deck open and visit [the controls](http://127.0.0.1:3015/) on the same computer. If the page won't load, check the same window for errors.
- **WinGet missing?** Open Microsoft Store, update **App Installer**, then reopen PowerShell.
- **“node” or “npm” not found?** Open a new window after completing the package manager steps for your computer.
- **Moving from an older installation?** This setup keeps its own queue. With Thank Deck stopped, back up `ThankDeck/node_modules/thank-deck/data` in your home folder before reinstalling. Reinstalling can replace that folder.
- **No names appearing?** Check that the account is live and the username is correct. Try **Disconnect**, then **Connect**. The connection service can miss events.
- **Address already in use?** Thank Deck may already be running. Try opening the controls before launching it again.

## How the keys work

Task keys fill left to right, top to bottom. Layouts with 9 or more keys reserve the last three for **Clear all**, **Undo** and **Audience / pending**. Layouts with 6 to 8 keys reserve the last key for **Undo**. Get audience counts and **Clear all** in the browser. Layouts with fewer than 6 keys use every key for tasks. The browser shows up to 12 tasks and always has all three controls.

Where available, the **Audience / pending** key opens the browser controls. Clicking the counter in the browser focuses the username box. Both show three lines.

| Line | Meaning |
|---|---|
| 👁 Viewers | TikTok's current room count (`total`) |
| 👻 Ghosts | TikTok's `anonymous` count, used here as an estimate of viewers watching from the For You feed |
| Pending | Tasks left to clear, including those waiting for a key |

TikTok hasn't confirmed that anonymous viewers are feed previews or whether they overlap with the room count. Don't add or subtract the two counts. A dash means no count is available. Audience counts reset on disconnect and aren't saved.

Hold the **Clear all** key for two seconds, then release when it says **RELEASE**. Releasing early cancels. In the browser, click **Clear all** and confirm. This permanently removes all pending tasks, including overflow and battle reminders, and clears Undo history. The LIVE connection and viewer join history stay intact.

Join and gift names wrap onto up to two lines. Very long names end in an ellipsis. Hover over a browser key to read its full name. Green means a join. Purple and orange show gifts, with orange starting at 100 reported diamonds. Gifts to the host fill the key with color. Gifts to a panelist use a dark key with a dashed outline, and the top line names the recipient, such as **→ Mike**. A gift that arrives without a recipient is shown as a host gift. Each viewer gets one join task per LIVE, even if they leave and return, you clear the queue, or the app reconnects or restarts. Matching uses TikTok account ID, falling back to handle and finally display name when necessary. Viewers sharing a display name can be merged if both lack account identifiers. A different LIVE room starts a fresh list. Each completed gift streak still gets a separate task. Repeated gift receipts are filtered for ten minutes within a connection session. Battle announcements come first, then reminders, then gifts, then joins, oldest first within each group. New gifts shift joins back into the waiting queue when the deck is full. Completing a task moves the remaining tasks forward. Pending includes overflow. Undo restores up to 50 completions and returns any displaced task to the queue. Pressing a key only updates your local queue.

The server listens only on 127.0.0.1 port 3015. The username, pending names, gifts, undo history, last joined room and room-specific hashes of viewer identifiers are saved locally in data/queue.json. Clear the queue between shows or accounts. Disconnect preserves the queue. Restarting requires clicking Connect again. Test items share the real queue.

TikTok events come from [TikTok-Live-Connector](https://github.com/zerodytrash/TikTok-Live-Connector), an unofficial integration using Euler Stream for signing. Events can be missed, especially during disconnects. After a failed connection or disconnect, the app waits 5 minutes before retrying automatically. While connected, Thank Deck receives events over a single open connection. It does not poll for viewer counts. Clicking **Connect** again for the same account leaves that connection open. To force a fresh connection, click **Disconnect** first. If Euler Stream limits new connections, leave the app running. It displays the next automatic retry time and waits at least 5 minutes, or longer if Euler requires it. Pressing Connect again does not shorten the wait. If signing requires a key, supply EULER_API_KEY in the server environment. No TikTok password is required.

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
