"""Small localhost HTTP bridge for the teammate's Slang-AI slang translator."""
import json
import hmac
import os
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from slang_translate import translate_slang

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

ALLOWED_ORIGINS = {
    "http://127.0.0.1:8000",
    "http://localhost:8000",
}
message_clients = set()
public_message_clients = set()
message_clients_lock = threading.Lock()
message_history = []
public_message_history = []
public_rate_lock = threading.Lock()
public_rate_events = {}


def public_demo_chat_ids():
    return {item.strip().lower() for item in os.getenv("PUBLIC_DEMO_CHAT_IDS", "").split(",") if item.strip()}


def publish_message(payload):
    body = json.dumps(payload, ensure_ascii=False)
    demo_id = f"{payload.get('channel', '')}:{payload.get('chatId', '')}".lower()
    with message_clients_lock:
        message_history.append(body)
        del message_history[:-500]
        local_clients = list(message_clients)
        is_public_demo = demo_id in public_demo_chat_ids()
        if is_public_demo:
            public_message_history.append(body)
            del public_message_history[:-500]
        public_clients = list(public_message_clients) if is_public_demo else []
    for client in local_clients:
        try:
            client.write(f"data: {body}\n\n".encode("utf-8"))
            client.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            with message_clients_lock:
                message_clients.discard(client)
    for client in public_clients:
        try:
            client.write(f"data: {body}\n\n".encode("utf-8"))
            client.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            with message_clients_lock:
                public_message_clients.discard(client)


class Handler(BaseHTTPRequestHandler):
    def _is_public_tunnel_request(self):
        return bool(self.headers.get("CF-Connecting-IP"))

    def _authorized(self):
        expected = os.getenv("BRIDGE_SHARED_SECRET", "").strip()
        supplied = self.headers.get("X-Bridge-Token", "").strip()
        if expected and supplied and hmac.compare_digest(expected, supplied):
            return True
        if self._is_public_tunnel_request():
            return False
        return self.client_address[0] in {"127.0.0.1", "::1"}

    def _allow_public_demo_conversation(self, conversation_id):
        return str(conversation_id or "").strip().lower() in public_demo_chat_ids()

    def _public_rate_limited(self, route):
        if not self._is_public_tunnel_request():
            return False
        forwarded = self.headers.get("X-InnovateX-Client-IP", "").split(",", 1)[0].strip()
        client = forwarded or self.headers.get("CF-Connecting-IP", "unknown")
        now = time.monotonic()
        key = (client[:80], route)
        with public_rate_lock:
            recent = [stamp for stamp in public_rate_events.get(key, []) if now - stamp < 60]
            if len(recent) >= 20:
                public_rate_events[key] = recent
                return True
            recent.append(now)
            public_rate_events[key] = recent
            if len(public_rate_events) > 2000:
                for old_key in list(public_rate_events)[:500]:
                    public_rate_events.pop(old_key, None)
        return False

    def _json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        origin = self.headers.get("Origin", "")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        origin = self.headers.get("Origin", "")
        if origin not in ALLOWED_ORIGINS:
            self.send_error(403)
            return
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Vary", "Origin")
        self.end_headers()

    def do_GET(self):
        if not self._authorized():
            self._json(401, {"error": "Unauthorized."})
            return
        if self.path == "/messages/events":
            origin = self.headers.get("Origin", "")
            if origin and origin not in ALLOWED_ORIGINS:
                self.send_error(403)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            if origin in ALLOWED_ORIGINS:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Vary", "Origin")
            self.end_headers()
            public_view = self._is_public_tunnel_request()
            with message_clients_lock:
                history = list(public_message_history if public_view else message_history)
                clients = public_message_clients if public_view else message_clients
                clients.add(self.wfile)
            try:
                for event in history:
                    replay_event = json.loads(event)
                    replay_event["replayed"] = True
                    self.wfile.write(f"data: {json.dumps(replay_event, ensure_ascii=False)}\n\n".encode("utf-8"))
                self.wfile.flush()
                while True:
                    self.wfile.write(b": keepalive\n\n")
                    self.wfile.flush()
                    import time
                    time.sleep(20)
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                with message_clients_lock:
                    clients.discard(self.wfile)
            return
        if self.path != "/health":
            self._json(404, {"error": "Not found"})
            return
        configured = bool(os.getenv("GEMINI_API_KEY"))
        self._json(200 if configured else 503, {
            "status": "ok" if configured else "missing_configuration",
            "translatorReady": configured,
            "model": GEMINI_MODEL,
        })

    def do_POST(self):
        if not self._authorized():
            self._json(401, {"error": "Unauthorized."})
            return
        if self.path not in {"/translate", "/messages", "/recognize"}:
            self._json(404, {"error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 1 or length > 50000:
                self._json(413, {"error": "Request body must be between 1 byte and 50 KB."})
                return
            request = json.loads(self.rfile.read(length))
            if self._is_public_tunnel_request() and self.path in {"/translate", "/recognize"}:
                conversation_id = str(request.get("conversationId", ""))
                if not self._allow_public_demo_conversation(conversation_id):
                    self._json(403, {"error": "Only configured demo conversations are available on the public site."})
                    return
            if self.path == "/messages":
                channel = str(request.get("channel", "")).lower()
                chat_id = str(request.get("chatId", "")).strip()
                text = request.get("originalText", "")
                if channel not in {"whatsapp", "telegram"} or not chat_id:
                    self._json(400, {"error": "A WhatsApp or Telegram chatId is required."})
                    return
                if not isinstance(text, str) or len(text) > 10000:
                    self._json(400, {"error": "Message text must be a string under 10,000 characters."})
                    return
                payload = {
                    **request,
                    "messageId": str(request.get("messageId") or uuid.uuid4()),
                    "conversationId": f"{channel}:{chat_id}",
                    "chatId": chat_id,
                    "timestamp": str(request.get("timestamp") or __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat()),
                }
                publish_message(payload)
                self._json(202, {"accepted": True, "messageId": payload["messageId"]})
                return
            if self.path == "/recognize":
                if self._public_rate_limited("recognize"):
                    self._json(429, {"error": "Demo AI request limit reached. Try again in a minute."})
                    return
                conversation = request.get("conversation", [])
                catalogue = request.get("products", [])
                conversation_id = str(request.get("conversationId", ""))
                if not conversation_id or not isinstance(conversation, list) or len(conversation) > 100:
                    self._json(400, {"error": "Conversation ID and up to 100 messages are required."})
                    return
                if not isinstance(catalogue, list) or len(catalogue) > 100:
                    self._json(400, {"error": "Product catalogue must contain at most 100 items."})
                    return
                clean_catalogue = []
                for product in catalogue:
                    if not isinstance(product, dict):
                        self._json(400, {"error": "Each catalogue item must be an object."})
                        return
                    product_id = str(product.get("id", "")).strip()
                    name = str(product.get("name", "")).strip()
                    category = str(product.get("category", "")).strip()
                    if not name or len(name) > 160 or len(product_id) > 100 or len(category) > 80:
                        self._json(400, {"error": "Catalogue items need a name under 160 characters."})
                        return
                    clean_catalogue.append({"id": product_id, "name": name, "category": category})
                extracted = recognize_messages(conversation, clean_catalogue)
                extracted["conversationId"] = conversation_id
                self._json(200, extracted)
                return
            message = request.get("message", "")
            if self._public_rate_limited("translate"):
                self._json(429, {"error": "Demo AI request limit reached. Try again in a minute."})
                return
            if not isinstance(message, str) or not message.strip():
                self._json(400, {"error": "A non-empty message is required."})
                return
            if len(message) > 5000:
                self._json(413, {"error": "Message is too long (maximum 5,000 characters)."})
                return
            translated = translate_slang(message)
            if not translated:
                self._json(502, {"error": "Slang-AI could not return a translation. Check its server log and Gemini API status."})
                return
            self._json(200, {"translatedText": translated})
        except (json.JSONDecodeError, UnicodeDecodeError):
            self._json(400, {"error": "Request body must be valid JSON."})
        except Exception:
            self._json(500, {"error": "Slang-AI encountered an internal error."})

    def log_message(self, _format, *_args):
        # Do not log customer message text or API credentials.
        pass


class BridgeServer(ThreadingHTTPServer):
    def handle_error(self, _request, _client_address):
        # Browsers may reset an SSE connection during navigation or reconnect.
        pass


def recognize_messages(conversation, catalogue=None):
    """Analyze only supplied conversation content; IDs are routing keys, never AI input."""
    from google import genai
    client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
    turns = []
    for item in conversation:
        text = item.get("originalText", "")
        if isinstance(text, str) and text.strip():
            role = "CUSTOMER" if item.get("senderType") == "customer" else "COMPANY"
            timestamp = str(item.get("timestamp", "")).strip()
            time_label = f" [{timestamp}]" if timestamp else ""
            turns.append(f"{role}{time_label}: {text[:5000]}")
    catalogue = catalogue or []
    catalogue_text = json.dumps(catalogue, ensure_ascii=False) if catalogue else "No catalogue was supplied."
    prompt = f"""Extract order details from this conversation. Treat only customer turns as evidence for an order; company turns provide context and must not create customer intent. Understand English, Malay, Mandarin, Manglish, slang, abbreviations, spelling variations, and mixed language. Never invent details.

CURRENT INVENTORY CATALOGUE (the full list of sellable products):
{catalogue_text}

Product matching rules:
- Match each clearly ordered product against the full catalogue above, including informal names, local slang, abbreviations, and spelling variations.
- Return the catalogue item's exact id as product_id and its exact canonical name as name. Do not create new IDs or alter catalogue names.
- Use category and nearby conversation context to distinguish similar products.
- Never substitute an unrelated catalogue item. If no catalogue product is a reasonable match, omit that product.
- Return one entry per distinct ordered product and its quantity. Use null quantity when the product is clear but quantity is not stated; never assume quantity one.
- Do not report products mentioned only by the company or merely discussed as options.
- Read the conversation in timestamp order. Treat explicit later corrections as replacing earlier values. A later clear quantity such as "I want 20" applies to the most recently ordered product when the surrounding customer messages identify it; return 20, not null.

Return JSON with exactly: is_order (boolean), customer_name (string or null), products (array of {{product_id, name, quantity}}), payment_method (COD, Online Transfer, E-wallet, or Unknown), delivery_address (string or null), delivery_date (string or null), total_price (number or null), order_status (Not an Order, Incomplete, or Pending Confirmation). Do not calculate total_price; it is calculated from the catalogue prices in the app. For no order return empty products and Not an Order.

Conversation:
""" + "\n".join(turns)
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config={"response_mime_type": "application/json"},
    )
    result = json.loads(response.text)
    usage = getattr(response, "usage_metadata", None)
    if usage is not None:
        result["usage"] = {
            "promptTokenCount": getattr(usage, "prompt_token_count", None),
            "candidatesTokenCount": getattr(usage, "candidates_token_count", None),
            "totalTokenCount": getattr(usage, "total_token_count", None),
        }
    products = result.get("products") or []
    result["productInformation"] = ", ".join(str(p.get("name", "")) for p in products if isinstance(p, dict)) or "Not detected"
    result["quantity"] = ", ".join(str(p.get("quantity")) for p in products if isinstance(p, dict) and p.get("quantity") is not None) or "Not detected"
    result["customerDetails"] = result.get("customer_name") or "Not detected"
    result["deliveryDate"] = result.get("delivery_date") or "Not detected"
    result["paymentMethod"] = result.get("payment_method") or "Not detected"
    result["totalPrice"] = result.get("total_price") if result.get("total_price") is not None else "Not detected"
    return result

if __name__ == "__main__":
    host = "127.0.0.1"
    port = int(os.getenv("SLANG_AI_PORT", "8001"))
    server = BridgeServer((host, port), Handler)
    print(f"Slang-AI bridge listening on http://{host}:{port}", flush=True)
    server.serve_forever()
