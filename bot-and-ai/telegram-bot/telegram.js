const { Telegraf, Markup } = require('telegraf');

const BOT_TOKEN = process.env.BOT_TOKEN?.trim();
if (!BOT_TOKEN) {
    console.error('Telegram bot token is missing. Add BOT_TOKEN to bot-and-ai/telegram-bot/.env, then run start-telegram.ps1.');
    process.exit(1);
}
const bot = new Telegraf(BOT_TOKEN);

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

console.log('Initializing Telegram bot...');

bot.on('message', async (ctx) => {
    try {
        if (ctx.chat.type !== 'private') return;
        const senderId = String(ctx.from.id);
        const senderPushName = [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(' ') || ctx.from.username || 'Telegram customer';

        // 1. Capture the contact card when the user taps the share button
        if (ctx.message.contact) {
            const sharedPhone = ctx.message.contact.phone_number;
            const contactName = ctx.message.contact.first_name;
            const userId = ctx.message.contact.user_id;
            await relayMessage({ channel: 'telegram', chatId: senderId, senderId, userId: String(userId || ctx.from.id),
                senderPushName: contactName || senderPushName, phone: sharedPhone,
                originalText: `Shared phone number${contactName ? ` for ${contactName}` : ''}: ${sharedPhone}`,
                senderType: 'customer', direction: 'inbound' });

            console.log('----------------------------------------');
            console.log(`[INCOMING CONTACT] Shared by: ${contactName}`);
            console.log(`> Phone Number : +${sharedPhone.replace('+', '')}`);
            console.log(`> User ID      : ${userId}`);
            console.log('----------------------------------------');

            return await ctx.reply(
                'Thanks! Your phone number has been submitted.', 
                Markup.removeKeyboard()
            );
        }

        if (!ctx.message.text) return;

        const messageText = ctx.message.text;
        const userId = ctx.from.id;
        const username = ctx.from.username ? `@${ctx.from.username}` : 'Not Set';
        const firstName = ctx.from.first_name || 'Not Set';
        const lastName = ctx.from.last_name || 'Not Set';
        const langCode = ctx.from.language_code || 'Unknown';

        await relayMessage({ channel: 'telegram', chatId: senderId, senderId, userId: senderId,
            senderPushName, phone: '', originalText: messageText,
            senderType: 'customer', direction: 'inbound' });

        console.log('----------------------------------------');
        console.log(`[INCOMING TELEGRAM] Message: "${messageText}"`);
        console.log(`> Username     : ${username}`);
        console.log(`> First Name   : ${firstName}`);
        console.log(`> Last Name    : ${lastName}`);
        console.log(`> Language     : ${langCode}`);
        console.log(`> User ID      : ${userId}`);
        console.log('----------------------------------------');

        const body = messageText.trim().toLowerCase();
        
        // Standard shuttle command
        if (body === '!msg') {
            const replyText = `Hello ${firstName}! Thanks for messaging our business. How can we help with your order?`;
            await ctx.reply(replyText);
            await relayMessage({ channel: 'telegram', chatId: senderId, senderId, userId: senderId,
                senderPushName: 'InnovateX', phone: '', originalText: replyText,
                senderType: 'company', direction: 'outbound' });
            console.log('[SUCCESS] Personalized reply sent!');
        }

        // Request phone number command
        if (body === '!phone') {
            const replyText = 'Tap the button below to share your phone number:';
            await ctx.reply(
                replyText,
                Markup.keyboard([
                    [Markup.button.contactRequest('Share Phone Number')]
                ]).oneTime().resize()
            );
            await relayMessage({ channel: 'telegram', chatId: senderId, senderId, userId: senderId,
                senderPushName: 'InnovateX', phone: '', originalText: replyText,
                senderType: 'company', direction: 'outbound' });
            console.log('[SUCCESS] Phone request keyboard sent!');
        }
    } catch (err) {
        console.error('[ERROR] Failed to process message:', err);
    }
});

bot.launch({}, () => {
    console.log(`Telegram authenticated as @${bot.botInfo.username}; starting long polling...`);
}).catch((err) => {
    const reason = err?.response?.description || err?.message || 'Unknown Telegram API error';
    console.error(`[Telegram startup failed] ${reason}`);
    process.exitCode = 1;
});

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
