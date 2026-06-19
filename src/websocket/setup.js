import { ChatHandler } from '../ai/ChatAI.js';
import { AutoFarmer } from '../ai/AutoFarm.js';
import { CommandEngine } from '../commands/CommandEngine.js';
import { handleBotCommand } from '../api/router.js';

export function setupWebSocket(io, botManager) {
  io.on('connection', (socket) => {
    console.log(`[WebSocket] Client connected: ${socket.id}`);

    socket.emit('initialState', {
      bots: botManager.getAllBots(),
      onlineCount: botManager.getOnlineCount(),
    });

    socket.on('createBot', (data) => {
      try {
        const options = {
          host: data.host || undefined,
          port: data.port ? parseInt(data.port) : undefined,
          version: data.version || undefined,
          auth: data.auth || 'offline',
        };
        const id = botManager.createBot(data.username, options);
        const bot = botManager.getBot(id);
        new ChatHandler(bot);
        new CommandEngine(bot);
        new AutoFarmer(bot);
        socket.emit('botCreated', {
          id,
          username: data.username,
          host: bot.serverHost,
          port: bot.serverPort,
        });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('removeBot', (data) => {
      try {
        botManager.removeBot(data.botId);
        socket.emit('botRemoved', { botId: data.botId });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('pauseBot', (data) => {
      try {
        botManager.pauseBot(data.botId);
        socket.emit('botPaused', { botId: data.botId });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('unpauseBot', (data) => {
      try {
        botManager.unpauseBot(data.botId);
        socket.emit('botUnpaused', { botId: data.botId });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('botCommand', (data) => {
      try {
        const bot = botManager.getBot(data.botId);
        if (bot) {
          handleBotCommand(bot, { command: data.command, args: data.args || [] });
          socket.emit('commandExecuted', { botId: data.botId, command: data.command });
        }
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('chatMessage', (data) => {
      try {
        const bot = botManager.getBot(data.botId);
        if (bot) {
          bot.sendChat(data.message);
        }
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('disconnect', () => {
      console.log(`[WebSocket] Client disconnected: ${socket.id}`);
    });
  });
}
