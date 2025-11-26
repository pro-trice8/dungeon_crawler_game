class GameState {
    constructor(difficulty = 1) {
        this.cellSize = 20; // Compact size but larger grid
        this.gridWidth = 30;  // Increased grid width
        this.gridHeight = 20; // Increased grid height

        this.player = { x: 1, y: 1, health: 100, maxHealth: 100, damageBoost: 0, experience: 0, level: 1, inventory: [] };
        this.enemies = [];
        this.treasures = [];
        this.powerUps = [];
        this.traps = [];
        this.score = 0;
        this.level = 1;
        this.gameState = 'playing'; // playing, victory, defeat
        this.difficulty = difficulty;
        this.achievements = {
            enemiesKilled: 0,
            treasuresCollected: 0,
            levelsCompleted: 0,
            trapsAvoided: 0
        };

        this.generateDungeon();
    }

    generateDungeon() {
        // Initialize grid with walls
        this.grid = Array(this.gridHeight).fill().map(() => Array(this.gridWidth).fill(1));

        // Recursive backtracking maze generation
        this.carveMaze(1, 1);

        // Place player at start
        this.player.x = 1;
        this.player.y = 1;

        // Place treasures based on difficulty
        const treasureCount = 8 + 2 * (this.difficulty - 1);
        this.treasures = [];
        for (let i = 0; i < treasureCount; i++) {
            let x, y;
            do {
                x = Math.floor(Math.random() * (this.gridWidth - 2)) + 1;
                y = Math.floor(Math.random() * (this.gridHeight - 2)) + 1;
            } while (this.grid[y][x] === 1 || (x === this.player.x && y === this.player.y));
            this.treasures.push({ x, y, collected: false });
        }

        // Place enemies based on difficulty
        this.enemies = [];
        const enemyTypes = ['goblin', 'orc', 'skeleton'];
        if (this.difficulty >= 3) enemyTypes.push('dragon');
        const enemyCount = 5 * this.difficulty;
        for (let i = 0; i < enemyCount; i++) {
            let x, y;
            do {
                x = Math.floor(Math.random() * (this.gridWidth - 2)) + 1;
                y = Math.floor(Math.random() * (this.gridHeight - 2)) + 1;
            } while (this.grid[y][x] === 1 || (x === this.player.x && y === this.player.y) ||
                     this.treasures.some(t => t.x === x && t.y === y));
            const type = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
            const health = type === 'goblin' ? 20 : type === 'orc' ? 40 : type === 'skeleton' ? 30 : 60;
            this.enemies.push({ x, y, type, health, maxHealth: health });
        }

        // Place power-ups
        this.powerUps = [];
        const powerUpCount = 2 + Math.floor(this.difficulty / 2);
        const powerUpTypes = ['health', 'damage'];
        for (let i = 0; i < powerUpCount; i++) {
            let x, y;
            do {
                x = Math.floor(Math.random() * (this.gridWidth - 2)) + 1;
                y = Math.floor(Math.random() * (this.gridHeight - 2)) + 1;
            } while (this.grid[y][x] === 1 || (x === this.player.x && y === this.player.y) ||
                     this.treasures.some(t => t.x === x && t.y === y) ||
                     this.enemies.some(e => e.x === x && e.y === y));
            const type = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)];
            this.powerUps.push({ x, y, type, collected: false });
        }

        // Place traps
        this.traps = [];
        const trapCount = 3 + Math.floor(this.difficulty / 2);
        for (let i = 0; i < trapCount; i++) {
            let x, y;
            do {
                x = Math.floor(Math.random() * (this.gridWidth - 2)) + 1;
                y = Math.floor(Math.random() * (this.gridHeight - 2)) + 1;
            } while (this.grid[y][x] === 1 || (x === this.player.x && y === this.player.y) ||
                     this.treasures.some(t => t.x === x && t.y === y) ||
                     this.enemies.some(e => e.x === x && e.y === y) ||
                     this.powerUps.some(p => p.x === x && p.y === y));
            this.traps.push({ x, y, type: 'spike', triggered: false });
        }

        this.gameState = 'playing';
    }

    carveMaze(x, y) {
        this.grid[y][x] = 0; // 0 = floor, 1 = wall

        const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
        const shuffled = directions.sort(() => Math.random() - 0.5);

        for (const [dx, dy] of shuffled) {
            const nx = x + dx * 2;
            const ny = y + dy * 2;

            if (nx > 0 && nx < this.gridWidth - 1 && ny > 0 && ny < this.gridHeight - 1 && this.grid[ny][nx] === 1) {
                this.grid[y + dy][x + dx] = 0;
                this.carveMaze(nx, ny);
            }
        }
    }

    movePlayer(dx, dy) {
        const newX = this.player.x + dx;
        const newY = this.player.y + dy;

        if (newX < 0 || newX >= this.gridWidth || newY < 0 || newY >= this.gridHeight || this.grid[newY][newX] === 1) {
            return { success: false, message: "You can't move there - wall or edge!" };
        }

        // Check for enemy collision
        const enemyIndex = this.enemies.findIndex(e => e.x === newX && e.y === newY);
        if (enemyIndex !== -1) {
            return this.attackEnemy(enemyIndex);
        }

        // Check for treasure
        const treasureIndex = this.treasures.findIndex(t => t.x === newX && t.y === newY && !t.collected);
        if (treasureIndex !== -1) {
            this.collectTreasure(treasureIndex);
            return { success: true, message: "You collected a treasure! +100 points" };
        }

        // Check for power-up
        const powerUpIndex = this.powerUps.findIndex(p => p.x === newX && p.y === newY && !p.collected);
        if (powerUpIndex !== -1) {
            this.collectPowerUp(powerUpIndex);
            return { success: true, message: this.collectPowerUpMessage(powerUpIndex) };
        }

        // Check for trap
        const trapIndex = this.traps.findIndex(t => t.x === newX && t.y === newY && !t.triggered);
        if (trapIndex !== -1) {
            this.triggerTrap(trapIndex);
            return { success: true, message: "You stepped on a trap! -20 health" };
        }

        // Move player
        this.player.x = newX;
        this.player.y = newY;

        // Move enemies occasionally
        if (Math.random() < 0.3) {
            this.moveEnemies();
        }

        this.checkWinCondition();
        return { success: true, message: "You moved successfully." };
    }

    attackEnemy(index) {
        const enemy = this.enemies[index];
        const baseDamage = enemy.type === 'goblin' ? 15 : enemy.type === 'orc' ? 25 : enemy.type === 'skeleton' ? 20 : 30;
        const damage = baseDamage + this.player.damageBoost;
        enemy.health -= damage;
        let message = `You attack the ${enemy.type} for ${damage} damage!`;
        if (enemy.health <= 0) {
            const scoreGain = enemy.type === 'goblin' ? 50 : enemy.type === 'orc' ? 100 : enemy.type === 'skeleton' ? 75 : 200;
            this.score += scoreGain;
            this.enemies.splice(index, 1);
            message += ` You defeated the ${enemy.type}! +${scoreGain} points`;
        } else {
            // Enemy counterattacks
            const enemyDamage = enemy.type === 'goblin' ? 10 : enemy.type === 'orc' ? 20 : enemy.type === 'skeleton' ? 15 : 25;
            this.player.health -= enemyDamage;
            message += ` The ${enemy.type} attacks back for ${enemyDamage} damage!`;
            if (this.player.health <= 0) {
                this.gameState = 'defeat';
                message += " Game Over! You have been defeated.";
            }
        }
        // Reset damage boost after use
        this.player.damageBoost = 0;
        return { success: false, message };
    }

    collectTreasure(index) {
        this.treasures[index].collected = true;
        this.score += 100;
    }

    collectPowerUp(index) {
        const powerUp = this.powerUps[index];
        powerUp.collected = true;
        if (powerUp.type === 'health') {
            this.player.health = Math.min(this.player.maxHealth, this.player.health + 30);
        } else if (powerUp.type === 'damage') {
            this.player.damageBoost += 10;
        }
    }

    collectPowerUpMessage(index) {
        const powerUp = this.powerUps[index];
        if (powerUp.type === 'health') {
            return "You found a health potion! +30 health";
        } else {
            return "You found a damage boost! +10 damage for next attack";
        }
    }

    triggerTrap(index) {
        const trap = this.traps[index];
        trap.triggered = true;
        this.player.health -= 20;
        if (this.player.health <= 0) {
            this.gameState = 'defeat';
        }
        this.playSound('trap');
    }

    moveEnemies() {
        this.enemies.forEach(enemy => {
            const dx = Math.sign(this.player.x - enemy.x);
            const dy = Math.sign(this.player.y - enemy.y);
            
            const newX = enemy.x + (Math.random() < 0.5 ? dx : 0);
            const newY = enemy.y + (Math.random() < 0.5 ? dy : 0);
            
            if (newX >= 0 && newX < this.gridWidth && newY >= 0 && newY < this.gridHeight && 
                this.grid[newY][newX] === 0 && 
                !this.enemies.some(e => e.x === newX && e.y === newY) &&
                !(newX === this.player.x && newY === this.player.y)) {
                enemy.x = newX;
                enemy.y = newY;
            }
        });
    }

    checkWinCondition() {
        if (this.treasures.every(t => t.collected)) {
            this.gameState = 'victory';
        }
    }

    getAsciiMap() {
        let map = '';
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                if (x === this.player.x && y === this.player.y) {
                    map += 'P';
                } else {
                    const enemy = this.enemies.find(e => e.x === x && e.y === y);
                    if (enemy) {
                        map += enemy.type[0].toUpperCase(); // G, O, S, D
                    } else {
                        const treasure = this.treasures.find(t => t.x === x && t.y === y && !t.collected);
                        if (treasure) {
                            map += 'T';
                        } else {
                            const powerUp = this.powerUps.find(p => p.x === x && p.y === y && !p.collected);
                            if (powerUp) {
                                map += powerUp.type[0].toUpperCase(); // H, D
                            } else {
                                const trap = this.traps.find(t => t.x === x && t.y === y && !t.triggered);
                                if (trap) {
                                    map += 'X';
                                } else {
                                    map += this.grid[y][x] === 1 ? '#' : '.';
                                }
                            }
                        }
                    }
                }
            }
            map += '\n';
        }
        return map;
    }

    getStatus() {
        return `Health: ${this.player.health}/${this.player.maxHealth}\nScore: ${this.score}\nTreasures: ${this.treasures.filter(t => t.collected).length}/${this.treasures.length}`;
    }

    reset() {
        this.generateDungeon();
        this.score = 0;
        this.player.health = 100;
        this.player.damageBoost = 0;
    }
}

class DungeonCrawler {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        // New properties for enhancements
        this.highScore = parseInt(localStorage.getItem('dungeonHighScore')) || 0;
        this.soundEnabled = localStorage.getItem('dungeonSoundEnabled') !== 'false'; // Default true
        this.difficulty = parseInt(localStorage.getItem('dungeonDifficulty')) || 1;
        this.game = new GameState(this.difficulty); // Create with difficulty
        this.cellSize = this.game.cellSize;
        this.gridWidth = this.game.gridWidth;
        this.gridHeight = this.game.gridHeight;

        // Set canvas size to match grid
        this.canvas.width = this.gridWidth * this.cellSize;
        this.canvas.height = this.gridHeight * this.cellSize;

        // Animation properties
        this.playerPrevX = this.game.player.x;
        this.playerPrevY = this.game.player.y;
        this.playerTargetX = this.game.player.x;
        this.playerTargetY = this.game.player.y;
        this.playerAnimProgress = 1;
        this.animating = false;

        // Hints properties
        this.hintsLeft = 3;
        this.hintMessage = '';

        this.setupEventListeners();
        this.setupModals();
        this.showTutorialOnFirstVisit();
        this.render();
        this.updateUI();
        this.startAnimationLoop();
    }
    
    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            if (this.game.gameState !== 'playing') return;

            let dx = 0, dy = 0;
            switch (e.key) {
                case 'ArrowUp':
                case 'w':
                case 'W':
                    dy = -1;
                    break;
                case 'ArrowDown':
                case 's':
                case 'S':
                    dy = 1;
                    break;
                case 'ArrowLeft':
                case 'a':
                case 'A':
                    dx = -1;
                    break;
                case 'ArrowRight':
                case 'd':
                case 'D':
                    dx = 1;
                    break;
            }

            if (dx !== 0 || dy !== 0) {
                this.movePlayer(dx, dy);
            }
        });

        // Canvas click for movement
        this.canvas.addEventListener('click', (e) => {
            if (this.game.gameState !== 'playing') return;
            this.handleCanvasClick(e);
        });

        document.getElementById('newDungeonBtn').addEventListener('click', () => {
            this.game.generateDungeon();
            this.hintsLeft = 3;
            this.hintMessage = '';
            this.render();
            this.updateUI();
        });

        // Modal buttons
        document.getElementById('settingsBtn').addEventListener('click', () => {
            this.showSettingsModal();
        });

        document.getElementById('tutorialBtn').addEventListener('click', () => {
            this.showTutorialModal();
        });

        document.getElementById('getHintBtn').addEventListener('click', () => {
            this.getHint();
        });
    }
    
    movePlayer(dx, dy) {
        // Set previous position for animation
        this.playerPrevX = this.game.player.x;
        this.playerPrevY = this.game.player.y;

        const result = this.game.movePlayer(dx, dy);
        if (result) {
            this.showMessage(result.message);
            if (result.message.includes('treasure')) {
                this.playSound('treasure');
            } else if (result.message.includes('trap')) {
                this.playSound('trap');
            }
        }

        // Check for game state changes
        if (this.game.gameState === 'victory') {
            this.showVictoryModal();
        } else if (this.game.gameState === 'defeat') {
            this.showDefeatModal();
        } else {
            // Start animation
            this.playerTargetX = this.game.player.x;
            this.playerTargetY = this.game.player.y;
            this.playerAnimProgress = 0;
            this.animating = true;
            this.updateUI();
        }
    }
    
    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw grid
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                const cellX = x * this.cellSize;
                const cellY = y * this.cellSize;

                if (this.game.grid[y][x] === 1) {
                    this.ctx.fillStyle = '#333';
                    this.ctx.fillRect(cellX, cellY, this.cellSize, this.cellSize);
                } else {
                    this.ctx.fillStyle = '#555';
                    this.ctx.fillRect(cellX, cellY, this.cellSize, this.cellSize);
                }
            }
        }

        // Draw treasures
        this.game.treasures.forEach(treasure => {
            if (!treasure.collected) {
                const x = treasure.x * this.cellSize + this.cellSize / 2;
                const y = treasure.y * this.cellSize + this.cellSize / 2;
                this.ctx.fillStyle = '#ffd700';
                this.ctx.beginPath();
                this.ctx.arc(x, y, this.cellSize / 3, 0, Math.PI * 2);
                this.ctx.fill();
            }
        });

        // Draw power-ups
        this.game.powerUps.forEach(powerUp => {
            if (!powerUp.collected) {
                const x = powerUp.x * this.cellSize + this.cellSize / 2;
                const y = powerUp.y * this.cellSize + this.cellSize / 2;
                this.ctx.fillStyle = powerUp.type === 'health' ? '#ff0000' : '#0000ff';
                this.ctx.beginPath();
                this.ctx.arc(x, y, this.cellSize / 4, 0, Math.PI * 2);
                this.ctx.fill();
            }
        });

        // Draw enemies
        this.game.enemies.forEach(enemy => {
            const x = enemy.x * this.cellSize + this.cellSize / 2;
            const y = enemy.y * this.cellSize + this.cellSize / 2;
            this.ctx.fillStyle = '#dc143c';
            this.ctx.beginPath();
            this.ctx.arc(x, y, this.cellSize / 3, 0, Math.PI * 2);
            this.ctx.fill();

            // Enemy type indicator
            this.ctx.fillStyle = '#fff';
            this.ctx.font = '8px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(enemy.type[0].toUpperCase(), x, y + 2);
        });

        // Draw player as green ball
        const interpolatedX = this.playerPrevX + (this.playerTargetX - this.playerPrevX) * this.playerAnimProgress;
        const interpolatedY = this.playerPrevY + (this.playerTargetY - this.playerPrevY) * this.playerAnimProgress;
        const playerX = interpolatedX * this.cellSize + this.cellSize / 2;
        const playerY = interpolatedY * this.cellSize + this.cellSize / 2;
        this.ctx.fillStyle = '#00ff00'; // green color
        this.ctx.beginPath();
        this.ctx.arc(playerX, playerY, this.cellSize / 3, 0, Math.PI * 2);
        this.ctx.fill();
    }
    
    updateUI() {
        const healthPercent = (this.game.player.health / this.game.player.maxHealth) * 100;
        document.getElementById('healthText').textContent = `${this.game.player.health}/${this.game.player.maxHealth}`;
        const healthBar = document.getElementById('healthBar');
        healthBar.style.width = `${healthPercent}%`;
        if (healthPercent < 30) {
            healthBar.classList.add('low');
        } else {
            healthBar.classList.remove('low');
        }

        document.getElementById('scoreText').textContent = this.game.score;

        // High score
        let highScore = localStorage.getItem('dungeonHighScore') || 0;
        if (this.game.score > highScore) {
            highScore = this.game.score;
            localStorage.setItem('dungeonHighScore', highScore);
        }
        document.getElementById('highScoreText').textContent = highScore;

        document.getElementById('levelText').textContent = this.game.level;

        // Hints
        document.getElementById('hintsLeft').textContent = this.hintsLeft;
        document.getElementById('hintMessage').textContent = this.hintMessage;
        const hintBtn = document.getElementById('getHintBtn');
        hintBtn.disabled = this.hintsLeft <= 0;
        hintBtn.style.opacity = this.hintsLeft <= 0 ? '0.5' : '1';
    }
    
    showMessage(message) {
        const messageArea = document.getElementById('messageArea');
        messageArea.textContent = message;
        messageArea.style.opacity = '1';
        setTimeout(() => {
            messageArea.style.opacity = '0';
            setTimeout(() => {
                messageArea.textContent = '';
                messageArea.style.opacity = '1';
            }, 500);
        }, 2500);
    }

    setupModals() {
        // Modal event listeners - using existing HTML modals
        document.getElementById('restartVictoryBtn').addEventListener('click', () => {
            this.hideModal('victoryModal');
            this.game.level++;
            this.game.generateDungeon();
            this.hintsLeft = 3;
            this.hintMessage = '';
            this.render();
            this.updateUI();
        });

        document.getElementById('restartDefeatBtn').addEventListener('click', () => {
            this.hideModal('defeatModal');
            this.game = new GameState(this.difficulty);
            this.hintsLeft = 3;
            this.hintMessage = '';
            this.render();
            this.updateUI();
        });

        document.getElementById('saveSettingsBtn').addEventListener('click', () => {
            const newDifficulty = parseInt(document.getElementById('difficultySelect').value);
            const newSound = document.getElementById('soundToggle').checked;
            this.difficulty = newDifficulty;
            this.soundEnabled = newSound;
            localStorage.setItem('dungeonDifficulty', newDifficulty);
            localStorage.setItem('dungeonSoundEnabled', newSound);
            this.game = new GameState(this.difficulty);
            this.hintsLeft = 3;
            this.hintMessage = '';
            this.render();
            this.updateUI();
            this.hideModal('settingsModal');
        });

        // Add close button functionality for all modals
        document.querySelectorAll('.close').forEach(closeBtn => {
            closeBtn.addEventListener('click', () => {
                const modal = closeBtn.closest('.modal');
                if (modal) {
                    this.hideModal(modal.id);
                }
            });
        });
    }

    showVictoryModal() {
        document.getElementById('victoryScore').textContent = this.game.score;
        this.showModal('victoryModal');
        this.playSound('victory');
    }

    showDefeatModal() {
        document.getElementById('defeatScore').textContent = this.game.score;
        this.showModal('defeatModal');
        this.playSound('defeat');
    }

    showSettingsModal() {
        document.getElementById('difficultySelect').value = this.difficulty;
        document.getElementById('soundToggle').checked = this.soundEnabled;
        this.showModal('settingsModal');
    }

    showTutorialModal() {
        this.showModal('tutorialModal');
    }

    showModal(modalId) {
        document.getElementById(modalId).style.display = 'block';
    }

    hideModal(modalId) {
        document.getElementById(modalId).style.display = 'none';
    }

    showTutorialOnFirstVisit() {
        if (!localStorage.getItem('tutorialShown')) {
            this.showTutorialModal();
            localStorage.setItem('tutorialShown', 'true');
        }
    }

    handleCanvasClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const gridX = Math.floor(x / this.cellSize);
        const gridY = Math.floor(y / this.cellSize);

        if (gridX >= 0 && gridX < this.gridWidth && gridY >= 0 && gridY < this.gridHeight) {
            const dx = gridX - this.game.player.x;
            const dy = gridY - this.game.player.y;
            if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0)) {
                this.movePlayer(dx, dy);
            }
        }
    }

    startAnimationLoop() {
        const animate = () => {
            if (this.animating) {
                this.playerAnimProgress += 0.1;
                if (this.playerAnimProgress >= 1) {
                    this.playerAnimProgress = 1;
                    this.animating = false;
                    this.game.player.x = this.playerTargetX;
                    this.game.player.y = this.playerTargetY;
                }
                this.render();
            }
            requestAnimationFrame(animate);
        };
        animate();
    }

    getHint() {
        if (this.hintsLeft <= 0) {
            this.hintMessage = "No hints left!";
            this.updateUI();
            return;
        }

        this.hintsLeft--;

        // Find nearest treasure
        let nearestTreasure = null;
        let minDistance = Infinity;
        this.game.treasures.forEach(treasure => {
            if (!treasure.collected) {
                const distance = Math.abs(treasure.x - this.game.player.x) + Math.abs(treasure.y - this.game.player.y);
                if (distance < minDistance) {
                    minDistance = distance;
                    nearestTreasure = treasure;
                }
            }
        });

        if (nearestTreasure) {
            const dx = nearestTreasure.x - this.game.player.x;
            const dy = nearestTreasure.y - this.game.player.y;
            let direction = "";
            if (dx > 0) direction += "East ";
            else if (dx < 0) direction += "West ";
            if (dy > 0) direction += "South";
            else if (dy < 0) direction += "North";
            this.hintMessage = `Nearest treasure is ${direction.trim()} (${minDistance} steps away)`;
        } else {
            this.hintMessage = "All treasures collected!";
        }

        this.updateUI();
    }

    playSound(type) {
        if (!this.soundEnabled) return;
        // Simple sound using Web Audio API
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        switch (type) {
            case 'victory':
                oscillator.frequency.setValueAtTime(523, audioContext.currentTime); // C5
                gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + 0.5);
                break;
            case 'defeat':
                oscillator.frequency.setValueAtTime(220, audioContext.currentTime); // A3
                gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1);
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + 1);
                break;
            case 'treasure':
                oscillator.frequency.setValueAtTime(880, audioContext.currentTime); // A5
                gainNode.gain.setValueAtTime(0.05, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + 0.2);
                break;
        }
    }
}

// Initialize game when page loads
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    new DungeonCrawler(canvas);
});
