# InnovateX: GitHub, Vercel, and local bots

## Publish the website

1. Extract this ZIP and upload its contents to a GitHub repository. Keep the repository private if you do not want the application source code to be public.
2. In Vercel, import that GitHub repository. The included `vercel.json` runs `npm run build` and publishes only the frontend allowlist into `dist/`; local bot source, `.env` files, WhatsApp sessions, and Python dependencies are not copied into the deployed site.
3. Vercel's generated URL serves the website. Firebase client configuration is part of a browser app; protect all data with Firebase Authentication and Firestore Security Rules.

## Run the local AI and bots while this computer is on

The Vercel website cannot start programs on your computer. The local Slang-AI bridge and both bot processes must run on this computer. For the current integration, keep the local dashboard at `http://127.0.0.1:8000` open while messages are being received; it connects the bots to the bridge and writes conversation data to Firestore.

1. Install Node.js 20 LTS or newer and Python 3.10 or newer.
2. Copy `Slang-AI/.env.example` to `Slang-AI/.env` and put your Gemini API key in it.
3. Copy `telegram-bot/telegram-bot/.env.example` to `telegram-bot/telegram-bot/.env` and put your Telegram bot token in it.
4. In PowerShell, from this project folder, run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\start-innovatex.ps1
   ```

   On first run it installs the locked Node dependencies and Python requirements, starts the local website and Slang-AI bridge, and opens Telegram and WhatsApp processes. Scan the WhatsApp QR code when prompted. It opens the local website in your browser.
5. To stop services started by the script, run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\stop-innovatex.ps1
   ```

Keep the computer online. Telegram and WhatsApp stop receiving messages when their local process is stopped or the computer sleeps. The public Vercel website remains online, but it does not control those local processes.

## Keep credentials out of GitHub

The ZIP deliberately excludes real `.env` files, Node `node_modules`, Python virtual environments, and WhatsApp login sessions. `.gitignore` also excludes them. Never upload `.env` files or WhatsApp session folders. A Telegram token previously pasted into chat should be revoked in BotFather and replaced with a new token stored only in the local `.env` file.

The Firebase web API key in `js/firebase.js` is a client configuration value, not a server credential. Firestore Security Rules and Firebase Authentication must protect database access; do not add service-account JSON or admin credentials to this project.
