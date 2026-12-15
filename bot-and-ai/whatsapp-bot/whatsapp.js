const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const path = require('path');

async function relayMessage(payload) {
    try {
        const headers = { 'content-type': 'application/json' };
        if (process.env.BRIDGE_SHARED_SECRET) headers['x-bridge-token'] = process.env.BRIDGE_SHARED_SECRET.trim();
        const response = await fetch('http://127.0.0.1:8001/messages', {
            method: 'POST', headers,
            body: JSON.stringify(payload), signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) throw new Error(`InnovateX bridge returned ${response.status}`);
    } catch (error) {
        console.error('[InnovateX bridge] Message could not be relayed:', error.message);
    }
}

function usableContactName(value) {
    const name = String(value || '').trim();
    return name && !/^(?:\.{2,}|…+|not set|unknown|undefined|null)$/i.test(name) ? name : '';
}

console.log('Initializing WhatsApp client with diagnostics...');

const client = new Client({
    authStrategy: new LocalAuth({
        dataPath: path.join(__dirname, '.wwebjs_auth')
    }),
    webVersionCache: {
        type: 'remote',
        remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.3000.1037753511-alpha.html',
    },
    puppeteer: {
        ...(process.env.CHROME_PATH?.trim() ? { executablePath: process.env.CHROME_PATH.trim() } : {}),
        args: [
            '--no-sandbox', 
            '--disable-setuid-sandbox', 
            '--disable-dev-shm-usage', 
            '--disable-gpu'
        ],
        headless: false
    }
});

client.on('qr', (qr) => {
    console.log('Scan this QR code with your phone:');
    qrcode.generate(qr, { small: true });
});

client.on('authenticated', () => {
    console.log('[EVENT] WhatsApp authenticated successfully!');
});

client.on('auth_failure', (msg) => {
    console.error('[EVENT] Authentication failed:', msg);
});

client.on('ready', () => {
    console.log('[EVENT] WhatsApp client is ready and connected!');
    const accountId = client.info?.wid?.user || client.info?.wid?._serialized || '';
    if (accountId) console.log(`[ACCOUNT] Connected WhatsApp ID: ${accountId}`);
});

client.on('disconnected', (reason) => {
    console.log('[EVENT] Client was disconnected:', reason);
});

client.on('change_state', (state) => {
    console.log('[EVENT] Connection state changed:', state);
});

client.on('message', async (msg) => {
    try {
        if (msg.from.endsWith('@g.us') || msg.fromMe) {
            return;
        }

        const contact = await msg.getContact();
        const senderNumber = contact.number;
        const senderSavedName = contact.name;
        const senderPushName = usableContactName(contact.pushname) || usableContactName(senderSavedName) || (senderNumber ? `+${senderNumber}` : 'WhatsApp customer');
        const senderId = contact.id._serialized;
        
        console.log('----------------------------------------');

        await relayMessage({ channel: 'whatsapp', chatId: senderId, senderId,
            senderPushName, senderSavedName, phone: senderNumber ? `+${senderNumber}` : '',
            originalText: msg.body || '[Unsupported WhatsApp message]', senderType: 'customer', direction: 'inbound' });
        console.log(`[INCOMING WHATSAPP] Message: "${msg.body}"`);
        console.log(`> Phone Number : +${senderNumber}`);
        console.log(`> Push Name    : ${senderPushName || 'Not Set'}`);
        console.log(`> Saved Name   : ${senderSavedName || 'Not in Address Book'}`);
        console.log(`> Raw ID       : ${senderId}`);
        console.log('----------------------------------------');

        const body = msg.body ? msg.body.trim().toLowerCase() : '';
        if (body === '!msg') {
            const replyText = `Hello ${senderPushName || 'Customer'}! How can we help you?`;
            await msg.reply(replyText);
            await relayMessage({ channel: 'whatsapp', chatId: senderId, senderId,
                senderPushName: 'InnovateX', originalText: replyText, senderType: 'company', direction: 'outbound' });
            console.log('[SUCCESS] Personalized reply sent!');
        }
    } catch (err) {
        console.error('[ERROR] Failed to process message or fetch contact:', err);
    }
});

console.log('Calling client.initialize()...');
client.initialize().catch(err => {
    console.error('Initialization error occurred:', err);
});
