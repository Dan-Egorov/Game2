const CONFIG = {
    TOTAL_LEVELS: 15,
    GRID_SIZE: 4,
    ENEMIES: {
        WEAK: { name: 'Слизень', color: '#4ade80', health: 3, damage: 1 },
        MEDIUM: { name: 'Скелет', color: '#fbbf24', health: 6, damage: 2 },
        STRONG: { name: 'Голем', color: '#f87171', health: 12, damage: 3 },
        BOSS: { name: 'Дракон', color: '#a78bfa', health: 18, damage: 6 }
    },
    SWORDS: {
        BRONZE: { name: 'Бронзовый меч', bonus: 4, color: '#cd7f32' },
        IRON: { name: 'Железный меч', bonus: 5, color: '#c0c0c0' },
        STEEL: { name: 'Стальной меч', bonus: 6, color: '#ffffff' },
        GOLDEN: { name: 'Золотой меч', bonus: 7, color: '#ffd700' },
        LEGENDARY: { name: 'Легендарный меч', bonus: 8, color: '#ff00ff' },
        ULTRA: { name: 'Ultra меч', bonus: 10, color: '#ff00ff' }
    },
    ARMORS: {
        LEATHER: { name: 'Кожаная броня', defense: 1, color: '#8B4513', emoji: '🛡️' },
        CHAIN: { name: 'Кольчуга', defense: 2, color: '#C0C0C0', emoji: '⛓️' },
        PLATE: { name: 'Латная броня', defense: 3, color: '#A8A8A8', emoji: '🛡️' },
        MYTHRIL: { name: 'Мифриловая броня', defense: 4, color: '#00CED1', emoji: '💎' },
        DRAGON: { name: 'Драконья броня', defense: 5, color: '#FF4500', emoji: '🐉' }
    }
};

let gameState = {
    player: {
        health: 8,
        maxHealth: 8,
        damage: 4,
        hasKey: false,
        hasSword: false,
        swordBonus: 0,
        swordName: '',
        hasArmor: false,
        armorDefense: 0,
        armorName: '',
        armorEmoji: '🛡️',
        pos: { x: 0, y: 0 }
    },
    currentLevel: 1,
    level: null,
    gameOver: false,
    inFight: false,
    currentEnemy: null,
    pendingSwordReplace: null,
    pendingArmorReplace: null
};

// ===== ЗАГРУЗКА ИЗОБРАЖЕНИЯ ПЕРСОНАЖА =====
let playerImage = new Image();
let playerImageLoaded = false;
let imageLoadError = false;

// Укажите путь к вашему изображению
playerImage.src = 'player.png'; // Можно заменить на URL картинки

playerImage.onload = function() {
    playerImageLoaded = true;
    console.log('✅ Изображение персонажа загружено!');
    draw(); // Перерисовываем
};

playerImage.onerror = function() {
    imageLoadError = true;
    playerImageLoaded = false;
    console.warn('⚠️ Не удалось загрузить изображение персонажа, используем текстовый вариант');
    draw();
};

// Можно также использовать изображение из интернета:
// playerImage.src = 'https://cdn-icons-png.flaticon.com/512/2917/2917995.png';

// ===== КЛАСС УРОВНЯ =====
class Level {
    constructor(levelNumber) {
        this.levelNumber = levelNumber;
        this.grid = [];
        this.keyPos = null;
        this.exitPos = { x: 3, y: 3 };
        this.needKey = levelNumber % 3 === 0;
        this.walls = [];
        this.generateLevel();
    }

    generateLevel() {
        // Генерируем комнаты
        for (let i = 0; i < 4; i++) {
            this.grid[i] = [];
            for (let j = 0; j < 4; j++) {
                if (i === 0 && j === 0) {
                    this.grid[i][j] = { enemies: [], explored: true };
                } else {
                    const p = this.levelNumber / 10;
                    const rand = Math.random();
                    const distance = i + j;
                    let strength;
                    let hasEnemy = false;

                    if (rand < p) {
                        if (this.levelNumber < 3) {
                            if (distance <= 1) { strength = 'WEAK'; hasEnemy = true; }
                            else if (distance <= 2) { strength = 'MEDIUM'; hasEnemy = true; }
                        } else if (this.levelNumber < 8) {
                            if (distance <= 1) { strength = 'WEAK'; hasEnemy = true; }
                            else if (distance <= 3) { strength = 'MEDIUM'; hasEnemy = true; }
                        } else if (this.levelNumber < 12) {
                            if (distance <= 1) { strength = 'WEAK'; hasEnemy = true; }
                            else if (distance <= 2) { strength = 'MEDIUM'; hasEnemy = true; }
                            else if (distance <= 3) { strength = 'STRONG'; hasEnemy = true; }
                            else if (distance <= 4) { strength = 'BOSS'; hasEnemy = true; }
                        } else {
                            if (distance <= 2) { strength = 'MEDIUM'; hasEnemy = true; }
                            else if (distance <= 3) { strength = 'STRONG'; hasEnemy = true; }
                            else if (distance <= 5) { strength = 'BOSS'; hasEnemy = true; }
                        }
                    }

                    if (hasEnemy) {
                        const enemy = { ...CONFIG.ENEMIES[strength] };
                        this.grid[i][j] = { enemies: [enemy], explored: false };
                    } else {
                        this.grid[i][j] = { enemies: [], explored: false };
                    }
                }
            }
        }

        // Добавляем стены
        const numWalls = this.levelNumber <= 1 ? 0 :
                         this.levelNumber <= 5 ? 2 :
                         this.levelNumber <= 8 ? 3 :
                         this.levelNumber <= 12 ? 4 : 5;

        let possibleWalls = [];
        for (let y = 0; y < 4; y++) {
            for (let x = 0; x < 4; x++) {
                if (x < 3) {
                    possibleWalls.push({ x, y, horizontal: true });
                }
                if (y < 3) {
                    possibleWalls.push({ x, y, horizontal: false });
                }
            }
        }

        for (let i = possibleWalls.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [possibleWalls[i], possibleWalls[j]] = [possibleWalls[j], possibleWalls[i]];
        }

        this.walls = [];
        for (let wall of possibleWalls) {
            if (this.walls.length >= numWalls) break;

            this.walls.push({
                x: wall.x,
                y: wall.y,
                horizontal: wall.horizontal,
                discovered: false
            });

            if (!this.hasPath()) {
                this.walls.pop();
            }
        }

        // Размещаем меч
        if (this.levelNumber === 2 || this.levelNumber === 5 || this.levelNumber === 7 || this.levelNumber === 11) {
            let swordType;
            if (this.levelNumber === 2) {
                swordType = Math.random() < 0.5 ? 'BRONZE' : 'IRON';
            } else if (this.levelNumber === 5) {
                const types = ['GOLDEN', 'STEEL'];
                swordType = types[Math.floor(Math.random() * 2)];
            } else if (this.levelNumber === 7) {
                const types = ['GOLDEN', 'LEGENDARY'];
                swordType = types[Math.floor(Math.random() * 2)];
            } else {
                const types = ['ULTRA', 'LEGENDARY'];
                swordType = types[Math.floor(Math.random() * 2)];
            }

            let swordX, swordY;
            do {
                swordX = Math.floor(Math.random() * 4);
                swordY = Math.floor(Math.random() * 4);
            } while (
                (swordX === 0 && swordY === 0) ||
                (swordX === 3 && swordY === 3)
            );

            this.grid[swordY][swordX].hasSword = true;
            this.grid[swordY][swordX].swordType = swordType;
        }

        // Размещаем броню
        if (this.levelNumber === 3 || this.levelNumber === 6 ||
            this.levelNumber === 9 || this.levelNumber === 12) {

            let armorType;
            if (this.levelNumber === 3) {
                armorType = Math.random() < 0.5 ? 'LEATHER' : 'CHAIN';
            } else if (this.levelNumber === 6) {
                armorType = Math.random() < 0.5 ? 'CHAIN' : 'PLATE';
            } else if (this.levelNumber === 9) {
                armorType = Math.random() < 0.5 ? 'PLATE' : 'MYTHRIL';
            } else {
                armorType = Math.random() < 0.5 ? 'MYTHRIL' : 'DRAGON';
            }

            let armorX, armorY;
            let placed = false;

            for (let attempts = 0; attempts < 20; attempts++) {
                armorX = Math.floor(Math.random() * 4);
                armorY = Math.floor(Math.random() * 4);

                if (!(armorX === 0 && armorY === 0) &&
                    !(armorX === 3 && armorY === 3) &&
                    !this.grid[armorY][armorX].hasSword) {
                    placed = true;
                    break;
                }
            }

            if (placed) {
                this.grid[armorY][armorX].hasArmor = true;
                this.grid[armorY][armorX].armorType = armorType;
            }
        }

        // Ключ и выход
        if (this.needKey) {
            const keyEnemy = { ...CONFIG.ENEMIES['STRONG'] };
            const r = Math.floor(Math.random() * 3);
            this.grid[3][r] = { enemies: [keyEnemy], explored: false, hasKey: true };
        }

        this.grid[3][3] = { enemies: [], explored: false, isExit: true };
    }

    hasPath() {
        const startX = 0, startY = 0;
        const endX = 3, endY = 3;

        let queue = [{ x: startX, y: startY }];
        let visited = Array(4).fill().map(() => Array(4).fill(false));
        visited[startY][startX] = true;

        while (queue.length > 0) {
            const current = queue.shift();

            if (current.x === endX && current.y === endY) {
                return true;
            }

            const directions = [
                { dx: 1, dy: 0 },
                { dx: -1, dy: 0 },
                { dx: 0, dy: 1 },
                { dx: 0, dy: -1 }
            ];

            for (let dir of directions) {
                const newX = current.x + dir.dx;
                const newY = current.y + dir.dy;

                if (newX < 0 || newX >= 4 || newY < 0 || newY >= 4) continue;
                if (visited[newY][newX]) continue;

                let blocked = false;
                for (let wall of this.walls) {
                    if (dir.dx === 1 && wall.horizontal && wall.x === current.x && wall.y === current.y) {
                        blocked = true;
                        break;
                    }
                    if (dir.dx === -1 && wall.horizontal && wall.x === newX && wall.y === current.y) {
                        blocked = true;
                        break;
                    }
                    if (dir.dy === 1 && !wall.horizontal && wall.x === current.x && wall.y === current.y) {
                        blocked = true;
                        break;
                    }
                    if (dir.dy === -1 && !wall.horizontal && wall.x === current.x && wall.y === newY) {
                        blocked = true;
                        break;
                    }
                }

                if (!blocked) {
                    visited[newY][newX] = true;
                    queue.push({ x: newX, y: newY });
                }
            }
        }

        return false;
    }
}

// ===== ИНИЦИАЛИЗАЦИЯ CANVAS =====
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    const container = canvas.parentElement;
    const maxWidth = Math.min(container.clientWidth - 40, 400);
    canvas.style.width = maxWidth + 'px';
    canvas.style.height = maxWidth-95 + 'px';
    canvas.width = maxWidth;
    canvas.height = maxWidth;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ===== ВСПОМОГАТЕЛЬНАЯ ФУНКЦИЯ ДЛЯ СКРУГЛЕНИЯ =====
CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    if (r > w/2) r = w/2;
    if (r > h/2) r = h/2;
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r);
    this.lineTo(x + w, y + h - r);
    this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.lineTo(x + r, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r);
    this.lineTo(x, y + r);
    this.quadraticCurveTo(x, y, x + r, y);
    return this;
};

// ===== ФУНКЦИЯ РИСОВАНИЯ ПЕРСОНАЖА С ИЗОБРАЖЕНИЕМ =====
function drawPlayer(x, y, cellSize) {
    const size = cellSize * 0.6;

    if (playerImageLoaded && !imageLoadError) {
        // Рисуем изображение
        ctx.save();

        // Тень
        ctx.shadowColor = 'rgba(100, 100, 255, 0.4)';
        ctx.shadowBlur = 25;

        // Центрируем изображение
        const imgSize = size;
        const imgX = x - imgSize/2;
        const imgY = y - imgSize/2 + cellSize * 0.05;

        // Рисуем с закруглением
        ctx.beginPath();
        ctx.roundRect(imgX, imgY, imgSize, imgSize, 12);
        ctx.clip();
        ctx.drawImage(playerImage, imgX, imgY, imgSize, imgSize);
        ctx.restore();

        // Свечение если есть броня
        if (gameState.player.hasArmor) {
            ctx.save();
            ctx.shadowBlur = 40;
            ctx.shadowColor = 'rgba(0, 206, 209, 0.4)';
            ctx.strokeStyle = 'rgba(0, 206, 209, 0.3)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(x, y + cellSize * 0.05, size * 0.7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Меч поверх изображения
        if (gameState.player.hasSword) {
            drawSword(x, y, cellSize);
        }

        // Имя персонажа под ним
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.font = `bold ${cellSize * 0.08}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('🧙 Маг', x, y + size/2 + 5);

    } else {
        // Рисуем текстового персонажа (запасной вариант)
        ctx.save();

        // Тень
        ctx.shadowColor = 'rgba(100, 100, 255, 0.5)';
        ctx.shadowBlur = 20;

        // Круглый фон
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, size * 0.6);
        gradient.addColorStop(0, 'rgba(100, 100, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(100, 100, 255, 0.1)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;

        // Текст персонажа
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${cellSize * 0.4}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🧙', x, y - 5);

        ctx.restore();

        // Показываем сообщение об ошибке если изображение не загрузилось
        if (imageLoadError) {
            ctx.fillStyle = 'rgba(255, 100, 100, 0.5)';
            ctx.font = `${cellSize * 0.06}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText('⚠️ Нет изображения', x, y + size * 0.7);
        }
    }
}

// ===== ФУНКЦИЯ РИСОВАНИЯ МЕЧА =====
function drawSword(x, y, cellSize) {
    const size = cellSize * 0.15;

    ctx.save();

    // Определяем цвет меча
    let swordColor = '#ffd700';
    if (gameState.player.swordName) {
        if (gameState.player.swordName.includes('Ultra')) swordColor = '#ff00ff';
        else if (gameState.player.swordName.includes('Легендарный')) swordColor = '#ff00ff';
        else if (gameState.player.swordName.includes('Золотой')) swordColor = '#ffd700';
        else if (gameState.player.swordName.includes('Стальной')) swordColor = '#ffffff';
        else if (gameState.player.swordName.includes('Железный')) swordColor = '#c0c0c0';
        else if (gameState.player.swordName.includes('Бронзовый')) swordColor = '#cd7f32';
    }

    // Свечение меча
    ctx.shadowBlur = 30;
    ctx.shadowColor = swordColor;

    // Позиция меча (над персонажем справа)
    const swordX = x + cellSize * 0.3;
    const swordY = y - cellSize * 0.3;

    // Рука
    ctx.shadowBlur = 5;
    ctx.shadowColor = 'rgba(255, 200, 150, 0.3)';
    ctx.strokeStyle = '#ffccaa';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + cellSize * 0.2, y - cellSize * 0.1);
    ctx.quadraticCurveTo(
        x + cellSize * 0.35,
        y - cellSize * 0.15,
        swordX - size * 0.2,
        swordY + size * 0.2
    );
    ctx.stroke();

    // Клинок
    ctx.shadowBlur = 40;
    ctx.shadowColor = swordColor;
    ctx.fillStyle = swordColor;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;

    // Рисуем меч (ромб)
    ctx.beginPath();
    ctx.moveTo(swordX + size, swordY - size * 1.5);
    ctx.lineTo(swordX - size * 0.3, swordY + size * 0.2);
    ctx.lineTo(swordX + size * 0.3, swordY + size * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Рукоять
    ctx.shadowBlur = 5;
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.fillStyle = '#8B4513';
    ctx.strokeStyle = '#5a2d0c';
    ctx.lineWidth = 2;
    ctx.fillRect(swordX - size * 0.1, swordY + size * 0.1, size * 0.2, size * 0.3);
    ctx.strokeRect(swordX - size * 0.1, swordY + size * 0.1, size * 0.2, size * 0.3);

    // Камень в рукояти
    ctx.shadowBlur = 15;
    ctx.shadowColor = swordColor;
    ctx.fillStyle = swordColor;
    ctx.beginPath();
    ctx.arc(swordX, swordY + size * 0.2, size * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// ===== ОТРИСОВКА =====
function draw() {
    const cellSize = canvas.width / 4;

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            const x = j * cellSize;
            const y = i * cellSize;
            const room = gameState.level.grid[i][j];

            if (gameState.player.pos.x === j && gameState.player.pos.y === i) {
                ctx.fillStyle = '#4a4aff';
            } else if (room.explored) {
                ctx.fillStyle = '#2a2a4a';
            } else {
                ctx.fillStyle = '#0a0a1a';
            }

            ctx.fillRect(x + 5, y + 5, cellSize - 10, cellSize - 10);
            ctx.strokeStyle = '#6666aa';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 5, y + 5, cellSize - 10, cellSize - 10);

            const centerX = x + cellSize / 2;
            const centerY = y + cellSize / 2;

            // Рисуем стены
            gameState.level.walls.forEach(wall => {
                const isDiscovered = wall.discovered;
                const x1 = wall.x * cellSize + (wall.horizontal ? cellSize : 0);
                const y1 = wall.y * cellSize + (wall.horizontal ? 0 : cellSize);
                const length = cellSize;

                if (isDiscovered) {
                    ctx.strokeStyle = '#ff4444';
                    ctx.shadowColor = '#ff0000';
                    ctx.shadowBlur = 10;
                } else {
                    ctx.strokeStyle = '#444466';
                    ctx.shadowBlur = 0;
                }

                ctx.lineWidth = isDiscovered ? 6 : 4;
                ctx.beginPath();
                if (wall.horizontal) {
                    ctx.moveTo(x1, y1 + 5);
                    ctx.lineTo(x1, y1 + length - 5);
                } else {
                    ctx.moveTo(x1 + 5, y1);
                    ctx.lineTo(x1 + length - 5, y1);
                }
                ctx.stroke();
                ctx.shadowBlur = 0;

                if (!isDiscovered) {
                    ctx.fillStyle = '#444466';
                    ctx.font = `bold ${cellSize * 0.1}px Arial`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    if (wall.horizontal) {
                        ctx.fillText('?', x1, y1 + length/2);
                    } else {
                        ctx.fillText('?', x1 + length/2, y1);
                    }
                } else {
                    ctx.fillStyle = '#ff4444';
                    ctx.font = `bold ${cellSize * 0.12}px Arial`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    if (wall.horizontal) {
                        ctx.fillText('🧱', x1, y1 + length/2);
                    } else {
                        ctx.fillText('🧱', x1 + length/2, y1);
                    }
                }
            });

            if (room.explored || (gameState.player.pos.x === j && gameState.player.pos.y === i)) {
                if (gameState.player.pos.x === j && gameState.player.pos.y === i) {
                    drawPlayer(centerX, centerY, cellSize);
                }

                if (room.hasKey) {
                    ctx.font = `bold ${cellSize * 0.25}px Arial`;
                    ctx.fillText('🗝️', centerX - cellSize * 0.2, centerY - cellSize * 0.2);
                }

                if (room.isExit) {
                    ctx.font = `bold ${cellSize * 0.25}px Arial`;
                    ctx.fillText('🚪', centerX + cellSize * 0.2, centerY - cellSize * 0.2);
                }

                if (room.hasSword) {
                    const sword = CONFIG.SWORDS[room.swordType];
                    ctx.fillStyle = sword.color;
                    ctx.font = `bold ${cellSize * 0.2}px Arial`;
                    ctx.textAlign = 'center';
                    ctx.fillText('⚔️', centerX, centerY - cellSize * 0.25);
                    ctx.fillStyle = sword.color;
                    ctx.font = `bold ${cellSize * 0.1}px Arial`;
                    ctx.fillText(sword.name, centerX, centerY - cellSize * 0.1);
                }

                if (room.hasArmor) {
                    const armor = CONFIG.ARMORS[room.armorType];
                    ctx.fillStyle = armor.color;
                    ctx.font = `bold ${cellSize * 0.2}px Arial`;
                    ctx.textAlign = 'center';
                    ctx.fillText('🛡️', centerX, centerY + cellSize * 0.15);
                    ctx.fillStyle = armor.color;
                    ctx.font = `bold ${cellSize * 0.1}px Arial`;
                    ctx.fillText(armor.name, centerX, centerY + cellSize * 0.3);
                }

                if (room.enemies && room.enemies.length > 0) {
                    ctx.font = `bold ${cellSize * 0.25}px Arial`;
                    room.enemies.forEach((enemy, index) => {
                        const offsetX = (index - (room.enemies.length - 1) / 2) * cellSize * 0.25;
                        ctx.fillText('👾', centerX + offsetX, centerY + cellSize * 0.2);
                    });
                }
            } else {
                ctx.fillStyle = '#6666aa';
                ctx.font = `bold ${cellSize * 0.4}px Arial`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('❓', centerX, centerY);
            }
        }
    }

    updateUI();
}

// ===== ОБНОВЛЕНИЕ ИНТЕРФЕЙСА =====
function updateUI() {
    document.getElementById('levelNumber').textContent =
        `${gameState.currentLevel}/${CONFIG.TOTAL_LEVELS}`;

    const healthPercent = Math.round(
        (gameState.player.health / gameState.player.maxHealth) * 100
    );

    const healthFill = document.getElementById('healthFill');
    healthFill.style.width = healthPercent + '%';

    if (healthPercent <= 25) {
        healthFill.style.background = '#ff0000';
    } else if (healthPercent <= 50) {
        healthFill.style.background = '#ff8800';
    } else if (healthPercent <= 75) {
        healthFill.style.background = '#ffdd00';
    } else {
        healthFill.style.background = '#00ff00';
    }

    document.getElementById('keyStatus').textContent =
        gameState.player.hasKey ? '🔑' : '❌';

    const swordStatus = document.getElementById('swordStatus');
    if (swordStatus) {
        if (gameState.player.hasSword) {
            swordStatus.textContent = `⚔️ ${gameState.player.swordName} (+${gameState.player.swordBonus})`;
            swordStatus.style.color = '#ffd700';
        } else {
            swordStatus.textContent = '🗡️ Нет меча';
            swordStatus.style.color = '#888';
        }
    }

    const damageStatus = document.getElementById('damageStatus');
    if (damageStatus) {
        damageStatus.textContent = `⚡ ${gameState.player.damage}`;
    }

    const armorStatus = document.getElementById('armorStatus');
    if (armorStatus) {
        if (gameState.player.hasArmor) {
            armorStatus.textContent = `${gameState.player.armorEmoji} ${gameState.player.armorName} (+${gameState.player.armorDefense} защиты)`;
            const armorKey = Object.keys(CONFIG.ARMORS).find(
                key => CONFIG.ARMORS[key].name === gameState.player.armorName
            );
            armorStatus.style.color = armorKey ? CONFIG.ARMORS[armorKey].color : '#ffd700';
        } else {
            armorStatus.textContent = '🛡️ Нет брони';
            armorStatus.style.color = '#888';
        }
    }

    const defenseStatus = document.getElementById('defenseStatus');
    if (defenseStatus) {
        defenseStatus.textContent = `🛡️ ${gameState.player.armorDefense}`;
    }
}

// ===== ЭКИПИРОВКА БРОНИ =====
function equipArmor(armorType) {
    const armor = CONFIG.ARMORS[armorType];

    if (gameState.player.hasArmor) {
        gameState.player.armorDefense = 0;
    }

    gameState.player.hasArmor = true;
    gameState.player.armorDefense = armor.defense;
    gameState.player.armorName = armor.name;
    gameState.player.armorEmoji = armor.emoji;
}

// ===== ВЫБОР БРОНИ =====
function showArmorChoice(newArmor, room) {
    const modal = document.getElementById('modal');
    document.getElementById('modalTitle').textContent = '🛡️ Найдена новая броня!';
    document.getElementById('modalText').textContent =
        `${newArmor.name}\nЗащита: +${newArmor.defense}\n\nУ вас есть: ${gameState.player.armorName} (+${gameState.player.armorDefense} защиты)\n\nЗаменить?`;

    const buttonContainer = document.createElement('div');
    buttonContainer.style.display = 'flex';
    buttonContainer.style.gap = '10px';
    buttonContainer.style.justifyContent = 'center';
    buttonContainer.style.flexWrap = 'wrap';

    const takeBtn = document.createElement('button');
    takeBtn.textContent = '✅ Взять новую';
    takeBtn.style.padding = '15px 25px';
    takeBtn.style.fontSize = '18px';
    takeBtn.style.background = '#ffd700';
    takeBtn.style.color = '#000';
    takeBtn.style.border = '4px solid #ff8c00';
    takeBtn.style.borderRadius = '15px';
    takeBtn.style.cursor = 'pointer';
    takeBtn.style.fontWeight = 'bold';
    takeBtn.onclick = () => {
        equipArmor(room.armorType);
        room.hasArmor = false;
        hideModal();
        draw();
    };

    const keepBtn = document.createElement('button');
    keepBtn.textContent = '❌ Оставить свою';
    keepBtn.style.padding = '15px 25px';
    keepBtn.style.fontSize = '18px';
    keepBtn.style.background = '#666';
    keepBtn.style.color = '#fff';
    keepBtn.style.border = '4px solid #444';
    keepBtn.style.borderRadius = '15px';
    keepBtn.style.cursor = 'pointer';
    keepBtn.style.fontWeight = 'bold';
    keepBtn.onclick = () => {
        hideModal();
        draw();
    };

    const modalContent = document.querySelector('.modal-content');
    const oldButton = document.getElementById('modalButton');
    if (oldButton) oldButton.remove();

    buttonContainer.appendChild(takeBtn);
    buttonContainer.appendChild(keepBtn);
    modalContent.appendChild(buttonContainer);

    modal.classList.add('active');
}

// ===== БОЙ =====
function startFight(enemy) {
    gameState.inFight = true;
    gameState.currentEnemy = { ...enemy, currentHealth: enemy.health };
    showModal(
        `⚔️ Бой с ${enemy.name}!`,
        `❤️ Враг: ${gameState.currentEnemy.currentHealth}\n💚 Вы: ${gameState.player.health}\n🛡️ Защита: ${gameState.player.armorDefense}`,
        'Атаковать!',
        () => playerAttack()
    );
}

function playerAttack() {
    if (!gameState.currentEnemy) return;

    gameState.currentEnemy.currentHealth -= gameState.player.damage;

    if (gameState.currentEnemy.currentHealth <= 0) {
        const room = gameState.level.grid[gameState.player.pos.y][gameState.player.pos.x];
        room.enemies = [];
        gameState.inFight = false;
        gameState.currentEnemy = null;

        showModal('🎉 Победа!', 'Враг побеждён!', 'Продолжить', () => {
            hideModal();
            checkRoom();
        });
    } else {
        let enemyDamage = gameState.currentEnemy.damage;
        let damageReduced = Math.min(enemyDamage, gameState.player.armorDefense);
        let finalDamage = enemyDamage - damageReduced;

        if (finalDamage < 1) finalDamage = 1;

        gameState.player.health -= finalDamage;

        let armorMessage = '';
        if (gameState.player.hasArmor && damageReduced > 0) {
            armorMessage = `\n🛡️ Броня поглотила ${damageReduced} урона!`;
        }

        if (gameState.player.health <= 0) {
            gameOver();
        } else {
            showModal(
                `⚔️ Бой продолжается!`,
                `❤️ Враг: ${gameState.currentEnemy.currentHealth}\n💚 Вы: ${gameState.player.health}\n💢 Враг нанёс ${finalDamage} урона${armorMessage}\n🛡️ Защита: ${gameState.player.armorDefense}`,
                'Атаковать!',
                () => playerAttack()
            );
        }
    }

    draw();
}

// ===== ПРОВЕРКА КОМНАТЫ =====
function checkRoom() {
    const room = gameState.level.grid[gameState.player.pos.y][gameState.player.pos.x];

    if (room.hasKey) {
        gameState.player.hasKey = true;
        room.hasKey = false;
        showModal('🗝️ Находка!', 'Вы нашли ключ!', 'Отлично!', hideModal);
        return;
    }

    if (room.hasArmor) {
        const armor = CONFIG.ARMORS[room.armorType];

        if (gameState.player.hasArmor) {
            showArmorChoice(armor, room);
            return;
        } else {
            equipArmor(room.armorType);
            room.hasArmor = false;
            showModal(
                '🛡️ Находка!',
                `Вы нашли ${armor.name}!\nЗащита: +${armor.defense}`,
                'Экипировать!',
                () => {
                    hideModal();
                    draw();
                }
            );
            return;
        }
    }

    if (room.hasSword) {
        const sword = CONFIG.SWORDS[room.swordType];

        if (gameState.player.hasSword) {
            showSwordChoice(sword, room);
            return;
        } else {
            equipSword(room.swordType);
            room.hasSword = false;
            showModal(
                '⚔️ Находка!',
                `Вы нашли ${sword.name}!\nБонус урона: +${sword.bonus}`,
                'Экипировать!',
                () => {
                    hideModal();
                    draw();
                }
            );
            return;
        }
    }

    if (room.isExit) {
        if (gameState.level.needKey && !gameState.player.hasKey) {
            showModal('🔒 Заперто!', 'Нужен ключ!\nНайдите его в одной из комнат.', 'Искать', hideModal);
        } else {
            completeLevel();
        }
    }
}

// ===== ВЫБОР МЕЧА =====
function showSwordChoice(newSword, room) {
    const modal = document.getElementById('modal');
    document.getElementById('modalTitle').textContent = '⚔️ Найден новый меч!';
    document.getElementById('modalText').textContent =
        `${newSword.name}\nБонус урона: +${newSword.bonus}\n\nУ вас есть: ${gameState.player.swordName} (+${gameState.player.swordBonus})\n\nЗаменить?`;

    const buttonContainer = document.createElement('div');
    buttonContainer.style.display = 'flex';
    buttonContainer.style.gap = '10px';
    buttonContainer.style.justifyContent = 'center';
    buttonContainer.style.flexWrap = 'wrap';

    const takeBtn = document.createElement('button');
    takeBtn.textContent = '✅ Взять новый';
    takeBtn.style.padding = '15px 25px';
    takeBtn.style.fontSize = '18px';
    takeBtn.style.background = '#ffd700';
    takeBtn.style.color = '#000';
    takeBtn.style.border = '4px solid #ff8c00';
    takeBtn.style.borderRadius = '15px';
    takeBtn.style.cursor = 'pointer';
    takeBtn.style.fontWeight = 'bold';
    takeBtn.onclick = () => {
        equipSword(room.swordType);
        room.hasSword = false;
        hideModal();
        draw();
    };

    const keepBtn = document.createElement('button');
    keepBtn.textContent = '❌ Оставить свой';
    keepBtn.style.padding = '15px 25px';
    keepBtn.style.fontSize = '18px';
    keepBtn.style.background = '#666';
    keepBtn.style.color = '#fff';
    keepBtn.style.border = '4px solid #444';
    keepBtn.style.borderRadius = '15px';
    keepBtn.style.cursor = 'pointer';
    keepBtn.style.fontWeight = 'bold';
    keepBtn.onclick = () => {
        hideModal();
        draw();
    };

    const modalContent = document.querySelector('.modal-content');
    const oldButton = document.getElementById('modalButton');
    if (oldButton) oldButton.remove();

    buttonContainer.appendChild(takeBtn);
    buttonContainer.appendChild(keepBtn);
    modalContent.appendChild(buttonContainer);

    modal.classList.add('active');
}

function equipSword(swordType) {
    const sword = CONFIG.SWORDS[swordType];

    if (gameState.player.hasSword) {
        gameState.player.damage -= gameState.player.swordBonus;
    }

    gameState.player.hasSword = true;
    gameState.player.swordBonus = sword.bonus;
    gameState.player.swordName = sword.name;
    gameState.player.damage += sword.bonus;
}

function completeLevel() {
    if (gameState.currentLevel >= CONFIG.TOTAL_LEVELS) {
        showModal('🏆 ПОБЕДА!', 'Вы прошли все уровни!', 'Заново', restartGame);
    } else {
        gameState.currentLevel++;
        gameState.player.hasKey = false;
        gameState.player.health = Math.min(gameState.player.maxHealth, gameState.player.health + 6);
        gameState.player.pos = { x: 0, y: 0 };
        gameState.level = new Level(gameState.currentLevel);

        showModal(`Уровень ${gameState.currentLevel}`, 'Вперёд!', 'Идти!', () => {
            hideModal();
            draw();
        });
    }
}

function gameOver() {
    gameState.gameOver = true;
    showModal('💀 Поражение', 'Вы погибли...', 'Заново', restartGame);
}

// ===== УПРАВЛЕНИЕ =====
function movePlayer(dx, dy) {
    if (gameState.inFight || gameState.gameOver) return;

    const newX = gameState.player.pos.x + dx;
    const newY = gameState.player.pos.y + dy;

    if (newX >= 0 && newX < 4 && newY >= 0 && newY < 4) {
        const wall = gameState.level.walls.find(w => {
            if (dx === 1) return w.horizontal && w.x === gameState.player.pos.x && w.y === gameState.player.pos.y;
            if (dx === -1) return w.horizontal && w.x === newX && w.y === gameState.player.pos.y;
            if (dy === 1) return !w.horizontal && w.x === gameState.player.pos.x && w.y === gameState.player.pos.y;
            if (dy === -1) return !w.horizontal && w.x === gameState.player.pos.x && w.y === newY;
            return false;
        });

        if (wall) {
            wall.discovered = true;
            draw();

            showModal(
                '🧱 Стена!',
                'Здесь стена!\nИдите в другую сторону.',
                'Понятно',
                hideModal
            );
            return;
        }

        gameState.player.pos.x = newX;
        gameState.player.pos.y = newY;

        const room = gameState.level.grid[newY][newX];
        room.explored = true;

        draw();

        if (room.enemies && room.enemies.length > 0) {
            setTimeout(() => startFight(room.enemies[0]), 300);
        } else {
            checkRoom();
        }
    }
}

// ===== МОДАЛЬНОЕ ОКНО =====
function showModal(title, text, buttonText, callback) {
    const modal = document.getElementById('modal');
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalText').textContent = text;

    const button = document.getElementById('modalButton');
    if (button) {
        button.textContent = buttonText;
        button.onclick = callback;
    }

    modal.classList.add('active');
}

function hideModal() {
    const modal = document.getElementById('modal');
    modal.classList.remove('active');

    const modalContent = document.querySelector('.modal-content');
    const extraButtons = modalContent.querySelectorAll('div');
    extraButtons.forEach(el => el.remove());

    let button = document.getElementById('modalButton');
    if (!button) {
        button = document.createElement('button');
        button.id = 'modalButton';
        button.style.padding = '20px 50px';
        button.style.fontSize = '24px';
        button.style.background = '#00ff00';
        button.style.color = '#000';
        button.style.border = '4px solid #00cc00';
        button.style.borderRadius = '15px';
        button.style.cursor = 'pointer';
        button.style.fontWeight = 'bold';
        modalContent.appendChild(button);
    }
}

function restartGame() {
    gameState = {
        player: {
            health: 8,
            maxHealth: 8,
            damage: 4,
            hasKey: false,
            hasSword: false,
            swordBonus: 0,
            swordName: '',
            hasArmor: false,
            armorDefense: 0,
            armorName: '',
            armorEmoji: '🛡️',
            pos: { x: 0, y: 0 }
        },
        currentLevel: 1,
        level: new Level(1),
        gameOver: false,
        inFight: false,
        currentEnemy: null,
        pendingSwordReplace: null,
        pendingArmorReplace: null
    };
    hideModal();
    draw();
}

// ===== ОБРАБОТЧИКИ СОБЫТИЙ =====
document.getElementById('upBtn').addEventListener('click', () => movePlayer(0, -1));
document.getElementById('downBtn').addEventListener('click', () => movePlayer(0, 1));
document.getElementById('leftBtn').addEventListener('click', () => movePlayer(-1, 0));
document.getElementById('rightBtn').addEventListener('click', () => movePlayer(1, 0));

document.addEventListener('keydown', (e) => {
    switch(e.key) {
        case 'ArrowUp': case 'w': case 'W': movePlayer(0, -1); break;
        case 'ArrowDown': case 's': case 'S': movePlayer(0, 1); break;
        case 'ArrowLeft': case 'a': case 'A': movePlayer(-1, 0); break;
        case 'ArrowRight': case 'd': case 'D': movePlayer(1, 0); break;
    }
});

// ===== СВАЙПЫ =====
let touchStartX = 0;
let touchStartY = 0;
let isSwiping = false;

canvas.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    isSwiping = true;
    e.preventDefault();
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
    if (!isSwiping) return;
    isSwiping = false;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;

    const minSwipe = 20;

    if (Math.abs(dx) < minSwipe && Math.abs(dy) < minSwipe) return;

    if (Math.abs(dx) > Math.abs(dy)) {
        movePlayer(dx > 0 ? 1 : -1, 0);
    } else {
        movePlayer(0, dy > 0 ? 1 : -1);
    }
    e.preventDefault();
}, { passive: false });

// ===== ЗАПУСК =====
gameState.level = new Level(1);
draw();

showModal(
    '🎮 Лабиринт Теней',
    'Пройдите 15 уровней!\nНаходите мечи и броню!\nИспользуйте кнопки или\nстрелки на клавиатуре.',
    'Играть!',
    hideModal
);