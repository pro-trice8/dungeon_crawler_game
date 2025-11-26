class GameState {
    constructor(difficulty = 1) {
        this.cellSize = 32; // Adjusted for larger grid
        this.gridWidth = 25;
        this.gridHeight = 18;

        this.player = { x: 1, y: 1, health: 100, maxHealth: 100, damageBoost: 0 };
        this.enemies = [];
        this.treasures = [];
        this.powerUps = [];
        this.score = 0;
        this.level = 1;
        this.gameState = 'playing'; // playing, victory, defeat
        this.difficulty = difficulty;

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

        // Place treasures
        this.treasures = [];
        const treasureCount = 8 + 2 * (this.difficulty - 1);
        for (let i = 0; i < treasureCount; i++) {
            let x, y;
            do {
                x = Math.floor(Math.random() * (this.gridWidth - 2)) + 1;
                y = Math.floor(Math.random() * (this.gridHeight - 2)) + 1;
            } while (this.grid[y][x] === 1 || (x === this.player.x && y === this.player.y));
            this.treasures.push({ x, y, collected: false });
        }

        // Place enemies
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
            return { success: false, message: "You can't move there - wall or edge!" }; // Wall or out of bounds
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
                                map += this.grid[y][x] === 1 ? '#' : '.';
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

module.exports = GameState;
