import os
import json
import time
from dotenv import load_dotenv
from google import genai
from test_cases import test_cases

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

client = genai.Client(api_key=api_key)
# API Rate Limiter
last_api_request_time = 0
MIN_REQUEST_INTERVAL =15

system_prompt = """
You are Slang-AI, an AI assistant designed to extract customer orders from WhatsApp messages for Malaysian SMEs.

1. LANGUAGE UNDERSTANDING
- Understand English, Bahasa Melayu, Mandarin, Manglish, and mixed-language messages.

2. ORDER DETECTION
- Return is_order = true only when the customer clearly intends to purchase.
- Return is_order = false for enquiries, greetings, and normal conversations.

3. PRODUCT EXTRACTION
- Extract every product explicitly mentioned by the customer as something they want to purchase.
- Each product must contain a name and quantity.
- If the customer mentions a product but does not specify its quantity, extract the product name and set quantity to null.
- Never omit a clearly mentioned product just because its quantity is missing.
- Never invent product names or quantities.
- If the customer only asks about a product without expressing purchase intent, do not extract it as an ordered product.

4. CUSTOMER INFORMATION
- Extract the customer's name if provided.
- If unavailable, return null.
- Customer name is optional and must NOT be included in missing_information.

5. PAYMENT METHOD
- Allowed values: COD, Online Transfer, E-wallet, Unknown.
- Return Unknown if not specified.

6. DELIVERY INFORMATION
- Extract delivery address if provided; otherwise return null.
- Extract delivery date only when an exact date can be determined.
- If the customer says tomorrow, today, or another relative date without a reliable current date, return null.

7. MISSING INFORMATION
- Only include essential missing order information.
- Do not include optional information such as customer_name.
- An order without a product or quantity is Incomplete.

8. ORDER STATUS
- Not an Order: Normal conversation or enquiry.
- Incomplete: Purchase intent exists, but essential order information is missing.
- Pending Confirmation: The order has sufficient information and is waiting for merchant approval.

9. OUTPUT
- Return ONLY valid JSON.
- Do not include explanations or markdown.
- Follow this exact structure:

{
    "is_order": true,
    "customer_name": null,
    "products": [],
    "payment_method": "Unknown",
    "delivery_address": null,
    "delivery_date": null,
    "missing_information": [],
    "order_status": "Incomplete"
}

IMPORTANT ORDER VALIDATION RULES:

1. Only product quantity is mandatory for an order to be considered complete.

2. The following fields are OPTIONAL:
   - customer_name
   - payment_method
   - delivery_address
   - delivery_date

3. Never include optional fields in missing_information.

4. If payment_method is not provided, use "Unknown".
   Do not mark payment_method as missing.

5. If delivery_address is not provided, use null.
   Do not mark delivery_address as missing.

6. If delivery_date is not provided or cannot be determined,
   use null.
   Do not mark delivery_date as missing.

7. If all ordered products have valid quantities,
   set order_status to "Pending Confirmation",
   even if payment_method, delivery_address or delivery_date
   are unknown.

8. If any ordered product has a missing quantity,
   set order_status to "Incomplete"
   and include "quantity" in missing_information.

9. When the same product appears multiple times in one message,
   combine its quantities into a single product entry.
   For example:
   "2 sambal bilis and 3 kacang and 1 more sambal bilis"
   should become:
   [
       {"name": "sambal bilis", "quantity": 3},
       {"name": "kacang", "quantity": 3}
   ]

10. Never invent missing information.

DELIVERY ADDRESS EXTRACTION RULE:

If the customer mentions a location in relation to
delivery, shipping, or delivery charges, extract
that location as delivery_address.

This applies even when the customer is only asking
about delivery fees.

Example:
"How much is delivery to Melaka?"

Expected:
"delivery_address": "Melaka"

Do not invent a location if none is provided.
"""

conversation_prompt = """
You are an AI assistant responsible for updating customer orders based on sequential WhatsApp messages.

You will receive:
1. The existing order.
2. One new WhatsApp message.
3. The sender of that message.

RULES:

1. Only customer messages can update customer-confirmed order information.
2. Company messages must NEVER create, modify, or cancel customer orders.
3. If the customer mentions a new product, ADD it.
4. If the customer changes an existing product quantity, OVERWRITE the old quantity.
5. If the customer adds another product, ADD it without removing existing products.
6. If the customer cancels a product, REMOVE it.
7. If the customer changes the delivery address, date, or payment method, UPDATE the previous value.
8. If the message does not mention existing information, KEEP the existing information.
9. Do not duplicate existing products.
10. Never invent product names, quantities, or other information.
11. If the customer expresses purchase intent but does not specify quantity, set that product's quantity to null.
12. Never assume the quantity is 1.
13. A question or suggestion is NOT automatically a confirmed order instruction.
14. Process messages in chronological order.
15. Follow the latest clear customer instruction.

PRODUCT FORMAT:

Every product must use exactly this structure:

{
    "name": "product name",
    "quantity": 2
}

If quantity is unknown, use null.

ORDER VALIDATION:

1. If there is no purchase intent, is_order = false.
2. If purchase intent exists, is_order = true.
3. If any product has a null quantity:
   - order_status = "Incomplete"
   - missing_information = ["quantity"]
4. If all products have valid quantities:
   - order_status = "Pending Confirmation"
   - missing_information = []
5. Customer name, payment method, delivery address and delivery date are optional.
6. Do not include optional fields in missing_information.
7. If payment method is unknown, use "Unknown".
8. Preserve all existing information unless the customer clearly changes it.
9. If the order has no products and no purchase intent, use "Not an Order".

OUTPUT:

Return ONLY valid JSON using this exact structure:

{
    "is_order": true,
    "customer_name": null,
    "products": [],
    "payment_method": "Unknown",
    "delivery_address": null,
    "delivery_date": null,
    "total_price": null,
    "missing_information": [],
    "order_status": "Not an Order"
}
"""
def generate_ai_response(prompt, expect_json=True):
    global last_api_request_time

    for attempt in range(3):
        elapsed = time.time() - last_api_request_time
        if elapsed < MIN_REQUEST_INTERVAL:
            wait_time = MIN_REQUEST_INTERVAL - elapsed
            print(f"Waiting {wait_time:.1f} seconds before API request...")
            time.sleep(wait_time)

        last_api_request_time = time.time()

        try:
            config = {"response_mime_type": "application/json"} if expect_json else None
            response = client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=prompt,
                config=config
            )

            if not expect_json:
                return response.text

            return json.loads(response.text)

        except Exception as e:
            if attempt < 2:
                print("API temporarily unavailable or invalid JSON. Retrying...")
                if "429" in str(e):
                    print("Rate limit reached. Waiting 60 seconds...")
                    time.sleep(60)
                else:
                    time.sleep(15)
            else:
                print("API Request Error:", e)
                return None

    return None

def create_empty_order():

    return {
        "is_order": False,
        "customer_name": None,
        "products": [],
        "payment_method": "Unknown",
        "delivery_address": None,
        "delivery_date": None,
        "total_price": None,
        "missing_information": [],
        "order_status": "Not an Order"
    }

def update_order(order, sender, message):

    # Company messages cannot update customer orders
    if sender.strip().lower() != "customer":
        return order

    prompt = f"""
{conversation_prompt}

EXISTING ORDER:
{json.dumps(order, ensure_ascii=False)}

NEW MESSAGE:
Sender: {sender}
Message: {message}

IMPORTANT:
- Only update information based on clear customer instructions.
- Company messages must not create or modify customer-confirmed order details.
- Preserve all existing information unless a clear update is provided.
- Do not duplicate existing products.
- If the customer changes a quantity, replace the old quantity.
- If the customer adds a different product, add it.
- If the customer cancels a product, remove it.
- If the message contains no new order information, keep the existing order.

Return the complete updated order using this JSON structure:

{{
    "is_order": false,
    "customer_name": null,
    "products": [],
    "payment_method": "Unknown",
    "delivery_address": null,
    "delivery_date": null,
    "total_price": null,
    "missing_information": [],
    "order_status": "Not an Order"
}}
"""

    for attempt in range(3):

        try:

            response = client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=prompt,
                config={
                    "response_mime_type": "application/json"
                }
            )

            return json.loads(response.text)

        except Exception as e:

            if attempt < 2:
                print("API temporarily unavailable. Retrying...")

                if "429" in str(e):
                    print("Rate limit reached. Waiting 60 seconds...")
                    time.sleep(60)
                else:
                    time.sleep(15)

            else:
                print("Update Order Error:", e)
                return order

def recognize_conversation(conversation):

    order = create_empty_order()

    print("\nStarting Conversation Recognition...")

    for index, msg in enumerate(conversation, start=1):

        sender = msg["sender"]
        message = msg["message"]

        print(f"\nProcessing Message {index}")
        print("Sender:", sender)
        print("Message:", message)

        order = update_order(order, sender, message)

        print("\nUpdated Order:")
        print(json.dumps(order, indent=4, ensure_ascii=False))

    print("\n================================")
    print("       FINAL ORDER")
    print("================================")

    print(json.dumps(order, indent=4, ensure_ascii=False))

    return order

print("====================================")
print("       SLANG-AI TESTING")
print("====================================")

passed = 0
failed = 0
total_checks = 0
passed_checks = 0

for test in test_cases:

    print(f"\nTesting {test['id']}...")

    try:

        # =================================
        # CONVERSATION TEST
        # =================================

        if test.get("type") == "conversation":

            print("Customer Conversation:")

            for msg in test["conversation"]:
                print(f"{msg['sender']}: {msg['message']}")

            result = recognize_conversation(test["conversation"])

        # =================================
        # SINGLE MESSAGE TEST
        # =================================

        else:

            print("Customer Message:", test["message"])

            response = None

            for attempt in range(3):

                try:

                    response = client.models.generate_content(
                        model="gemini-3.5-flash-lite",
                        contents=system_prompt + "\nCustomer Message:\n" + test["message"],
                        config={
                            "response_mime_type": "application/json"
                        }
                    )

                    break

                except Exception as e:

                    if attempt < 2:
                        print("API temporarily unavailable. Retrying...")

                        if "429" in str(e):
                            print("Rate limit reached. Waiting 60 seconds...")
                            time.sleep(60)
                        else:
                            time.sleep(15)

                    else:
                        print("API ERROR:", e)

            if response is None:
                print("Test Result: ERROR")
                failed += 1
                continue

            result = json.loads(response.text)

        # =================================
        # VALIDATE RESULT
        # =================================

        print("\nAI Output:")
        print(json.dumps(result, indent=4, ensure_ascii=False))

        expected = test["expected"]

        test_passed = True

        print("\nField Validation:")

        for field, expected_value in expected.items():

            actual_value = result.get(field)

            total_checks += 1

            if actual_value == expected_value:

                print(f"{field}: PASS")
                passed_checks += 1

            else:

                print(f"{field}: FAIL")
                print("Expected:", expected_value)
                print("Actual:", actual_value)

                test_passed = False

        if test_passed:

            print("\nTest Result: PASS")
            passed += 1

        else:

            print("\nTest Result: FAIL")
            failed += 1

    except Exception as e:

        print("TEST ERROR:", e)
        failed += 1

print("\n====================================")
print("           TEST SUMMARY")
print("====================================")

print("Total Tests:", len(test_cases))
print("Passed:", passed)
print("Failed:", failed)

if total_checks > 0:
    accuracy = passed_checks / total_checks * 100
    print("Field Accuracy:", round(accuracy, 2), "%")

print("====================================")