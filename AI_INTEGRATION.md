# AI Order Recognition Integration Checklist

For local development, the app includes a working path: WhatsApp/Telegram bot → localhost Python bridge → browser SSE → Firestore, with extraction and translation performed by Slang-AI. The browser matches people only by exact platform plus `chatId`; the AI receives the speaker-labelled message content for analysis and does not identify the customer. The `window.INNOVATEX_INTEGRATIONS` hooks below remain available for replacing this local transport with a hosted production integration.

## Vercel hackathon demo path

The static site uses a Vercel API function at `/api/bridge/*` to proxy health, translation, recognition, and SSE requests to the local Python bridge through a Cloudflare Quick Tunnel. The bridge secret is held in Vercel server environment variables and local `.env` files; it is not included in browser code. Set `PUBLIC_DEMO_CHAT_IDS` identically in the bridge `.env` and Vercel build environment. Only those exact `channel:chatId` conversations are emitted on the public SSE stream, and remote translation/recognition calls require an allowlisted conversation. The public AI page filters stored Firestore chat history and recognitions to those same IDs. See `README_DEPLOY.md` for setup. Quick Tunnels are for temporary demos; a persistent deployment should replace the tunnel with a secured hosted service.

## Frontend adapter hooks

### Node.js messaging adapter

`window.INNOVATEX_INTEGRATIONS.messages` must provide:

- `subscribe(onRawMessage, onError, onStatus)`: attach to the agreed Node.js message transport and return an unsubscribe function. Call `onStatus` with `connected`, `reconnecting`, or `not-connected` based on observed connection state. Do not label a merely configured adapter as connected.
- `normalizeMessage(raw)`: map the actual Node.js payload into the internal message model below. This is where the team-specific protocol belongs.
- Optional `sendReply(internalReply)`: map the internal reply into the agreed Node.js request/event and resolve only when the backend accepts it. The UI does not append a reply optimistically; it waits for the backend message stream to echo/confirm it.

Internal message model:

```js
{
  messageId: 'stable-message-id',
  conversationId: 'stable-conversation-id',
  customerId: 'stable-customer-id',
  channel: 'whatsapp', // whatsapp, telegram, or instagram; omitted values default to whatsapp
  senderType: 'customer', // or 'company'
  senderName: 'Name when available',
  originalText: 'Exact original message text',
  timestamp: 'Timestamp string when available',
  direction: 'inbound' // or 'outbound'
}
```

The UI requires stable message, conversation, and customer IDs plus `senderType` and `originalText`. `channel` may be sent as `whatsapp`, `telegram`, or `instagram` (`wa`, `tg`, and `ig` aliases are accepted); omitted values default to WhatsApp for backward compatibility. Unknown channels, sender types, or malformed messages are rejected by the adapter boundary and surfaced as integration errors.

### Python AI via Node.js adapter

`window.INNOVATEX_INTEGRATIONS.ai` may provide:

- `translateMessage(internalRequest)`: ask Node.js to translate one message; Node.js forwards the request to Python AI.
- Optional `normalizeTranslation(actualResponse)`: map the actual backend response to `{ translatedText }`.
- `subscribeExtractions(onActualResult, onError)`: subscribe to results returned by Node.js after Python analyzed a conversation.
- Optional `normalizeExtraction(actualResult)`: map the actual response into the six internal fields and include `conversationId`.

Translation request passed to the adapter:

```js
{
  messageId,
  originalText,
  conversationId,
  conversationContext: [{ messageId, senderType, originalText, timestamp }]
}
```

The frontend supplies the full conversation context for the selected message. The adapter owns its conversion to the real Node/Python request schema.

Extraction result after normalization:

```js
{
  conversationId,
  customerDetails,
  productInformation,
  quantity,
  deliveryDate,
  paymentMethod,
  totalPrice
}
```

Missing values may be `null`, `undefined`, or empty and render as “Not detected”. Do not fabricate values in a normalizer. Extraction messages are associated with `conversationId`, so results update the matching conversation only.

## Information required from Team Member A (Node.js)

1. API base URL and/or WebSocket or Socket.IO connection URL.
2. Transport/library choice and authentication requirements.
3. Actual receive event or subscription name and send endpoint/event.
4. Example incoming message payload and company reply payload.
5. Actual customer/conversation/message ID formats and how a conversation is identified.
6. Connection, reconnect, acknowledgement, and error behavior.
7. How extraction/translation requests are exposed by Node.js and how Node calls the Python AI service.
8. Whether message history is replayed on subscribe and how conversations are initially listed.

## Information required from Team Member B (Python AI, relayed through Node.js)

1. Python framework used (FastAPI, Flask, Django, or another) and setup/deployment instructions.
2. Whether the AI is exposed through an API; the Python service URL and endpoint details should be given to the Node.js developer, not embedded in this frontend.
3. Translation endpoint and HTTP method as called by Node.js.
4. Order extraction endpoint and HTTP method as called by Node.js.
5. Required request JSON and actual response JSON for both operations.
6. One real example translation request/response and one real example extraction request/response.
7. Whether extraction accepts the full relevant conversation context and how earlier details and later customer corrections are reconciled.
8. How missing, ambiguous, or low-certainty fields are represented.
9. Authentication requirements between Node.js and Python.
10. Error response format and expected timeout/retry behavior.
11. Translation guarantees for product names, quantities, prices, dates, addresses, delivery instructions, and payment details.

No API URLs, event names, wire formats, credentials, or backend implementation have been assumed in this frontend.

## Order confirmation behavior and limits

- Required to create the current single-line Order Management record: customer details, one product description, positive whole quantity, and a valid non-negative total in RM.
- Delivery date and payment method are preserved as extra order properties. Existing order schema has a payment *status*, so a newly confirmed order is `Unpaid` / `Pending`; the extracted payment method is kept separately.
- A conversation ID is recorded on the order and used to prevent duplicate confirmations.
- Current inventory workflow has no order-confirmation stock deduction, so confirming a recognition result does not change stock.
- Multi-line cart extraction needs an agreed order-line schema before the UI can faithfully create a multi-product order.

## Smoke test with a real backend

1. Configure both adapters with the actual team contracts.
2. Confirm connection status is observed from the Node.js transport.
3. Receive a customer message and a company reply; check ordering, direction, text, and timestamps.
4. Translate an individual Malay/Manglish message; check the original remains unchanged and the result is cached by message ID.
5. Receive an extraction for a conversation; verify all six fields update only for that conversation.
6. Edit fields, confirm once, then confirm again and verify the same order is not duplicated.
7. Reject a result and verify the order list is unchanged and conversation history remains.
