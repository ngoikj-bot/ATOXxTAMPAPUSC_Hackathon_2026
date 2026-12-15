# WhatsApp bot

`whatsapp-web.js` client that receives one-to-one WhatsApp messages and forwards them to the local InnovateX bridge.

## Requirements

- Node.js 20 or newer
- A WhatsApp account whose owner can approve the linked browser session
- The AI bridge running on `127.0.0.1:8001`
- Chrome installed only if you choose to set `CHROME_PATH`; otherwise Puppeteer uses its configured browser

## Configure

From the repository root, create the local environment file:

```powershell
Copy-Item .\bot-and-ai\whatsapp-bot\.env.example .\bot-and-ai\whatsapp-bot\.env
```

Set the same `BRIDGE_SHARED_SECRET` used by `bot-and-ai/Slang-AI/.env`. Keep `.env`, `.wwebjs_auth`, and `.wwebjs_cache` private. The project launcher installs locked dependencies if needed.

## Run and verify

Run from the repository root after all services have been configured:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-innovatex.ps1
```

Scan the QR code when prompted and wait for `[EVENT] WhatsApp client is ready and connected!`. Send a test message from a private chat and confirm it appears in the local AI page. The bot has a sample `!msg` reply. Web UI replies are not currently wired back to WhatsApp.

See [`../bot/README.md`](../bot/README.md) for bot integration questions and the main [README](../../README.md) for the full app guide.
