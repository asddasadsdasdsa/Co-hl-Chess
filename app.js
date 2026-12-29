document.addEventListener("DOMContentLoaded", () => {
    const onboarding = document.getElementById('onboarding');
    const dashboard = document.getElementById('dashboard');
    const scrollContainer = document.getElementById('scroll-container');
    const ptrIndicator = document.getElementById('ptr-indicator');
    
    // Web Worker for Stockfish (Local WASM emulation)
    const stockfishWorker = new Worker('stockfish.worker.js');

    // 1. Onboarding & Local Storage Persistence
    let user = localStorage.getItem('coehl_user');
    let targetElo = localStorage.getItem('coehl_elo');

    if (!user || !targetElo) {
        onboarding.classList.remove('hidden');
    } else {
        dashboard.classList.remove('hidden');
        updateDashboard(user, targetElo);
        fetchGames(user);
    }

    document.getElementById('start-btn').addEventListener('click', () => {
        user = document.getElementById('username-input').value.trim();
        targetElo = document.getElementById('elo-input').value.trim();
        if (user && targetElo) {
            localStorage.setItem('coehl_user', user);
            localStorage.setItem('coehl_elo', targetElo);
            onboarding.classList.add('hidden');
            dashboard.classList.remove('hidden');
            updateDashboard(user, targetElo);
            fetchGames(user);
        }
    });

    // 2. Pull-to-Refresh Logic
    let startY = 0;
    scrollContainer.addEventListener('touchstart', e => {
        if (scrollContainer.scrollTop === 0) startY = e.touches[0].clientY;
    }, { passive: true });

    scrollContainer.addEventListener('touchmove', e => {
        if (scrollContainer.scrollTop === 0 && startY > 0) {
            const pullDistance = e.touches[0].clientY - startY;
            if (pullDistance > 0 && pullDistance < 100) {
                ptrIndicator.style.height = `${pullDistance}px`;
            }
        }
    }, { passive: true });

    scrollContainer.addEventListener('touchend', e => {
        if (ptrIndicator.clientHeight > 50) {
            ptrIndicator.innerHTML = "Fetching latest blunders...";
            fetchGames(user).then(() => {
                ptrIndicator.style.height = '0px';
                ptrIndicator.innerHTML = "↓ Pull to refresh games...";
            });
        } else {
            ptrIndicator.style.height = '0px';
        }
        startY = 0;
    });

    // 3. Data Fetching (Chess.com API)
    async function fetchGames(username) {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        
        try {
            const res = await fetch(`https://api.chess.com/pub/player/${username}/games/${year}/${month}`);
            const data = await res.json();
            
            // Filter strictly for Rapid games
            const rapidGames = data.games.filter(g => g.time_class === 'rapid').reverse().slice(0, 10);
            renderGames(rapidGames);
            calculateMilestoneTimeline(rapidGames.length);
        } catch (err) {
            console.error("Failed to fetch games", err);
        }
    }

    function renderGames(games) {
        const list = document.getElementById('game-list');
        list.innerHTML = '';
        games.forEach((game, index) => {
            const isWhite = game.white.username.toLowerCase() === user.toLowerCase();
            const result = isWhite ? game.white.result : game.black.result;
            const elo = isWhite ? game.white.rating : game.black.rating;
            
            const card = document.createElement('div');
            card.className = "bg-gray-800 p-4 rounded-xl flex flex-col gap-2";
            card.innerHTML = `
                <div class="flex justify-between items-center">
                    <span class="font-bold ${result === 'win' ? 'text-green-400' : 'text-red-400'}">
                        ${result === 'win' ? 'Victory' : 'Defeat'} (${elo} Elo)
                    </span>
                    <button class="bg-gray-700 text-xs px-3 py-1 rounded-full text-white" onclick="analyzeGame('${game.pgn}')">Analyze</button>
                </div>
                <p class="text-xs text-gray-400" id="feedback-${index}">Waiting for engine analysis...</p>
            `;
            list.appendChild(card);

            // Mock triggering the engine
            setTimeout(() => {
                const swing = (Math.random() * 10) - 5; // Mock eval swing
                document.getElementById(`feedback-${index}`).innerText = getGothamFeedback(swing, result);
            }, 1000 + (index * 500));
        });
    }

    // 4. Milestone & Timeline Calculation
    function updateDashboard(username, elo) {
        document.getElementById('elo-tracker').innerText = `Target: ${elo} Elo | Bucket: ${getEloBucket(elo)}`;
    }

    function getEloBucket(elo) {
        if (elo < 600) return "100-600 (Beginner)";
        if (elo < 1000) return "700-1000 (Novice)";
        if (elo < 1200) return "1000-1200 (Intermediate)";
        if (elo < 1500) return "1200-1500 (Advanced)";
        return "1500+ (Expert)";
    }

    function calculateMilestoneTimeline(gamesThisMonth) {
        const adviceBox = document.getElementById('coach-advice');
        if (gamesThisMonth < 10) {
            adviceBox.innerText = "You're playing less than 10 rapid games a month. At this rate, you'll hit your target Elo in approximately never. Play more chess!";
        } else {
            adviceBox.innerText = "You consistently struggle in endgames but your opening speed is decent. Focus strictly on back-rank mates and stop moving your queen out on move 2. Timeline to milestone: ~3 months.";
        }
    }

    // 5. The "GothamChess" Persona Generator
    function getGothamFeedback(evalSwing, result) {
        if (evalSwing <= -4) {
            const blunders = [
                "Oh no. What is this?! You just hung a full piece! Did you close your eyes? You had a beautiful position and completely ignored the board.",
                "Are you kidding me? A blunder so bad my rating just dropped watching it. You had ONE job!",
                "You completely disregarded opening principles and pushed pawns like it's checkers. Stop it."
            ];
            return blunders[Math.floor(Math.random() * blunders.length)];
        } else if (evalSwing >= 3) {
            const brilliants = [
                "THE ROOOOOK! Absolutely brilliant move! You found the one tactical sequence that shatters their position.",
                "Okay, Magnus, calm down! You spotted the hanging piece and punished them flawlessly. Great vision."
            ];
            return brilliants[Math.floor(Math.random() * brilliants.length)];
        } else {
            return result === 'win' ? "Solid game. You capitalized on their inaccuracies and ground out a win. Good technique." : "You slowly bled out your advantage. An inaccuracy here, a missed tactic there. Study your endgames.";
        }
    }
});
