// Internal conversation model and replaceable Node.js integration boundary.
// The Node.js team supplies the wire protocol in the adapter; this module does
// not assume an endpoint, event name, socket library, or backend JSON shape.
let adapter = null;
let connectionStatus = 'not-connected';
const normalizeChannel = value => {
  if (value == null || value === '') return 'whatsapp';
  const source = String(value).trim().toLowerCase();
  const channels = { whatsapp: 'whatsapp', wa: 'whatsapp', telegram: 'telegram', tg: 'telegram', instagram: 'instagram', ig: 'instagram' };
  if (!channels[source]) throw new TypeError('Message channel must be WhatsApp, Telegram, or Instagram.');
  return channels[source];
};

export function configureMessageService(nextAdapter) {
  if (!nextAdapter || typeof nextAdapter.subscribe !== 'function' || typeof nextAdapter.normalizeMessage !== 'function') {
    throw new TypeError('Message adapter requires subscribe and normalizeMessage functions.');
  }
  adapter = nextAdapter;
  connectionStatus = 'configured';
}

export function messageServiceStatus() {
  return connectionStatus;
}

export function subscribeToMessages(onMessage, onError = () => {}, onStatusChanged = () => {}) {
  if (!adapter) return () => {};
  const onStatus = status => {
    if (['connected','reconnecting','not-connected'].includes(status)) {
      connectionStatus = status;
      onStatusChanged(status);
    }
  };
  return adapter.subscribe(rawMessage => {
    try {
      const message = adapter.normalizeMessage(rawMessage);
      if (!message || !message.messageId || !message.conversationId || !message.customerId ||
          !['customer', 'company'].includes(message.senderType) || typeof message.originalText !== 'string') {
        throw new TypeError('The message adapter returned an invalid internal message.');
      }
      onMessage({
        messageId: String(message.messageId),
        conversationId: String(message.conversationId),
        customerId: String(message.customerId),
        channel: normalizeChannel(message.channel ?? message.platform),
        senderType: message.senderType,
        senderName: String(message.senderName || ''),
        chatId: String(message.chatId || ''),
        senderId: String(message.senderId || ''),
        userId: String(message.userId || ''),
        phone: String(message.phone || ''),
        isReplay: Boolean(message.isReplay),
        originalText: message.originalText,
        timestamp: message.timestamp ? String(message.timestamp) : '',
        direction: String(message.direction || (message.senderType === 'customer' ? 'inbound' : 'outbound'))
      });
    } catch (error) {
      onError(error);
    }
  }, error => { connectionStatus = 'not-connected'; onError(error); }, onStatus);
}

export async function sendCompanyReply(reply) {
  if (!adapter || typeof adapter.sendReply !== 'function') {
    throw new Error('Messaging is not connected. Your message was not sent.');
  }
  // reply is an internal model. Adapter owns conversion to the real backend contract.
  return adapter.sendReply(reply);
}
