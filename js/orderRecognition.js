import {db, save, nextSequentialId} from './data.js?v=20261206-phonefmt2';

export const RECOGNITION_FIELDS = [
  ['customerDetails', 'Customer Details'],
  ['productInformation', 'Product Information'],
  ['quantity', 'Quantity'],
  ['deliveryDate', 'Delivery Date'],
  ['paymentMethod', 'Payment Method'],
  ['totalPrice', 'Total Price']
];

export const emptyRecognition = () => Object.fromEntries(RECOGNITION_FIELDS.map(([key]) => [key, 'Not detected']));
const missing = value => !String(value ?? '').trim() || /^not detected$/i.test(String(value).trim());
const amount = value => Number(String(value ?? '').replace(/rm/ig, '').replaceAll(',', '').trim());

function recognitionItems(result) {
  const structured = Array.isArray(result?.lineItems) ? result.lineItems : Array.isArray(result?.products) ? result.products : null;
  if (structured?.length) return structured.map(item => ({productId: String(item?.product_id ?? item?.productId ?? item?.id ?? '').trim(), name: String(item?.name ?? item?.product ?? '').trim(), quantity: Number(item?.quantity)}));
  const names = String(result?.productInformation ?? '').split(/[,;|\n]+/).map(value => value.trim()).filter(Boolean);
  const quantities = String(result?.quantity ?? '').split(/[,;|\n]+/).map(value => value.trim()).filter(Boolean);
  if (!names.length || names.length !== quantities.length) return [];
  return names.map((name, index) => ({productId: '', name, quantity: Number(quantities[index])}));
}

const productWords = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || [];

export function calculateRecognitionTotal(result, products = db('products')) {
  const items = recognitionItems(result);
  if (!items.length || items.some(item => !item.name || !Number.isInteger(item.quantity) || item.quantity < 1)) return null;
  let total = 0;
  for (const item of items) {
    const words = productWords(item.name);
    if (!words.length) return null;
    if (item.productId) {
      const byId = products.filter(product => String(product.id) === item.productId);
      if (byId.length !== 1) return null;
      const price = Number(byId[0].price);
      if (!Number.isFinite(price) || price < 0) return null;
      total += price * item.quantity;
      continue;
    }
    const exact = products.filter(product => productWords(product.name).join(' ') === words.join(' '));
    const matches = exact.length ? exact : products.filter(product => {
      const catalogueWords = new Set(productWords(product.name));
      return words.every(word => catalogueWords.has(word));
    });
    if (matches.length !== 1) return null;
    const price = Number(matches[0].price);
    if (!Number.isFinite(price) || price < 0) return null;
    total += price * item.quantity;
  }
  return Math.round((total + Number.EPSILON) * 100) / 100;
}

export function applyCatalogueTotal(result) {
  const total = calculateRecognitionTotal(result);
  return total === null ? result : {...result, totalPrice: total};
}

export function recognitionProblems(result) {
  const problems = [];
  for (const key of ['customerDetails', 'productInformation', 'totalPrice']) {
    if (missing(result?.[key])) problems.push(RECOGNITION_FIELDS.find(field => field[0] === key)[1]);
  }
  const items = recognitionItems(result);
  const validItems = items.length && items.every(item => item.name && Number.isInteger(item.quantity) && item.quantity > 0);
  if (!validItems && (missing(result?.quantity) || !Number.isInteger(Number(result.quantity)) || Number(result.quantity) < 1)) {
    problems.push('Quantity must be a whole number greater than zero');
  }
  if (!missing(result?.totalPrice) && (!Number.isFinite(amount(result.totalPrice)) || amount(result.totalPrice) < 0)) {
    problems.push('Total Price must be a valid non-negative RM amount');
  }
  return problems;
}

function detectedCustomerName(value) {
  const raw = String(value ?? '').trim();
  const candidate = raw
    .split(/[\r\n,;|]/, 1)[0]
    .replace(/^(?:customer\s+details|customer\s+name|name)\s*[:=-]\s*/i, '')
    .trim();
  if (!candidate || candidate.length > 60 || /@|(?:\+?\d[\d\s().-]{6,})|email|phone|address|not detected/i.test(candidate)) return '';
  return candidate;
}

export function syncRecognizedCustomerName(conversationId, customerId, details) {
  const name = detectedCustomerName(details);
  if (!name) return null;
  const [channel, ...chatParts] = String(conversationId || '').split(':');
  const chatId = chatParts.join(':');
  const customers = db('customers');
  const customer = customers.find(item => chatId &&
    String(item.channel || '').toLowerCase() === channel.toLowerCase() && String(item.chatId || '') === chatId)
    || customers.find(item => customerId && String(item.id) === String(customerId));
  if (!customer) return null;

  if (customer.name !== name) save('customers', customers.map(item => item.id === customer.id ? {...item, name} : item));
  const orders = db('orders');
  const updatedOrders = orders.map(order => {
    if (String(order.customerId || '') !== String(customer.id) && order.conversationId !== conversationId) return order;
    return {...order, customer: name, ...(Object.hasOwn(order, 'customerName') ? {customerName: name} : {})};
  });
  if (updatedOrders.some((order, index) => order !== orders[index])) save('orders', updatedOrders);
  return {...customer, name};
}

export function createRecognizedOrder(conversationId, customerId, result) {
  if (!conversationId) throw new Error('Select a conversation before confirming an order.');
  const problems = recognitionProblems(result);
  if (problems.length) throw new Error(`Complete valid order details first: ${problems.join(', ')}.`);
  const customer = syncRecognizedCustomerName(conversationId, customerId, result.customerDetails);
  const orders = db('orders');
  const duplicate = orders.find(order => order.conversationId === conversationId);
  if (duplicate) return {order: duplicate, duplicate: true};
  const id = nextSequentialId('ORD',orders);
  const items = recognitionItems(result);
  const order = {
    id,
    customer: customer?.name || String(result.customerDetails).trim(),
    product: String(result.productInformation).trim(),
    qty: items.length ? items.reduce((sum, item) => sum + item.quantity, 0) : Number(result.quantity),
    ...(items.length > 1 ? {items} : {}),
    total: amount(result.totalPrice),
    date: new Date().toISOString().slice(0, 10),
    payment: 'Unpaid',
    status: 'Pending',
    conversationId,
    customerId: customerId || '',
    deliveryDate: missing(result.deliveryDate) ? '' : String(result.deliveryDate),
    paymentMethod: missing(result.paymentMethod) ? '' : String(result.paymentMethod)
  };
  save('orders', [order, ...orders]);
  return {order, duplicate: false};
}
