# InnovateX Business Suite

Premium navy and champagne-gold multi-page business management frontend. Built with HTML, CSS, vanilla JavaScript, and Firebase Cloud Firestore.

## Run locally

For GitHub and Vercel deployment plus a one-command launcher for the local Slang-AI, WhatsApp, and Telegram processes, follow [README_DEPLOY.md](README_DEPLOY.md). The Vercel build publishes only the website frontend. The local bot processes still need this computer to be on and connected to the internet.

Open the project directory in a terminal and start any static file server, for example:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000`. Firebase, Chart.js, Lucide, and the DM Sans/Manrope fonts load from CDNs, so the page needs an internet connection. Firestore must be enabled in the Firebase project and its security rules must permit this app's reads and writes. The application needs no build step or package installation.

To enable the teammate's Slang-AI slang translator locally, start its bridge in a second PowerShell window with `./start-slang-ai.ps1`. It listens only on `127.0.0.1:8001`; the translator's `GEMINI_API_KEY` stays in `Slang-AI/.env` and is never sent to the browser. The AI page automatically checks this bridge on `localhost` or `127.0.0.1`.

## Local WhatsApp and Telegram intake

Run the Slang-AI bridge before starting a bot. In separate terminals, run `node whatsapp.js` from `whatsapp-bot/whatsapp-bot` and `./start-telegram.ps1` from `telegram-bot/telegram-bot`. Telegram reads its bot token from the local, ignored `.env` file there (`BOT_TOKEN=...`); never put a bot token in source code. WhatsApp may ask you to scan its login QR code. Keep the bridge, bot process, and local website running on the same computer. The bridge accepts messages from those local bot processes and streams them to the browser; it buffers the latest 500 messages in memory for a page reconnect. A bridge restart clears that temporary buffer.

The browser compares the exact pair `channel + chatId` to find a customer. Platform IDs are stored as `chatId` metadata; the CRM customer keeps its own sequential `CUS###` ID. AI receives the conversation text and speaker roles to extract order details; it does not decide which customer owns a conversation. The browser saves customer, message, and recognition records to Firestore when Firestore is connected. If the site is opened from a public hosting URL, it cannot reach the loopback-only bridge; public deployment needs a hosted, authenticated backend and bot webhook/transport.

## Firestore data map

- `products/{productId}` — inventory item, price, category, stock, and minimum stock
- `customers/{customerId}` — customer contact and address fields
- `orders/{orderId}` — order, payment, delivery, and recognition fields
- `messages/{encodedMessageId}` — normalized WhatsApp, Telegram, or Instagram messages received from the configured messaging adapter
- `recognitions/{encodedConversationId}` — saved extraction results for each conversation
- `settings/company` — company profile and logo
- `settings/profile` — user profile
- `settings/preferences` — notification preferences
- `settings/stock_movements` — recent inventory adjustments

Sales and revenue are calculated from paid, non-cancelled orders. Product, customer, and order fields are normalized on read to accept common database names such as `productName`, `customerName`, `quantity`, and `totalAmount`. On first connection, existing browser records are copied into an empty matching Firestore collection. The header's database indicator shows whether Firebase is connected, saving, or using local browser data.

Product categories are stored as the `category` field on each product: `Beverage`, `Food`, `Accessories`, or `Jewellery`. A separate Firestore `categories` collection is not used by this app.

New records use sequential IDs based on the highest existing ID: orders `ORD###`, products `PROD###`, and customers `CUS###`. Legacy IDs are recognized when choosing the next sequence number.

Incoming chat messages and AI extraction results are also stored in Firestore. Message history and saved recognition results load when the AI page opens. New bot identities add `channel`, `chatId`, `senderId`, and `userId` metadata to their app-issued customer record; the raw platform ID is never used as the Firestore customer document ID. Firestore rules must grant the application read/write access to these collections as well as the business collections. Account passwords are not written to Firestore; password management requires Firebase Authentication integration.

## Pages

- `index.html` — Business dashboard
- `ai-recognition.html` — WhatsApp, Telegram, and Instagram conversation filters with AI order recognition
- `orders.html` — Order management and invoice printing
- `inventory.html` — Product inventory and stock adjustment
- `sales.html` — Sales analytics, CSV export, and print report
- `customers.html` — Customer directory and purchase history
- `settings.html` — Company, preferences, profile, and password settings

## Frontend functions

Navigation, responsive/collapsible sidebar, search, table filtering and sorting, order/product/customer create and edit flows, delete confirmations, status updates, stock restocking, Firestore persistence with local fallback, chart range controls, CSV export, printable HTML invoice/report downloads, notification and profile menus, and toast feedback are implemented.

## AI recognition integration boundary

`js/messageService.js` and `js/aiService.js` provide replaceable adapters; `js/orderRecognition.js` validates and stores confirmed orders through the same Firestore data layer. On a local website address, the AI page subscribes to the Slang-AI bridge, shows bot messages, and requests order extraction after each customer message. Slang translation calls the same bridge when its translate button is pressed. Instagram still requires its own messaging adapter. See [AI_INTEGRATION.md](AI_INTEGRATION.md) for the adapter contracts.

The current order data model is single-product per order and does not decrement inventory on order confirmation. The adapter boundaries intentionally do not assume API URLs, socket event names, or backend JSON formats.
