import mineflayer from 'mineflayer';
import { pathfinder } from 'mineflayer-pathfinder';
import { EventEmitter } from 'events';
import crypto from 'crypto';
import config from '../config.js';

function generateId() {
  return crypto.randomBytes(4).toString('hex');
}

class BotInstance extends EventEmitter {
  constructor(id, username, options = {}) {
    super();
    this.id = id;
    this.username = username;
    this.options = options;
    this.serverHost = options.host || config.mc.host;
    this.serverPort = options.port || config.mc.port;
    this.serverVersion = options.version || config.mc.version;
    this.bot = null;
    this.status = 'offline';
    this.position = null;
    this.health = 20;
    this.food = 20;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 10;
    this.reconnectDelay = options.reconnectDelay || 5000;
    this.afkInterval = null;
    this.chatInterval = null;
    this.connectedAt = null;
    this.paused = false;
    this.commands = {
      followTarget: null,
      guardTarget: null,
      attackTarget: null,
      isMoving: false,
      movementType: null,
    };
  }

  connect() {
    if (this.paused) return;
    if (this.bot) {
      this.bot.end('manual');
      this.bot = null;
    }

    const botOptions = {
      host: this.serverHost,
      port: this.serverPort,
      username: this.username,
      version: this.serverVersion,
      auth: this.options.auth || 'offline',
    };

    try {
      this.bot = mineflayer.createBot(botOptions);
    } catch (err) {
      this.status = 'offline';
      this.emit('status', 'offline');
      if (!this.paused) this._scheduleReconnect();
      return;
    }

    this.bot.loadPlugin(pathfinder);

    this.bot.on('spawn', () => {
      this.status = 'online';
      this.position = {
        x: Math.floor(this.bot.entity.position.x),
        y: Math.floor(this.bot.entity.position.y),
        z: Math.floor(this.bot.entity.position.z),
      };
      this.health = this.bot.health;
      this.food = this.bot.food;
      this.connectedAt = Date.now();
      this.reconnectAttempts = 0;
      this.emit('status', this.status);
      this.emit('position', this.position);
      this.emit('stats', { health: this.health, food: this.food });
      this._startAfkLoop();
      this._startAutoChat();
    });

    this.bot.on('move', () => {
      if (this.bot.entity) {
        this.position = {
          x: Math.floor(this.bot.entity.position.x),
          y: Math.floor(this.bot.entity.position.y),
          z: Math.floor(this.bot.entity.position.z),
        };
        this.emit('position', this.position);
      }
    });

    this.bot.on('health', () => {
      this.health = this.bot.health;
      this.food = this.bot.food;
      this.emit('stats', { health: this.health, food: this.food });
    });

    this.bot.on('chat', (username, message) => {
      this.emit('chat', { username, message });
    });

    this.bot.on('death', () => {
      this.emit('death');
    });

    this.bot.on('kicked', (reason) => {
      this.status = 'offline';
      this.emit('status', 'offline');
      if (!this.paused) this._scheduleReconnect();
    });

    this.bot.on('error', (err) => {
      if (this.status === 'online') {
        this.status = 'offline';
        this.emit('status', 'offline');
      }
      if (!this.paused) this._scheduleReconnect();
    });

    this.bot.on('end', (reason) => {
      this.status = 'offline';
      this.emit('status', 'offline');
      this._stopAfkLoop();
      this._stopAutoChat();
      if (reason !== 'manual' && !this.paused) {
        this._scheduleReconnect();
      }
    });
  }

  _scheduleReconnect() {
    if (this.paused) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.emit('maxReconnect');
      return;
    }
    this.reconnectAttempts++;
    const delay = Math.min(this.reconnectDelay * this.reconnectAttempts, 60000);
    setTimeout(() => {
      if (!this.paused) this.connect();
    }, delay);
  }

  _startAfkLoop() {
    this._stopAfkLoop();
    this.afkInterval = setInterval(() => {
      if (!this.bot || this.status !== 'online') return;
      try {
        if (Math.random() > 0.5) {
          this.bot.setControlState('jump', true);
          setTimeout(() => this.bot.setControlState('jump', false), 200);
        }
        if (Math.random() > 0.7) {
          const dir = ['forward', 'back', 'left', 'right'][Math.floor(Math.random() * 4)];
          this.bot.setControlState(dir, true);
          setTimeout(() => this.bot.setControlState(dir, false), 400 + Math.random() * 600);
        }
        if (Math.random() > 0.8) {
          this.bot.look(Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.5);
        }
      } catch (e) { /* ignore */ }
    }, 3000 + Math.random() * 4000);
  }

  _stopAfkLoop() {
    if (this.afkInterval) {
      clearInterval(this.afkInterval);
      this.afkInterval = null;
    }
  }

  _startAutoChat() {
    this._stopAutoChat();
    const chatMessages = [
      'gg', 'hello', 'nice server', 'hi everyone',
      'anyone want to play?', 'cool build', 'hey',
    ];
    this.chatInterval = setInterval(() => {
      if (!this.bot || this.status !== 'online') return;
      if (Math.random() > 0.6) {
        const msg = chatMessages[Math.floor(Math.random() * chatMessages.length)];
        try {
          this.bot.chat(msg);
          this.emit('botChat', { username: this.username, message: msg });
        } catch (e) { /* ignore */ }
      }
    }, 45000 + Math.random() * 30000);
  }

  _stopAutoChat() {
    if (this.chatInterval) {
      clearInterval(this.chatInterval);
      this.chatInterval = null;
    }
  }

  disconnect() {
    this._stopAfkLoop();
    this._stopAutoChat();
    if (this.bot) {
      this.bot.end('manual');
      this.bot = null;
    }
    this.status = 'offline';
    this.emit('status', 'offline');
  }

  reconnect() {
    this.reconnectAttempts = 0;
    this.paused = false;
    this.disconnect();
    setTimeout(() => this.connect(), 1000);
  }

  pause() {
    this.paused = true;
    this._stopAfkLoop();
    this._stopAutoChat();
    if (this.bot) {
      this.bot.end('manual');
      this.bot = null;
    }
    this.status = 'paused';
    this.emit('status', 'paused');
  }

  unpause() {
    this.paused = false;
    this.reconnectAttempts = 0;
    this.status = 'connecting';
    this.emit('status', 'connecting');
    this.connect();
  }

  getInfo() {
    return {
      id: this.id,
      username: this.username,
      status: this.status,
      server: {
        host: this.serverHost,
        port: this.serverPort,
      },
      position: this.position,
      health: this.health,
      food: this.food,
      connectedAt: this.connectedAt,
      paused: this.paused,
      commands: this.commands,
    };
  }

  sendChat(message) {
    if (this.bot && this.status === 'online') {
      this.bot.chat(message);
      this.emit('botChat', { username: this.username, message });
    }
  }
}

class BotManager extends EventEmitter {
  constructor() {
    super();
    this.bots = new Map();
  }

  createBot(username, options = {}) {
    const id = generateId();
    if (this.bots.has(id)) {
      throw new Error(`Bot with id ${id} already exists`);
    }
    const bot = new BotInstance(id, username, options);
    this.bots.set(id, bot);

    bot.on('status', (status) => this.emit('botStatus', { id, username, status }));
    bot.on('position', (pos) => this.emit('botPosition', { id, username, position: pos }));
    bot.on('stats', (stats) => this.emit('botStats', { id, username, ...stats }));
    bot.on('chat', (data) => this.emit('botChat', { id, username, ...data }));
    bot.on('botChat', (data) => this.emit('botSentChat', { id, ...data }));

    bot.connect();
    return id;
  }

  removeBot(id) {
    const bot = this.bots.get(id);
    if (!bot) throw new Error(`Bot ${id} not found`);
    bot.disconnect();
    this.bots.delete(id);
    this.emit('botRemoved', { id, username: bot.username });
  }

  reconnectBot(id) {
    const bot = this.bots.get(id);
    if (!bot) throw new Error(`Bot ${id} not found`);
    bot.reconnect();
  }

  pauseBot(id) {
    const bot = this.bots.get(id);
    if (!bot) throw new Error(`Bot ${id} not found`);
    bot.pause();
    this.emit('botStatus', { id, username: bot.username, status: 'paused' });
  }

  unpauseBot(id) {
    const bot = this.bots.get(id);
    if (!bot) throw new Error(`Bot ${id} not found`);
    bot.unpause();
    this.emit('botStatus', { id, username: bot.username, status: 'connecting' });
  }

  getBot(id) {
    return this.bots.get(id) || null;
  }

  getAllBots() {
    const result = [];
    for (const [id, bot] of this.bots) {
      result.push(bot.getInfo());
    }
    return result;
  }

  getOnlineCount() {
    let count = 0;
    for (const bot of this.bots.values()) {
      if (bot.status === 'online') count++;
    }
    return count;
  }

  broadcastChat(username, message) {
    for (const bot of this.bots.values()) {
      if (bot.status === 'online') {
        bot.sendChat(`[${username}] ${message}`);
      }
    }
  }
}

export { BotManager, BotInstance };
