# InnovateX: GitHub, Vercel, and local bots

## Publish the website

1. Extract this ZIP and upload its contents to a GitHub repository. Keep the repository private if you do not want the application source code to be public.
2. In Vercel, import that GitHub repository. The included `vercel.json` runs `npm run build` and publishes only the frontend allowlist into `dist/`; local bot source, `.env` files, WhatsApp sessions, and Python dependencies are not copied into the deployed site.
3. Vercel's generated URL serves the website. Firebase client configuration is part of a browser app; protect all data with Firebase Authentication and Firestore Security Rules.

## Connect the Vercel AI page to this computer for a hackathon demo

Vercel serves the site, while the AI bridge and WhatsApp/Telegram bot processes run on this computer. A Cloudflare Quick Tunnel gives Vercel a temporary HTTPS route to the local bridge. Keep the computer online and do not stop the tunnel during the demo. Quick Tunnels are for testing; the URL changes when a new tunnel is started. Anyone who learns its URL can reach the tunnel, but the bridge requires a separate secret and only publishes configured demo chat IDs. See [Cloudflare Quick Tunnel documentation](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

1. Install `cloudflared` if needed:

   ```powershell
   winget install --id Cloudflare.cloudflared
   ```

   Create the three local config files if they do not exist:

   ```powershell
   Copy-Item .\Slang-AI\.env.example .\Slang-AI\.env
   Copy-Item .\telegram-bot\telegram-bot\.env.example .\telegram-bot\telegram-bot\.env
   Copy-Item .\whatsapp-bot\whatsapp-bot\.env.example .\whatsapp-bot\whatsapp-bot\.env
   notepad .\Slang-AI\.env
   ```

   Add your Gemini API key in that file, then open the Telegram file and enter your bot token. Keep both tokens on this computer.

2. Create a strong random secret in PowerShell:

   ```powershell
   [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
   ```

   Copy that value into `BRIDGE_SHARED_SECRET` in `Slang-AI/.env`, `telegram-bot/telegram-bot/.env`, and `whatsapp-bot/whatsapp-bot/.env`. Do not put it in GitHub or in frontend code. Keep `GEMINI_API_KEY` only in `Slang-AI/.env`; keep `BOT_TOKEN` only in the Telegram `.env`.

3. In the same `Slang-AI/.env`, set `PUBLIC_DEMO_CHAT_IDS` to only the test chats that judges may see. Use the exact IDs printed by the local bot, with this format:

   ```text
   PUBLIC_DEMO_CHAT_IDS=whatsapp:60123456789@c.us,telegram:123456789
   ```

   Use dedicated test chats and synthetic content. Messages from every other ID stay in the local app and are not sent through the public event stream.

   If you do not know the IDs yet, start the local bot once with this setting empty, send a harmless test message, and read the Telegram `User ID` or WhatsApp `Raw ID` in the bot console. Stop the services, add only those test IDs, then start again. The tunnel URL may change after restarting, so use the newest URL in Vercel.

4. Run `start-innovatex.ps1`. It starts the local website, AI bridge, Telegram bot, WhatsApp bot, and (when installed) a Cloudflare Quick Tunnel. It prints the temporary `https://….trycloudflare.com` URL. Keep this session running for the hackathon demo.

5. In Vercel, open **Project → Settings → Environment Variables**. Add these for **Production**:

   | Name | Value |
   | --- | --- |
   | `INNOVATEX_BRIDGE_URL` | The printed `https://….trycloudflare.com` URL |
   | `INNOVATEX_BRIDGE_SECRET` | The same random secret from the three local `.env` files |
   | `PUBLIC_DEMO_CHAT_IDS` | The same comma-separated demo IDs from `Slang-AI/.env` |

   Save them, then redeploy the latest GitHub commit. The Vercel function proxies AI requests and the live message stream to the tunnel; the Gemini key never goes to Vercel or the browser. Firebase remains connected. The public AI page filters saved chat history and live events to the configured demo IDs.

6. Open `https://innovatex-lyart.vercel.app/ai-recognition.html`. Send a test message from one of the allowlisted accounts. It should appear in the matching channel and run order recognition; the Translate button calls Slang-AI. Demo messages and recognition results save to Firebase.

When the tunnel is restarted, Cloudflare gives it a new URL. Update `INNOVATEX_BRIDGE_URL` in Vercel and redeploy. Stop the local services with `stop-innovatex.ps1` after the demo.

## Run all local processes

Install Node.js 20 LTS or newer and Python 3.10 or newer. Create local `.env` files as described above. In PowerShell, from this project folder, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-innovatex.ps1
```

On first run it installs the locked Node dependencies and Python requirements. Scan the WhatsApp QR code if requested. The public site continues to load from Vercel, but its live AI/bot connection depends on this computer and tunnel remaining online.

To stop services started by the script:

```powershell
powershell -ExecutionPolicy Bypass -File .\stop-innovatex.ps1
```

Keep the computer online. Telegram and WhatsApp stop receiving messages when their local process is stopped or the computer sleeps. Vercel serves the web page, but it does not keep the local bot processes running.

## Keep credentials out of GitHub

The ZIP deliberately excludes real `.env` files, Node `node_modules`, Python virtual environments, and WhatsApp login sessions. `.gitignore` also excludes them. Never upload `.env` files or WhatsApp session folders. A Telegram token previously pasted into chat should be revoked in BotFather and replaced with a new token stored only in the local `.env` file.

The Firebase web API key in `js/firebase.js` is a client configuration value, not a server credential. Firestore Security Rules and Firebase Authentication must protect database access; do not add service-account JSON or admin credentials to this project.
