import { Client, GatewayIntentBits } from 'discord.js';
import config from '../config.js';
import { handleBotCommand } from '../api/router.js';
import { ChatHandler } from '../ai/ChatAI.js';
import { AutoFarmer } from '../ai/AutoFarm.js';
import { CommandEngine } from '../commands/CommandEngine.js';

export class DiscordBot {
  constructor(botManager) {
    this.client = null;
    this.botManager = botManager;
    this.channelId = config.discord.channelId;
    this.ready = false;

    if (!config.discord.token) {
      console.log('[Discord] No token configured, skipping Discord bot.');
      return;
    }

    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
      ],
    });

    this.client.once('ready', () => {
      this.ready = true;
      console.log(`[Discord] Bot logged in as ${this.client.user.tag}`);
    });

    this.client.on('messageCreate', (message) => {
      if (message.author.bot) return;
      if (!message.content.startsWith('!')) return;
      this.handleCommand(message);
    });

    this.client.login(config.discord.token).catch((err) => {
      console.error(`[Discord] Login failed: ${err.message}`);
    });

    botManager.on('botChat', ({ id, username, message }) => {
      this.sendToDiscord(`**${username}** received: ${message}`);
    });

    botManager.on('botSentChat', ({ id, username, message }) => {
      this.sendToDiscord(`**${username}** sent: ${message}`);
    });

    botManager.on('botStatus', ({ id, username, status }) => {
      this.sendToDiscord(`**${username}** is now **${status}**`);
    });
  }

  async sendToDiscord(text) {
    if (!this.ready || !this.channelId) return;
    try {
      const channel = await this.client.channels.fetch(this.channelId);
      if (channel) channel.send(text);
    } catch (err) {
      // silently fail
    }
  }

  handleCommand(message) {
    const args = message.content.slice(1).trim().split(/\s+/);
    const command = args.shift().toLowerCase();

    switch (command) {
      case 'bot':
      case 'bots':
        this.handleBotList(message);
        break;

      case 'create':
        this.handleCreateBot(message, args);
        break;

      case 'stop':
        this.handleBotStop(message, args);
        break;

      case 'follow':
        this.handleBotFollow(message, args);
        break;

      case 'attack':
        this.handleBotAttack(message, args);
        break;

      case 'say':
        this.handleBotSay(message, args);
        break;

      case 'help':
        message.channel.send(
          '```\n' +
          '!list      - List all bots\n' +
          '!create <username> - Create a bot\n' +
          '!stop <botId>     - Stop bot actions\n' +
          '!follow <botId> <player> - Follow a player\n' +
          '!attack <botId> <target> - Attack target\n' +
          '!say <botId> <message>   - Chat as bot\n' +
          '```'
        );
        break;

      default:
        if (args.length > 0) {
          const botId = args.shift();
          const bot = this.botManager.getBot(botId);
          if (bot) {
            bot.sendChat(`${command} ${args.join(' ')}`);
            message.channel.send(`Sent command to ${bot.username}`);
          }
        }
    }
  }

  handleBotList(message) {
    const bots = this.botManager.getAllBots();
    if (bots.length === 0) {
      message.channel.send('No bots running.');
      return;
    }
    const lines = bots.map(b =>
      `\`${b.id}\` ${b.username} - ${b.status} (HP: ${b.health?.toFixed(0) || '?'})`
    );
    message.channel.send(`**Bots (${bots.length})**\n${lines.join('\n')}`);
  }

  handleCreateBot(message, args) {
    if (args.length === 0) {
      message.channel.send('Usage: !create <username>');
      return;
    }
    try {
      const id = this.botManager.createBot(args[0]);
      const bot = this.botManager.getBot(id);
      new ChatHandler(bot);
      new CommandEngine(bot);
      new AutoFarmer(bot);
      message.channel.send(`Bot created: ${args[0]} (\`${id}\`)`);
    } catch (err) {
      message.channel.send(`Error: ${err.message}`);
    }
  }

  handleBotStop(message, args) {
    if (args.length === 0) {
      message.channel.send('Usage: !stop <botId>');
      return;
    }
    const bot = this.botManager.getBot(args[0]);
    if (!bot) { message.channel.send('Bot not found'); return; }
    handleBotCommand(bot, { command: 'stop', args: [] });
    message.channel.send(`Stopped ${bot.username}`);
  }

  handleBotFollow(message, args) {
    if (args.length < 2) {
      message.channel.send('Usage: !follow <botId> <player>');
      return;
    }
    const bot = this.botManager.getBot(args[0]);
    if (!bot) { message.channel.send('Bot not found'); return; }
    handleBotCommand(bot, { command: 'follow', args: [args.slice(1).join(' ')] });
    message.channel.send(`${bot.username} is now following ${args.slice(1).join(' ')}`);
  }

  handleBotAttack(message, args) {
    if (args.length < 2) {
      message.channel.send('Usage: !attack <botId> <target>');
      return;
    }
    const bot = this.botManager.getBot(args[0]);
    if (!bot) { message.channel.send('Bot not found'); return; }
    handleBotCommand(bot, { command: 'attack', args: [args.slice(1).join(' ')] });
    message.channel.send(`${bot.username} is attacking ${args.slice(1).join(' ')}`);
  }

  handleBotSay(message, args) {
    if (args.length < 2) {
      message.channel.send('Usage: !say <botId> <message>');
      return;
    }
    const botId = args.shift();
    const bot = this.botManager.getBot(botId);
    if (!bot) { message.channel.send('Bot not found'); return; }
    const msg = args.join(' ');
    bot.sendChat(msg);
    message.channel.send(`${bot.username} said: ${msg}`);
  }
}
