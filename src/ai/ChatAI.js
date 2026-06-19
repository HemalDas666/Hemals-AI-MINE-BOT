/**
 * AI Chat System
 * - Listens to incoming chat messages
 * - Responds when bot is mentioned or message starts with "!ai"
 * - Detects commands (!follow, !attack, !stop, !guard)
 * - Generates short human-like replies (gamer tone)
 * - Avoids spam (rate limiting)
 */

const COOLDOWN_MS = 4000;
const MAX_RESPONSE_LENGTH = 100;

const COMMANDS = {
  follow: 'follow',
  attack: 'attack',
  stop: 'stop',
  guard: 'guard',
  move: 'move',
  inventory: 'inventory',
  health: 'health',
  position: 'position',
  come: 'follow',
  kill: 'attack',
  help: 'help',
  farm: 'farm',
};

const GREETINGS = [
  'yo', 'hey', 'sup', 'hello there', 'greetings',
  'whats up', 'howdy', 'hey hey',
];

const GAMER_PHRASES = [
  'lets goooo', 'pog', 'nice one', 'ez', 'wp',
  'good stuff', 'noice', 'smooth', 'calculated',
  'big brain', 'sheesh', 'clean', 'perfect',
];

const FAREWELLS = [
  'cya', 'later', 'gg wp', 'peace out', 'see ya',
];

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function detectCommand(message) {
  const trimmed = message.trim().toLowerCase();

  // Check for ! prefix commands
  for (const [keyword, command] of Object.entries(COMMANDS)) {
    if (trimmed.startsWith(`!${keyword}`)) {
      const args = trimmed.replace(`!${keyword}`, '').trim().split(/\s+/);
      return { command, args, isCommand: true };
    }
  }

  return { command: null, args: [], isCommand: false };
}

export function generateReply(username, message, botUsername) {
  const lower = message.toLowerCase();

  // Greetings
  if (/^(hi|hello|hey|sup|yo|howdy|greetings|heya)\b/.test(lower)) {
    return `${randomFrom(GREETINGS)} ${username}`;
  }

  // Questions about bot
  if (lower.includes('how are you') || lower.includes('you ok')) {
    return randomFrom(['im good thanks', 'doing great!', 'living the block life', 'all good here']);
  }

  // Compliments
  if (lower.includes('good bot') || lower.includes('nice bot')) {
    return randomFrom(['thanks!', 'appreciate it', 'no u', 'glad to help']);
  }

  // Insults
  if (lower.includes('bad bot') || lower.includes('stupid') && lower.includes('bot')) {
    return randomFrom(['rude', 'ouch', 'reported', 'im trying my best ok']);
  }

  // Time/online duration
  if (lower.includes('how long') || lower.includes('online') || lower.includes('afk')) {
    return 'been here a while, just vibing';
  }

  // Default casual responses
  const casual = [
    'yeah', 'true', 'lol', 'fr', 'same', 'ikr',
    'lmao', 'for real', 'no cap', 'bet',
  ];
  if (Math.random() > 0.5) {
    return randomFrom(casual);
  }

  return null;
}

export function isBotMentioned(message, botUsername) {
  if (!botUsername) return false;
  const lower = message.toLowerCase();
  const botLower = botUsername.toLowerCase();
  return lower.includes(botLower) || lower.startsWith('!ai');
}

export class ChatHandler {
  constructor(botInstance) {
    this.bot = botInstance;
    this.lastResponseTime = 0;
    this.consecutiveResponses = 0;

    botInstance.on('chat', ({ username, message }) => {
      this.handleMessage(username, message);
    });
  }

  handleMessage(username, message) {
    // Don't respond to ourselves
    if (username === this.bot.username) return;

    const now = Date.now();
    const isMentioned = isBotMentioned(message, this.bot.username);
    const detected = detectCommand(message);

    // Process commands regardless of mention
    if (detected.isCommand) {
      this.bot.emit('botCommand', detected);
      return;
    }

    // Only respond if mentioned or !ai
    if (!isMentioned) return;

    // Rate limiting
    if (now - this.lastResponseTime < COOLDOWN_MS) return;
    this.lastResponseTime = now;

    const reply = generateReply(username, message, this.bot.username);
    if (reply) {
      setTimeout(() => {
        this.bot.sendChat(reply);
      }, 500 + Math.random() * 1500);
    }
  }
}
