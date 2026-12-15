# Bot and AI developer handoff

Everything another developer needs to finish or verify the bot and AI connection is grouped here.

- [Slang-AI project](Slang-AI/README.md)
- [Telegram bot project](telegram-bot/README.md)
- [WhatsApp bot project](whatsapp-bot/README.md)
- [Bot handoff](bot/README.md): Telegram and WhatsApp bot setup, bridge contract, and checks.
- [AI handoff](ai/README.md): Slang-AI service setup, Gemini configuration, and extraction/translation checks.
- [Existing frontend adapter contract](../AI_INTEGRATION.md): message and AI data shapes used by the web app.
- [Full GitHub README](../README.md): local setup and startup steps for the website and services.

## Finish checklist

1. Bot and AI developers agree on the details listed in their handoff pages.
2. Start `start-innovatex.ps1`; resolve any startup errors and confirm `/health` reports `translatorReady: true`.
3. Verify Telegram authentication/polling and WhatsApp's `ready` event, then send one test message from each channel and confirm it appears on the local AI page.
4. Verify translation and extraction against real sample requests and inspect saved Firestore records.
5. Keep the services running locally during the demo; the GitHub repository presents the project but does not run the bots or AI bridge.

Never copy `.env` values, bot tokens, Gemini keys, or WhatsApp session data into this handoff or source control.
