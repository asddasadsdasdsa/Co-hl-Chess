// Import a pure JavaScript/WASM port of Stockfish
importScripts("https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.0/stockfish.js");

const engine = STOCKFISH();

engine.onmessage = function(event) {
    const line = event;
    // Parse engine output for evaluations (centipawns/mate)
    if (line && line.includes("info depth")) {
        const match = line.match(/score cp (-?\d+)|score mate (-?\d+)/);
        if (match) {
            postMessage({ type: 'eval', data: line });
        }
    }
};

onmessage = function(event) {
    const msg = event.data;
    if (msg.type === 'init') {
        engine.postMessage("uci");
        engine.postMessage("setoption name MultiPV value 1");
    }
    if (msg.type === 'analyze') {
        engine.postMessage(`position fen ${msg.fen}`);
        engine.postMessage(`go depth 12`); // Moderate depth to save phone battery
    }
};
