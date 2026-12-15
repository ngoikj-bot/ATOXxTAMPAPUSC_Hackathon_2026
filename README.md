# InnovateX Business Suite
A business management dashboard powered by **Slang-AI**, which translates Malaysian slang and extracts order details from customer conversations. The AI helps businesses identify customer information, products, quantities, delivery dates, payment methods, and prices from WhatsApp and Telegram messages.

The app also includes inventory, customer, order, and sales management. Built with HTML, CSS, vanilla JavaScript, and Firebase Firestore; Slang-AI and bot services run locally.

> Bot accounts, Gemini API credentials, and Firebase security rules must be configured by the developer who owns those accounts. This repository does not include private credentials.

## Features

- Business dashboard and sales analytics
- Customer, order, and inventory management
- Printable invoices and reports; CSV sales export
- Firestore persistence with browser storage fallback
- AI order extraction and slang translation
- Local Telegram and WhatsApp message intake through a Python bridge
- GitHub repository presentation for the project demo; integrated bot and AI features run locally

## Pages

| Page | File | Purpose |
| --- | --- | --- |
| Dashboard | `index.html` | Business overview |
| AI recognition | `ai-recognition.html` | Conversations, translation, and order extraction |
| Orders | `orders.html` | Order management and invoice printing |
| Inventory | `inventory.html` | Product inventory and stock adjustments |
| Sales | `sales.html` | Sales analytics, CSV export, and print report |
| Customers | `customers.html` | Customer directory and purchase history |
| Settings | `settings.html` | Company profile, preferences, and user settings |

## Requirements

- For the website only: a modern browser and an internet connection for Firebase and CDN assets.
- For the full local demo: Node.js 20 or newer, Python 3.10 or newer, internet access, and authorization for the Telegram, WhatsApp, and Gemini accounts used by the demo.

## Step-by-step: run the website, AI, and bots locally

Run these steps in PowerShell from the repository root (the folder containing this `README.md`). The website can run by itself, but the AI page needs the Python bridge, and incoming Telegram/WhatsApp messages need their bot processes too.

### 1. Install prerequisites

- Install Node.js 20 or newer.
- Install Python 3.10 or newer.
- Make sure this computer can access the internet.
- For WhatsApp, have the account owner available to scan the login QR code.

### 2. Create the local environment files

Create each file only if it does not already exist; these files hold private credentials and must not be uploaded to GitHub:

```powershell
if (-not (Test-Path .\bot-and-ai\Slang-AI\.env)) { Copy-Item .\bot-and-ai\Slang-AI\.env.example .\bot-and-ai\Slang-AI\.env }
if (-not (Test-Path .\bot-and-ai\telegram-bot\.env)) { Copy-Item .\bot-and-ai\telegram-bot\.env.example .\bot-and-ai\telegram-bot\.env }
if (-not (Test-Path .\bot-and-ai\whatsapp-bot\.env)) { Copy-Item .\bot-and-ai\whatsapp-bot\.env.example .\bot-and-ai\whatsapp-bot\.env }
```

### 3. Fill in the credentials

Open the three `.env` files using a local text editor. Enter the values supplied by the account owners:

- `bot-and-ai/Slang-AI/.env`: set `GEMINI_API_KEY` and a long random `BRIDGE_SHARED_SECRET` (at least 32 characters).
- `bot-and-ai/telegram-bot/.env`: set `BOT_TOKEN` and the exact same `BRIDGE_SHARED_SECRET`.
- `bot-and-ai/whatsapp-bot/.env`: set the exact same `BRIDGE_SHARED_SECRET`. `CHROME_PATH` is optional; leave it blank to use Puppeteer's configured browser.

Keep `PUBLIC_DEMO_CHAT_IDS` empty for local-only use. Never paste credentials in source files, GitHub, or chat.

### 4. Start the full local stack

From the repository root, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-innovatex.ps1
```

The launcher checks credentials, installs missing Node dependencies, prepares/updates the Python environment, then starts:

- Website: `http://127.0.0.1:8000`
- Slang-AI bridge: `http://127.0.0.1:8001`
- Telegram bot polling
- WhatsApp bot client

The launcher opens the local website. If WhatsApp displays a QR code, scan it from the WhatsApp account and wait for the log message `WhatsApp client is ready and connected!`. Confirm Telegram logs successful authentication and long polling. Leave PowerShell and the computer running while using the bots.

### 5. Verify each connection

Open `http://127.0.0.1:8001/health` in a browser. The bridge should respond and report `translatorReady: true`. Then open `http://127.0.0.1:8000/ai-recognition.html` and check the AI status. Send a harmless test message from each bot account and confirm each appears in the correct channel. Try translation and order recognition with test text. A configured key or a running process alone does not prove that the external account is connected; verify with a real message.

### 6. Stop the local stack

From the repository root, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\stop-innovatex.ps1
```

This stops processes managed by the launcher. WhatsApp's saved browser login remains local so the next run can reuse it; do not upload `.wwebjs_auth` or `.wwebjs_cache`.

### Run only the website

If you only need the dashboard and do not need bots or AI, run:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000`. Firebase, Chart.js, Lucide, and fonts load from external services, so the browser needs internet access. Stop this server with `Ctrl+C`.

### Individual project guides

- [`bot-and-ai/Slang-AI/README.md`](bot-and-ai/Slang-AI/README.md)
- [`bot-and-ai/telegram-bot/README.md`](bot-and-ai/telegram-bot/README.md)
- [`bot-and-ai/whatsapp-bot/README.md`](bot-and-ai/whatsapp-bot/README.md)
- [`bot-and-ai/README.md`](bot-and-ai/README.md)
- [`AI_INTEGRATION.md`](AI_INTEGRATION.md) for frontend message and AI data contracts

The responsible developer for each external service must create their own local `.env`, supply credentials privately, and verify a real connection. Never commit `.env` files, API keys, bot tokens, Firebase service-account credentials, or WhatsApp session directories.

## GitHub demo

The website is the visual demo for the GitHub project. Developers who need to demonstrate the complete workflow should run the website, AI bridge, and bots locally using the steps above. GitHub does not run the local bot processes; they need to be started on the developer's computer. Do not publish `.env` files or account credentials in the repository.

## Architecture

```text
Telegram bot ─┐
              ├─ POST /messages ─> Python bridge (127.0.0.1:8001)
WhatsApp bot ─┘                         │
                                       ├─ Server-Sent Events ─> Browser AI page
                                       ├─ /translate ─> Gemini API
                                       └─ /recognize ─> Gemini API
```

The local website runs on port `8000`; the bridge defaults to port `8001`. Bot credentials and Gemini credentials belong in local ignored environment files. The bridge secret must be shared only among the local bridge and authorized clients.

### Message and customer identity

The app matches a person using the exact pair `channel + chatId`. Platform IDs are metadata; app issued customer records retain sequential `CUS###` IDs. AI receives conversation text and speaker roles to extract order details; it does not determine who owns the conversation. Instagram is represented in the frontend contract but has no bot adapter in this repository.

## Firestore data

| Collection/document | Contents |
| --- | --- |
| `products/{productId}` | Inventory, price, category, stock, and minimum stock |
| `customers/{customerId}` | Customer contact and address information |
| `orders/{orderId}` | Order, payment, delivery, and recognition fields |
| `messages/{encodedMessageId}` | Normalized messaging records |
| `recognitions/{encodedConversationId}` | Extraction results by conversation |
| `settings/company` | Company profile and logo |
| `settings/profile` | User profile |
| `settings/preferences` | Notification preferences |
| `settings/stock_movements` | Recent inventory adjustments |

On first connection, existing browser records may be copied into an empty matching Firestore collection. The Firebase web configuration in `js/firebase.js` is client-side configuration, not an authorization boundary. Configure Firebase Authentication and restrictive Firestore Security Rules before using real business or customer data. Never add Firebase Admin/service-account credentials to browser code.

The current order model supports one product per order. Confirming an AI recognition does not decrement inventory. The extracted payment method is stored separately; payment status remains unpaid/pending until updated through order management.

## Connection status

Configuration values being present does not prove a service is connected. Check the live bridge health endpoint, bot authentication output, and a real test message before presenting the integration as working. The AI page reports connection states based on observed service responses.

Connection review performed on 2026-12-15: the local website and AI bridge were not responding at the time of review, so live end-to-end connectivity was not verified. No external account or backend credentials were changed as part of the review.

## Repository safety

`.gitignore` excludes local environment files, Python virtual environments, Node dependencies, WhatsApp authentication/cache data, local logs, and build output. Before publishing, confirm no real credentials or customer conversations are staged. If a secret was exposed, revoke or rotate it with the provider.
