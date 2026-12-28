/**
 * Player, Broken Doll AI, and Interactable Items/Notes.
 */
class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 13;
    this.speed = 145;
    this.sprintSpeed = 225;
    this.angle = -Math.PI / 2;
    this.health = 100;
    this.maxHealth = 100;
    this.battery = 100;
    this.maxBattery = 100;
    this.stamina = 100;
    this.maxStamina = 100;
    this.flashlightOn = true;
    this.invulnTimer = 0;
    this.walkCycle = 0;
    this.isMoving = false;
    this.inventory = [];
  }

  hasItem(id) {
    return this.inventory.some(item => item.id === id);
  }

  addItem(item) {
    if (!this.hasItem(item.id)) {
      this.inventory.push(item);
    }
  }

  update(dt, keys, map, sound) {
    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    let dx = 0;
    let dy = 0;
    if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dx += 1;

    const moving = dx !== 0 || dy !== 0;
    this.isMoving = moving;
    const wantsSprint = keys['ShiftLeft'] || keys['ShiftRight'];
    const isSprinting = moving && wantsSprint && this.stamina > 5;

    if (moving) {
      this.walkCycle += dt * (isSprinting ? 14 : 9);
    } else {
      this.walkCycle = 0;
    }

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - 28 * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 18 * dt);
    }

    if (moving) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      const spd = isSprinting ? this.sprintSpeed : this.speed;

      const nextX = this.x + dx * spd * dt;
      if (!map.isSolidCircle(nextX, this.y, this.radius)) {
        this.x = nextX;
      }
      const nextY = this.y + dy * spd * dt;
      if (!map.isSolidCircle(this.x, nextY, this.radius)) {
        this.y = nextY;
      }

      sound.playStep(isSprinting);
    }

    if (this.flashlightOn && this.battery > 0) {
      this.battery = Math.max(0, this.battery - 2.6 * dt);
      if (this.battery === 0) {
        this.flashlightOn = false;
        sound.playFlashlightClick();
      }
    }
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Invulnerability flash
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 12) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const stride = this.isMoving ? Math.sin(this.walkCycle) * 5 : 0;
    const sway = this.isMoving ? Math.cos(this.walkCycle) * 0.08 : 0;
    ctx.rotate(sway);

    // Animated feet
    ctx.fillStyle = '#1b1d24';
    ctx.beginPath();
    ctx.ellipse(stride, -7, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(-stride, 7, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shoulders / Coat
    ctx.fillStyle = '#4a5f78';
    ctx.strokeStyle = '#141820';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#e6ccb5';
    ctx.beginPath();
    ctx.arc(2, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flashlight in hand
    ctx.fillStyle = '#7a808c';
    ctx.fillRect(8, 6, 10, 4);
    if (this.flashlightOn && this.battery > 0) {
      ctx.fillStyle = '#ffe999';
      ctx.fillRect(17, 6.5, 2, 3);
    }

    ctx.restore();
  }
}

class BrokenDoll {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.patrolSpeed = 72;
    this.chaseSpeed = 128;
    this.state = 'patrol'; // 'patrol' | 'chase'
    this.angle = 0;
    this.twitchTimer = 0;
    this.waypoints = [
      { x: 14 * TILE_SIZE, y: 8.5 * TILE_SIZE },
      { x: 5.5 * TILE_SIZE, y: 12 * TILE_SIZE },
      { x: 14 * TILE_SIZE, y: 13.5 * TILE_SIZE },
      { x: 22.5 * TILE_SIZE, y: 11 * TILE_SIZE },
      { x: 22.5 * TILE_SIZE, y: 5.5 * TILE_SIZE }
    ];
    this.wpIndex = 0;
  }

  update(dt, player, map, sound) {
    this.twitchTimer += dt;
    const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);

    // Detection radius depends on whether player's flashlight is on
    const detectRange = player.flashlightOn ? 270 : 165;
    if (distToPlayer < detectRange) {
      if (this.state !== 'chase' && typeof sound !== 'undefined') {
        sound.playDetect();
      }
      this.state = 'chase';
    } else if (distToPlayer > 360) {
      this.state = 'patrol';
    }

    let targetX, targetY, speed;
    if (this.state === 'chase') {
      targetX = player.x;
      targetY = player.y;
      speed = this.chaseSpeed;
    } else {
      const wp = this.waypoints[this.wpIndex];
      targetX = wp.x;
      targetY = wp.y;
      speed = this.patrolSpeed;
      if (Math.hypot(targetX - this.x, targetY - this.y) < 18) {
        this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
      }
    }

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const len = Math.hypot(dx, dy) || 1;
    this.angle = Math.atan2(dy, dx);

    const vx = (dx / len) * speed * dt;
    const vy = (dy / len) * speed * dt;

    if (!map.isSolidCircle(this.x + vx, this.y, this.radius)) {
      this.x += vx;
    }
    if (!map.isSolidCircle(this.x, this.y + vy, this.radius)) {
      this.y += vy;
    }

    return distToPlayer;
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    // Eerie head twitch & gliding step animation
    const twitch = Math.sin(this.twitchTimer * 18) * 0.08;
    const step = Math.sin(this.twitchTimer * (this.state === 'chase' ? 12 : 6)) * 4;
    ctx.rotate(this.angle + twitch);

    // Animated feet peeking beneath dress
    ctx.fillStyle = '#12080c';
    ctx.beginPath();
    ctx.ellipse(step, -6, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(-step, 6, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tattered dress
    ctx.fillStyle = '#2d1420';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Porcelain head
    ctx.fillStyle = '#e8dfd5';
    ctx.beginPath();
    ctx.arc(2, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    // Crack on face
    ctx.strokeStyle = '#1a0a0e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4, -2);
    ctx.lineTo(2, 4);
    ctx.stroke();

    // Glowing red eye
    ctx.fillStyle = '#ff1e38';
    ctx.beginPath();
    ctx.arc(7, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function createWorldItems() {
  return [
    {
      id: 'doll_head',
      type: 'doll_part',
      name: 'Doll Head',
      x: 4.5 * TILE_SIZE,
      y: 15.5 * TILE_SIZE,
      collected: false,
      color: '#e8dfd5'
    },
    {
      id: 'doll_hand',
      type: 'doll_part',
      name: 'Doll Hand',
      x: 3.5 * TILE_SIZE,
      y: 2.5 * TILE_SIZE,
      collected: false,
      color: '#d9c7b8'
    },
    {
      id: 'doll_leg',
      type: 'doll_part',
      name: 'Doll Leg',
      x: 24.5 * TILE_SIZE,
      y: 3.5 * TILE_SIZE,
      collected: false,
      color: '#cfc0b2'
    },
    {
      id: 'bat_1',
      type: 'battery',
      name: 'Battery',
      x: 16.5 * TILE_SIZE,
      y: 10.5 * TILE_SIZE,
      collected: false,
      color: '#f0cf65'
    },
    {
      id: 'bat_2',
      type: 'battery',
      name: 'Battery',
      x: 12.5 * TILE_SIZE,
      y: 3.5 * TILE_SIZE,
      collected: false,
      color: '#f0cf65'
    },
    {
      id: 'note_1',
      type: 'note',
      title: 'Butler\'s Ledger',
      body: 'The master locked the Study after Evelyn\'s porcelain doll began moving on its own. I hid the Rusty Key in the Dining Room.',
      x: 9.5 * TILE_SIZE,
      y: 16.5 * TILE_SIZE,
      collected: false,
      color: '#d9c7a3'
    },
    {
      id: 'note_2',
      type: 'note',
      title: 'Evelyn\'s Diary',
      body: 'She doesn\'t like the flashlight. When the beam hits her cracked face, she remembers—and she runs faster.',
      x: 13.5 * TILE_SIZE,
      y: 4.5 * TILE_SIZE,
      collected: false,
      color: '#d9c7a3'
    },
    {
      id: 'note_3',
      type: 'note',
      title: 'Torn Warning',
      body: 'The Brass Exit Key is in the Nursery. Don\'t let her corner you in the dark.',
      x: 21.5 * TILE_SIZE,
      y: 13.5 * TILE_SIZE,
      collected: false,
      color: '#d9c7a3'
    }
  ];
}
