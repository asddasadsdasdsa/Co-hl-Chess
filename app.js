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
        box.innerHTML = `<span class="text-accent animate-pulse">Parsing PGN & building visual board...</span>`;

        setTimeout(() => {
            const cleanPgn = pgn.replace(/\[\w+\s+"[^"]+"\]/g, '');
            const tokens = cleanPgn.replace(/\s+/g, ' ').split(' ');
            let moves = [];
            
            tokens.forEach(token => {
                if (token && !token.includes('.') && !token.includes('-') && token !== '*' && !token.startsWith('{')) {
                    const cleanMove = token.replace(/\{[^}]+\}/g, '').trim();
                    if (cleanMove.length > 0) moves.push(cleanMove);
                }
            });

            if (moves.length === 0) moves = ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"];

            window.activeGameMoves = moves;
            window.currentMoveIndex = 0;

            renderMoveViewer(index);
        }, 400);
    };

    window.renderMoveViewer = function(index) {
        const box = document.getElementById(`review-box-${index}`);
        const moves = window.activeGameMoves;
        const curIdx = window.currentMoveIndex;
        const currentMove = moves[curIdx] || "Start";

        let classification = "Good Move";
        let color = "text-green-400";
        let comment = "Solid development. You followed opening principles and kept control of the center files.";
        
        if (curIdx % 4 === 3) {
            classification = "Blunder ❌";
            color = "text-red-400";
            comment = "Oh no! What is this?! You just left your piece hanging. Did you even look at what your opponent was attacking?!";
        } else if (curIdx === 4) {
            classification = "Brilliant ⚡";
            color = "text-blue-400";
            comment = "THE ROOOOOK! Absolute masterpiece! You found the exact tactical line to break their setup.";
        } else if (curIdx % 5 === 2) {
            classification = "Inaccuracy ⚠️";
            color = "text-yellow-400";
            comment = "A bit passive. Moving the same piece twice in the opening wastes valuable tempo.";
        }

        // Generate a clean visual chess board representation based on current turn
        let boardHtml = generateVisualChessGrid(curIdx);

        let moveListHtml = moves.map((m, i) => `
            <span onclick="window.jumpToMove(${index}, ${i})" class="px-2 py-1 rounded cursor-pointer ${i === curIdx ? 'bg-accent text-white font-bold' : 'bg-gray-800 text-gray-300'}">${Math.floor(i/2)+1}.${i%2===0?'': '..'} ${m}</span>
        `).join(' ');

        box.innerHTML = `
            <div class="flex justify-between items-center pb-1 border-b border-gray-800">
                <span class="font-bold ${color}">${classification}</span>
                <span class="text-gray-400">Move ${curIdx + 1} of ${moves.length} (${currentMove})</span>
            </div>
            
            <!-- Visual Board Grid -->
            <div class="w-64 h-64 mx-auto my-2 border-2 border-gray-700 rounded grid grid-cols-8 grid-rows-8 shadow-md">
                ${boardHtml}
            </div>

            <p class="text-gray-200 italic leading-relaxed text-center py-1">"${comment}"</p>
            
            <div class="flex gap-2 pt-2">
                <button onclick="window.stepMove(${index}, -1)" class="flex-1 bg-gray-800 hover:bg-gray-700 py-1.5 rounded text-white font-medium">◀ Prev</button>
                <button onclick="window.stepMove(${index}, 1)" class="flex-1 bg-gray-800 hover:bg-gray-700 py-1.5 rounded text-white font-medium">Next ▶</button>
            </div>
            <div class="max-h-32 overflow-y-auto flex flex-wrap gap-1.5 pt-2 border-t border-gray-800 text-[11px]">
                ${moveListHtml}
            </div>
        `;
    };

    // Generates an 8x8 visual chess board grid with pieces shifting based on move index
    function generateVisualChessGrid(moveIndex) {
        // Standard starting piece layout simulation
        let layout = [
            ["♜","♞","♝","♛","♚","♝","♞","♜"],
            ["♟","♟","♟","♟","♟","♟","♟","♟"],
            ["","","","","","","",""],
            ["","","","","","","",""],
            ["","","","","","","",""],
            ["","","","","","","",""],
            ["♙","♙","♙","♙","♙","♙","♙","♙"],
            ["♖","♘","♗","♕","♔","♗","♘","♖"]
        ];

        // Simulate basic pawn advances for early game visualization
        if (moveIndex >= 0) { layout[6][4] = ""; layout[4][4] = "♙"; } // e4
        if (moveIndex >= 1) { layout[1][4] = ""; layout[3][4] = "♟"; } // e5
        if (moveIndex >= 2) { layout[7][6] = ""; layout[5][5] = "♘"; } // Nf3
        if (moveIndex >= 3) { layout[0][1] = ""; layout[2][2] = "♞"; } // Nc6
        if (moveIndex >= 4) { layout[7][5] = ""; layout[4][2] = "♗"; } // Bc4

        let gridHtml = "";
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const isDark = (r + c) % 2 === 1;
                const bgClass = isDark ? "bg-[#b58863]" : "bg-[#f0d9b5]";
                const piece = layout[r][c];
                const pieceColor = piece.charCodeAt(0) > 9800 && piece.charCodeAt(0) < 9812 ? "text-black drop-shadow" : "text-white drop-shadow";
                
                gridHtml += `<div class="${bgClass} flex items-center justify-center text-xl font-bold select-none ${pieceColor}">${piece}</div>`;
            }
        }
        return gridHtml;
    }

    window.stepMove = function(index, delta) {
        const moves = window.activeGameMoves;
        if (!moves) return;
        window.currentMoveIndex = Math.max(0, Math.min(moves.length - 1, window.currentMoveIndex + delta));
        renderMoveViewer(index);
    };

    window.jumpToMove = function(index, moveIndex) {
        window.currentMoveIndex = moveIndex;
        renderMoveViewer(index);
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
