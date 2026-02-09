function getTodaysDate() {
    return new Date().toISOString().split('T')[0];
}

function getDomain(url) {
    try {
        return new URL(url).hostname || 'unknown';
    } catch {
        return 'unknown';
    }
}

async function initializeTracking() {
    const data = await chrome.storage.local.get(['currentSession', 'isTracking']);
    if (!data.currentSession) {
        await chrome.storage.local.set({
            currentSession: null,
            isTracking: true
        });
    }
}

async function recordTime(domain, seconds) {
    if (!domain || domain === 'unknown' || seconds <= 0) return;
    const today = getTodaysDate();
    const key = `${domain}:${today}`;
    const data = await chrome.storage.local.get(key);
    const current = data[key] || 0;
    
    await chrome.storage.local.set({
        [key]: current + seconds
    });
}

async function startSession(domain) {
    const data = await chrome.storage.local.get('isTracking');
    
    if (data.isTracking !== false) {
        await chrome.storage.local.set({
            currentSession: {
                domain: domain,
                startTime: Date.now(),
                lastIdleCheck: Date.now()
            }
        });
    }
}

async function stopSession() {
    const data = await chrome.storage.local.get('currentSession');
    
    if (data.currentSession) {
        const session = data.currentSession;
        const elapsedSeconds = Math.floor((Date.now() -session.startTime) / 1000);
        await recordTime(session.domain, elapsedSeconds);
        await chrome.storage.local.set({ currentSession: null });
    }
}

chrome.tabs.onActivated.addListener(async (activeInfo) => {
    try {
        await stopSession();
        
        const tab = await chrome.tabs.get(activeInfo.tabId);
        
        if (tab.url && !tab.url.startsWith('chrome://')) {
            const domain = getDomain(tab.url);
            await startSession(domain);
        }
    } catch (error) {
        console.log('Tab activation error:', error);
    }
});

chrome.idle.onStateChanged.addListener(async (state) => {
    if (state === 'idle' || state === 'locked') {
        await chrome.storage.local.set({ isTracking: false });
    } else if (state === 'active') {
        await chrome.storage.local.set({ isTracking: true });
    }
});

chrome.runtime.onInstalled.addListener(() => {
    initializeTracking();
});

initializeTracking();
setInterval(async () => {
    const data = await chrome.storage.local.get(['currentSession', 'isTracking']);
    
    if (data.isTracking !== false && data.currentSession) {
        const session = data.currentSession;
        const elapsedSeconds = Math.floor((Date.now() - session.startTime) / 1000);
        
        const lastCheck = data.currentSession.lastIdleCheck || session.startTime;
        const timeSinceLastCheck = Math.floor((Date.now() - lastCheck) / 1000);
        
        if (timeSinceLastCheck >= 30) {
            await recordTime(session.domain, timeSinceLastCheck);
            await chrome.storage.local.set({
                currentSession: {
                    ...session,
                    lastIdleCheck: Date.now()
                }
            });
        }
    }
}, 30000);
