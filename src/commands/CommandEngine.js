import mfp from 'mineflayer-pathfinder';
const { goals } = mfp;

export class CommandEngine {
  constructor(botInstance) {
    this.bot = botInstance;
    this.activeInterval = null;
    this.currentAction = null;

    botInstance.on('botCommand', ({ command, args }) => {
      this.execute(command, args);
    });
  }

  execute(command, args = []) {
    this.stopCurrentAction();

    switch (command) {
      case 'move':
        this.cmdMove(args);
        break;
      case 'follow':
        this.cmdFollow(args);
        break;
      case 'attack':
        this.cmdAttack(args);
        break;
      case 'stop':
        this.cmdStop();
        break;
      case 'guard':
        this.cmdGuard(args);
        break;
      case 'random':
        this.cmdRandom();
        break;
      case 'inventory':
        this.cmdInventory();
        break;
      case 'health':
        this.cmdHealth();
        break;
      case 'position':
        this.cmdPosition();
        break;
      case 'farm':
        this.cmdFarm();
        break;
      default:
        this.bot.sendChat(`Unknown command: ${command}`);
    }
  }

  stopCurrentAction() {
    if (this.activeInterval) {
      clearInterval(this.activeInterval);
      this.activeInterval = null;
    }
    this.currentAction = null;
    if (this.bot.bot) {
      this.bot.bot.setControlState('forward', false);
      this.bot.bot.setControlState('back', false);
      this.bot.bot.setControlState('left', false);
      this.bot.bot.setControlState('right', false);
      this.bot.bot.setControlState('jump', false);
      this.bot.bot.setControlState('sprint', false);
    }
    this.bot.commands.isMoving = false;
  }

  cmdMove(args) {
    if (args.length < 3) {
      this.bot.sendChat('Usage: move <x> <y> <z>');
      return;
    }
    const [x, y, z] = args.map(Number);
    if (isNaN(x) || isNaN(y) || isNaN(z)) {
      this.bot.sendChat('Invalid coordinates');
      return;
    }

    this.currentAction = 'move';
    this.bot.commands.movementType = 'move';
    if (this.bot.bot && this.bot.bot.pathfinder) {
      this.bot.bot.pathfinder.goto({ x, y, z }).then(() => {
        this.bot.sendChat('Arrived at destination');
      }).catch((err) => {
        this.bot.sendChat(`Cannot reach destination: ${err.message}`);
      });
    }
  }

  cmdFollow(args) {
    const targetName = args.join(' ');
    if (!targetName) {
      this.bot.sendChat('Usage: follow <playername>');
      return;
    }

    this.currentAction = 'follow';
    this.bot.commands.followTarget = targetName;
    this.bot.commands.movementType = 'follow';
    this.bot.sendChat(`Now following ${targetName}`);

    this.activeInterval = setInterval(() => {
      if (!this.bot.bot || this.bot.status !== 'online') return;
      const target = this.bot.bot.players[targetName]?.entity;
      if (target && this.bot.bot.pathfinder) {
        this.bot.bot.pathfinder.setGoal(new goals.GoalFollow(target, 2), true);
      }
    }, 2000);
  }

  cmdAttack(args) {
    const targetName = args.join(' ');
    if (!targetName) {
      this.bot.sendChat('Usage: attack <entity/player>');
      return;
    }

    this.currentAction = 'attack';
    this.bot.commands.attackTarget = targetName;
    this.bot.commands.movementType = 'attack';
    this.bot.sendChat(`Attacking ${targetName}`);

    this.activeInterval = setInterval(() => {
      if (!this.bot.bot || this.bot.status !== 'online') return;
      const player = this.bot.bot.players[targetName]?.entity;
      const entity = player || this.bot.bot.nearestEntity(e =>
        e.name && e.name.toLowerCase().includes(targetName.toLowerCase())
      );

      if (entity) {
        this.bot.bot.lookAt(entity.position.offset(0, 1, 0));
        this.bot.bot.attack(entity);
        if (this.bot.bot.pathfinder) {
          this.bot.bot.pathfinder.setGoal(new goals.GoalFollow(entity, 1), true);
        }
      }
    }, 1000);
  }

  cmdStop() {
    this.stopCurrentAction();
    this.bot.commands.followTarget = null;
    this.bot.commands.attackTarget = null;
    this.bot.commands.guardTarget = null;
    this.bot.commands.movementType = null;
    this.bot.sendChat('All actions stopped');
  }

  cmdGuard(args) {
    const targetName = args.join(' ');
    if (!targetName) {
      this.bot.sendChat('Usage: guard <playername or area>');
      return;
    }

    this.currentAction = 'guard';
    this.bot.commands.guardTarget = targetName;
    this.bot.commands.movementType = 'guard';
    this.bot.sendChat(`Guarding ${targetName}`);

    this.activeInterval = setInterval(() => {
      if (!this.bot.bot || this.bot.status !== 'online') return;

      const hostile = this.bot.bot.nearestEntity(e => {
        if (!e.type || e.type !== 'mob') return false;
        const name = (e.name || '').toLowerCase();
        return ['zombie', 'skeleton', 'spider', 'creeper', 'enderman'].includes(name);
      });

      if (hostile && this.bot.bot.entity.position.distanceTo(hostile.position) < 10) {
        this.bot.bot.lookAt(hostile.position.offset(0, 1, 0));
        this.bot.bot.attack(hostile);
        if (this.bot.bot.pathfinder) {
          this.bot.bot.pathfinder.setGoal(new goals.GoalFollow(hostile, 1), true);
        }
      } else if (targetName) {
        const player = this.bot.bot.players[targetName]?.entity;
        if (player && this.bot.bot.pathfinder) {
          this.bot.bot.pathfinder.setGoal(new goals.GoalFollow(player, 3), true);
        }
      }
    }, 1500);
  }

  cmdRandom() {
    this.currentAction = 'random';
    this.bot.commands.movementType = 'random';
    this.bot.sendChat('Starting random movement');

    this.activeInterval = setInterval(() => {
      if (!this.bot.bot || this.bot.status !== 'online') return;
      const dir = ['forward', 'back', 'left', 'right'][Math.floor(Math.random() * 4)];
      this.bot.bot.setControlState(dir, true);
      setTimeout(() => this.bot.bot.setControlState(dir, false), 1000 + Math.random() * 2000);

      if (Math.random() > 0.5) {
        this.bot.bot.setControlState('jump', true);
        setTimeout(() => this.bot.bot.setControlState('jump', false), 300);
      }
    }, 2000 + Math.random() * 3000);
  }

  cmdInventory() {
    if (this.bot.bot && this.bot.bot.inventory) {
      const items = this.bot.bot.inventory.items().map(i =>
        `${i.name} x${i.count}`
      );
      this.bot.sendChat(`Inventory: ${items.join(', ') || 'empty'}`);
    }
  }

  cmdHealth() {
    this.bot.sendChat(`Health: ${this.bot.health.toFixed(1)} | Food: ${this.bot.food.toFixed(1)}`);
  }

  cmdPosition() {
    if (this.bot.position) {
      this.bot.sendChat(`Position: ${this.bot.position.x} ${this.bot.position.y} ${this.bot.position.z}`);
    }
  }

  cmdFarm() {
    this.bot.sendChat('Farm mode handled by AutoFarm system');
    // AutoFarm listens for 'botCommand' event and handles it separately
  }
}
