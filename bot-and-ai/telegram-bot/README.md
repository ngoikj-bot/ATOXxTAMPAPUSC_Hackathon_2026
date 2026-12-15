# Telegram bot

Telegraf bot that receives private Telegram messages and forwards them to the local InnovateX bridge.

## Requirements

- Node.js 20 or newer
- A Telegram bot token from the account owner
- The AI bridge running on `127.0.0.1:8001`

## Configure

From the repository root, create the local environment file:

```powershell
Copy-Item .\bot-and-ai\telegram-bot\.env.example .\bot-and-ai\telegram-bot\.env
```

Set `BOT_TOKEN` and the same `BRIDGE_SHARED_SECRET` configured in `bot-and-ai/Slang-AI/.env`. Keep `.env` private and out of GitHub. The project launcher installs locked dependencies if needed.

## Run and verify

Run from the repository root after all services have been configured:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-innovatex.ps1
```

Confirm the bot logs successful authentication and long polling. Send a private test message and confirm it appears in the local AI page. The bot also has sample `!msg` and `!phone` replies. Web UI replies are not currently wired back to Telegram.

See [`../bot/README.md`](../bot/README.md) for bot integration questions and the main [README](../../README.md) for the full app guide.
