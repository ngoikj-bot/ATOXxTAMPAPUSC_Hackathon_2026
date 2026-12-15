# Slang-AI

Python service for slang translation, order extraction, and the local message bridge used by the InnovateX web app.

## Requirements

- Python 3.10 or newer
- A Gemini API key supplied by the developer who owns the AI integration

## Configure

From the repository root, create a private local environment file:

```powershell
Copy-Item .\bot-and-ai\Slang-AI\.env.example .\bot-and-ai\Slang-AI\.env
```

Set `GEMINI_API_KEY` and a random `BRIDGE_SHARED_SECRET` in that file. The same bridge secret must be configured in both bot `.env` files. Leave `PUBLIC_DEMO_CHAT_IDS` empty for local use. Never commit `.env` or share its values.

## Run

The root launcher creates/uses a local Python environment, installs `requirements.txt`, and starts the service together with the local site and bots:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-innovatex.ps1
```

The bridge listens on `127.0.0.1:8001` by default. Check `http://127.0.0.1:8001/health`; `translatorReady` must be `true` before calling the AI connection ready.

## Endpoints

- `GET /health` — service readiness
- `POST /translate` — translate a message
- `POST /recognize` — extract order fields from conversation context
- `POST /messages` — accept bot messages
- `GET /messages/events` — stream messages to browser clients

See [`../ai/README.md`](../ai/README.md) for the handoff checklist and [`../../AI_INTEGRATION.md`](../../AI_INTEGRATION.md) for frontend data contracts.
