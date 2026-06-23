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
        pos: { x: 0, y: 0 }
    },
    currentLevel: 1,
    level: null,
    gameOver: false,
    inFight: false,
    currentEnemy: null,
    pendingSwordReplace: null // Для отслеживания замены меча
};

// Уровень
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

        // Перемешиваем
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

// Инициализация canvas
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    const container = canvas.parentElement;
    const maxWidth = Math.min(container.clientWidth - 40, 400);
    canvas.style.width = maxWidth + 'px';
    canvas.style.height = maxWidth-50 + 'px';
    canvas.width = maxWidth;
    canvas.height = maxWidth;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Отрисовка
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

            // Рисуем стены ВСЕГДА (даже необнаруженные)
            gameState.level.walls.forEach(wall => {
                // Стена видна всегда, но если не обнаружена - серая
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

                // Показываем стену даже если не обнаружена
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
                    ctx.fillStyle = '#ffffff';
                    ctx.font = `bold ${cellSize * 0.35}px Arial`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('🧙', centerX, centerY - 5);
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
}

// Бой
function startFight(enemy) {
    gameState.inFight = true;
    gameState.currentEnemy = { ...enemy, currentHealth: enemy.health };

    showModal(
        `⚔️ Бой с ${enemy.name}!`,
        `❤️ Враг: ${enemy.currentHealth}\n💚 Вы: ${gameState.player.health}`,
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
        gameState.player.health -= gameState.currentEnemy.damage;

        if (gameState.player.health <= 0) {
            gameOver();
        } else {
            showModal(
                `⚔️ Бой продолжается!`,
                `❤️ Враг: ${gameState.currentEnemy.currentHealth}\n💚 Вы: ${gameState.player.health}`,
                'Атаковать!',
                () => playerAttack()
            );
        }
    }

    draw();
}

function checkRoom() {
    const room = gameState.level.grid[gameState.player.pos.y][gameState.player.pos.x];

    if (room.hasKey) {
        gameState.player.hasKey = true;
        room.hasKey = false;
        showModal('🗝️ Находка!', 'Вы нашли ключ!', 'Отлично!', hideModal);
        return;
    }

    if (room.hasSword) {
        const sword = CONFIG.SWORDS[room.swordType];

        if (gameState.player.hasSword) {
            // Показываем выбор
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

// Функция для выбора меча
function showSwordChoice(newSword, room) {
    const modal = document.getElementById('modal');
    document.getElementById('modalTitle').textContent = '⚔️ Найден новый меч!';
    document.getElementById('modalText').textContent =
        `${newSword.name}\nБонус урона: +${newSword.bonus}\n\nУ вас есть: ${gameState.player.swordName} (+${gameState.player.swordBonus})\n\nЗаменить?`;

    // Создаём контейнер для кнопок
    const buttonContainer = document.createElement('div');
    buttonContainer.style.display = 'flex';
    buttonContainer.style.gap = '10px';
    buttonContainer.style.justifyContent = 'center';
    buttonContainer.style.flexWrap = 'wrap';

    // Кнопка "Взять"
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

    // Кнопка "Оставить"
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

    // Очищаем старые кнопки и добавляем новые
    const modalContent = document.querySelector('.modal-content');
    const oldButton = document.getElementById('modalButton');
    oldButton.remove();

    buttonContainer.appendChild(takeBtn);
    buttonContainer.appendChild(keepBtn);
    modalContent.appendChild(buttonContainer);

    modal.classList.add('active');

    // Сохраняем ссылку для очистки при закрытии
    gameState.pendingSwordReplace = buttonContainer;
}

// Переопределяем hideModal для очистки кнопок
const originalHideModal = hideModal;
hideModal = function() {
    const modal = document.getElementById('modal');
    modal.classList.remove('active');

    // Восстанавливаем стандартную кнопку
    const modalContent = document.querySelector('.modal-content');
    const buttonContainer = modalContent.querySelector('div');
    if (buttonContainer) {
        buttonContainer.remove();
    }

    // Добавляем стандартную кнопку если её нет
    if (!document.getElementById('modalButton')) {
        const newButton = document.createElement('button');
        newButton.id = 'modalButton';
        newButton.textContent = 'Продолжить';
        newButton.style.padding = '20px 50px';
        newButton.style.fontSize = '24px';
        newButton.style.background = '#00ff00';
        newButton.style.color = '#000';
        newButton.style.border = '4px solid #00cc00';
        newButton.style.borderRadius = '15px';
        newButton.style.cursor = 'pointer';
        newButton.style.fontWeight = 'bold';
        modalContent.appendChild(newButton);
    }
};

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

// Управление
function movePlayer(dx, dy) {
    if (gameState.inFight || gameState.gameOver) return;

    const newX = gameState.player.pos.x + dx;
    const newY = gameState.player.pos.y + dy;

    if (newX >= 0 && newX < 4 && newY >= 0 && newY < 4) {
        // Проверяем стену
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

// Модальное окно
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

    // Очищаем дополнительные кнопки
    const modalContent = document.querySelector('.modal-content');
    const extraButtons = modalContent.querySelectorAll('div');
    extraButtons.forEach(el => el.remove());

    // Восстанавливаем стандартную кнопку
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
            pos: { x: 0, y: 0 }
        },
        currentLevel: 1,
        level: new Level(1),
        gameOver: false,
        inFight: false,
        currentEnemy: null,
        pendingSwordReplace: null
    };
    hideModal();
    draw();
}

// Обработчики кнопок
document.getElementById('upBtn').addEventListener('click', () => movePlayer(0, -1));
document.getElementById('downBtn').addEventListener('click', () => movePlayer(0, 1));
document.getElementById('leftBtn').addEventListener('click', () => movePlayer(-1, 0));
document.getElementById('rightBtn').addEventListener('click', () => movePlayer(1, 0));

// Клавиатура
document.addEventListener('keydown', (e) => {
    switch(e.key) {
        case 'ArrowUp': case 'w': case 'W': movePlayer(0, -1); break;
        case 'ArrowDown': case 's': case 'S': movePlayer(0, 1); break;
        case 'ArrowLeft': case 'a': case 'A': movePlayer(-1, 0); break;
        case 'ArrowRight': case 'd': case 'D': movePlayer(1, 0); break;
    }
});

// Свайпы - исправлено!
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

    // Минимальное расстояние для свайпа
    const minSwipe = 20;

    if (Math.abs(dx) < minSwipe && Math.abs(dy) < minSwipe) return;

    if (Math.abs(dx) > Math.abs(dy)) {
        movePlayer(dx > 0 ? 1 : -1, 0);
    } else {
        movePlayer(0, dy > 0 ? 1 : -1);
    }
    e.preventDefault();
}, { passive: false });

// Запуск
gameState.level = new Level(1);
draw();

showModal(
    '🎮 Лабиринт Теней',
    'Пройдите 10 уровней!\nИспользуйте кнопки или\nстрелки на клавиатуре.',
    'Играть!',
    hideModal
);