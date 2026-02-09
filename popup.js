function getToday() {
    return new Date().toISOString().split('T')[0];
}

function formatTime(seconds) {
    const hours = Math.floor(seconds/3600);
    const minutes = Math.floor((seconds%3600) / 60);
    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
}

async function loadData() {
    const today = getToday();
    const data = await chrome.storage.local.get(null);
    
    const isTracking = data.isTracking !== false;
    let totalSeconds = 0;
    const siteData = {};
    
    for (const [key, value] of Object.entries(data)) {
        if (key.includes(today) && typeof value === 'number') {
            const domain = key.replace(`:${today}`, '');
            if (domain && domain.length > 0) {
                siteData[domain] = value;
                totalSeconds += value;
            }
        }
    }
    
    const percentage = Math.min((totalSeconds / (24 * 3600)) * 100, 100);
    document.getElementById('progressFill').style.width = percentage + '%';
    document.getElementById('currentTime').textContent = formatTime(totalSeconds);
    document.getElementById('goalTime').textContent = '24h';
    
    const sitesList = document.getElementById('sitesList');
    const sortedSites = Object.entries(siteData)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);
    
    if (sortedSites.length === 0) {
        sitesList.innerHTML = '<p class="empty">No data yet</p>';
    } else {
        sitesList.innerHTML = sortedSites.map(([domain, seconds]) => {
            const percent = Math.round((seconds / totalSeconds) * 100) || 0;
            return `
                <div class="site-item">
                    <span class="site-name">${domain}</span>
                    <span class="site-time">${formatTime(seconds)} (${percent}%)</span>
                </div>
            `;
        }).join('');
    }
}

document.getElementById('pauseBtn').addEventListener('click', async () => {
    const data = await chrome.storage.local.get('isTracking');
    const newState = data.isTracking !== false ? false : true;
    await chrome.storage.local.set({ isTracking: newState });
    document.getElementById('pauseBtn').textContent = newState ? 'Pause' : 'Resume';
    loadData();
});

document.getElementById('resetBtn').addEventListener('click', async () => {
    if (confirm('Reset today\'s data?')) {
        const today = getToday();
        const data = await chrome.storage.local.get(null);
        
        for (const key of Object.keys(data)) {
            if (key.includes(today)) {
                await chrome.storage.local.remove(key);
            }
        }
        loadData();
    }
});

loadData();
setInterval(loadData, 2000);
