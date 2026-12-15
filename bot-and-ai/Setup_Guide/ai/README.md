# AI developer handoff

## Code and current path

- Python bridge and HTTP endpoints: `bot-and-ai/Slang-AI/slang_ai_api.py` on `127.0.0.1:8001`.
- Translation implementation: `bot-and-ai/Slang-AI/slang_translate.py` using the Gemini client.
- The bridge exposes `GET /health`, `POST /translate`, `POST /recognize`, `POST /messages`, and `GET /messages/events`.
- The frontend sends selected-message translation and speaker-labelled conversation context for order extraction. Extraction is associated with the exact conversation ID.

## Local manual setup

1. Install Python 3.10 or newer and dependencies from `bot-and-ai/Slang-AI/requirements.txt` (the launcher handles the local virtual environment).
2. Copy `bot-and-ai/Slang-AI/.env.example` to `.env` if needed. Set `GEMINI_API_KEY` and a random `BRIDGE_SHARED_SECRET` of at least 32 characters. The same bridge secret belongs in both bot `.env` files.
3. Start `start-innovatex.ps1` and confirm `http://127.0.0.1:8001/health` returns `translatorReady: true`.
4. Test translation and order extraction with representative Malay/Manglish chats, including corrections, missing fields, quantities, prices, dates, and payment methods. Verify uncertain values are not invented.

## Items the AI developer must supply or confirm

- Gemini model/API availability, quotas, latency, and timeout/retry behavior.
- Expected request/response schemas, validation, and useful error responses for translation and recognition.
- Extraction behavior for conversation context, customer corrections, ambiguity, confidence, and missing values.
- Product matching behavior against the inventory list supplied by the browser.
- Privacy and retention policy for conversation text sent to the AI provider.
- Real smoke-check examples and output from both `/translate` and `/recognize`.

