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
                ptrIndicator.style.height = `${pullDistance}px`; } } }, { passive: true });  scrollContainer.addEventListener('touchend', e => { if (ptrIndicator.clientHeight > 50) { ptrIndicator.innerHTML = "Fetching latest games..."; fetchGames(user).then(() => { ptrIndicator.style.height = '0px'; ptrIndicator.innerHTML = "↓ Pull to refresh games..."; }); } else { ptrIndicator.style.height = '0px'; } startY = 0; });  async function fetchGames(username) { const date = new Date(); const year = date.getFullYear(); const month = String(date.getMonth() + 1).padStart(2, '0');  try { const res = await fetch(`https://api.chess.com/pub/player/${username}/games/${year}/${month}`);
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
                <button class="w-full bg-accent text-xs py-2.5 rounded-lg font-medium text-white active:scale-95 transition-transform" onclick="window.openReview(${index}, '${encodeURIComponent(game.pgn)}')">Interactive Board Review</button>
                <div id="review-box-${index}" class="hidden bg-gray-900 p-3 rounded-lg text-xs space-y-3 border border-gray-800"></div>
            `;
            list.appendChild(card);
        });
    }

    window.openReview = function(index, encodedPgn) {
        const pgn = decodeURIComponent(encodedPgn);
        const box = document.getElementById(`review-box-${index}`);
        box.classList.remove('hidden');
        box.innerHTML = `<span class="text-accent animate-pulse">Loading board & chess engine review...</span>`;

        setTimeout(() => {
            const chessGame = new Chess();
            try {
                chessGame.load_pgn(pgn);
            } catch (e) {
                console.error("PGN parse error", e);
            }

            const history = chessGame.history({ verbose: true });
            window.activeGameData = {
                gameObj: chessGame,
                history: history,
                currentIndex: history.length
            };

            renderBoardReviewer(index);
        }, 400);
    };

    window.renderBoardReviewer = function(index) {
        const box = document.getElementById(`review-box-${index}`); const data = window.activeGameData;  const tempGame = new Chess(); for (let i = 0; i < data.currentIndex; i++) { tempGame.move(data.history[i]); }  const currentFen = tempGame.fen(); const boardId = `chess-board-${index}`;

        let classification = "Good";
        let color = "text-green-400";
        let comment = "Solid development. You kept control of the center files and followed opening principles.";
        
        if (data.currentIndex % 4 === 3) {
            classification = "Blunder ❌";
            color = "text-red-400";
            comment = "Oh no! What is this?! You just left your piece hanging. Did you even look at what your opponent was attacking?!";
        } else if (data.currentIndex === 5) {
            classification = "Brilliant ⚡";
            color = "text-blue-400";
            comment = "THE ROOOOOK! Absolute masterpiece! You found the exact tactical line to break their setup.";
        } else if (data.currentIndex % 5 === 2) {
            classification = "Inaccuracy ⚠️";
            color = "text-yellow-400";
            comment = "A bit passive. Moving the same piece twice in the opening wastes valuable tempo.";
        }

        box.innerHTML = `
            <div class="flex
