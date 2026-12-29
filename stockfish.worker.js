self.onmessage = function(e) {
    const data = e.data;
    if (data.type === 'init' || data.type === 'analyze') {
        postMessage({ type: 'eval', status: 'ready' });
    }
};
