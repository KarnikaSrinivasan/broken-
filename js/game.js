/**
 * Core Game Engine for BROKEN DOLL.
 * Separated into: State/Menus, Level Management, Collision Detection, and Gameplay.
 */
const GAME_STATES = Object.freeze({
  START: 'title',
  INSTRUCTIONS: 'instructions',
  LEVEL_SELECT: 'level_select',
  PLAYING: 'playing',
  PAUSED: 'paused',
  NOTE: 'note',
  GAMEOVER: 'gameover',
  VICTORY: 'victory'
});

class Game {
  constructor(canvas, sound) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = sound;

    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = canvas.width;
    this.lightCanvas.height = canvas.height;
    this.lightCtx = this.lightCanvas.getContext('2d');

    this.map = new GameMap();
    this.player = null;
    this.doll = null;
    this.items = [];
    this.keys = {};
    this.mouse = { x: canvas.width / 2, y: canvas.height / 2 };
    this.camera = { x: 0, y: 0 };

    this.state = GAME_STATES.START;
    this.currentLevel = 1;
    this.requiredParts = 3;
    this.unlockedLevel = parseInt(localStorage.getItem('broken_doll_unlocked_level') || '1', 10);
    this.elapsedTime = 0;
    this.timeLeft = 0;
    this.notesRead = 0;
    this.lastFrame = 0;
    this.nearbyTarget = null;
    this.objective = 'Search the Dining Room for the Rusty Key.';

    this.bindUI();
  }

  bindUI() {
    this.ui = {
      hud: document.getElementById('hud'),
      healthBar: document.getElementById('health-bar'),
      batteryBar: document.getElementById('battery-bar'),
      staminaBar: document.getElementById('stamina-bar'),
      objectiveText: document.getElementById('objective-text'),
      levelCounterBanner: document.getElementById('level-counter-banner'),
      levelTimer: document.getElementById('level-timer'),
      collectionToast: document.getElementById('collection-toast'),
      inventorySlots: document.getElementById('inventory-slots'),
      noteModal: document.getElementById('note-modal'),
      noteTitle: document.getElementById('note-title'),
      noteBody: document.getElementById('note-body'),
      titleScreen: document.getElementById('title-screen'),
      instructionsScreen: document.getElementById('instructions-screen'),
      levelSelectScreen: document.getElementById('level-select-screen'),
      btnLevel2: document.getElementById('btn-level-2'),
      level2Status: document.getElementById('level-2-status'),
      pauseScreen: document.getElementById('pause-screen'),
      gameoverScreen: document.getElementById('gameover-screen'),
      victoryScreen: document.getElementById('victory-screen'),
      victoryHeading: document.getElementById('victory-heading'),
      victoryStats: document.getElementById('victory-stats')
    };
  }

  // ==========================================
  // MENU & STATE MANAGEMENT
  // ==========================================
  hideAllScreens() {
    this.ui.titleScreen.classList.add('hidden');
    this.ui.instructionsScreen.classList.add('hidden');
    this.ui.levelSelectScreen.classList.add('hidden');
    this.ui.pauseScreen.classList.add('hidden');
    this.ui.gameoverScreen.classList.add('hidden');
    this.ui.victoryScreen.classList.add('hidden');
    this.ui.noteModal.classList.add('hidden');
  }

  showStartScreen() {
    this.state = GAME_STATES.START;
    this.sound.stopAmbient();
    this.hideAllScreens();
    this.ui.hud.classList.add('hidden');
    this.ui.titleScreen.classList.remove('hidden');
  }

  showInstructions() {
    this.state = GAME_STATES.INSTRUCTIONS;
    this.hideAllScreens();
    this.ui.instructionsScreen.classList.remove('hidden');
  }

  showLevelSelect() {
    this.state = GAME_STATES.LEVEL_SELECT;
    this.hideAllScreens();
    const isLevel2Unlocked = this.unlockedLevel >= 2;
    this.ui.btnLevel2.disabled = !isLevel2Unlocked;
    this.ui.btnLevel2.classList.toggle('locked', !isLevel2Unlocked);
    this.ui.level2Status.textContent = isLevel2Unlocked ? 'UNLOCKED' : '🔒 LOCKED';
    this.ui.level2Status.classList.toggle('unlocked', isLevel2Unlocked);
    this.ui.levelSelectScreen.classList.remove('hidden');
  }

  showPauseMenu() {
    if (this.state === GAME_STATES.PLAYING) {
      this.state = GAME_STATES.PAUSED;
      this.ui.pauseScreen.classList.remove('hidden');
    } else if (this.state === GAME_STATES.PAUSED) {
      this.state = GAME_STATES.PLAYING;
      this.ui.pauseScreen.classList.add('hidden');
    }
  }

  showGameOver() {
    this.state = GAME_STATES.GAMEOVER;
    this.sound.playJumpscare();
    this.ui.hud.classList.add('hidden');
    this.ui.gameoverScreen.classList.remove('hidden');
  }

  showVictory() {
    this.state = GAME_STATES.VICTORY;
    this.sound.playVictory();
    if (this.currentLevel === 1 && this.unlockedLevel < 2) {
      this.unlockedLevel = 2;
      localStorage.setItem('broken_doll_unlocked_level', '2');
    }
    this.ui.hud.classList.add('hidden');
    if (this.ui.victoryHeading) {
      this.ui.victoryHeading.textContent =
        this.currentLevel === 2 ? 'YOU ESCAPED THE HAUNTED MANSION!' : 'LEVEL 1 COMPLETED!';
    }
    const mins = Math.floor(this.elapsedTime / 60);
    const secs = Math.floor(this.elapsedTime % 60).toString().padStart(2, '0');
    this.ui.victoryStats.innerHTML = `Time Survived: ${mins}:${secs}<br>Notes Discovered: ${this.notesRead} / 3`;
    this.ui.victoryScreen.classList.remove('hidden');
  }

  openNote(title, body) {
    this.state = GAME_STATES.NOTE;
    this.ui.noteTitle.textContent = title;
    this.ui.noteBody.textContent = body;
    this.ui.noteModal.classList.remove('hidden');
  }

  closeNote() {
    if (this.state === GAME_STATES.NOTE) {
      this.ui.noteModal.classList.add('hidden');
      this.state = GAME_STATES.PLAYING;
    }
  }

  // ==========================================
  // LEVEL MANAGEMENT
  // ==========================================
  loadLevel(levelIndex = 1) {
    this.currentLevel = levelIndex;
    this.requiredParts = levelIndex === 2 ? 5 : 3;
    this.map.reset(levelIndex);
    if (levelIndex === 2) {
      this.player = new Player(17.5 * TILE_SIZE, 22.5 * TILE_SIZE);
      this.doll = new BrokenDoll(17 * TILE_SIZE, 11 * TILE_SIZE);
      this.doll.patrolSpeed = 95;
      this.doll.chaseSpeed = 152;
      this.doll.waypoints = [
        { x: 17 * TILE_SIZE, y: 11 * TILE_SIZE },
        { x: 5.5 * TILE_SIZE, y: 12.5 * TILE_SIZE },
        { x: 13.5 * TILE_SIZE, y: 3 * TILE_SIZE },
        { x: 27.5 * TILE_SIZE, y: 7 * TILE_SIZE },
        { x: 27.5 * TILE_SIZE, y: 18 * TILE_SIZE },
        { x: 17.5 * TILE_SIZE, y: 20 * TILE_SIZE }
      ];
      this.items = createWorldItems();
      this.items[0].x = 4.5 * TILE_SIZE; this.items[0].y = 2.5 * TILE_SIZE;
      this.items[1].x = 29.5 * TILE_SIZE; this.items[1].y = 2.5 * TILE_SIZE;
      this.items[2].x = 29.5 * TILE_SIZE; this.items[2].y = 18.5 * TILE_SIZE;
      this.items.push(
        { id: 'doll_eye', type: 'doll_part', name: 'Doll Eye', x: 4.5 * TILE_SIZE, y: 17.5 * TILE_SIZE, collected: false, color: '#9e1b24' },
        { id: 'doll_torso', type: 'doll_part', name: 'Doll Torso', x: 14.5 * TILE_SIZE, y: 12.5 * TILE_SIZE, collected: false, color: '#d9c7b8' }
      );
    } else {
      this.player = new Player(15.5 * TILE_SIZE, 18.5 * TILE_SIZE);
      this.doll = new BrokenDoll(14 * TILE_SIZE, 8.5 * TILE_SIZE);
      this.items = createWorldItems();
    }
    this.elapsedTime = 0;
    this.timeLeft = levelIndex === 2 ? 180 : 0;
    this.notesRead = 0;
    this.nearbyTarget = null;
    this.objective = `Find the ${this.requiredParts} missing doll parts (0/${this.requiredParts}) to escape.`;
  }

  startNewGame(levelIndex = 1) {
    this.sound.init();
    this.sound.startAmbient();
    this.loadLevel(levelIndex);
    if (levelIndex === 2 && this.doll) {
      this.doll.chaseSpeed = 148;
      this.doll.patrolSpeed = 88;
    }
    this.hideAllScreens();
    this.ui.hud.classList.remove('hidden');
    this.state = GAME_STATES.PLAYING;
    this.updateHUD();
  }

  // ==========================================
  // COLLISION DETECTION
  // ==========================================
  checkCollisions() {
    const dollDist = Math.hypot(this.player.x - this.doll.x, this.player.y - this.doll.y);

    // Heartbeat proximity audio
    if (dollDist < 280) {
      this.sound.playHeartbeat(Math.min(1, dollDist / 280));
    }

    // Player vs Broken Doll
    if (dollDist < this.player.radius + this.doll.radius + 2 && this.player.invulnTimer <= 0) {
      this.player.health = Math.max(0, this.player.health - 34);
      this.player.invulnTimer = 1.4;
      this.sound.playHurt();
      if (this.player.health <= 0) {
        this.showGameOver();
        return;
      }
    }

    // Player vs Interactable Items (physical boundary overlap)
    for (const item of this.items) {
      if (item.collected) continue;
      const itemRadius = 8;
      if (Math.hypot(item.x - this.player.x, item.y - this.player.y) <= this.player.radius + itemRadius) {
        this.collectItem(item);
      }
    }

    // Player vs Locked Doors (automatic unlock)
    for (const door of this.map.doors) {
      if (door.unlocked) continue;
      const dx = (door.col + 0.5) * TILE_SIZE - this.player.x;
      const dy = (door.row + 0.5) * TILE_SIZE - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 42) {
        if (door.isExit) {
          if (this.player.inventory.length >= this.requiredParts) {
            door.unlocked = true;
            this.sound.playUnlock();
            this.showVictory();
            return;
          } else {
            const now = performance.now();
            if (!this.lastLockedMsg || now - this.lastLockedMsg > 2000) {
              this.lastLockedMsg = now;
              const remaining = this.requiredParts - this.player.inventory.length;
              this.sound.playLocked();
              this.showNotification(`EXIT LOCKED! ${remaining} DOLL PART${remaining > 1 ? 'S' : ''} REMAINING`);
            }
          }
        } else {
          // Interior doors open automatically for beginner-friendly Level 1 navigation
          door.unlocked = true;
          this.sound.playUnlock();
        }
      }
    }
  }

  showNotification(message) {
    if (!this.ui.collectionToast) return;
    this.ui.collectionToast.textContent = message;
    this.ui.collectionToast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.ui.collectionToast.classList.add('hidden');
    }, 2500);
  }

  collectItem(item) {
    if (item.collected) return;
    if ((item.type === 'doll_part' || item.type === 'key') && this.player.hasItem(item.id)) return;

    if (item.type === 'doll_part' || item.type === 'key') {
      item.collected = true;
      this.player.addItem(item);
      this.sound.playPickup();
      this.showNotification(`${item.name.toUpperCase()} COLLECTED`);
      const count = this.player.inventory.length;
      if (count >= this.requiredParts) {
        this.objective = `All ${this.requiredParts} doll parts found! Escape through the Front Exit!`;
      } else {
        this.objective = `Find the ${this.requiredParts} missing doll parts (${count}/${this.requiredParts}) to escape.`;
      }
    } else if (item.type === 'battery') {
      item.collected = true;
      this.player.battery = Math.min(this.player.maxBattery, this.player.battery + 45);
      this.sound.playPickup();
    } else if (item.type === 'note') {
      item.collected = true;
      this.notesRead++;
      this.sound.playPickup();
      this.openNote(item.title, item.body);
    }
    this.updateHUD();
  }

  // ==========================================
  // GAMEPLAY & INTERACTION
  // ==========================================
  updateObjectiveAfterKey(keyId) {
    if (keyId === 'rusty_key') {
      this.objective = 'Unlock the Study (top-left) with the Rusty Key.';
    } else if (keyId === 'silver_key') {
      this.objective = 'Unlock the Nursery (top-right) with the Silver Key.';
    } else if (keyId === 'exit_key') {
      this.objective = 'Run to the Front Exit at the bottom of the Entrance Hall!';
    }
  }

  updateGameplay(dt) {
    if (this.state !== GAME_STATES.PLAYING) return;

    this.elapsedTime += dt;
    if (this.currentLevel === 2) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.showGameOver();
        return;
      }
    }

    // Aim player toward mouse in world space
    const worldMouseX = this.mouse.x + this.camera.x;
    const worldMouseY = this.mouse.y + this.camera.y;
    this.player.angle = Math.atan2(worldMouseY - this.player.y, worldMouseX - this.player.x);

    this.map.update(dt);
    this.player.update(dt, this.keys, this.map, this.sound);
    this.doll.update(dt, this.player, this.map, this.sound);

    this.checkCollisions();
    if (this.state !== GAME_STATES.PLAYING) return;

    // Smooth camera follow
    const targetCamX = Math.max(0, Math.min(this.map.width - this.canvas.width, this.player.x - this.canvas.width / 2));
    const targetCamY = Math.max(0, Math.min(this.map.height - this.canvas.height, this.player.y - this.canvas.height / 2));
    const smooth = 1 - Math.exp(-10 * dt);
    this.camera.x += (targetCamX - this.camera.x) * smooth;
    this.camera.y += (targetCamY - this.camera.y) * smooth;

    this.updateHUD();
  }

  updateHUD() {
    if (!this.player) return;
    this.ui.healthBar.style.width = `${(this.player.health / this.player.maxHealth) * 100}%`;
    this.ui.batteryBar.style.width = `${(this.player.battery / this.player.maxBattery) * 100}%`;
    this.ui.staminaBar.style.width = `${(this.player.stamina / this.player.maxStamina) * 100}%`;
    this.ui.objectiveText.textContent = `Objective: ${this.objective}`;
    if (this.ui.levelTimer) {
      if (this.currentLevel === 2) {
        const mins = Math.floor(this.timeLeft / 60).toString().padStart(2, '0');
        const secs = Math.floor(this.timeLeft % 60).toString().padStart(2, '0');
        this.ui.levelTimer.textContent = `TIME: ${mins}:${secs}`;
        this.ui.levelTimer.classList.remove('hidden');
      } else {
        this.ui.levelTimer.classList.add('hidden');
      }
    }
    if (this.ui.levelCounterBanner) {
      const totalParts = this.requiredParts;
      const collectedParts = this.player.inventory.length;
      const remainingParts = Math.max(0, totalParts - collectedParts);
      const levelName = this.currentLevel === 1 ? 'THE ABANDONED ROOM' : 'THE HAUNTED MANSION';
      this.ui.levelCounterBanner.textContent =
        `LEVEL ${this.currentLevel}: ${levelName} | PARTS: ${collectedParts}/${totalParts} (${remainingParts} REMAINING)`;
    }

    if (this.player.inventory.length === 0) {
      this.ui.inventorySlots.innerHTML = '<div class="inv-slot empty">Empty</div>';
    } else {
      this.ui.inventorySlots.innerHTML = this.player.inventory
        .map(item => `<div class="inv-slot">${item.name}</div>`)
        .join('');
    }
  }

  renderGameplay(time) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (!this.player) return;

    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);

    this.map.render(ctx, time);

    for (const item of this.items) {
      if (item.collected && item.type !== 'note') continue;
      ctx.save();
      ctx.translate(item.x, item.y);
      if (item.type === 'doll_part') {
        const pulse = 13 + Math.sin(time * 0.006 + item.x) * 3;
        ctx.strokeStyle = 'rgba(240, 207, 101, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(240, 207, 101, 0.18)';
        ctx.fill();
      }
      ctx.fillStyle = item.color;
      if (item.id === 'doll_head') {
        // Porcelain Doll Head with eyes and crack
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a0a0e';
        ctx.fillRect(-4, -2, 2, 2);
        ctx.fillRect(2, -2, 2, 2);
        ctx.strokeStyle = '#6e141c';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(1, -6);
        ctx.lineTo(4, 1);
        ctx.stroke();
      } else if (item.id === 'doll_hand') {
        // Porcelain Doll Hand with fingers
        ctx.fillRect(-4, -2, 8, 8);
        ctx.fillRect(-4, -7, 2, 5);
        ctx.fillRect(-1, -8, 2, 6);
        ctx.fillRect(2, -7, 2, 5);
      } else if (item.id === 'doll_leg') {
        // Porcelain Doll Leg
        ctx.fillRect(-3, -8, 6, 12);
        ctx.fillRect(-3, 2, 9, 5);
      } else if (item.type === 'key') {
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(4, -2, 8, 4);
      } else if (item.type === 'battery') {
        ctx.fillRect(-5, -7, 10, 14);
        ctx.fillStyle = '#333';
        ctx.fillRect(-3, -9, 6, 2);
      } else {
        ctx.fillRect(-6, -8, 12, 16);
        ctx.strokeStyle = '#5c4d3c';
        ctx.strokeRect(-6, -8, 12, 16);
      }
      ctx.restore();
    }

    this.doll.render(ctx);
    this.player.render(ctx);

    ctx.restore();

    this.renderLighting(time);
  }

  renderLighting(time) {
    const lctx = this.lightCtx;
    const w = this.lightCanvas.width;
    const h = this.lightCanvas.height;

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = 'rgba(4, 3, 8, 0.62)';
    lctx.fillRect(0, 0, w, h);

    lctx.globalCompositeOperation = 'destination-out';

    const px = this.player.x - this.camera.x;
    const py = this.player.y - this.camera.y;

    const aura = lctx.createRadialGradient(px, py, 16, px, py, 135);
    aura.addColorStop(0, 'rgba(0,0,0,0.95)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = aura;
    lctx.beginPath();
    lctx.arc(px, py, 135, 0, Math.PI * 2);
    lctx.fill();

    if (this.player.flashlightOn && this.player.battery > 0) {
      const coneLen = 360;
      const spread = 0.55;
      const grad = lctx.createRadialGradient(px, py, 10, px, py, coneLen);
      grad.addColorStop(0, 'rgba(0,0,0,0.98)');
      grad.addColorStop(0.65, 'rgba(0,0,0,0.75)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.moveTo(px, py);
      lctx.arc(px, py, coneLen, this.player.angle - spread, this.player.angle + spread);
      lctx.closePath();
      lctx.fill();
    }

    for (const candle of this.map.candles) {
      const cx = candle.x - this.camera.x;
      const cy = candle.y - this.camera.y;
      const r = 75 + Math.sin(time * 0.01 + candle.x) * 6;
      const cGrad = lctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      cGrad.addColorStop(0, 'rgba(0,0,0,0.75)');
      cGrad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = cGrad;
      lctx.beginPath();
      lctx.arc(cx, cy, r, 0, Math.PI * 2);
      lctx.fill();
    }

    // Bright highlight glint on uncollected doll parts & items
    for (const item of this.items) {
      if (item.collected) continue;
      const ix = item.x - this.camera.x;
      const iy = item.y - this.camera.y;
      const isPart = item.type === 'doll_part';
      const ir = (isPart ? 46 : 26) + Math.sin(time * 0.005 + item.x) * 4;
      const iGrad = lctx.createRadialGradient(ix, iy, 2, ix, iy, ir);
      iGrad.addColorStop(0, isPart ? 'rgba(0,0,0,0.9)' : 'rgba(0,0,0,0.45)');
      iGrad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = iGrad;
      lctx.beginPath();
      lctx.arc(ix, iy, ir, 0, Math.PI * 2);
      lctx.fill();
    }

    this.ctx.drawImage(this.lightCanvas, 0, 0);
  }

  loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - this.lastFrame) / 1000 || 0);
    this.lastFrame = timestamp;

    this.updateGameplay(dt);
    this.renderGameplay(timestamp);

    requestAnimationFrame(t => this.loop(t));
  }
}
