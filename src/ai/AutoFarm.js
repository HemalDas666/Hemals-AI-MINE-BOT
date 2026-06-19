import { Vec3 } from 'vec3';

const CROP_TYPES = ['wheat', 'carrots', 'potatoes', 'beetroots'];

const CROP_TO_SEED = {
  wheat: 'wheat_seeds',
  carrots: 'carrot',
  potatoes: 'potato',
  beetroots: 'beetroot_seeds',
};

function isFullyGrown(block) {
  const name = block.name || '';
  if (!CROP_TYPES.includes(name)) return false;
  const age = block.properties?.age;
  if (name === 'beetroots') return age === 3;
  return age === 7;
}

export class AutoFarmer {
  constructor(botInstance) {
    this.bot = botInstance;
    this.active = false;
    this.interval = null;
    this.farmCenter = null;
    this.radius = 5;

    botInstance.on('botCommand', ({ command, args }) => {
      if (command === 'farm') {
        this.toggle();
      }
    });
  }

  toggle() {
    if (this.active) {
      this.stop();
      this.bot.sendChat('Farm mode deactivated');
    } else {
      this.start();
      this.bot.sendChat('Farm mode activated');
    }
  }

  start() {
    if (this.active) return;
    this.active = true;
    if (this.bot.position) {
      this.farmCenter = this.bot.position;
    }
    this.interval = setInterval(() => this.farmCycle(), 3000);
  }

  stop() {
    this.active = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  async farmCycle() {
    if (!this.bot.bot || this.bot.status !== 'online') return;
    const bot = this.bot.bot;

    try {
      await this.collectItems(bot);

      const crop = this.findCrop(bot);
      if (crop) {
        await this.harvestAndReplant(bot, crop);
        return;
      }

      if (Math.random() > 0.7) {
        this.wander(bot);
      }
    } catch (e) {
      // silently handle errors
    }
  }

  async collectItems(bot) {
    const items = bot.nearestEntity(e => e.type === 'object' && e.name === 'item');
    if (items && bot.entity.position.distanceTo(items.position) < 6) {
      try {
        await bot.pathfinder.goto(items.position);
      } catch (e) { /* ignore */ }
    }
  }

  findCrop(bot) {
    const center = this.farmCenter || bot.entity.position;
    const blocks = bot.findBlocks({
      matching: isFullyGrown,
      maxDistance: this.radius,
      count: 10,
      point: center,
    });
    if (blocks.length > 0) {
      return blocks[0];
    }
    return null;
  }

  async harvestAndReplant(bot, position) {
    try {
      await bot.pathfinder.goto(position);

      const block = bot.blockAt(position);
      if (!block || !isFullyGrown(block)) return;

      await bot.dig(block);

      const cropName = block.name;
      const seedType = CROP_TO_SEED[cropName];
      if (!seedType) return;

      const seed = bot.inventory.items().find(i => i.name === seedType);
      if (seed) {
        await bot.equip(seed, 'hand');
        const groundBlock = bot.blockAt(position.offset(0, -1, 0));
        if (groundBlock) {
          await bot.placeBlock(groundBlock, new Vec3(0, 1, 0)).catch(() => {});
        }
      }
    } catch (e) {
      // silently handle movement/digging errors
    }
  }

  wander(bot) {
    if (!bot.pathfinder) return;
    const x = (Math.random() - 0.5) * this.radius * 2;
    const z = (Math.random() - 0.5) * this.radius * 2;
    const target = {
      x: Math.floor(bot.entity.position.x + x),
      y: Math.floor(bot.entity.position.y),
      z: Math.floor(bot.entity.position.z + z),
    };
    bot.pathfinder.goto(target).catch(() => {});
  }
}
