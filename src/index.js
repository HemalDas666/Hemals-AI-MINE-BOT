import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import config from './config.js';
import { BotManager } from './bot/BotManager.js';
import { ChatHandler } from './ai/ChatAI.js';
import { AutoFarmer } from './ai/AutoFarm.js';
import { CommandEngine } from './commands/CommandEngine.js';
import { DiscordBot } from './discord/BotDiscord.js';
import { createRouter } from './api/router.js';
import { setupWebSocket } from './websocket/setup.js';

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Initialize Bot Manager
const botManager = new BotManager();

// Initialize Discord
const discordBot = new DiscordBot(botManager);

// Set up ChatHandler on bot creation
botManager.on('botStatus', ({ id, username, status }) => {
  io.emit('botStatus', { id, username, status });
});

botManager.on('botPosition', ({ id, username, position }) => {
  io.emit('botPosition', { id, username, position });
});

botManager.on('botStats', ({ id, username, health, food }) => {
  io.emit('botStats', { id, username, health, food });
});

botManager.on('botChat', ({ id, username, message }) => {
  io.emit('chatLog', { id, username, message, type: 'received' });
});

botManager.on('botSentChat', ({ id, username, message }) => {
  io.emit('chatLog', { id, username, message, type: 'sent' });
});

botManager.on('botRemoved', ({ id, username }) => {
  io.emit('botRemoved', { id, username });
});

// API Router
const apiRouter = createRouter(botManager);
app.use('/api', apiRouter);

// WebSocket
setupWebSocket(io, botManager);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', bots: botManager.getOnlineCount() });
});

// Keep-alive: prevent Replit from sleeping
let keepAliveInterval = setInterval(() => {
  if (botManager.getOnlineCount() > 0) {
    http.get(`http://localhost:${config.server.port}/health`, () => {}).on('error', () => {});
  }
}, 300000); // every 5 minutes

server.listen(config.server.port, () => {
  console.log(`[System] Server running on port ${config.server.port}`);
  console.log(`[System] MC Server: ${config.mc.host}:${config.mc.port}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('[System] Shutting down...');
  clearInterval(keepAliveInterval);
  for (const bot of botManager.bots.values()) {
    bot.disconnect();
  }
  server.close(() => process.exit(0));
});

process.on('SIGTERM', () => {
  clearInterval(keepAliveInterval);
  for (const bot of botManager.bots.values()) {
    bot.disconnect();
  }
  server.close(() => process.exit(0));
});
