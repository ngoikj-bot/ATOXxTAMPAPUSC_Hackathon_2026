import os
import time
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model_name = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

client = genai.Client(api_key=api_key)


def translate_slang(message):

    if not message or not message.strip():
        return ""

    prompt = f"""
You are a professional Malaysian WhatsApp slang translator.

Your task is to translate the following WhatsApp message
into clear, natural and standard English.

LANGUAGE UNDERSTANDING:

1. Understand Malaysian slang, Manglish, Bahasa Melayu,
   Chinese, English and mixed-language messages.

2. Understand common Malaysian expressions such as:
   - nak = want
   - boleh ah = can?
   - tak = not
   - lah = conversational emphasis
   - boss = friendly way to address someone
   - berapa = how much
   - esok = tomorrow
   - mahal = expensive

TRANSLATION RULES:

1. Translate the original message into natural English.
2. Preserve the original meaning and intention.
3. Do not add information that is not in the original message.
4. Do not remove important details such as product names,
   quantities, prices or dates.
5. Keep product names unchanged unless they have
   an obvious English equivalent.
6. Do not translate names of people or businesses.
7. Remove unnecessary slang expressions only when
   they do not affect the original meaning.
8. If the message is already in English, return
   the original message with minor grammar improvements.
9. Do not explain the translation.
10. Return ONLY the translated English message.

Original Message:
{message}
"""

    for attempt in range(3):

        try:

            response = client.models.generate_content(
                model=model_name,
                contents=prompt
            )

            return response.text.strip()

        except Exception as e:

            if attempt < 2:
                print("Translation API unavailable. Retrying...")
                time.sleep(3)

            else:
                print("Translation Error:", e)
                return None


if __name__ == "__main__":

    test_messages = [
        "Hi boss, nak order 2 bungkus boleh ah?",
        "COD can or not?",
        "Esok boleh sampai tak?",
        "Mahal lah boss, got discount tak?",
        "Boss, saya nak 3 sambal bilis."
    ]

    print("================================")
    print("    SLANG TRANSLATE TEST")
    print("================================")

    for message in test_messages:

        print("\nOriginal:")
        print(message)

        translated = translate_slang(message)

        print("\nTranslated:")
        print(translated)

        print("--------------------------------")
