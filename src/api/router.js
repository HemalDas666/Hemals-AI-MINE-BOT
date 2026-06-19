import { Router } from 'express';
import { ChatHandler } from '../ai/ChatAI.js';
import { AutoFarmer } from '../ai/AutoFarm.js';
import { CommandEngine } from '../commands/CommandEngine.js';

export function createRouter(botManager) {
  const router = Router();

  // POST /api/bot/create - Create a new bot
  router.post('/bot/create', (req, res) => {
    try {
      const { username, ...options } = req.body;
      if (!username) {
        return res.status(400).json({ error: 'username is required' });
      }
      const id = botManager.createBot(username, options);
      const bot = botManager.getBot(id);

      // Attach modules to the new bot
      const chatHandler = new ChatHandler(bot);
      const commandEngine = new CommandEngine(bot);
      const autoFarmer = new AutoFarmer(bot);

      // Forward commands to the bot
      bot.on('botCommand', (command) => {
        handleBotCommand(bot, command);
      });

      res.json({ success: true, id, username });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/bot/delete - Remove a bot
  router.post('/bot/delete', (req, res) => {
    try {
      const { botId } = req.body;
      if (!botId) return res.status(400).json({ error: 'botId is required' });
      botManager.removeBot(botId);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/bot/command - Send a command to a bot
  router.post('/bot/command', (req, res) => {
    try {
      const { botId, command, args } = req.body;
      if (!botId || !command) {
        return res.status(400).json({ error: 'botId and command are required' });
      }
      const bot = botManager.getBot(botId);
      if (!bot) return res.status(404).json({ error: 'Bot not found' });

      handleBotCommand(bot, { command, args: args || [] });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/bot/chat - Send a chat message as a bot
  router.post('/bot/chat', (req, res) => {
    try {
      const { botId, message } = req.body;
      if (!botId || !message) {
        return res.status(400).json({ error: 'botId and message are required' });
      }
      const bot = botManager.getBot(botId);
      if (!bot) return res.status(404).json({ error: 'Bot not found' });
      bot.sendChat(message);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/bot/reconnect - Reconnect a bot
  router.post('/bot/reconnect', (req, res) => {
    try {
      const { botId } = req.body;
      if (!botId) return res.status(400).json({ error: 'botId is required' });
      botManager.reconnectBot(botId);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/bot/pause - Pause a bot
  router.post('/bot/pause', (req, res) => {
    try {
      const { botId } = req.body;
      if (!botId) return res.status(400).json({ error: 'botId is required' });
      botManager.pauseBot(botId);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/bot/unpause - Unpause a bot
  router.post('/bot/unpause', (req, res) => {
    try {
      const { botId } = req.body;
      if (!botId) return res.status(400).json({ error: 'botId is required' });
      botManager.unpauseBot(botId);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/bots - List all bots
  router.get('/bots', (req, res) => {
    res.json({ bots: botManager.getAllBots() });
  });

  // GET /api/status - System status
  router.get('/status', (req, res) => {
    const bots = botManager.getAllBots();
    res.json({
      online: botManager.getOnlineCount(),
      total: bots.length,
      bots,
    });
  });

  return router;
}

export function handleBotCommand(bot, { command, args }) {
  switch (command) {
    case 'follow':
      if (args.length > 0) {
        const target = args.join(' ');
        bot.commands.followTarget = target;
        bot.commands.movementType = 'follow';
        bot.sendChat(`Following ${target}`);
      }
      break;

    case 'attack':
      if (args.length > 0) {
        const target = args.join(' ');
        bot.commands.attackTarget = target;
        bot.commands.movementType = 'attack';
        bot.sendChat(`Attacking ${target}`);
      }
      break;

    case 'stop':
      bot.commands.followTarget = null;
      bot.commands.attackTarget = null;
      bot.commands.guardTarget = null;
      bot.commands.movementType = null;
      bot.commands.isMoving = false;
      bot.sendChat('Stopped all actions');
      break;

    case 'guard':
      if (args.length > 0) {
        const target = args.join(' ');
        bot.commands.guardTarget = target;
        bot.commands.movementType = 'guard';
        bot.sendChat(`Guarding ${target}`);
      }
      break;

    case 'move':
      if (args.length >= 3) {
        const [x, y, z] = args.map(Number);
        if (!isNaN(x) && !isNaN(y) && !isNaN(z)) {
          bot.commands.movementType = 'move';
          if (bot.bot && bot.bot.pathfinder) {
            bot.bot.pathfinder.goto(
              { x, y, z }
            ).catch(() => {});
          }
          bot.sendChat(`Moving to ${x} ${y} ${z}`);
        }
      }
      break;

    case 'inventory':
      if (bot.bot && bot.bot.inventory) {
        const items = bot.bot.inventory.items().map(i =>
          `${i.name} x${i.count}`
        );
        bot.sendChat(`Inventory: ${items.join(', ') || 'empty'}`);
      }
      break;

    case 'health':
      bot.sendChat(`Health: ${bot.health.toFixed(1)} | Food: ${bot.food.toFixed(1)}`);
      break;

    case 'position':
      if (bot.position) {
        bot.sendChat(`Position: ${bot.position.x} ${bot.position.y} ${bot.position.z}`);
      }
      break;

    case 'help':
      bot.sendChat('Commands: !follow [player], !attack [target], !stop, !guard [player], !move x y z, !inventory, !health, !position, !farm');
      break;

    case 'farm':
      bot.commands.movementType = 'farm';
      bot.sendChat('Starting farm mode');
      break;

    default:
      bot.sendChat(`Unknown command: ${command}`);
  }
}
