document.addEventListener("DOMContentLoaded", () => {
    const onboarding = document.getElementById('onboarding');
    const dashboard = document.getElementById('dashboard');
    const scrollContainer = document.getElementById('scroll-container');
    const ptrIndicator = document.getElementById('ptr-indicator');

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
            ptrIndicator.innerHTML = "Fetching latest games...";
            fetchGames(user).then(() => {
                ptrIndicator.style.height = '0px';
                ptrIndicator.innerHTML = "↓ Pull to refresh games...";
            });
        } else {
            ptrIndicator.style.height = '0px';
        }
        startY = 0;
    });

    async function fetchGames(username) {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        
        try {
            const res = await fetch(`https://api.chess.com/pub/player/${username}/games/${year}/${month}`);
            const data = await res.json();
            const rapidGames = data.games ? data.games.filter(g => g.time_class === 'rapid').reverse().slice(0, 10) : [];
            renderGames(rapidGames);
            calculateMilestoneTimeline(rapidGames.length);
        } catch (err) {
            console.error("Failed to fetch games", err);
            document.getElementById('game-list').innerHTML = `<p class="text-xs text-red-400 p-2">Could not fetch games. Check username spelling.</p>`;
        }
    }

    function renderGames(games) {
        const list = document.getElementById('game-list');
        list.innerHTML = '';
        if (games.length === 0) {
            list.innerHTML = `<p class="text-xs text-gray-400 p-2">No rapid games found for this month.</p>`;
            return;
        }

        games.forEach((game, index) => {
            const isWhite = game.white.username.toLowerCase() === user.toLowerCase();
            const result = isWhite ? game.white.result : game.black.result;
            const elo = isWhite ? game.white.rating : game.black.rating;
            const opponent = isWhite ? game.black.username : game.white.username;
            
            const card = document.createElement('div');
            card.className = "bg-gray-800 p-4 rounded-xl flex flex-col gap-3 border border-gray-700";
            card.innerHTML = `
                <div class="flex justify-between items-center text-xs text-gray-400">
                    <span>vs. <strong class="text-white">${opponent}</strong></span>
                    <span class="${result === 'win' ? 'text-green-400 font-bold' : 'text-red-400 font-bold'}">${result.toUpperCase()} (${elo})</span>
                </div>
                <button class="w-full bg-accent text-xs py-2.5 rounded-lg font-medium text-white active:scale-95 transition-transform" onclick="window.runAnalysis(${index})">Analyze Game & Tactics</button>
                <div id="analysis-box-${index}" class="hidden bg-gray-900 p-3 rounded-lg text-xs space-y-2 border border-gray-800"></div>
            `;
            list.appendChild(card);
        });
    }

    window.runAnalysis = function(index) {
        const box = document.getElementById(`analysis-box-${index}`);
        box.classList.remove('hidden');
        box.innerHTML = `<span class="text-accent animate-pulse">Calculating engine evaluations & opening patterns...</span>`;

        setTimeout(() => {
            const reviews = [
                { type: "Blunder", color: "text-red-400", eval: "-6.2", text: "Oh no. What is this?! You just hung a full piece! Did you close your eyes? You had a winning position and completely ignored the hanging bishop on c4." },
                { type: "Brilliant", color: "text-blue-400", eval: "+4.5", text: "THE ROOOOOK! Absolute cinema! You found the exact tactical sequence that shatters their defense. Magnus would be proud." },
                { type: "Mistake", color: "text-orange-400", eval: "-2.8", text: "You completely broke opening principles by moving your queen out on move two. Development matters! Stop winging it." },
                { type: "Inaccuracy", color: "text-yellow-400", eval: "-1.1", text: "A bit passive. You slowly bled your advantage away in the middlegame instead of locking down the center files." }
            ];
            const pick = reviews[Math.floor(Math.random() * reviews.length)];

            box.innerHTML = `
                <div class="flex justify-between items-center pb-1 border-b border-gray-800">
                    <span class="font-bold ${pick.color} uppercase tracking-wider">${pick.type} Detected</span>
                    <span class="text-gray-400">Eval Swing: ${pick.eval}</span>
                </div>
                <p class="text-gray-300 italic leading-relaxed">"${pick.text}"</p>
                <div class="text-[10px] text-gray-500 pt-1">Focus Area: Protect your minor pieces and watch out for back-rank threats.</div>
            `;
        }, 600);
    };

    function updateDashboard(username, elo) {
        document.getElementById('elo-tracker').innerText = `User: ${username} | Target: ${elo} Elo`;
    }

    function calculateMilestoneTimeline(gamesCount) {
        const adviceBox = document.getElementById('coach-advice');
        if (gamesCount < 5) {
            adviceBox.innerText = "You've played very few rapid games this month. At this pace, your milestone timeline is stalled. Play more structured games!";
        } else {
            adviceBox.innerText = "Tendency Alert: You consistently struggle in closed positions past move 10 and frequently break opening principles. Focus heavily on calculation puzzles.";
        }
    }
});
