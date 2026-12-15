# Bot developer handoff

## Code and current path

- Telegram: `bot-and-ai/telegram-bot/telegram.js` (Telegraf polling).
- WhatsApp: `bot-and-ai/whatsapp-bot/whatsapp.js` (`whatsapp-web.js` with local browser authentication).
- Both send normalized JSON to `POST http://127.0.0.1:8001/messages` with `X-Bridge-Token`.
- The Python bridge relays events to browser clients over `GET /messages/events` (Server-Sent Events). The browser identifies a conversation by exact `channel + chatId`.

## Local manual setup

1. Install Node.js 20 or newer.
2. Copy each bot's `.env.example` to `.env` if needed. Set a fresh `BOT_TOKEN` for Telegram; set `BRIDGE_SHARED_SECRET` to the same value used by `bot-and-ai/Slang-AI/.env`.
3. Run `start-innovatex.ps1` from the project root. Start the bridge before expecting bots to relay messages.
4. Confirm Telegram reports successful authentication and long polling. For WhatsApp, scan the QR if requested and wait for `[EVENT] WhatsApp client is ready and connected!`.
5. Send test messages and confirm the local AI page shows them. Test `/messages` relay errors and reconnect behavior as well.

## Items the bot/Node developer must supply or confirm

- Whether Telegram and WhatsApp are the final channels; Instagram currently has no bot/adapter.
- Account/hosting ownership, token rotation procedure, session persistence, and reconnect policy.
- Whether company replies from the web UI must be sent via the bots. Current bot code only has sample `!msg`/`!phone` command replies; it does not expose a web-to-bot send API. The browser `sendCompanyReply` requires an adapter `sendReply`, which is not configured by the current bridge path.
- Stable platform chat/user/message identifiers, message replay/history needs, and delivery acknowledgements.
- Handling for media, groups, duplicates, edited/deleted messages, rate limits, and bot outages.
- Real-device smoke-check results for inbound Telegram and WhatsApp messages.

