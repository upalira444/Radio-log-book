// Local Storage Key
const STORAGE_KEY = 'ham_radio_logs';

// DOM Elements
const logForm = document.getElementById('logForm');
const logTableBody = document.getElementById('logTableBody');
const totalContactsEl = document.getElementById('totalContacts');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const dateInput = document.getElementById('date');
const timeInput = document.getElementById('time');
const localClockEl = document.getElementById('localClock');
const utcClockEl = document.getElementById('utcClock');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const firebaseConfigInput = document.getElementById('firebaseConfigInput');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const closeModalBtn = document.getElementById('closeModalBtn');
const syncIndicator = document.getElementById('syncIndicator');

// Initial State
let logs = [];
let isTimeEdited = false;

// Initialize App
function init() {
    // Load logs from local storage
    const storedLogs = localStorage.getItem(STORAGE_KEY);
    if (storedLogs) {
        logs = JSON.parse(storedLogs);
    }
    
    // Set current date and time on load
    setAutoTime();
    
    // Auto-update time every second unless user edits it
    setInterval(() => {
        if (!isTimeEdited) {
            setAutoTime();
        }
        updateVisualClocks();
    }, 1000);

    // Stop auto-update if user manually edits
    dateInput.addEventListener('input', () => isTimeEdited = true);
    timeInput.addEventListener('input', () => isTimeEdited = true);
    
    // Detect clear button to resume auto-time
    document.getElementById('resetBtn').addEventListener('click', () => {
        isTimeEdited = false;
        setTimeout(setAutoTime, 10);
    });

    // Render logs
    renderLogs();
    
    // Event Listeners
    logForm.addEventListener('submit', handleAddLog);
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    // Modal Listeners
    settingsBtn.addEventListener('click', () => settingsModal.classList.add('active'));
    closeModalBtn.addEventListener('click', () => settingsModal.classList.remove('active'));
    saveSettingsBtn.addEventListener('click', handleSaveFirebaseSettings);

    // Initialize Firebase if config exists
    initFirebase();
}

// Set Current Auto Time
function setAutoTime() {
    const now = new Date();
    
    // Format YYYY-MM-DD local time
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    dateInput.value = `${year}-${month}-${day}`;
    
    // Format HH:MM local time
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    timeInput.value = `${hours}:${minutes}`;
}

// Update the Header Clock Display
function updateVisualClocks() {
    const now = new Date();
    
    // Format: HH:MM:SS
    const pad = (n) => String(n).padStart(2, '0');
    
    // Local Time
    const localStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    localClockEl.textContent = localStr;
    
    // UTC Time
    const utcStr = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;
    utcClockEl.textContent = utcStr;
}

// Handle Form Submission
function handleAddLog(e) {
    e.preventDefault();
    
    // Get form values
    const newLog = {
        id: Date.now().toString(),
        callsign: document.getElementById('callsign').value.toUpperCase(),
        date: document.getElementById('date').value,
        time: document.getElementById('time').value,
        band: document.getElementById('band').value,
        frequency: document.getElementById('frequency').value || '-',
        mode: document.getElementById('mode').value,
        rstSent: document.getElementById('rstSent').value,
        rstRcvd: document.getElementById('rstRcvd').value,
        name: document.getElementById('name').value,
        grid: document.getElementById('grid').value.toUpperCase(),
        remarks: document.getElementById('remarks').value
    };
    
    // Add to logs array (add to beginning for newest first)
    logs.unshift(newLog);
    
    // Save to local storage
    saveLogs();
    
    // Sync to Firebase if enabled
    syncToFirebase(newLog);
    
    // Update UI
    renderLogs();
    
    // Reset form but keep recent config
    const callsignInput = document.getElementById('callsign');
    callsignInput.value = '';
    document.getElementById('name').value = '';
    document.getElementById('grid').value = '';
    document.getElementById('remarks').value = '';
    
    // Resume auto-update time
    isTimeEdited = false;
    setAutoTime();
    
    // Focus back to callsign
    callsignInput.focus();
}

// Render Logs to Table
function renderLogs() {
    // Clear table body
    logTableBody.innerHTML = '';
    
    // Update stats
    totalContactsEl.textContent = `${logs.length} Contact${logs.length !== 1 ? 's' : ''}`;
    
    if (logs.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td colspan="9" style="text-align: center; color: var(--text-secondary); padding: 3rem;">
                No contacts logged yet. Start transmitting!
            </td>
        `;
        logTableBody.appendChild(tr);
        return;
    }
    
    // Render each log
    logs.forEach(log => {
        const tr = document.createElement('tr');
        
        tr.innerHTML = `
            <td>
                <div style="font-weight: 500">${log.date}</div>
                <div style="font-size: 0.8rem; color: var(--text-secondary)">${log.time}</div>
            </td>
            <td><span class="callsign-badge">${log.callsign}</span></td>
            <td>
                <div>${log.frequency} MHz</div>
                <div style="font-size: 0.8rem; color: var(--text-secondary)">${log.band}</div>
            </td>
            <td><span class="mode-badge">${log.mode}</span></td>
            <td>${log.rstSent}</td>
            <td>${log.rstRcvd}</td>
            <td>
                <div>${log.name || '-'}</div>
                <div style="font-size: 0.8rem; color: var(--text-secondary)">${log.grid || 'No Grid'}</div>
            </td>
            <td style="max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${log.remarks}">
                ${log.remarks || '-'}
            </td>
            <td>
                <button class="btn-icon" onclick="deleteLog('${log.id}')" title="Delete">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                </button>
            </td>
        `;
        
        logTableBody.appendChild(tr);
    });
}

// Delete Log
window.deleteLog = function(id) {
    if (confirm('Are you sure you want to delete this log entry?')) {
        logs = logs.filter(log => log.id !== id);
        saveLogs();
        renderLogs();
        
        // Delete from Firebase if enabled
        if (firebaseInitialized && db) {
            db.ref('logs/' + id).remove();
        }
    }
};

// Save Logs to Local Storage
// Save Logs to Local Storage
function saveLogs() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
}

// Export to CSV
function exportToCSV() {
    if (logs.length === 0) {
        alert('No data to export!');
        return;
    }
    
    // Define CSV header
    const headers = ['Date', 'Time', 'Callsign', 'Band', 'Frequency(MHz)', 'Mode', 'RST Sent', 'RST Rcvd', 'Name', 'Grid Square', 'Remarks'];
    
    // Map logs to CSV rows
    const rows = logs.map(log => [
        log.date,
        log.time,
        log.callsign,
        log.band,
        log.frequency,
        log.mode,
        log.rstSent,
        log.rstRcvd,
        log.name ? `"${log.name.replace(/"/g, '""')}"` : '', // Escape quotes
        log.grid,
        log.remarks ? `"${log.remarks.replace(/"/g, '""')}"` : '' // Escape quotes
    ]);
    
    // Combine header and rows
    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.join(','))
    ].join('\n');
    
    // Create Blob and download link
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    link.setAttribute('href', url);
    link.setAttribute('download', `ham_log_${timestamp}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// --- Firebase Integration ---
let db = null;
let firebaseInitialized = false;

function initFirebase() {
    const savedConfig = localStorage.getItem('firebase_config');
    if (savedConfig) {
        firebaseConfigInput.value = savedConfig;
        try {
            const config = JSON.parse(savedConfig);
            if (!firebase.apps.length) {
                firebase.initializeApp(config);
            }
            db = firebase.database();
            firebaseInitialized = true;
            
            // Sync status UI
            syncIndicator.className = 'sync-status active';
            syncIndicator.title = 'Cloud Sync On';
            
            // Listen for changes
            db.ref('logs').on('value', (snapshot) => {
                const data = snapshot.val();
                if (data) {
                    // Convert object values back to array
                    const fbLogs = Object.values(data);
                    // Merge with local logs - taking newest by ID
                    const merged = [...fbLogs];
                    logs.forEach(localLog => {
                        if (!merged.find(l => l.id === localLog.id)) {
                            merged.push(localLog);
                        }
                    });
                    // Sort by time or ID descending
                    logs = merged.sort((a, b) => b.id - a.id);
                    renderLogs();
                    saveLogs();
                }
            });
        } catch (err) {
            console.error('Firebase Error:', err);
            syncIndicator.className = 'sync-status error';
            syncIndicator.title = 'Sync Error: ' + err.message;
        }
    }
}

function handleSaveFirebaseSettings() {
    const configStr = firebaseConfigInput.value.trim();
    if (!configStr) {
        localStorage.removeItem('firebase_config');
        alert('Firebase settings cleared.');
        location.reload();
        return;
    }

    try {
        JSON.parse(configStr); // Validate JSON
        localStorage.setItem('firebase_config', configStr);
        alert('Settings saved. Reloading...');
        location.reload();
    } catch (err) {
        alert('Invalid JSON! Please check your Firebase config.');
    }
}

function syncToFirebase(log) {
    if (firebaseInitialized && db) {
        db.ref('logs/' + log.id).set(log);
    }
}

// Run init on load
document.addEventListener('DOMContentLoaded', init);
