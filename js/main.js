/**
 * Entry point & Input/UI wiring for BROKEN DOLL.
 */
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas');
  const sound = new SoundEngine();
  const game = new Game(canvas, sound);

  // Keyboard listeners
  window.addEventListener('keydown', e => {
    game.keys[e.code] = true;

    if (e.code === 'KeyF' && game.state === GAME_STATES.PLAYING && game.player) {
      if (game.player.battery > 0) {
        game.player.flashlightOn = !game.player.flashlightOn;
        sound.playFlashlightClick();
      }
    } else if (e.code === 'KeyP') {
      game.showPauseMenu();
    } else if (e.code === 'KeyR' && (game.state === GAME_STATES.PLAYING || game.state === GAME_STATES.PAUSED)) {
      game.startNewGame(game.currentLevel);
    } else if (e.code === 'Space' && game.state === GAME_STATES.NOTE) {
      game.closeNote();
    } else if (e.code === 'Escape') {
      if (game.state === GAME_STATES.NOTE) {
        game.closeNote();
      } else if (game.state === GAME_STATES.INSTRUCTIONS || game.state === GAME_STATES.LEVEL_SELECT) {
        game.showStartScreen();
      } else {
        game.showPauseMenu();
      }
    }
  });

  window.addEventListener('keyup', e => {
    game.keys[e.code] = false;
  });

  // Mouse aim
  canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    game.mouse.x = (e.clientX - rect.left) * scaleX;
    game.mouse.y = (e.clientY - rect.top) * scaleY;
  });

  // UI Buttons
  const btnAudioTitle = document.getElementById('btn-audio-title');
  const btnAudioHud = document.getElementById('btn-audio-hud');
  const syncAudioButtons = enabled => {
    btnAudioTitle.textContent = `Sound: ${enabled ? 'ON' : 'OFF'}`;
    btnAudioHud.textContent = enabled ? '🔊' : '🔇';
  };

  document.getElementById('btn-start').addEventListener('click', () => game.startNewGame(1));
  document.getElementById('btn-level-select').addEventListener('click', () => game.showLevelSelect());
  document.getElementById('btn-level-1').addEventListener('click', () => game.startNewGame(1));
  document.getElementById('btn-level-2').addEventListener('click', () => {
    if (game.unlockedLevel >= 2) game.startNewGame(2);
  });
  document.getElementById('btn-level-back').addEventListener('click', () => game.showStartScreen());
  document.getElementById('btn-controls').addEventListener('click', () => game.showInstructions());
  document.getElementById('btn-instructions-back').addEventListener('click', () => game.showStartScreen());

  btnAudioTitle.addEventListener('click', () => syncAudioButtons(sound.toggle()));
  btnAudioHud.addEventListener('click', () => syncAudioButtons(sound.toggle()));

  document.getElementById('btn-pause').addEventListener('click', () => game.showPauseMenu());
  document.getElementById('btn-resume').addEventListener('click', () => game.showPauseMenu());
  document.getElementById('btn-restart-pause').addEventListener('click', () => game.startNewGame());
  document.getElementById('btn-quit').addEventListener('click', () => game.showStartScreen());

  document.getElementById('btn-retry').addEventListener('click', () => game.startNewGame(game.currentLevel));
  document.getElementById('btn-gameover-menu').addEventListener('click', () => game.showStartScreen());

  document.getElementById('btn-play-again').addEventListener('click', () => game.startNewGame());
  document.getElementById('btn-victory-menu').addEventListener('click', () => game.showStartScreen());
  document.getElementById('btn-close-note').addEventListener('click', () => game.closeNote());

  // Start render loop
  requestAnimationFrame(t => game.loop(t));
});
