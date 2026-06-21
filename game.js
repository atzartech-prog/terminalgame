// Hacker Terminal Adventure - Game Logic

// Game Configurations
const GRID_CELL_SIZE = 50;

// Game State Variables
let gameState = 'loading'; // loading, playing, paused, gameover, victory
let health = 100;
let energy = 100;
let score = 0;
let level = 1;
let highScore = 0;
let maxLevels = 5;

// Network Grid Variables
let canvas, ctx;
let cols = 0;
let rows = 0;
let gridSize = GRID_CELL_SIZE;
let player = {
  gridX: 1,
  gridY: 1,
  x: GRID_CELL_SIZE,
  y: GRID_CELL_SIZE,
  targetX: GRID_CELL_SIZE,
  targetY: GRID_CELL_SIZE,
  isMoving: false,
  moveProgress: 0,
  hackingServer: null
};

// Key bindings state
let keys = {};

// Game Entities Arrays
let firewalls = [];
let packets = [];
let servers = [];
let enemies = [];
let particles = [];

// Matrix Rain Background Variables
let matrixDrops = [];
const matrixCharSet = '01ABCDEF/*-%+&@$#[]<>|';
let matrixFontSize = 14;

// IDS Scanner Alarm variables
let idsAlarmActive = false;
let idsAlarmTimer = 0;
let alarmBeepTimer = 0;

// Screen Glitch Effect variables
let screenGlitchDuration = 0;

// Web Audio API Synthesizer Manager
const soundManager = {
  ctx: null,
  enabled: false,

  init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.enabled = true;
    } catch (e) {
      console.warn("Web Audio API not supported in this browser.", e);
      this.enabled = false;
    }
  },

  playBeep(freq, type, duration, volume = 0.08) {
    if (!this.enabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    
    gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
    
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },

  playMoveSound() {
    this.playBeep(440, 'triangle', 0.04, 0.05);
  },

  playCollectSound() {
    const now = this.ctx ? this.ctx.currentTime : 0;
    this.playBeep(523.25, 'sine', 0.08, 0.08); // C5
    setTimeout(() => {
      this.playBeep(659.25, 'sine', 0.12, 0.08); // E5
    }, 60);
  },

  playDamageSound() {
    if (!this.enabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    
    // Pitch sweep drop + noise simulation
    const duration = 0.35;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + duration);
    
    gainNode.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
    
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },

  playHackStartSound() {
    this.playBeep(261.63, 'sawtooth', 0.15, 0.06); // C4
  },

  playHackedSuccessSound() {
    if (!this.enabled || !this.ctx) return;
    const duration = 0.5;
    const now = this.ctx.currentTime;
    
    const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 arpeggio
    freqs.forEach((freq, idx) => {
      setTimeout(() => {
        this.playBeep(freq, 'triangle', 0.25, 0.08);
      }, idx * 80);
    });
  },

  playAlarmSound() {
    if (!this.enabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, this.ctx.currentTime);
    osc1.frequency.linearRampToValueAtTime(980, this.ctx.currentTime + 0.15);
    osc1.frequency.linearRampToValueAtTime(880, this.ctx.currentTime + 0.3);
    
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(440, this.ctx.currentTime);
    
    gainNode.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.3);
    
    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    osc1.start();
    osc2.start();
    
    osc1.stop(this.ctx.currentTime + 0.3);
    osc2.stop(this.ctx.currentTime + 0.3);
  },

  playWinSound() {
    if (!this.enabled || !this.ctx) return;
    const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50]; // Major scale
    notes.forEach((note, idx) => {
      setTimeout(() => {
        this.playBeep(note, 'sine', 0.3, 0.08);
      }, idx * 100);
    });
  },

  playLoseSound() {
    if (!this.enabled || !this.ctx) return;
    const notes = [392.00, 349.23, 311.13, 261.63, 196.00]; // descending minor chords
    notes.forEach((note, idx) => {
      setTimeout(() => {
        this.playBeep(note, 'sawtooth', 0.4, 0.12);
      }, idx * 150);
    });
  }
};

// -------------------------------------------------------------
// Initialization & Main Setup
// -------------------------------------------------------------
window.onload = () => {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  
  // Resize Canvas to fit screen
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  // Keyboard listeners
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  
  // Button Bindings
  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-restart-pause').addEventListener('click', restartGame);
  document.getElementById('btn-restart').addEventListener('click', restartGame);
  document.getElementById('btn-play-again').addEventListener('click', restartGame);
  
  // Load High Score from localStorage
  const savedScore = localStorage.getItem('hacker_adventure_hiscore');
  if (savedScore) {
    highScore = parseInt(savedScore);
  }
  document.getElementById('hiscore-value').textContent = String(highScore).padStart(5, '0');
  
  // Initialize Matrix background rain columns
  initMatrixRain();
  
  // Start drawing loading screen Matrix rain in loop
  gameLoop();
};

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  
  // Recalculate cols & rows
  cols = Math.floor(canvas.width / gridSize);
  rows = Math.floor(canvas.height / gridSize);
  
  initMatrixRain();
}

function initMatrixRain() {
  matrixDrops = [];
  const columnCount = Math.floor(canvas.width / matrixFontSize);
  for (let i = 0; i < columnCount; i++) {
    matrixDrops[i] = Math.random() * -100; // starts drops offscreen
  }
}

// -------------------------------------------------------------
// Game States & Transitions
// -------------------------------------------------------------
function startGame() {
  soundManager.init();
  document.getElementById('loading-screen').style.display = 'none';
  gameState = 'playing';
  logMessage("PAYLOAD INJECTED SUCCESSFULLY.", "success");
  logMessage("SCANNING LOCAL DIGITAL GRID FOR SERVERS...", "info");
  
  health = 100;
  energy = 100;
  score = 0;
  level = 1;
  idsAlarmActive = false;
  
  generateLevel();
}

function resumeGame() {
  gameState = 'playing';
  document.getElementById('pause-screen').style.display = 'none';
  logMessage("SYSTEM RESUMED.", "success");
}

function pauseGame() {
  gameState = 'paused';
  document.getElementById('pause-screen').style.display = 'flex';
  logMessage("WARNING: EXECUTION HALTED BY USER.", "danger");
}

function gameOver() {
  gameState = 'gameover';
  soundManager.playLoseSound();
  document.getElementById('game-over-screen').style.display = 'flex';
  document.getElementById('summary-score').textContent = score;
  document.getElementById('summary-level').textContent = level;
  
  // Update High Score if needed
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('hacker_adventure_hiscore', highScore);
    document.getElementById('hiscore-value').textContent = String(highScore).padStart(5, '0');
    logMessage("NEW HIGH SCORE REGISTERED IN SYSTEM CORE!", "success");
  }
  logMessage("CONNECTION TERMINATED. CODES BLOCKED.", "danger");
}

function victory() {
  gameState = 'victory';
  soundManager.playWinSound();
  document.getElementById('victory-screen').style.display = 'flex';
  document.getElementById('victory-score').textContent = score;
  document.getElementById('victory-level').textContent = level;
  
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('hacker_adventure_hiscore', highScore);
    document.getElementById('hiscore-value').textContent = String(highScore).padStart(5, '0');
  }
  logMessage("ROOT ACCESSED. MAINFRAME ENTIRELY COMPROMISED.", "success");
}

function restartGame() {
  document.getElementById('game-over-screen').style.display = 'none';
  document.getElementById('victory-screen').style.display = 'none';
  document.getElementById('pause-screen').style.display = 'none';
  
  gameState = 'playing';
  health = 100;
  energy = 100;
  score = 0;
  level = 1;
  idsAlarmActive = false;
  
  logMessage("RESET SYSTEM EXPLOITS...", "info");
  generateLevel();
}

// -------------------------------------------------------------
// Level Network Grid Generation
// -------------------------------------------------------------
function generateLevel() {
  // Clear lists
  firewalls = [];
  packets = [];
  servers = [];
  enemies = [];
  particles = [];
  
  // Spawn player at (1, 1) safely
  player.gridX = 1;
  player.gridY = 1;
  player.x = player.gridX * gridSize;
  player.y = player.gridY * gridSize;
  player.targetX = player.x;
  player.targetY = player.y;
  player.isMoving = false;
  player.moveProgress = 0;
  player.hackingServer = null;
  
  // Generate target servers based on level
  const serverCount = 1 + Math.min(level, 4); // 2 to 5 servers
  for (let i = 0; i < serverCount; i++) {
    let cell = getRandomFreeCell();
    if (cell) {
      servers.push({
        id: 'node-' + (i + 1),
        gridX: cell.x,
        gridY: cell.y,
        hacked: false,
        hackProgress: 0,
        maxHack: 100
      });
    }
  }
  
  // Generate Data Packets
  const packetCount = 4 + Math.min(level * 2, 8);
  for (let i = 0; i < packetCount; i++) {
    let cell = getRandomFreeCell();
    if (cell) {
      packets.push({
        gridX: cell.x,
        gridY: cell.y
      });
    }
  }
  
  // Generate Firewall obstacles (statically block cells, approx 15% probability)
  const firewallProb = 0.12 + Math.min(level * 0.02, 0.08); // 12% to 20%
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      // Keep outer borders open (and player spawn area)
      if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) continue;
      if (Math.abs(x - player.gridX) <= 1 && Math.abs(y - player.gridY) <= 1) continue;
      
      // Avoid overlapping target servers or packets
      const isServer = servers.some(s => s.gridX === x && s.gridY === y);
      const isPacket = packets.some(p => p.gridX === x && p.gridY === y);
      if (isServer || isPacket) continue;
      
      if (Math.random() < firewallProb) {
        firewalls.push({ gridX: x, gridY: y });
      }
    }
  }
  
  // Generate enemies (Antivirus Bots)
  const avCount = 1 + Math.floor(level / 2); // 1, 2, 3 bots
  for (let i = 0; i < avCount; i++) {
    let cell = getRandomFreeCell();
    if (cell) {
      enemies.push({
        type: 'antivirus',
        gridX: cell.x,
        gridY: cell.y,
        startX: cell.x * gridSize,
        startY: cell.y * gridSize,
        x: cell.x * gridSize,
        y: cell.y * gridSize,
        targetX: cell.x * gridSize,
        targetY: cell.y * gridSize,
        isMoving: false,
        moveProgress: 0,
        speed: 1.6 + Math.min(level * 0.2, 1.4), // speed scales with level
        moveInterval: Math.max(70 - level * 8, 25), // moves more frequently at higher levels
        moveTimer: Math.random() * 30
      });
    }
  }
  
  // Generate IDS scanner grid rows/columns
  const idsCount = Math.min(level, 3);
  for (let i = 0; i < idsCount; i++) {
    let cell = getRandomFreeCell();
    if (cell) {
      const mode = Math.random() < 0.5 ? 'row' : 'col';
      enemies.push({
        type: 'ids',
        gridX: cell.x,
        gridY: cell.y,
        mode: mode,
        scanIndex: mode === 'row' ? cell.y : cell.x,
        state: 'charging', // charging, scanning, cooling
        timer: 0,
        chargeTime: 120, // 2 seconds
        scanTime: 60,    // 1 second
        coolTime: 180    // 3 seconds
      });
    }
  }
  
  logMessage(`CONNECTED TO SUBNET LAYER_${level}. MAINFRAME IN RANGE.`, "info");
}

function getRandomFreeCell() {
  let tries = 0;
  while (tries < 200) {
    let x = Math.floor(Math.random() * (cols - 2)) + 1;
    let y = Math.floor(Math.random() * (rows - 2)) + 1;
    
    // Check if cell is occupied by any element
    const isPlayer = player.gridX === x && player.gridY === y;
    const isFirewall = firewalls.some(f => f.gridX === x && f.gridY === y);
    const isServer = servers.some(s => s.gridX === x && s.gridY === y);
    const isPacket = packets.some(p => p.gridX === x && p.gridY === y);
    const isEnemy = enemies.some(e => e.gridX === x && e.gridY === y);
    
    if (!isPlayer && !isFirewall && !isServer && !isPacket && !isEnemy) {
      return { x, y };
    }
    tries++;
  }
  return null;
}

// -------------------------------------------------------------
// Keyboard Handlers & Controls
// -------------------------------------------------------------
function handleKeyDown(e) {
  if (gameState === 'loading') {
    if (e.code === 'Enter') {
      startGame();
    }
    return;
  }
  
  keys[e.code] = true;
  
  if (gameState === 'playing') {
    if (e.code === 'Space') {
      initiateHack();
    }
    if (e.code === 'Escape') {
      pauseGame();
    }
  } else if (gameState === 'paused') {
    if (e.code === 'Escape') {
      resumeGame();
    }
  }
}

function handleKeyUp(e) {
  keys[e.code] = false;
}

function canMoveTo(gridX, gridY) {
  // Bounds check
  if (gridX < 0 || gridX >= cols || gridY < 0 || gridY >= rows) return false;
  
  // Firewall check
  const hasFirewall = firewalls.some(f => f.gridX === gridX && f.gridY === gridY);
  if (hasFirewall) {
    logMessage("FIREWALL DETECTED: ACCESS_BLOCKED", "danger");
    soundManager.playBeep(130, 'sawtooth', 0.12, 0.05);
    // Generate static glitch sparks on firewall
    createExplosion(gridX * gridSize + gridSize/2, gridY * gridSize + gridSize/2, '#ff0055', 4);
    return false;
  }
  
  return true;
}

function getGridDistance(x1, y1, x2, y2) {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

// -------------------------------------------------------------
// Game Updates & Physics
// -------------------------------------------------------------
function update() {
  if (gameState !== 'playing') return;
  
  // Health & Energy updates
  if (energy < 100) {
    energy = Math.min(100, energy + 0.05); // slow regeneration
  }
  
  // Screen glitch frame countdown
  if (screenGlitchDuration > 0) {
    screenGlitchDuration--;
  }
  
  // Alarm timers updates
  if (idsAlarmActive) {
    idsAlarmTimer--;
    alarmBeepTimer++;
    if (alarmBeepTimer >= 45) { // siren beep every 0.75 seconds
      alarmBeepTimer = 0;
      soundManager.playAlarmSound();
    }
    
    if (idsAlarmTimer <= 0) {
      idsAlarmActive = false;
      logMessage("IDS ALARM DISMISSED. SYSTEM RE-SECURED.", "info");
    }
  }
  
  updatePlayer();
  updateEnemies();
  updateParticles();
  updateUI();
}

function updatePlayer() {
  // Continuous hacking process
  if (player.hackingServer) {
    // Player cannot move while hacking
    player.hackingServer.hackProgress += 0.6; // ~3 seconds to complete hack
    energy = Math.max(0, energy - 0.22); // drains 30% energy total
    
    // Play hacking buzz every 10 frames
    if (Math.floor(player.hackingServer.hackProgress) % 15 === 0) {
      soundManager.playBeep(300 + player.hackingServer.hackProgress * 5, 'sawtooth', 0.08, 0.04);
    }
    
    if (player.hackingServer.hackProgress >= player.hackingServer.maxHack) {
      const server = player.hackingServer;
      server.hacked = true;
      score += 100;
      
      logMessage(`ACCESS GRANTED: SERVER_${server.id.toUpperCase()}_OWNED`, "success");
      soundManager.playHackedSuccessSound();
      
      // Exploding digital particles
      createExplosion(server.gridX * gridSize + gridSize/2, server.gridY * gridSize + gridSize/2, varColor(server.id), 25);
      
      player.hackingServer = null;
      
      // Verify level completion
      const allHacked = servers.every(s => s.hacked);
      if (allHacked) {
        levelUp();
      }
    }
    return;
  }
  
  if (player.isMoving) {
    player.moveProgress += 0.16; // interpolates player movement
    if (player.moveProgress >= 1) {
      player.gridX = Math.round(player.targetX / gridSize);
      player.gridY = Math.round(player.targetY / gridSize);
      player.x = player.targetX;
      player.y = player.targetY;
      player.isMoving = false;
      player.moveProgress = 0;
      
      checkGridCollisions();
    } else {
      const startX = player.gridX * gridSize;
      const startY = player.gridY * gridSize;
      player.x = startX + (player.targetX - startX) * player.moveProgress;
      player.y = startY + (player.targetY - startY) * player.moveProgress;
    }
  } else {
    // Process input keys
    let dx = 0;
    let dy = 0;
    
    if (keys['KeyW'] || keys['ArrowUp']) dy = -1;
    else if (keys['KeyS'] || keys['ArrowDown']) dy = 1;
    else if (keys['KeyA'] || keys['ArrowLeft']) dx = -1;
    else if (keys['KeyD'] || keys['ArrowRight']) dx = 1;
    
    if (dx !== 0 || dy !== 0) {
      const targetGridX = player.gridX + dx;
      const targetGridY = player.gridY + dy;
      if (canMoveTo(targetGridX, targetGridY)) {
        player.targetX = targetGridX * gridSize;
        player.targetY = targetGridY * gridSize;
        player.isMoving = true;
        player.moveProgress = 0;
        soundManager.playMoveSound();
      }
    }
  }
}

function initiateHack() {
  if (player.isMoving) return;
  
  // Find adjacent target server
  const server = servers.find(s => {
    return Math.abs(s.gridX - player.gridX) <= 1 && 
           Math.abs(s.gridY - player.gridY) <= 1 && 
           !s.hacked;
  });
  
  if (!server) {
    logMessage("HACK ERROR: NO NODE IN RANGE", "danger");
    soundManager.playBeep(90, 'triangle', 0.15, 0.08);
    return;
  }
  
  if (energy < 30) {
    logMessage("ACCESS DENIED: INSUFFICIENT NRG BUFFER", "danger");
    soundManager.playBeep(80, 'sawtooth', 0.2, 0.08);
    return;
  }
  
  player.hackingServer = server;
  soundManager.playHackStartSound();
  logMessage(`BYPASSING ENCRYPTION KEY ON ${server.id.toUpperCase()}...`, "info");
}

function checkGridCollisions() {
  // Check Data Packets collections
  const packetIdx = packets.findIndex(p => p.gridX === player.gridX && p.gridY === player.gridY);
  if (packetIdx !== -1) {
    packets.splice(packetIdx, 1);
    score += 15;
    energy = Math.min(100, energy + 25);
    
    logMessage("DATA PACKET ACQUIRED. NRG CONVERTED.", "success");
    soundManager.playCollectSound();
    
    // Cyan spark particles
    createExplosion(player.gridX * gridSize + gridSize/2, player.gridY * gridSize + gridSize/2, varColor('cyan'), 10);
  }
  
  // Check overlap with static enemies
  enemies.forEach(e => {
    if (e.type === 'antivirus' && e.gridX === player.gridX && e.gridY === player.gridY) {
      handlePlayerDamage(e);
    }
  });
}

function checkPlayerCollision(enemy) {
  // Called when antivirus completes its move grid step
  if (enemy.gridX === player.gridX && enemy.gridY === player.gridY) {
    handlePlayerDamage(enemy);
  }
}

function handlePlayerDamage(enemy) {
  // Abort hack
  if (player.hackingServer) {
    player.hackingServer.hackProgress = 0;
    player.hackingServer = null;
    logMessage("HACK INTERRUPTED BY THREAT NODE!", "danger");
  }
  
  health = Math.max(0, health - 25);
  screenGlitchDuration = 15; // flashes CRT distortion
  
  logMessage("WARNING: ANTIVIRUS BOT DETECTED. HEALTH DEPLETING.", "danger");
  soundManager.playDamageSound();
  
  // Red warning sparks
  createExplosion(player.x + gridSize/2, player.y + gridSize/2, '#ff003c', 16);
  
  if (health <= 0) {
    gameOver();
  }
}

function checkIDSCollision(scanner) {
  // Scanner laser line checks
  let intersects = false;
  if (scanner.mode === 'row') {
    intersects = player.gridY === scanner.scanIndex;
  } else {
    intersects = player.gridX === scanner.scanIndex;
  }
  
  if (intersects && !idsAlarmActive) {
    idsAlarmActive = true;
    idsAlarmTimer = 360; // 6 seconds duration
    alarmBeepTimer = 0;
    logMessage("ALARM: IDS SCANNER DETECTED SIGNATURE. ANTIVIRUS DEPLOYED.", "danger");
    soundManager.playAlarmSound();
    
    // Flash scanning sparks on player
    createExplosion(player.x + gridSize/2, player.y + gridSize/2, '#ffaa00', 8);
  }
}

function updateEnemies() {
  enemies.forEach(e => {
    if (e.type === 'antivirus') {
      if (e.isMoving) {
        // Double speed if alarm triggers
        const chaseSpeed = idsAlarmActive ? e.speed * 1.5 : e.speed;
        e.moveProgress += 0.03 * chaseSpeed;
        if (e.moveProgress >= 1) {
          e.gridX = Math.round(e.targetX / gridSize);
          e.gridY = Math.round(e.targetY / gridSize);
          e.x = e.targetX;
          e.y = e.targetY;
          e.isMoving = false;
          e.moveProgress = 0;
          
          checkPlayerCollision(e);
        } else {
          e.x = e.startX + (e.targetX - e.startX) * e.moveProgress;
          e.y = e.startY + (e.targetY - e.startY) * e.moveProgress;
        }
      } else {
        e.moveTimer++;
        if (e.moveTimer >= e.moveInterval) {
          e.moveTimer = 0;
          
          let nextX = e.gridX;
          let nextY = e.gridY;
          
          // Alarmed antivirus chases the player aggressively. Otherwise, random patrol.
          const isAlarmed = idsAlarmActive || getGridDistance(e.gridX, e.gridY, player.gridX, player.gridY) < 5;
          
          if (isAlarmed) {
            let possibleMoves = [
              {x: e.gridX + 1, y: e.gridY},
              {x: e.gridX - 1, y: e.gridY},
              {x: e.gridX, y: e.gridY + 1},
              {x: e.gridX, y: e.gridY - 1}
            ];
            
            // Exclude firewalls & borders
            possibleMoves = possibleMoves.filter(m => {
              if (m.x < 0 || m.x >= cols || m.y < 0 || m.y >= rows) return false;
              const hasWall = firewalls.some(f => f.gridX === m.x && f.gridY === m.y);
              return !hasWall;
            });
            
            if (possibleMoves.length > 0) {
              // Select move that minimizes distance to player
              possibleMoves.sort((a, b) => {
                return getGridDistance(a.x, a.y, player.gridX, player.gridY) - getGridDistance(b.x, b.y, player.gridX, player.gridY);
              });
              nextX = possibleMoves[0].x;
              nextY = possibleMoves[0].y;
            }
          } else {
            // Random walk
            let possibleMoves = [
              {x: e.gridX + 1, y: e.gridY},
              {x: e.gridX - 1, y: e.gridY},
              {x: e.gridX, y: e.gridY + 1},
              {x: e.gridX, y: e.gridY - 1}
            ];
            
            possibleMoves = possibleMoves.filter(m => {
              if (m.x < 0 || m.x >= cols || m.y < 0 || m.y >= rows) return false;
              const hasWall = firewalls.some(f => f.gridX === m.x && f.gridY === m.y);
              return !hasWall;
            });
            
            if (possibleMoves.length > 0) {
              const selected = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
              nextX = selected.x;
              nextY = selected.y;
            }
          }
          
          if (nextX !== e.gridX || nextY !== e.gridY) {
            e.startX = e.x;
            e.startY = e.y;
            e.targetX = nextX * gridSize;
            e.targetY = nextY * gridSize;
            e.isMoving = true;
            e.moveProgress = 0;
          }
        }
      }
    } else if (e.type === 'ids') {
      // IDS laser scanner updates
      e.timer++;
      
      if (e.state === 'charging') {
        if (e.timer >= e.chargeTime) {
          e.state = 'scanning';
          e.timer = 0;
        }
      } else if (e.state === 'scanning') {
        checkIDSCollision(e);
        if (e.timer >= e.scanTime) {
          e.state = 'cooling';
          e.timer = 0;
        }
      } else if (e.state === 'cooling') {
        if (e.timer >= e.coolTime) {
          e.state = 'charging';
          e.timer = 0;
        }
      }
    }
  });
}

function levelUp() {
  if (level >= maxLevels) {
    victory();
  } else {
    level++;
    logMessage(`MAINFRAME BYPASSED. ESCALATING PRIVILEGES TO LEVEL ${level}...`, "success");
    soundManager.playHackedSuccessSound();
    
    // Fast flash grid transition
    screenGlitchDuration = 10;
    
    generateLevel();
    updateStats();
  }
}

// -------------------------------------------------------------
// Terminal Log Panel UI logger
// -------------------------------------------------------------
function logMessage(text, type = '') {
  const logDiv = document.getElementById('terminal-log');
  const p = document.createElement('p');
  
  p.className = `log-line ${type}`;
  p.innerHTML = `&gt; ${text}`;
  
  logDiv.appendChild(p);
  
  // Auto scroll
  logDiv.scrollTop = logDiv.scrollHeight;
  
  // Truncate logs to prevent memory leaks
  const lines = logDiv.querySelectorAll('p');
  if (lines.length > 25) {
    lines[0].remove();
  }
}

function updateUI() {
  document.getElementById('health-bar').style.width = health + '%';
  document.getElementById('health-value').textContent = health + '%';
  
  document.getElementById('energy-bar').style.width = energy + '%';
  document.getElementById('energy-value').textContent = Math.round(energy) + '%';
  
  document.getElementById('score-value').textContent = String(score).padStart(5, '0');
  document.getElementById('level-value').textContent = level;
  
  const hackedServers = servers.filter(s => s.hacked).length;
  document.getElementById('servers-left-value').textContent = `${hackedServers}/${servers.length}`;
}

// -------------------------------------------------------------
// Particles / Digital Explosions
// -------------------------------------------------------------
function createExplosion(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 3.5;
    particles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 4,
      color: color || varColor('green'),
      life: 0,
      maxLife: 30 + Math.random() * 30
    });
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.95; // friction
    p.vy *= 0.95;
    p.life++;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
    }
  }
}

function varColor(key) {
  if (key === 'cyan') return '#00f0ff';
  if (key === 'red') return '#ff003c';
  if (key.includes('node')) return '#00f0ff';
  return '#39ff14';
}

// -------------------------------------------------------------
// Canvas Graphics Rendering
// -------------------------------------------------------------
function draw() {
  // Clear screen
  ctx.fillStyle = '#03070c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // 1. Draw Background matrix code drops
  drawMatrixRain();
  
  if (gameState === 'loading') {
    return;
  }
  
  // 2. Draw Digital Grid Network lines
  drawGridLines();
  
  // 3. Draw Firewalls (static brick barriers)
  drawFirewalls();
  
  // 4. Draw Data Packets
  drawPackets();
  
  // 5. Draw Target Servers
  drawServers();
  
  // 6. Draw Enemies (Antivirus & IDS Scanners)
  drawEnemies();
  
  // 7. Draw Player Node
  drawPlayer();
  
  // 8. Draw Laser sweeps warning lines (IDS alarms/sweeps)
  drawScannerLasers();
  
  // 9. Draw Particle explosions
  drawParticles();
  
  // 10. Draw Screen Glitch horizontal line slicing distortions
  if (screenGlitchDuration > 0) {
    applyScreenGlitch();
  }
}

function drawMatrixRain() {
  ctx.fillStyle = 'rgba(57, 255, 20, 0.15)'; // faint green for matrix text
  ctx.font = `${matrixFontSize}px monospace`;
  
  for (let i = 0; i < matrixDrops.length; i++) {
    const char = matrixCharSet[Math.floor(Math.random() * matrixCharSet.length)];
    const x = i * matrixFontSize;
    const y = matrixDrops[i] * matrixFontSize;
    
    ctx.fillText(char, x, y);
    
    // Shift drops down
    if (y > canvas.height && Math.random() > 0.975) {
      matrixDrops[i] = 0;
    }
    matrixDrops[i] += 0.45; // scroll speed
  }
}

function drawGridLines() {
  ctx.strokeStyle = 'rgba(57, 255, 20, 0.05)';
  ctx.lineWidth = 1;
  
  // Vertical lines
  for (let x = 0; x <= cols; x++) {
    ctx.beginPath();
    ctx.moveTo(x * gridSize, 0);
    ctx.lineTo(x * gridSize, canvas.height);
    ctx.stroke();
  }
  
  // Horizontal lines
  for (let y = 0; y <= rows; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * gridSize);
    ctx.lineTo(canvas.width, y * gridSize);
    ctx.stroke();
  }
}

function drawFirewalls() {
  firewalls.forEach(f => {
    const x = f.gridX * gridSize;
    const y = f.gridY * gridSize;
    const pad = 4;
    
    // Draw outer boundary glow
    ctx.strokeStyle = '#ff003c';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + pad, y + pad, gridSize - pad*2, gridSize - pad*2);
    
    // Draw brick pattern inside
    ctx.fillStyle = 'rgba(255, 0, 60, 0.15)';
    ctx.fillRect(x + pad + 2, y + pad + 2, gridSize - pad*2 - 4, gridSize - pad*2 - 4);
    
    ctx.strokeStyle = 'rgba(255, 0, 60, 0.4)';
    ctx.beginPath();
    ctx.moveTo(x + pad + 2, y + pad + 15);
    ctx.lineTo(x + gridSize - pad - 2, y + pad + 15);
    ctx.moveTo(x + pad + 2, y + pad + 30);
    ctx.lineTo(x + gridSize - pad - 2, y + pad + 30);
    ctx.stroke();
  });
}

function drawPackets() {
  packets.forEach(p => {
    const cx = p.gridX * gridSize + gridSize/2;
    const cy = p.gridY * gridSize + gridSize/2;
    const size = 10;
    
    const angle = (Date.now() / 360) % (Math.PI * 2);
    
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    
    // Draw glowing diamond
    ctx.fillStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 10;
    
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size, 0);
    ctx.closePath();
    ctx.fill();
    
    ctx.restore();
  });
}

function drawServers() {
  servers.forEach(s => {
    const x = s.gridX * gridSize;
    const y = s.gridY * gridSize;
    const pad = 6;
    
    // Glowing color based on status (green = hacked, cyan = target)
    const color = s.hacked ? '#39ff14' : '#00f0ff';
    
    ctx.shadowColor = color;
    ctx.shadowBlur = s.hacked ? 5 : 12;
    
    // Stack Server server body
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + pad, y + pad, gridSize - pad*2, gridSize - pad*2);
    
    // Servers segments (3 slices)
    ctx.fillStyle = s.hacked ? 'rgba(57, 255, 20, 0.15)' : 'rgba(0, 240, 255, 0.1)';
    ctx.fillRect(x + pad + 3, y + pad + 3, gridSize - pad*2 - 6, gridSize - pad*2 - 6);
    
    ctx.strokeRect(x + pad + 2, y + pad + 8, gridSize - pad*2 - 4, 8);
    ctx.strokeRect(x + pad + 2, y + pad + 20, gridSize - pad*2 - 4, 8);
    ctx.strokeRect(x + pad + 2, y + pad + 32, gridSize - pad*2 - 4, 8);
    
    // Draw connection indicator lights (red/green)
    ctx.fillStyle = s.hacked ? '#39ff14' : '#ff003c';
    ctx.beginPath();
    ctx.arc(x + pad + 8, y + pad + 12, 2, 0, Math.PI * 2);
    ctx.arc(x + pad + 8, y + pad + 24, 2, 0, Math.PI * 2);
    ctx.arc(x + pad + 8, y + pad + 36, 2, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw hacking progress text / indicator bar
    if (s.hackProgress > 0 && s.hackProgress < s.maxHack) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#00f0ff';
      ctx.font = '9px monospace';
      ctx.fillText(`HACK:${Math.floor(s.hackProgress)}%`, x + 3, y - 5);
      
      // small bar
      ctx.strokeStyle = '#00f0ff';
      ctx.strokeRect(x + 2, y - 18, gridSize - 4, 4);
      ctx.fillRect(x + 2, y - 18, (gridSize - 4) * (s.hackProgress / s.maxHack), 4);
    }
    
    ctx.shadowBlur = 0;
  });
}

function drawEnemies() {
  enemies.forEach(e => {
    if (e.type === 'antivirus') {
      const cx = e.x + gridSize/2;
      const cy = e.y + gridSize/2;
      
      // Angry glowing skull shape or red circle with surrounding nodes
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 12;
      
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      
      // Draw eyes (cyan or dark)
      ctx.fillStyle = '#03070c';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 3, 3, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      
      // Angry antennas
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 10);
      ctx.lineTo(cx - 15, cy - 18);
      ctx.moveTo(cx + 10, cy - 10);
      ctx.lineTo(cx + 15, cy - 18);
      ctx.stroke();
      
      ctx.shadowBlur = 0;
    } else if (e.type === 'ids') {
      const x = e.gridX * gridSize;
      const y = e.gridY * gridSize;
      const pad = 8;
      
      // Draw radar dishes / scanners
      let color = '#ffaa00'; // charging
      if (e.state === 'scanning') color = '#ff003c';
      if (e.state === 'cooling') color = '#555555';
      
      ctx.shadowColor = color;
      ctx.shadowBlur = e.state === 'scanning' ? 18 : 6;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      
      // Draw radar circle scanner
      ctx.beginPath();
      ctx.arc(x + gridSize/2, y + gridSize/2, 14, 0, Math.PI * 2);
      ctx.stroke();
      
      // Core dot
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + gridSize/2, y + gridSize/2, 4, 0, Math.PI * 2);
      ctx.fill();
      
      // Mode arrow rows/columns indicators
      ctx.beginPath();
      if (e.mode === 'row') {
        ctx.moveTo(x + 4, y + gridSize/2);
        ctx.lineTo(x + gridSize - 4, y + gridSize/2);
      } else {
        ctx.moveTo(x + gridSize/2, y + 4);
        ctx.lineTo(x + gridSize/2, y + gridSize - 4);
      }
      ctx.stroke();
      
      // Show small charge indicator
      if (e.state === 'charging') {
        ctx.font = '8px monospace';
        ctx.fillText("IDS_CHG", x + 6, y + gridSize - 2);
      }
      
      ctx.shadowBlur = 0;
    }
  });
}

function drawPlayer() {
  const cx = player.x + gridSize/2;
  const cy = player.y + gridSize/2;
  const size = 12;
  
  ctx.shadowColor = '#39ff14';
  ctx.shadowBlur = 15;
  ctx.fillStyle = '#39ff14';
  
  // Draw glowing player avatar triangle
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy + size);
  ctx.lineTo(cx - size, cy + size);
  ctx.closePath();
  ctx.fill();
  
  // Draw inner cyan core
  ctx.fillStyle = '#00f0ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 5;
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 4, 0, Math.PI * 2);
  ctx.fill();
  
  // Hacking progress beam
  if (player.hackingServer) {
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(player.hackingServer.gridX * gridSize + gridSize/2, player.hackingServer.gridY * gridSize + gridSize/2);
    ctx.stroke();
  }
  
  ctx.shadowBlur = 0;
}

function drawScannerLasers() {
  enemies.forEach(e => {
    if (e.type === 'ids') {
      if (e.state === 'scanning') {
        // Red neon laser line spanning across screen
        ctx.strokeStyle = 'rgba(255, 0, 60, 0.8)';
        ctx.shadowColor = '#ff003c';
        ctx.shadowBlur = 20;
        ctx.lineWidth = 4;
        
        ctx.beginPath();
        if (e.mode === 'row') {
          ctx.moveTo(0, e.scanIndex * gridSize + gridSize/2);
          ctx.lineTo(canvas.width, e.scanIndex * gridSize + gridSize/2);
        } else {
          ctx.moveTo(e.scanIndex * gridSize + gridSize/2, 0);
          ctx.lineTo(e.scanIndex * gridSize + gridSize/2, canvas.height);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (e.state === 'charging') {
        // Blinking guidelines (pre-scanner laser)
        if (Math.floor(Date.now() / 150) % 2 === 0) {
          ctx.strokeStyle = 'rgba(255, 170, 0, 0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (e.mode === 'row') {
            ctx.moveTo(0, e.scanIndex * gridSize + gridSize/2);
            ctx.lineTo(canvas.width, e.scanIndex * gridSize + gridSize/2);
          } else {
            ctx.moveTo(e.scanIndex * gridSize + gridSize/2, 0);
            ctx.lineTo(e.scanIndex * gridSize + gridSize/2, canvas.height);
          }
          ctx.stroke();
        }
      }
    }
  });
}

function drawParticles() {
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    // fade out particle as life runs out
    ctx.globalAlpha = 1 - (p.life / p.maxLife);
    ctx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
  });
  ctx.globalAlpha = 1.0; // reset
}

function drawParticles() {
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 1 - (p.life / p.maxLife);
    ctx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
  });
  ctx.globalAlpha = 1.0;
}

function applyScreenGlitch() {
  // Displace horizontal strips of the canvas
  const sliceCount = 8;
  for (let i = 0; i < sliceCount; i++) {
    const y = Math.random() * canvas.height;
    const h = 10 + Math.random() * 40;
    const shift = -30 + Math.random() * 60;
    
    // Draw displaced slice
    ctx.drawImage(canvas, 0, y, canvas.width, h, shift, y, canvas.width, h);
  }
}

// -------------------------------------------------------------
// Main Game loops (via requestAnimationFrame)
// -------------------------------------------------------------
function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}
