const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('highScore');
const leaderboardList = document.getElementById('leaderboardList');

// Game state
let gameRunning = false;
let score = 0;
let highScore = localStorage.getItem('cozyDogHighScore') || 0;
let gameSpeed = 2.5;
let animationId;
let obstaclesPassed = 0;
let groundOffset = 0;

// Dog character
const dog = {
    x: 100,
    y: 300,
    width: 70,
    height: 70,
    velocityY: 0,
    gravity: 0.25,
    jumpPower: -12,
    moveSpeed: 5,
    isJumping: false,
    groundY: 290
};

// Load Louie image
const louieImage = new Image();
louieImage.src = 'Louie.png';

// Load background image
const backgroundImage = new Image();
backgroundImage.src = 'background.jpg';

// Audio context for sound effects
const audioContext = new (window.AudioContext || window.webkitAudioContext)();

// Play ding sound
function playDing() {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 880; // A5 note
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.1);
}

// Obstacles
let obstacles = [];
const obstacleTypes = ['tennisball', 'bone', 'frisbee', 'dog', 'paw'];
let obstacleTimer = 0;
let nextObstacleInterval = 200;

// Decorative elements (falling petals)
let fallingPetals = [];

// Dog name
let dogName = 'Louie';

// Initialize high score display
highScoreElement.textContent = highScore;

// Load leaderboard from localStorage
function loadLeaderboard() {
    const leaderboard = JSON.parse(localStorage.getItem('cozyDogLeaderboard')) || [];
    leaderboardList.innerHTML = '';
    
    if (leaderboard.length === 0) {
        leaderboardList.innerHTML = '<li>No scores yet!</li>';
        return;
    }
    
    leaderboard.forEach((entry, index) => {
        const li = document.createElement('li');
        li.innerHTML = `<span>#${index + 1}</span><span>${entry.name}</span><span>${entry.score} points</span><span>${entry.date}</span>`;
        leaderboardList.appendChild(li);
    });
}

// Save score to leaderboard
function saveToLeaderboard(score) {
    const leaderboard = JSON.parse(localStorage.getItem('cozyDogLeaderboard')) || [];
    const date = new Date().toLocaleDateString();
    
    leaderboard.push({ name: dogName, score, date });
    leaderboard.sort((a, b) => b.score - a.score);
    leaderboard.splice(10); // Keep only top 10
    
    localStorage.setItem('cozyDogLeaderboard', JSON.stringify(leaderboard));
    loadLeaderboard();
}

// Initialize game elements
function initGame() {
    obstacles = [];
    fallingPetals = [];
    score = 0;
    gameSpeed = 2.5;
    obstaclesPassed = 0;
    dog.x = 100;
    dog.y = dog.groundY;
    dog.velocityY = 0;
    dog.gravity = 0.25; // Reset to slow-motion gravity
    dog.isJumping = false;
    obstacleTimer = 0;
    nextObstacleInterval = 200;
    groundOffset = 0;
    
    // Create initial falling petals
    for (let i = 0; i < 20; i++) {
        fallingPetals.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 5 + 3,
            speed: Math.random() * 1 + 0.5,
            sway: Math.random() * Math.PI * 2
        });
    }
    
    scoreElement.textContent = score;
}

// Draw dog character using Louie image
function drawDog() {
    ctx.save();
    
    if (louieImage.complete && louieImage.naturalWidth !== 0) {
        ctx.drawImage(louieImage, dog.x, dog.y, dog.width, dog.height);
    } else {
        // Fallback drawing if image not loaded
        ctx.fillStyle = '#D2B48C';
        ctx.beginPath();
        ctx.ellipse(dog.x + dog.width / 2, dog.y + dog.height / 2, dog.width / 2, dog.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF8DC';
        ctx.font = '20px Arial';
        ctx.fillText('Loading...', dog.x, dog.y - 10);
    }
    
    ctx.restore();
}

// Draw obstacles (dog-related emojis only)
function drawObstacle(obstacle) {
    ctx.save();
    ctx.font = '40px Arial';
    
    if (obstacle.type === 'tennisball') {
        ctx.fillText('🎾', obstacle.x, obstacle.y + 40);
    } else if (obstacle.type === 'bone') {
        ctx.fillText('🦴', obstacle.x, obstacle.y + 40);
    } else if (obstacle.type === 'frisbee') {
        ctx.fillText('🥏', obstacle.x, obstacle.y + 40);
    } else if (obstacle.type === 'dog') {
        ctx.fillText('🐕', obstacle.x, obstacle.y + 40);
    } else if (obstacle.type === 'paw') {
        ctx.fillText('🐾', obstacle.x, obstacle.y + 40);
    }
    
    ctx.restore();
}

// Draw background image (static)
function drawBackground() {
    if (backgroundImage.complete && backgroundImage.naturalWidth !== 0) {
        ctx.drawImage(backgroundImage, 0, 0, canvas.width, canvas.height);
    } else {
        // Fallback gradient if image not loaded
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#FFE4E1');
        gradient.addColorStop(0.5, '#FFC0CB');
        gradient.addColorStop(1, '#FFB7C5');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

// Draw falling petals overlay
function drawFallingPetals() {
    fallingPetals.forEach(petal => {
        ctx.fillStyle = 'rgba(255, 182, 193, 0.6)';
        ctx.beginPath();
        ctx.ellipse(petal.x, petal.y, petal.size, petal.size / 2, petal.sway, 0, Math.PI * 2);
        ctx.fill();
    });
}

// Draw scrolling ground
function drawGround() {
    // Stone path base
    ctx.fillStyle = '#D2B48C';
    ctx.fillRect(0, 360, canvas.width, 40);
    
    // Draw two copies for seamless scrolling
    // First copy
    ctx.fillStyle = '#C4A574';
    for (let i = 0; i < canvas.width + 40; i += 40) {
        const xPos = i - groundOffset;
        if (xPos > -40 && xPos < canvas.width + 40) {
            ctx.beginPath();
            ctx.arc(xPos + 20, 380, 15, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Second copy for seamless loop
    for (let i = 0; i < canvas.width + 40; i += 40) {
        const xPos = i + canvas.width - groundOffset;
        if (xPos > -40 && xPos < canvas.width + 40) {
            ctx.beginPath();
            ctx.arc(xPos + 20, 380, 15, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

// Spawn obstacle with random patterns
function spawnObstacle() {
    const type = obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)];
    
    // Randomize vertical position (can be on ground or slightly elevated)
    const yPos = Math.random() > 0.7 ? 280 : 320; // 30% chance to be elevated
    
    obstacles.push({
        x: canvas.width,
        y: yPos,
        width: 35,
        height: 35,
        type: type
    });
    
    // Randomize next spawn interval (120-250 frames)
    nextObstacleInterval = Math.floor(Math.random() * 130) + 120;
}

// Check collision
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// Game over
function gameOver() {
    gameRunning = false;
    cancelAnimationFrame(animationId);
    
    // Update high score
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('cozyDogHighScore', highScore);
        highScoreElement.textContent = highScore;
    }
    
    // Save to leaderboard
    saveToLeaderboard(score);
    
    // Draw game over screen
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Game Over!', canvas.width / 2, canvas.height / 2 - 30);
    
    ctx.font = '24px Arial';
    ctx.fillText(`Score: ${score}`, canvas.width / 2, canvas.height / 2 + 20);
    ctx.fillText('Press SPACE to play again', canvas.width / 2, canvas.height / 2 + 60);
}

// Main game loop
function gameLoop() {
    if (!gameRunning) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Update ground offset for scrolling
    groundOffset += gameSpeed;
    if (groundOffset >= canvas.width) {
        groundOffset = 0;
    }
    
    // Draw background elements
    drawBackground();
    drawGround();
    drawFallingPetals();
    
    // Update and draw dog
    dog.velocityY += dog.gravity;
    dog.y += dog.velocityY;
    
    // Continuous horizontal movement based on key state
    if (keysPressed['ArrowLeft']) {
        dog.x -= dog.moveSpeed;
    }
    if (keysPressed['ArrowRight']) {
        dog.x += dog.moveSpeed;
    }
    
    // Keep dog within canvas bounds
    if (dog.x < 0) dog.x = 0;
    if (dog.x + dog.width > canvas.width) dog.x = canvas.width - dog.width;
    
    if (dog.y >= dog.groundY) {
        dog.y = dog.groundY;
        dog.velocityY = 0;
        dog.isJumping = false;
    }
    
    drawDog();
    
    // Update and draw obstacles
    obstacleTimer++;
    if (obstacleTimer >= nextObstacleInterval) {
        spawnObstacle();
        obstacleTimer = 0;
    }
    
    obstacles.forEach((obstacle, index) => {
        obstacle.x -= gameSpeed;
        drawObstacle(obstacle);
        
        // Remove off-screen obstacles
        if (obstacle.x + obstacle.width < 0) {
            obstacles.splice(index, 1);
            score++;
            obstaclesPassed++;
            scoreElement.textContent = score;
            playDing();
            
            // Increase difficulty every 15-20 obstacles
            if (obstaclesPassed % 18 === 0) {
                gameSpeed += 0.3;
                // Gradually increase gravity for faster jumps
                dog.gravity = Math.min(0.6, dog.gravity + 0.05);
            }
        }
        
        // Check collision
        if (checkCollision(dog, obstacle)) {
            gameOver();
        }
    });
    
    // Update falling petals
    fallingPetals.forEach(petal => {
        petal.y += petal.speed;
        petal.x += Math.sin(petal.sway) * 0.5;
        petal.sway += 0.02;
        
        if (petal.y > canvas.height) {
            petal.y = -10;
            petal.x = Math.random() * canvas.width;
        }
    });
    
    animationId = requestAnimationFrame(gameLoop);
}

// Jump function
function jump() {
    if (!dog.isJumping && gameRunning) {
        dog.velocityY = dog.jumpPower;
        dog.isJumping = true;
    }
}

// Start game with name input
function startGameWithName() {
    const nameInput = document.getElementById('dogNameInput');
    const name = nameInput.value.trim();
    
    if (name) {
        dogName = name;
    }
    
    // Hide name screen and show game
    document.getElementById('nameScreen').style.display = 'none';
    document.getElementById('gameCanvas').style.display = 'block';
    document.querySelector('.instructions').style.display = 'block';
    
    startGame();
}

// Start game
function startGame() {
    if (gameRunning) return;
    
    // Resume audio context if suspended (browser requirement)
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    
    initGame();
    gameRunning = true;
    gameLoop();
}

// Event listeners
const keysPressed = {};

// Name input button listener
document.getElementById('startGameBtn').addEventListener('click', startGameWithName);

// Allow Enter key to submit name
document.getElementById('dogNameInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        startGameWithName();
    }
});

document.addEventListener('keydown', (e) => {
    keysPressed[e.code] = true;
    
    if (e.code === 'Space') {
        e.preventDefault();
        if (!gameRunning) {
            // Only allow space to start if name screen is hidden
            if (document.getElementById('nameScreen').style.display === 'none') {
                startGame();
            }
        } else {
            jump();
        }
    }
    
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    keysPressed[e.code] = false;
});

// Initialize
loadLeaderboard();
initGame();
drawBackground();
drawGround();
drawFallingPetals();
drawDog();

// Don't draw start screen initially - show name screen instead
