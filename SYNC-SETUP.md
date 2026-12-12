# Sync Warriors Stats between your iPhone and iPad

The app keeps saving stats on the device first, so it still works in a gym with no signal. With sync turned on, it also keeps a copy in a Google Sheet that you own. Whenever there's signal it uploads what changed and pulls down anything new from your other device.

The one-time setup takes about 10 minutes. It's easiest on a computer.

## 1. Make the Google Sheet

1. Signed in to your Google account, go to **sheets.new**. A new blank spreadsheet opens.
2. Name it **Warriors Stats** (click "Untitled spreadsheet" at the top left).

## 2. Add the sync script

1. In the Sheet's menu, choose **Extensions → Apps Script**. A code editor opens in a new tab.
2. Delete the few lines that are already there.
3. Open [`google-sync/Code.gs`](google-sync/Code.gs), copy all of it, and paste it into the editor.
4. Click the **Save** icon (💾). If it asks for a project name, use **Warriors Stats Sync**.

## 3. Turn the script into a web app

1. In the Apps Script tab, click the blue **Deploy** button, then **New deployment**.
2. Click the gear ⚙️ next to "Select type" and choose **Web app**.
3. Fill it in:
   - **Description:** Warriors Stats sync
   - **Execute as:** Me
   - **Who has access:** Anyone
4. Click **Deploy**. Google asks you to authorize:
   - Click **Authorize access** and choose your account.
   - You'll see "Google hasn't verified this app". That's normal for a script you wrote yourself. Click **Advanced**, then **Go to Warriors Stats Sync (unsafe)**, then **Allow**.
5. Copy the **Web app URL**. It starts with `https://script.google.com/macros/s/` and ends with `/exec`.

> **Why "Anyone"?** That setting lets the app reach the script without signing in to Google on every device. It doesn't make your Sheet public. Your stats are protected by the sync key in the next step, and the Sheet stays private to you.

## 4. Get your sync key

1. Go back to the Sheet's tab and **reload the page**. A **Warriors Stats** menu appears at the end of the menu bar.
2. Choose **Warriors Stats → Show sync key**. If Google asks you to authorize again, do the same steps as above.
3. Copy the key. Keep it private.

## 5. Turn on sync on the iPhone (the device that has your stats)

Send the web app URL and the key to your iPhone. A note in Apple Notes or an email to yourself both work. Then:

1. Open **Warriors Stats** from your **home screen**. Don't use a Safari tab: on iPhone the home-screen app keeps its own separate data.
2. Go to **Settings → Sync with Google**.
3. Paste the URL into **Sync address** and the key into **Sync key**.
4. Tap **Turn on sync**. Your games, roster and settings upload. In a few seconds you should see "✓ Synced".

Check the Sheet: it now has **Games** and **Player Stats** tabs.

## 6. Turn on sync on the iPad

1. On the iPad, open the app in Safari and add it with **Share → Add to Home Screen**. Then open it from the home screen.
2. On the **iPhone**, go to **Settings** and tap **Copy setup for another device**.
3. On the **iPad**, go to **Settings**, tap the **Sync address** box and **Paste**. The key fills in by itself.

   Pasting something copied on the iPhone works when both devices use the same Apple ID and have Bluetooth, Wi-Fi and Handoff turned on. If it doesn't, send the copied text to the iPad by note, email or AirDrop.
4. Tap **Turn on sync**. All your games appear.

## Day to day

- **Log each game on one device.** If the same game gets changed on both, the most recent change wins.
- **No signal is fine.** Changes wait on the device and upload when it's back online. The Games screen shows "No signal: … will upload later".
- **When syncing happens:** a few seconds after each change, whenever you open the app, and every couple of minutes while it's open. **Settings → Sync now** syncs right away.
- **The Sheet:** the **Games** and **Player Stats** tabs are rewritten on every sync, so build your own charts or notes in other tabs. Don't edit or delete the hidden `_warriors_data` tab, which holds the master copy.
- **Backups still work.** **Export backup** saves a file. **Restore** now *adds* a backup's games to the device and never removes anything.

## Fixing problems

| The app says | What to do |
|---|---|
| wrong sync key | Copy the key again from **Warriors Stats → Show sync key** in the Sheet. |
| no sync key yet | In the Sheet, choose **Warriors Stats → Show sync key** once. |
| could not reach Google | You're offline or on a blocked network. Your changes are safe and will upload later. |
| Google sent back an unexpected page | Check that the address ends in `/exec` and the deployment's **Who has access** is **Anyone**. |

**If you change the script later:** use **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. That keeps the same web app URL. **New deployment** would make a new URL, and then you'd have to paste it on both devices again.
