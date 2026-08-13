import crypto from 'crypto';
import { NextResponse } from 'next/server';

type TelegramMessage = {
  message_id: number;
  text?: string;
  chat: { id: number | string };
  from?: { id?: number | string; first_name?: string; username?: string };
};

type TelegramUpdate = {
  message?: TelegramMessage;
};

type InlineButton = {
  text: string;
  url?: string;
  web_app?: { url: string };
};

const adminCommands = new Set(['/admin', '/orders', '/bouquets', '/products', '/promocodes', '/promo', '/help']);

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.WEBAPP_URL || 'https://flower-shop-bloom-miniapp.vercel.app';
}

function loginSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET || process.env.ADMIN_PASSWORD || 'bloom-admin-login-secret';
}

function adminUrl(tab: 'orders' | 'products' | 'promocodes' = 'orders') {
  const exp = String(Date.now() + 1000 * 60 * 20);
  const adminChatId = String(process.env.ADMIN_CHAT_ID || '');
  const sig = crypto.createHmac('sha256', loginSecret()).update(`${tab}.${exp}.${adminChatId}`).digest('base64url');
  return `${appUrl()}/api/admin/telegram-login?tab=${tab}&exp=${exp}&sig=${encodeURIComponent(sig)}`;
}

function commandFromText(text?: string) {
  const raw = String(text || '').trim().split(/\s+/)[0] || '';
  return raw.split('@')[0].toLowerCase();
}

function isAdmin(message: TelegramMessage) {
  const adminChatId = String(process.env.ADMIN_CHAT_ID || '').trim();
  if (!adminChatId) return false;
  return String(message.chat.id) === adminChatId || String(message.from?.id || '') === adminChatId;
}

async function telegram(method: string, payload: Record<string, unknown>) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!response.ok) console.error('Telegram API error', method, response.status, await response.text());
  return response.ok;
}

function keyboard(rows: InlineButton[][]) {
  return { inline_keyboard: rows };
}

async function sendMessage(chatId: number | string, text: string, rows: InlineButton[][]) {
  return telegram('sendMessage', {
    chat_id: chatId,
    text,
    reply_markup: keyboard(rows)
  });
}

async function answerStart(message: TelegramMessage) {
  const rows: InlineButton[][] = [
    [{ text: 'Открыть Bloom', web_app: { url: appUrl() } }]
  ];

  if (isAdmin(message)) rows.push([{ text: 'CRM администратора', url: adminUrl('orders') }]);

  return sendMessage(
    message.chat.id,
    isAdmin(message)
      ? 'Bloom готов. Откройте витрину или CRM администратора.'
      : 'Добро пожаловать в Bloom. Откройте мини-приложение, чтобы выбрать букет.',
    rows
  );
}

async function answerAdmin(message: TelegramMessage, command: string) {
  if (!isAdmin(message)) {
    return sendMessage(message.chat.id, 'Эта команда доступна только администратору Bloom.', [
      [{ text: 'Открыть Bloom', web_app: { url: appUrl() } }]
    ]);
  }

  const quickRows: InlineButton[][] = [
    [{ text: 'Заказы', url: adminUrl('orders') }, { text: 'Букеты', url: adminUrl('products') }],
    [{ text: 'Промокоды', url: adminUrl('promocodes') }],
    [{ text: 'Открыть витрину', web_app: { url: appUrl() } }]
  ];

  const labels: Record<string, string> = {
    '/orders': 'Раздел заказов CRM.',
    '/bouquets': 'Раздел редактирования букетов CRM.',
    '/products': 'Раздел редактирования букетов CRM.',
    '/promocodes': 'Раздел промокодов CRM.',
    '/promo': 'Раздел промокодов CRM.',
    '/admin': 'Панель администратора Bloom.',
    '/help': 'Команды администратора: /admin, /orders, /bouquets, /promocodes.'
  };

  return sendMessage(message.chat.id, labels[command] || labels['/admin'], quickRows);
}

export async function POST(request: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (expectedSecret) {
    const actualSecret = request.headers.get('x-telegram-bot-api-secret-token');
    if (actualSecret !== expectedSecret) {
      return NextResponse.json({ ok: false }, { status: 403 });
    }
  }

  const update = await request.json().catch(() => null) as TelegramUpdate | null;
  const message = update?.message;
  if (!message) return NextResponse.json({ ok: true });

  const command = commandFromText(message.text);
  if (command === '/start') await answerStart(message);
  else if (adminCommands.has(command)) await answerAdmin(message, command);

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: true, endpoint: 'telegram-webhook' });
}
