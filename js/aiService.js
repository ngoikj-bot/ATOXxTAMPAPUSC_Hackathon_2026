// Replaceable Python-AI-through-Node.js service boundary. Backend request and
// response formats are deliberately delegated to the integration adapter.
let adapter = null;

export function configureAiService(nextAdapter) {
  if (!nextAdapter || typeof nextAdapter !== 'object') throw new TypeError('AI adapter must be an object.');
  adapter = nextAdapter;
}

export function aiServiceStatus() {
  return adapter ? (adapter.status || 'configured') : 'not-connected';
}

export async function translateMessage(request) {
  if (!adapter || typeof adapter.translateMessage !== 'function') {
    throw new Error('Slang Translate is unavailable because the AI service is not connected.');
  }
  const response = await adapter.translateMessage(request);
  const result = adapter.normalizeTranslation ? adapter.normalizeTranslation(response) : response;
  if (!result || typeof result.translatedText !== 'string' || !result.translatedText.trim()) {
    throw new Error('The AI service did not return a translation.');
  }
  return { translatedText: result.translatedText };
}

export function subscribeToExtractions(onResult, onError = () => {}) {
  if (!adapter || typeof adapter.subscribeExtractions !== 'function') return () => {};
  return adapter.subscribeExtractions(response => {
    try {
      const result = adapter.normalizeExtraction ? adapter.normalizeExtraction(response) : response;
      if (!result || !result.conversationId) throw new TypeError('The AI adapter must return a conversation ID.');
      onResult({
        conversationId: String(result.conversationId),
        customerDetails: present(result.customerDetails),
        productInformation: present(result.productInformation),
        quantity: present(result.quantity),
        deliveryDate: present(result.deliveryDate),
        paymentMethod: present(result.paymentMethod),
        totalPrice: present(result.totalPrice),
        lineItems: Array.isArray(result.lineItems) ? result.lineItems : Array.isArray(result.products) ? result.products : []
      });
    } catch (error) {
      onError(error);
    }
  }, onError);
}

function present(value) {
  return value === null || value === undefined || String(value).trim() === '' ? 'Not detected' : String(value);
}
