/* ============================================
   TRANSIT BUDDY — Main Application Logic
   Firebase Auth + Firestore Integration
   ============================================ */

(function () {
    'use strict';

    // ============================================
    // FIREBASE CONFIG
    // ============================================
    const firebaseConfig = {
        apiKey: "AIzaSyB8KSJIU5q3yatmkoHz_REp-wKMeYdu3cE",
        authDomain: "transit-buddy-356f1.firebaseapp.com",
        projectId: "transit-buddy-356f1",
        storageBucket: "transit-buddy-356f1.firebasestorage.app",
        messagingSenderId: "678924612198",
        appId: "1:678924612198:web:3c48380a72b9bb328cf3a7",
        measurementId: "G-TXXZ0LSDPW"
    };

    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.firestore();

    // ============================================
    // CONFIG
    // ============================================
    const CONFIG = {
        PUNE_CENTER: [18.5596, 73.7900],
        DEFAULT_ZOOM: 12,
        ORS_BASE: 'https://api.openrouteservice.org',
        ORS_API_KEY: '5b3ce3597851110001cf6248',
        NOMINATIM_BASE: 'https://nominatim.openstreetmap.org',
        DANGER_ZONE_BUFFER_KM: 0.3,
        NOTIFICATION_RADIUS_KM: 5,
        STORAGE_KEYS: {
            PERSONAL_CONTACTS: 'tb_personal_contacts',
            RIDE_CONTACT: 'tb_ride_contact',
            THEME: 'tb_theme',
            VOTED_REPORTS: 'tb_voted_reports'
        },
        PUNE_BOUNDS: [[18.35, 73.55], [18.85, 74.05]]
    };

    // Incident categories with icons and auto-priority
    const CATEGORIES = {
        'accident': { icon: '🚗', label: 'Accident', priority: 'HIGH' },
        'harassment': { icon: '🚨', label: 'Harassment', priority: 'HIGH' },
        'fire': { icon: '🔥', label: 'Fire', priority: 'HIGH' },
        'stalking': { icon: '👁️', label: 'Stalking', priority: 'HIGH' },
        'suspicious-activity': { icon: '🕵️', label: 'Suspicious Activity', priority: 'MEDIUM' },
        'theft': { icon: '💰', label: 'Theft / Robbery', priority: 'MEDIUM' },
        'poorly-lit': { icon: '🌑', label: 'Poorly Lit Area', priority: 'LOW' },
        'infrastructure': { icon: '🚧', label: 'Infrastructure Issue', priority: 'LOW' },
        'isolated': { icon: '🏚️', label: 'Isolated Area', priority: 'LOW' },
        'stray-animals': { icon: '🐕', label: 'Stray Animals', priority: 'LOW' },
        'construction': { icon: '🏗️', label: 'Construction Zone', priority: 'LOW' },
        'other': { icon: '📋', label: 'Other', priority: 'LOW' }
    };

    const PRIORITY_COLORS = { HIGH: '#ef4444', MEDIUM: '#f59e0b', LOW: '#22c55e' };
    const STATUS_COLORS = { 'Submitted': '#3b82f6', 'In Progress': '#f59e0b', 'Resolved': '#22c55e' };

    // Mock ward boundaries for Pune (polygons as [lat,lng] arrays)
    const PUNE_WARDS = [
        { id: 'W01', name: 'Shivajinagar', authority: 'Cllr. Anil Deshmukh', center: [18.5308, 73.8475], polygon: [[18.52,73.83],[18.54,73.83],[18.54,73.86],[18.52,73.86]] },
        { id: 'W02', name: 'Kothrud', authority: 'Cllr. Priya Patil', center: [18.5074, 73.8077], polygon: [[18.49,73.79],[18.52,73.79],[18.52,73.82],[18.49,73.82]] },
        { id: 'W03', name: 'Deccan', authority: 'Cllr. Rajesh Sharma', center: [18.5196, 73.8400], polygon: [[18.51,73.83],[18.53,73.83],[18.53,73.86],[18.51,73.86]] },
        { id: 'W04', name: 'Hadapsar', authority: 'Cllr. Meena Jadhav', center: [18.5089, 73.9260], polygon: [[18.49,73.91],[18.53,73.91],[18.53,73.94],[18.49,73.94]] },
        { id: 'W05', name: 'Kondhwa', authority: 'Cllr. Suresh More', center: [18.4720, 73.8930], polygon: [[18.45,73.87],[18.49,73.87],[18.49,73.91],[18.45,73.91]] },
        { id: 'W06', name: 'Aundh-Baner', authority: 'Cllr. Sneha Kulkarni', center: [18.5590, 73.8070], polygon: [[18.55,73.79],[18.58,73.79],[18.58,73.82],[18.55,73.82]] },
        { id: 'W07', name: 'Hinjewadi', authority: 'Cllr. Vikram Gaikwad', center: [18.5946, 73.7185], polygon: [[18.57,73.70],[18.62,73.70],[18.62,73.74],[18.57,73.74]] },
        { id: 'W08', name: 'Wakad', authority: 'Cllr. Pooja Bhosale', center: [18.5990, 73.7630], polygon: [[18.58,73.74],[18.62,73.74],[18.62,73.78],[18.58,73.78]] },
        { id: 'W09', name: 'Pimpri', authority: 'Cllr. Ashok Dhanavade', center: [18.6280, 73.8000], polygon: [[18.61,73.78],[18.65,73.78],[18.65,73.82],[18.61,73.82]] },
        { id: 'W10', name: 'Chinchwad', authority: 'Cllr. Kavita Mane', center: [18.6470, 73.7860], polygon: [[18.63,73.76],[18.67,73.76],[18.67,73.80],[18.63,73.80]] },
        { id: 'W11', name: 'Bhosari', authority: 'Cllr. Ravi Shinde', center: [18.6410, 73.8500], polygon: [[18.62,73.83],[18.66,73.83],[18.66,73.87],[18.62,73.87]] },
        { id: 'W12', name: 'Talegaon', authority: 'Cllr. Ganesh Wagh', center: [18.7350, 73.6756], polygon: [[18.71,73.65],[18.76,73.65],[18.76,73.70],[18.71,73.70]] },
        { id: 'W13', name: 'Vadgaon Budruk', authority: 'Cllr. Swati Pawar', center: [18.5050, 73.7880], polygon: [[18.49,73.77],[18.52,73.77],[18.52,73.80],[18.49,73.80]] },
        { id: 'W14', name: 'Katraj', authority: 'Cllr. Nilesh Kadam', center: [18.4570, 73.8650], polygon: [[18.44,73.85],[18.47,73.85],[18.47,73.88],[18.44,73.88]] },
        { id: 'W15', name: 'Pune Station Area', authority: 'Cllr. Deepak Joshi', center: [18.5285, 73.8742], polygon: [[18.52,73.86],[18.54,73.86],[18.54,73.89],[18.52,73.89]] }
    ];

    const SAMPLE_DANGER_ZONES = [
        { lat: 18.5912, lng: 73.7388, category: 'poorly-lit', type: 'poorly-lit', severity: 4, priority: 'LOW', location: 'Hinjewadi Phase 3 Road', description: 'Very poorly lit stretch after 9 PM.', time: 'night', confirmCount: 12, rejectCount: 1, status: 'Submitted' },
        { lat: 18.6298, lng: 73.7997, category: 'harassment', type: 'harassment', severity: 5, priority: 'HIGH', location: 'Near Pimpri Bus Stand', description: 'Multiple eve-teasing incidents during evening.', time: 'evening', confirmCount: 23, rejectCount: 2, status: 'In Progress' },
        { lat: 18.6508, lng: 73.7682, category: 'isolated', type: 'isolated', severity: 3, priority: 'LOW', location: 'Bhosari Industrial Area', description: 'Deserted zone after work hours.', time: 'night', confirmCount: 8, rejectCount: 0, status: 'Submitted' },
        { lat: 18.7340, lng: 73.6780, category: 'poorly-lit', type: 'poorly-lit', severity: 4, priority: 'LOW', location: 'Talegaon Station Road', description: 'No street lights for ~500m.', time: 'night', confirmCount: 15, rejectCount: 1, status: 'Resolved' },
        { lat: 18.5074, lng: 73.8077, category: 'harassment', type: 'harassment', severity: 4, priority: 'HIGH', location: 'Near Deccan Gymkhana', description: 'Harassment near bus stop late evening.', time: 'evening', confirmCount: 18, rejectCount: 3, status: 'In Progress' },
        { lat: 18.5633, lng: 73.7718, category: 'isolated', type: 'isolated', severity: 3, priority: 'LOW', location: 'Vadgaon Budruk Bypass', description: 'Isolated bypass with limited lighting.', time: 'night', confirmCount: 6, rejectCount: 0, status: 'Submitted' },
        { lat: 18.6073, lng: 73.7519, category: 'stalking', type: 'stalking', severity: 5, priority: 'HIGH', location: 'Wakad Bridge Underpass', description: 'Multiple stalking incidents. Avoid after dark.', time: 'night', confirmCount: 20, rejectCount: 1, status: 'In Progress' }
    ];

    // ============================================
    // STATE
    // ============================================
    const state = {
        currentUser: null,
        orsApiKey: '5b3ce3597851110001cf6248', map: null, reportMinimap: null, rideMap: null,
        dangerZones: [], personalContacts: [],
        dangerLayerGroup: null, guardianLayerGroup: null,
        safeRouteLayer: null, fastRouteLayer: null,
        originMarker: null, destMarker: null,
        originCoords: null, destCoords: null,
        reportMarker: null, reportCoords: null, selectedSeverity: 3,
        rideActive: false, rideInterval: null, rideStartTime: null,
        rideLocationMarker: null, rideWatchId: null,
        alarmOscillator: null, alarmCtx: null,
        geocodeTimeout: null, currentSection: 'hero',
        guardianMode: false, nearbyGuardians: [], helpRequests: [],
        currentTheme: 'dark',
        unsubDangerZones: null, unsubGuardians: null, unsubHelpRequests: null,
        // New feature state
        userLocation: null, userWard: null,
        feedFilter: 'nearby', reportImageBase64: null,
        votedReports: [], lastReportTime: 0,
        previousZoneIds: new Set()
    };

    // ============================================
    // UTILITIES
    // ============================================
    const $ = s => document.querySelector(s);
    const $$ = s => document.querySelectorAll(s);

    function showToast(message, type = 'success') {
        const container = $('#toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
        toast.innerHTML = `<span>${icons[type] || '📌'}</span> <span>${message}</span>`;
        container.appendChild(toast);
        setTimeout(() => { toast.style.animation = 'toastOut 0.3s ease forwards'; setTimeout(() => toast.remove(), 300); }, 4000);
    }

    function formatTimeAgo(ts) {
        const diff = Date.now() - ts;
        const mins = Math.floor(diff / 60000);
        if (mins < 60) return `${mins}m ago`;
        const hours = Math.floor(mins / 60);
        if (hours < 24) return `${hours}h ago`;
        return `${Math.floor(hours / 24)}d ago`;
    }

    function getCategoryLabel(cat) {
        const c = CATEGORIES[cat];
        return c ? `${c.icon} ${c.label}` : (cat || 'Unknown');
    }
    // Backward compat wrapper
    function getDangerTypeLabel(type) { return getCategoryLabel(type); }
    function getCategoryPriority(cat) { return (CATEGORIES[cat] || {}).priority || 'LOW'; }
    function getPriorityLabel(p) { return p === 'HIGH' ? '🔴 High' : p === 'MEDIUM' ? '🟡 Medium' : '🟢 Low'; }
    function getPriorityClass(p) { return `priority-${p.toLowerCase()}`; }
    function getStatusClass(s) { return `status-${(s || 'submitted').toLowerCase().replace(/\s/g, '-')}`; }
    function getSeverityClass(s) { return s >= 4 ? 'severity-high' : s >= 3 ? 'severity-medium' : 'severity-low'; }
    function getSeverityLabel(s) { return s >= 4 ? 'High Risk' : s >= 3 ? 'Moderate' : 'Low'; }
    function getSeverityColor(s) { return s >= 4 ? '#ef4444' : s >= 3 ? '#f59e0b' : '#eab308'; }
    function loadFromStorage(key, fallback = []) { try { const d = localStorage.getItem(key); return d ? JSON.parse(d) : fallback; } catch { return fallback; } }
    function saveToStorage(key, data) { try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { console.warn('Storage full', e); } }

    // Ward geo-mapping using Turf.js
    function getWardForLocation(lat, lng) {
        const pt = turf.point([lng, lat]);
        for (const ward of PUNE_WARDS) {
            const poly = turf.polygon([[...ward.polygon.map(p => [p[1], p[0]]), [ward.polygon[0][1], ward.polygon[0][0]]]]);
            if (turf.booleanPointInPolygon(pt, poly)) return ward;
        }
        return { id: 'W00', name: 'General Ward', authority: 'Municipal Commissioner' };
    }

    // Image resize to base64 (free alternative to Firebase Storage)
    function resizeImageToBase64(file, maxSize = 400) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let w = img.width, h = img.height;
                    if (w > h) { if (w > maxSize) { h = h * maxSize / w; w = maxSize; } }
                    else { if (h > maxSize) { w = w * maxSize / h; h = maxSize; } }
                    canvas.width = w; canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    resolve(canvas.toDataURL('image/jpeg', 0.7));
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function getUserLocation() {
        return new Promise(resolve => {
            if (!navigator.geolocation) { resolve(null); return; }
            navigator.geolocation.getCurrentPosition(
                pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
                () => resolve(null), { enableHighAccuracy: true, timeout: 5000 }
            );
        });
    }

    function getVerificationBadge(confirm, reject) {
        const c = confirm || 0, r = reject || 0;
        if (c >= 5) return '<span class="verify-badge verified">✅ Verified</span>';
        if (c < 3 && r > c) return '<span class="verify-badge unverified">⚠️ Unverified</span>';
        return '<span class="verify-badge pending">🔍 Pending</span>';
    }

    // ============================================
    // AUTH
    // ============================================
    function initAuth() {
        // Tab switching
        $$('.auth-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                $$('.auth-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                if (tab.dataset.tab === 'login') { $('#auth-login-form').classList.remove('hidden'); $('#auth-signup-form').classList.add('hidden'); }
                else { $('#auth-login-form').classList.add('hidden'); $('#auth-signup-form').classList.remove('hidden'); }
            });
        });

        $('#login-btn').addEventListener('click', async () => {
            const email = $('#login-email').value.trim();
            const pw = $('#login-password').value;
            if (!email || !pw) { showAuthError('Please fill in all fields'); return; }
            try {
                $('#login-btn').innerHTML = '<span class="loading-spinner"></span>';
                await auth.signInWithEmailAndPassword(email, pw);
            } catch (e) { showAuthError(e.message); $('#login-btn').textContent = 'Login'; }
        });

        $('#signup-btn').addEventListener('click', async () => {
            const name = $('#signup-name').value.trim();
            const email = $('#signup-email').value.trim();
            const pw = $('#signup-password').value;
            if (!name || !email || !pw) { showAuthError('Please fill in all fields'); return; }
            if (pw.length < 6) { showAuthError('Password must be at least 6 characters'); return; }
            try {
                $('#signup-btn').innerHTML = '<span class="loading-spinner"></span>';
                const cred = await auth.createUserWithEmailAndPassword(email, pw);
                await cred.user.updateProfile({ displayName: name });
                await db.collection('users').doc(cred.user.uid).set({ name, email, createdAt: firebase.firestore.FieldValue.serverTimestamp(), zonesReported: 0, peopleHelped: 0, trustScore: 5.0 });
            } catch (e) { showAuthError(e.message); $('#signup-btn').textContent = 'Create Account'; }
        });

        $('#google-signin-btn').addEventListener('click', async () => {
            try {
                const provider = new firebase.auth.GoogleAuthProvider();
                const cred = await auth.signInWithPopup(provider);
                const userDoc = await db.collection('users').doc(cred.user.uid).get();
                if (!userDoc.exists) {
                    await db.collection('users').doc(cred.user.uid).set({ name: cred.user.displayName, email: cred.user.email, createdAt: firebase.firestore.FieldValue.serverTimestamp(), zonesReported: 0, peopleHelped: 0, trustScore: 5.0 });
                }
            } catch (e) { if (e.code !== 'auth/popup-closed-by-user') showAuthError(e.message); }
        });

        $('#skip-auth-btn').addEventListener('click', () => {
            $('#auth-modal').classList.add('hidden');
            showToast('Browsing as guest. Login for full features.', 'warning');
        });

        // Nav login button
        $('#nav-login-btn').addEventListener('click', () => { $('#auth-modal').classList.remove('hidden'); });

        // Auth state observer
        auth.onAuthStateChanged(user => {
            state.currentUser = user;
            if (user) {
                $('#auth-modal').classList.add('hidden');
                onUserLoggedIn(user);
            } else {
                onUserLoggedOut();
            }
        });
    }

    function showAuthError(msg) {
        const el = $('#auth-error');
        el.textContent = msg;
        el.classList.remove('hidden');
        setTimeout(() => el.classList.add('hidden'), 5000);
    }

    function onUserLoggedIn(user) {
        const initial = (user.displayName || user.email || '?')[0].toUpperCase();
        $('#nav-avatar-initial').textContent = initial;
        $('#dd-avatar').textContent = initial;
        $('#dd-name').textContent = user.displayName || 'User';
        $('#dd-email').textContent = user.email;
        $('#nav-profile').classList.remove('hidden');
        $('#nav-login-btn').classList.add('hidden');
        // Profile page
        $('#profile-avatar').textContent = initial;
        $('#profile-name').textContent = user.displayName || 'User';
        $('#profile-email').textContent = user.email;
        $('#profile-display-name').value = user.displayName || '';
        // Start Firestore listeners
        startFirestoreListeners();
        showToast(`Welcome, ${user.displayName || 'there'}! 👋`, 'success');
    }

    function onUserLoggedOut() {
        $('#nav-profile').classList.add('hidden');
        $('#nav-login-btn').classList.remove('hidden');
        // Stop listeners
        if (state.unsubDangerZones) state.unsubDangerZones();
        if (state.unsubGuardians) state.unsubGuardians();
        if (state.unsubHelpRequests) state.unsubHelpRequests();
    }

    // ============================================
    // PROFILE
    // ============================================
    function initProfile() {
        // Avatar dropdown
        $('#nav-avatar-btn').addEventListener('click', e => {
            e.stopPropagation();
            $('#profile-dropdown').classList.toggle('hidden');
        });
        document.addEventListener('click', e => {
            if (!$('#nav-profile').contains(e.target)) $('#profile-dropdown').classList.add('hidden');
        });
        // Logout buttons
        const doLogout = async () => { await auth.signOut(); navigateTo('hero'); showToast('Logged out successfully', 'info'); };
        $('#dd-logout-btn').addEventListener('click', doLogout);
        $('#profile-logout-btn').addEventListener('click', doLogout);
        // Save profile
        $('#save-profile-btn').addEventListener('click', async () => {
            const name = $('#profile-display-name').value.trim();
            if (!name) { showToast('Name cannot be empty', 'warning'); return; }
            if (state.currentUser) {
                await state.currentUser.updateProfile({ displayName: name });
                await db.collection('users').doc(state.currentUser.uid).update({ name });
                onUserLoggedIn(state.currentUser);
                showToast('Profile updated!', 'success');
            }
        });
        // Profile stats from firestore
        auth.onAuthStateChanged(async user => {
            if (user) {
                const doc = await db.collection('users').doc(user.uid).get();
                if (doc.exists) {
                    const d = doc.data();
                    $('#profile-zones-count').textContent = d.zonesReported || 0;
                    $('#profile-helped-count').textContent = d.peopleHelped || 0;
                    $('#profile-trust').textContent = `⭐ ${(d.trustScore || 5.0).toFixed(1)}`;
                }
            }
        });
    }

    // ============================================
    // FIRESTORE LISTENERS (Real-time shared data)
    // ============================================
    async function seedDemoData() {
        const snap = await db.collection('dangerZones').limit(1).get();
        if (snap.empty) {
            const batch = db.batch();
            SAMPLE_DANGER_ZONES.forEach(z => {
                const ref = db.collection('dangerZones').doc();
                const ward = getWardForLocation(z.lat, z.lng);
                batch.set(ref, { ...z, category: z.category || z.type, priority: z.priority || getCategoryPriority(z.category || z.type), wardId: ward.id, wardName: ward.name, authorityName: ward.authority, status: z.status || 'Submitted', confirmCount: z.confirmCount || 0, rejectCount: z.rejectCount || 0, userId: 'system', userName: 'Transit Buddy', timestamp: Date.now() - Math.random() * 86400000 * 7 });
            });
            await batch.commit();
        }
    }

    function startFirestoreListeners() {
        seedDemoData();

        // Danger Zones - real-time
        state.unsubDangerZones = db.collection('dangerZones').orderBy('timestamp', 'desc').onSnapshot(snap => {
            const newIds = new Set(snap.docs.map(d => d.id));
            state.dangerZones = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderDangerZonesOnMap();
            renderReportsFeed();
            renderLiveFeed();
            renderDashboard();
            $('#stat-zones').textContent = state.dangerZones.length;
            // Smart notifications for NEW reports
            if (state.previousZoneIds.size > 0) {
                snap.docs.forEach(d => {
                    if (!state.previousZoneIds.has(d.id)) {
                        const z = d.data();
                        const p = z.priority || getCategoryPriority(z.category || z.type);
                        const shouldNotify = p === 'HIGH' || (state.userLocation && turf.distance(turf.point([state.userLocation.lng, state.userLocation.lat]), turf.point([z.lng, z.lat]), { units: 'kilometers' }) <= CONFIG.NOTIFICATION_RADIUS_KM);
                        if (shouldNotify) {
                            const pColor = p === 'HIGH' ? 'error' : p === 'MEDIUM' ? 'warning' : 'info';
                            showToast(`${getCategoryLabel(z.category || z.type)} reported near ${z.location}`, pColor);
                        }
                    }
                });
            }
            state.previousZoneIds = newIds;
        });

        // Guardians - real-time
        state.unsubGuardians = db.collection('guardians').onSnapshot(snap => {
            state.nearbyGuardians = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderNearbyGuardians();
            renderGuardiansOnMap();
            $('#stat-guardians').textContent = state.nearbyGuardians.length;
            $('#guardian-count-badge').textContent = state.nearbyGuardians.length + ' online';
        });

        // Help Requests - real-time
        state.unsubHelpRequests = db.collection('helpRequests').orderBy('timestamp', 'desc').limit(20).onSnapshot(snap => {
            state.helpRequests = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderHelpRequests();
        });
    }

    // ============================================
    // THEME
    // ============================================
    function initTheme() {
        const saved = localStorage.getItem(CONFIG.STORAGE_KEYS.THEME);
        state.currentTheme = saved || 'dark';
        document.documentElement.setAttribute('data-theme', state.currentTheme);
        $('#theme-toggle').addEventListener('click', () => {
            state.currentTheme = state.currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', state.currentTheme);
            localStorage.setItem(CONFIG.STORAGE_KEYS.THEME, state.currentTheme);
            if (state.map) updateMapTiles(state.map);
            if (state.reportMinimap) updateMapTiles(state.reportMinimap);
            if (state.rideMap) updateMapTiles(state.rideMap);
            showToast(`Switched to ${state.currentTheme === 'dark' ? '🌙 Dark' : '☀️ Light'} mode`, 'info');
        });
    }

    function getMapTileUrl() {
        return state.currentTheme === 'dark'
            ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
            : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
    }

    function updateMapTiles(m) {
        m.eachLayer(l => { if (l instanceof L.TileLayer) m.removeLayer(l); });
        L.tileLayer(getMapTileUrl(), { attribution: '&copy; OSM &copy; CARTO', subdomains: 'abcd', maxZoom: 19 }).addTo(m);
    }

    // ============================================
    // NAVIGATION
    // ============================================
    function initNavigation() {
        $$('.nav-link').forEach(link => { link.addEventListener('click', e => { e.preventDefault(); navigateTo(link.dataset.section); }); });
        $$('[data-navigate]').forEach(btn => { btn.addEventListener('click', () => navigateTo(btn.dataset.navigate)); });
        $('#nav-sos-btn').addEventListener('click', activateSOS);
    }

    function navigateTo(sectionId) {
        $$('.section').forEach(s => s.classList.remove('active'));
        const target = $(`#${sectionId}`);
        if (target) target.classList.add('active');
        $$('.nav-link').forEach(l => l.classList.remove('active'));
        const activeLink = $(`.nav-link[data-section="${sectionId}"]`);
        if (activeLink) activeLink.classList.add('active');
        state.currentSection = sectionId;
        if (sectionId === 'map' && !state.map) setTimeout(initMainMap, 100);
        if (sectionId === 'report' && !state.reportMinimap) setTimeout(initReportMinimap, 100);
        if (state.map) setTimeout(() => state.map.invalidateSize(), 200);
        if (state.reportMinimap) setTimeout(() => state.reportMinimap.invalidateSize(), 200);
        window.scrollTo(0, 0);
    }

    // API key is now hardcoded in CONFIG — no modal needed

    // ============================================
    // MAP
    // ============================================
    function initMainMap() {
        if (state.map) return;
        state.map = L.map('leaflet-map', { center: CONFIG.PUNE_CENTER, zoom: CONFIG.DEFAULT_ZOOM, zoomControl: true, maxBounds: CONFIG.PUNE_BOUNDS, minZoom: 10 });
        L.tileLayer(getMapTileUrl(), { attribution: '&copy; OSM &copy; CARTO', subdomains: 'abcd', maxZoom: 19 }).addTo(state.map);
        state.dangerLayerGroup = L.layerGroup().addTo(state.map);
        state.guardianLayerGroup = L.layerGroup().addTo(state.map);
        renderDangerZonesOnMap();
        renderGuardiansOnMap();
        state.map.on('click', handleMapClick);
        $('#center-pune-btn').addEventListener('click', () => state.map.flyTo(CONFIG.PUNE_CENTER, CONFIG.DEFAULT_ZOOM));
        $('#toggle-danger-btn').addEventListener('click', () => {
            if (state.map.hasLayer(state.dangerLayerGroup)) { state.map.removeLayer(state.dangerLayerGroup); } else { state.map.addLayer(state.dangerLayerGroup); }
        });
        $('#toggle-guardians-btn').addEventListener('click', () => {
            if (state.map.hasLayer(state.guardianLayerGroup)) { state.map.removeLayer(state.guardianLayerGroup); } else { state.map.addLayer(state.guardianLayerGroup); }
        });
        $('#toggle-route-panel').addEventListener('click', () => {
            $('#route-panel .panel-body').classList.toggle('collapsed');
            $('#toggle-route-panel').classList.toggle('collapsed');
        });
        initRoutePlanner();
        addAreaLabels();
    }

    function addAreaLabels() {
        [{ name: 'Pune City', coords: [18.5196, 73.8554] }, { name: 'Pimpri-Chinchwad', coords: [18.6181, 73.8011] }, { name: 'Hinjewadi', coords: [18.5946, 73.7185] }, { name: 'Talegaon', coords: [18.7350, 73.6756] }, { name: 'Bhosari', coords: [18.6410, 73.8500] }, { name: 'Wakad', coords: [18.5990, 73.7630] }, { name: 'Vadgaon', coords: [18.5050, 73.7880] }].forEach(area => {
            L.marker(area.coords, { icon: L.divIcon({ className: 'area-label', html: `<div style="color:var(--accent-primary);opacity:0.6;font-size:11px;font-weight:600;font-family:'Outfit',sans-serif;white-space:nowrap;text-shadow:0 0 10px rgba(0,0,0,0.5);pointer-events:none">${area.name}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }) }).addTo(state.map);
        });
    }

    function createDangerIcon(severity) {
        const color = getSeverityColor(severity);
        const size = 12 + severity * 3;
        return L.divIcon({ className: 'danger-marker', html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};opacity:0.7;border:2px solid ${color};box-shadow:0 0 ${size}px ${color}40;animation:dangerPulse 2s ease-in-out infinite"></div><style>@keyframes dangerPulse{0%,100%{transform:scale(1);opacity:0.7}50%{transform:scale(1.2);opacity:0.9}}</style>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
    }

    function renderDangerZonesOnMap() {
        if (!state.dangerLayerGroup) return;
        state.dangerLayerGroup.clearLayers();
        state.dangerZones.forEach(zone => {
            const marker = L.marker([zone.lat, zone.lng], { icon: createDangerIcon(zone.severity) });
            marker.bindPopup(`<div style="min-width:200px"><strong style="color:${getSeverityColor(zone.severity)}">${getDangerTypeLabel(zone.type)}</strong><p style="margin:6px 0 4px;font-size:0.85rem">${zone.location}</p><p style="font-size:0.8rem;color:#999">${zone.description}</p><div style="margin-top:8px;font-size:0.75rem;color:#888">By: ${zone.userName || 'Anonymous'} • ${zone.severity}/5 • 👍 ${zone.upvotes || 0}</div></div>`);
            state.dangerLayerGroup.addLayer(marker);
            state.dangerLayerGroup.addLayer(L.circle([zone.lat, zone.lng], { radius: zone.severity * 80, color: getSeverityColor(zone.severity), fillColor: getSeverityColor(zone.severity), fillOpacity: 0.08, weight: 1, opacity: 0.3 }));
        });
    }

    function renderGuardiansOnMap() {
        if (!state.guardianLayerGroup) return;
        state.guardianLayerGroup.clearLayers();
        state.nearbyGuardians.forEach(g => {
            if (!g.lat || !g.lng) return;
            const marker = L.marker([g.lat, g.lng], { icon: L.divIcon({ className: 'guardian-map', html: `<div style="width:14px;height:14px;border-radius:50%;background:#22c55e;border:3px solid white;box-shadow:0 0 12px rgba(34,197,94,0.5)"></div>`, iconSize: [14, 14], iconAnchor: [7, 7] }) });
            marker.bindPopup(`<div><strong>🛡️ ${g.name || 'Guardian'}</strong><p style="font-size:0.8rem;color:#22c55e">Online • ${g.helpRadius || 1} km radius</p></div>`);
            state.guardianLayerGroup.addLayer(marker);
        });
    }

    // ============================================
    // MAP CLICK & ROUTING
    // ============================================
    function handleMapClick(e) {
        const { lat, lng } = e.latlng;
        if (!state.originCoords) setOrigin(lat, lng);
        else if (!state.destCoords) setDestination(lat, lng);
        else { clearRoute(); setOrigin(lat, lng); }
    }

    function setOrigin(lat, lng) {
        state.originCoords = [lng, lat];
        if (state.originMarker) state.map.removeLayer(state.originMarker);
        state.originMarker = L.marker([lat, lng], { icon: L.divIcon({ className: 'x', html: `<div style="width:16px;height:16px;border-radius:50%;background:#22d3ee;border:3px solid white;box-shadow:0 0 12px rgba(34,211,238,0.5)"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(state.map);
        reverseGeocode(lat, lng, 'origin-input');
    }

    function setDestination(lat, lng) {
        state.destCoords = [lng, lat];
        if (state.destMarker) state.map.removeLayer(state.destMarker);
        state.destMarker = L.marker([lat, lng], { icon: L.divIcon({ className: 'x', html: `<div style="width:16px;height:16px;border-radius:50%;background:#ec4899;border:3px solid white;box-shadow:0 0 12px rgba(236,72,153,0.5)"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(state.map);
        reverseGeocode(lat, lng, 'dest-input');
    }

    function clearRoute() {
        [state.originMarker, state.destMarker, state.safeRouteLayer, state.fastRouteLayer].forEach(l => { if (l && state.map) state.map.removeLayer(l); });
        state.originMarker = state.destMarker = state.safeRouteLayer = state.fastRouteLayer = null;
        state.originCoords = state.destCoords = null;
        $('#origin-input').value = ''; $('#dest-input').value = '';
        $('#route-results').classList.add('hidden');
    }

    async function reverseGeocode(lat, lng, inputId) {
        try { const res = await fetch(`${CONFIG.NOMINATIM_BASE}/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`); const d = await res.json(); if (d.display_name) $(`#${inputId}`).value = d.display_name.split(',').slice(0, 3).join(', '); } catch {}
    }

    async function forwardGeocode(query) {
        try { const res = await fetch(`${CONFIG.NOMINATIM_BASE}/search?format=json&q=${encodeURIComponent(query)}&limit=5&viewbox=73.55,18.35,74.05,18.85&bounded=1`); return await res.json(); } catch { return []; }
    }

    function setupGeocodeInput(inputId, onSelect) {
        const input = $(`#${inputId}`); let dropdown = null;
        input.addEventListener('input', () => {
            clearTimeout(state.geocodeTimeout); if (dropdown) { dropdown.remove(); dropdown = null; }
            if (input.value.length < 3) return;
            state.geocodeTimeout = setTimeout(async () => {
                const results = await forwardGeocode(input.value); if (!results.length) return;
                dropdown = document.createElement('div'); dropdown.className = 'geocode-dropdown';
                results.forEach(r => { const item = document.createElement('div'); item.className = 'geocode-item'; item.textContent = r.display_name.split(',').slice(0, 3).join(', '); item.addEventListener('click', () => { input.value = item.textContent; onSelect(parseFloat(r.lon), parseFloat(r.lat)); dropdown.remove(); dropdown = null; }); dropdown.appendChild(item); });
                input.parentElement.appendChild(dropdown);
            }, 500);
        });
        document.addEventListener('click', e => { if (dropdown && !input.parentElement.contains(e.target)) { dropdown.remove(); dropdown = null; } });
    }

    function initRoutePlanner() {
        setupGeocodeInput('origin-input', (lng, lat) => { state.originCoords = [lng, lat]; if (state.originMarker) state.map.removeLayer(state.originMarker); state.originMarker = L.marker([lat, lng], { icon: L.divIcon({ className: 'x', html: `<div style="width:16px;height:16px;border-radius:50%;background:#22d3ee;border:3px solid white;box-shadow:0 0 12px rgba(34,211,238,0.5)"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(state.map); state.map.panTo([lat, lng]); });
        setupGeocodeInput('dest-input', (lng, lat) => { state.destCoords = [lng, lat]; if (state.destMarker) state.map.removeLayer(state.destMarker); state.destMarker = L.marker([lat, lng], { icon: L.divIcon({ className: 'x', html: `<div style="width:16px;height:16px;border-radius:50%;background:#ec4899;border:3px solid white;box-shadow:0 0 12px rgba(236,72,153,0.5)"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(state.map); });
        $('#use-my-location').addEventListener('click', () => {
            if (!navigator.geolocation) { showToast('Geolocation not supported', 'error'); return; }
            navigator.geolocation.getCurrentPosition(pos => { setOrigin(pos.coords.latitude, pos.coords.longitude); state.map.flyTo([pos.coords.latitude, pos.coords.longitude], 15); }, () => showToast('Could not get location', 'error'), { enableHighAccuracy: true });
        });
        $('#find-route-btn').addEventListener('click', findRoute);
    }

    async function findRoute() {
        if (!state.originCoords || !state.destCoords) { showToast('Set both locations', 'warning'); return; }
        if (!state.orsApiKey) { showToast('Route planning unavailable', 'error'); return; }
        const btn = $('#find-route-btn'); btn.innerHTML = '<span class="loading-spinner"></span> Finding...'; btn.disabled = true;
        try {
            let avoid = null;
            if ($('#avoid-danger').checked && state.dangerZones.length) {
                const polys = state.dangerZones.filter(z => z.severity >= 3).map(z => turf.buffer(turf.point([z.lng, z.lat]), CONFIG.DANGER_ZONE_BUFFER_KM, { units: 'kilometers' }).geometry.coordinates);
                if (polys.length) avoid = { type: 'MultiPolygon', coordinates: polys };
            }
            const safe = await fetchRoute(state.originCoords, state.destCoords, avoid);
            const fast = await fetchRoute(state.originCoords, state.destCoords, null);
            if (state.safeRouteLayer) state.map.removeLayer(state.safeRouteLayer);
            if (state.fastRouteLayer) state.map.removeLayer(state.fastRouteLayer);
            if (fast) { state.fastRouteLayer = L.polyline(fast.routes[0].geometry.coordinates.map(c => [c[1], c[0]]), { color: '#f59e0b', weight: 4, opacity: 0.5, dashArray: '8, 8' }).addTo(state.map); const s = fast.routes[0].summary; $('#fast-distance').textContent = (s.distance / 1000).toFixed(1); $('#fast-duration').textContent = Math.round(s.duration / 60); }
            if (safe) { state.safeRouteLayer = L.polyline(safe.routes[0].geometry.coordinates.map(c => [c[1], c[0]]), { color: '#22d3ee', weight: 5, opacity: 0.8 }).addTo(state.map); const s = safe.routes[0].summary; $('#safe-distance').textContent = (s.distance / 1000).toFixed(1); $('#safe-duration').textContent = Math.round(s.duration / 60); $('#safe-avoided').textContent = avoid ? state.dangerZones.filter(z => z.severity >= 3).length : 0; state.map.fitBounds(state.safeRouteLayer.getBounds().pad(0.1)); }
            $('#route-results').classList.remove('hidden');
        } catch (e) { showToast('Route calculation failed. Please try again.', 'error'); } finally { btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg><span>Find Safest Route</span>`; btn.disabled = false; }
    }

    async function fetchRoute(origin, dest, avoid) {
        const body = { coordinates: [origin, dest], profile: 'foot-walking', format: 'geojson' };
        if (avoid) body.options = { avoid_polygons: avoid };
        const res = await fetch(`${CONFIG.ORS_BASE}/v2/directions/foot-walking/geojson`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: state.orsApiKey }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error('ORS Error');
        const data = await res.json();
        return { routes: [{ geometry: data.features[0].geometry, summary: data.features[0].properties.summary }] };
    }

    // ============================================
    // REPORT SYSTEM (Firestore)
    // ============================================
    function initReportMinimap() {
        if (state.reportMinimap) return;
        state.reportMinimap = L.map('report-minimap', { center: CONFIG.PUNE_CENTER, zoom: 12, zoomControl: true });
        L.tileLayer(getMapTileUrl(), { subdomains: 'abcd', maxZoom: 19 }).addTo(state.reportMinimap);
        state.reportMinimap.on('click', e => {
            const { lat, lng } = e.latlng;
            state.reportCoords = { lat, lng };
            if (state.reportMarker) state.reportMinimap.removeLayer(state.reportMarker);
            state.reportMarker = L.marker([lat, lng], { icon: L.divIcon({ className: 'x', html: `<div style="width:20px;height:20px;border-radius:50%;background:#ef4444;border:3px solid white;box-shadow:0 0 12px rgba(239,68,68,0.5)"></div>`, iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(state.reportMinimap);
            $('#report-lat').textContent = `Lat: ${lat.toFixed(5)}`;
            $('#report-lng').textContent = `Lng: ${lng.toFixed(5)}`;
        });
    }

    function initReportSystem() {
        $$('.severity-btn').forEach(btn => { btn.addEventListener('click', () => { $$('.severity-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active'); state.selectedSeverity = parseInt(btn.dataset.level); }); });
        $('#submit-report-btn').addEventListener('click', submitReport);
        // Image upload handler
        const imgInput = $('#report-image');
        if (imgInput) {
            imgInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (!file) { state.reportImageBase64 = null; $('#image-preview').classList.add('hidden'); return; }
                if (file.size > 5 * 1024 * 1024) { showToast('Image too large (max 5MB)', 'warning'); imgInput.value = ''; return; }
                state.reportImageBase64 = await resizeImageToBase64(file);
                const preview = $('#image-preview');
                preview.innerHTML = `<img src="${state.reportImageBase64}" alt="Preview">`;
                preview.classList.remove('hidden');
            });
        }
        // Auto-location button
        const autoLocBtn = $('#report-auto-location');
        if (autoLocBtn) {
            autoLocBtn.addEventListener('click', async () => {
                autoLocBtn.innerHTML = '<span class="loading-spinner"></span>';
                const loc = await getUserLocation();
                if (loc) {
                    state.reportCoords = loc;
                    if (state.reportMinimap) {
                        if (state.reportMarker) state.reportMinimap.removeLayer(state.reportMarker);
                        state.reportMarker = L.marker([loc.lat, loc.lng], { icon: L.divIcon({ className: 'x', html: `<div style="width:20px;height:20px;border-radius:50%;background:#ef4444;border:3px solid white;box-shadow:0 0 12px rgba(239,68,68,0.5)"></div>`, iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(state.reportMinimap);
                        state.reportMinimap.flyTo([loc.lat, loc.lng], 15);
                    }
                    $('#report-lat').textContent = `Lat: ${loc.lat.toFixed(5)}`;
                    $('#report-lng').textContent = `Lng: ${loc.lng.toFixed(5)}`;
                    showToast('Location captured!', 'success');
                } else { showToast('Could not get location', 'error'); }
                autoLocBtn.innerHTML = '📍 Use My Location';
            });
        }
    }

    async function submitReport() {
        const location = $('#report-location').value.trim();
        const category = $('#report-type').value;
        if (!location || !category) { showToast('Fill location and incident category', 'warning'); return; }
        if (!state.reportCoords) { showToast('Click map or use GPS to mark location', 'warning'); return; }
        if (!state.currentUser) { showToast('Please login to submit reports', 'error'); return; }
        // Rate limiting: 1 report per 30 seconds
        if (Date.now() - state.lastReportTime < 30000) { showToast('Please wait before submitting another report', 'warning'); return; }
        const btn = $('#submit-report-btn');
        btn.innerHTML = '<span class="loading-spinner"></span> Submitting...'; btn.disabled = true;
        try {
            const ward = getWardForLocation(state.reportCoords.lat, state.reportCoords.lng);
            const priority = getCategoryPriority(category);
            const report = {
                lat: state.reportCoords.lat, lng: state.reportCoords.lng,
                category, type: category, // backward compat
                severity: state.selectedSeverity, priority,
                location, description: $('#report-desc').value.trim(),
                time: $('#report-time').value,
                wardId: ward.id, wardName: ward.name, authorityName: ward.authority,
                status: 'Submitted',
                confirmCount: 0, rejectCount: 0,
                imageBase64: state.reportImageBase64 || null,
                timestamp: Date.now(),
                userId: state.currentUser.uid,
                userName: state.currentUser.displayName || 'Anonymous'
            };
            await db.collection('dangerZones').add(report);
            await db.collection('users').doc(state.currentUser.uid).update({ zonesReported: firebase.firestore.FieldValue.increment(1) });
            state.lastReportTime = Date.now();
            // Reset form
            $('#report-location').value = ''; $('#report-type').value = ''; $('#report-desc').value = '';
            state.reportImageBase64 = null;
            const preview = $('#image-preview'); if (preview) { preview.innerHTML = ''; preview.classList.add('hidden'); }
            const imgInput = $('#report-image'); if (imgInput) imgInput.value = '';
            if (state.reportMarker) { state.reportMinimap.removeLayer(state.reportMarker); state.reportMarker = null; }
            state.reportCoords = null; $('#report-lat').textContent = 'Lat: --'; $('#report-lng').textContent = 'Lng: --';
            showToast(`Incident reported! Assigned to ${ward.authority} (${ward.name}) 🏛️`, 'success');
        } catch (e) { showToast('Failed to submit report', 'error'); console.error(e); }
        finally { btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg> Submit Report`; btn.disabled = false; }
    }

    function renderReportsFeed() {
        const feed = $('#reports-feed');
        if (!feed) return;
        if (!state.dangerZones.length) { feed.innerHTML = '<div class="empty-state"><p>No reports yet.</p></div>'; return; }
        state.votedReports = loadFromStorage(CONFIG.STORAGE_KEYS.VOTED_REPORTS, []);
        feed.innerHTML = state.dangerZones.slice(0, 30).map(z => {
            const cat = z.category || z.type;
            const p = z.priority || getCategoryPriority(cat);
            const voted = state.votedReports.includes(z.id);
            return `<div class="report-item">
                <div class="report-item-header">
                    <span class="report-item-type">${getCategoryLabel(cat)}</span>
                    <span class="feed-priority-badge ${getPriorityClass(p)}">${getPriorityLabel(p)}</span>
                </div>
                <div class="report-item-location">📍 ${z.location}</div>
                ${z.description ? `<div class="report-item-desc">${z.description}</div>` : ''}
                <div class="report-item-meta">
                    <span class="feed-status-badge ${getStatusClass(z.status)}">${z.status || 'Submitted'}</span>
                    ${z.wardName ? `<span class="report-ward">🏛️ ${z.wardName}</span>` : ''}
                    ${getVerificationBadge(z.confirmCount, z.rejectCount)}
                </div>
                <div class="report-item-time">By: ${z.userName || 'Anonymous'} • ${formatTimeAgo(z.timestamp)}</div>
                <div class="report-item-actions">
                    <button class="report-confirm ${voted ? 'voted' : ''}" data-id="${z.id}" ${voted ? 'disabled' : ''}>👍 <span>${z.confirmCount || 0}</span> Confirm</button>
                    <button class="report-reject ${voted ? 'voted' : ''}" data-id="${z.id}" ${voted ? 'disabled' : ''}>❌ <span>${z.rejectCount || 0}</span> Not Valid</button>
                </div>
            </div>`;
        }).join('');
        // Verification click handlers
        feed.querySelectorAll('.report-confirm').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!state.currentUser) { showToast('Login to verify', 'warning'); return; }
                state.votedReports.push(btn.dataset.id);
                saveToStorage(CONFIG.STORAGE_KEYS.VOTED_REPORTS, state.votedReports);
                await db.collection('dangerZones').doc(btn.dataset.id).update({ confirmCount: firebase.firestore.FieldValue.increment(1) });
            });
        });
        feed.querySelectorAll('.report-reject').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!state.currentUser) { showToast('Login to verify', 'warning'); return; }
                state.votedReports.push(btn.dataset.id);
                saveToStorage(CONFIG.STORAGE_KEYS.VOTED_REPORTS, state.votedReports);
                await db.collection('dangerZones').doc(btn.dataset.id).update({ rejectCount: firebase.firestore.FieldValue.increment(1) });
            });
        });
    }

    // ============================================
    // COMMUNITY (Firestore guardians)
    // ============================================
    function initCommunityNetwork() {
        const guardianToggle = $('#guardian-toggle');
        guardianToggle.addEventListener('change', async () => {
            if (!state.currentUser) { guardianToggle.checked = false; showToast('Login to become a guardian', 'warning'); return; }
            state.guardianMode = guardianToggle.checked;
            if (state.guardianMode) {
                const pos = await new Promise((res, rej) => navigator.geolocation?.getCurrentPosition(res, rej, { enableHighAccuracy: true })).catch(() => null);
                const lat = pos ? pos.coords.latitude : CONFIG.PUNE_CENTER[0];
                const lng = pos ? pos.coords.longitude : CONFIG.PUNE_CENTER[1];
                await db.collection('guardians').doc(state.currentUser.uid).set({ name: state.currentUser.displayName || 'Guardian', lat, lng, helpRadius: parseFloat($('#guardian-radius').value), timestamp: Date.now(), userId: state.currentUser.uid });
                $('#guardian-profile').classList.remove('hidden');
                $('#guardian-status-text').textContent = 'Active'; $('#guardian-status-text').classList.add('active');
                $('#guardian-name').value = state.currentUser.displayName || '';
                showToast('🛡️ Guardian Mode ON! Others can request your help.', 'success');
            } else {
                await db.collection('guardians').doc(state.currentUser.uid).delete();
                $('#guardian-profile').classList.add('hidden');
                $('#guardian-status-text').textContent = 'Inactive'; $('#guardian-status-text').classList.remove('active');
                showToast('Guardian Mode OFF.', 'info');
            }
        });
        $('#request-help-btn').addEventListener('click', requestHelp);
        const sosG = $('#sos-guardian-btn');
        if (sosG) sosG.addEventListener('click', () => showToast('🛡️ Alert sent to nearby guardians!', 'success'));
    }

    function renderNearbyGuardians() {
        const list = $('#guardians-list');
        if (!state.nearbyGuardians.length) { list.innerHTML = '<div class="empty-state"><p>No active guardians nearby. Be the first!</p></div>'; return; }
        list.innerHTML = state.nearbyGuardians.map(g => `
            <div class="guardian-item">
                <div class="guardian-avatar">${(g.name || '?')[0].toUpperCase()}</div>
                <div class="guardian-details">
                    <div class="guardian-detail-name">${g.name || 'Guardian'}</div>
                    <div class="guardian-detail-meta"><span class="guardian-distance">📍 ${g.helpRadius || 1} km radius</span></div>
                </div>
                <div class="guardian-item-actions"><button class="guardian-action-btn request" data-id="${g.id}">Request Help</button></div>
            </div>`).join('');
        list.querySelectorAll('.guardian-action-btn.request').forEach(btn => {
            btn.addEventListener('click', () => { showToast(`Help request sent to ${state.nearbyGuardians.find(g => g.id === btn.dataset.id)?.name}!`, 'success'); btn.textContent = 'Sent ✓'; btn.disabled = true; });
        });
    }

    async function requestHelp() {
        if (!state.currentUser) { showToast('Login to request help', 'warning'); return; }
        const situation = $('#help-situation').value;
        const detail = $('#help-detail').value.trim();
        const pos = await new Promise((res, rej) => navigator.geolocation?.getCurrentPosition(res, rej)).catch(() => null);
        const lat = pos ? pos.coords.latitude : CONFIG.PUNE_CENTER[0];
        const lng = pos ? pos.coords.longitude : CONFIG.PUNE_CENTER[1];
        await db.collection('helpRequests').add({ situation, detail, lat, lng, timestamp: Date.now(), userId: state.currentUser.uid, userName: state.currentUser.displayName || 'User' });
        $('#help-detail').value = '';
        showToast('🆘 Help request broadcast to all guardians!', 'success');
    }

    function renderHelpRequests() {
        const feed = $('#help-requests-feed');
        const labels = { 'feeling-unsafe': '😰 Feeling unsafe', 'need-escort': '🚶‍♀️ Needs escort', 'stranded': '🚗 Stranded', 'medical': '🏥 Medical help', 'other': '📋 Other' };
        if (!state.helpRequests.length) { feed.innerHTML = '<div class="empty-state"><p>No active help requests. All safe! ✅</p></div>'; return; }
        feed.innerHTML = state.helpRequests.map(r => `<div class="help-request-item"><div class="help-request-header"><span class="help-request-type">${labels[r.situation] || r.situation}</span><span class="help-request-time">${formatTimeAgo(r.timestamp)}</span></div><div class="help-request-location">📍 ${r.lat.toFixed(4)}, ${r.lng.toFixed(4)} • By: ${r.userName}</div>${r.detail ? `<div class="help-request-detail">${r.detail}</div>` : ''}<div class="help-request-actions"><button class="help-respond-btn" onclick="window.open('https://maps.google.com/?q=${r.lat},${r.lng}','_blank')">🗺️ Navigate to Help</button></div></div>`).join('');
    }

    // ============================================
    // RIDE TRACKING
    // ============================================
    function initRideTracking() {
        const saved = loadFromStorage(CONFIG.STORAGE_KEYS.RIDE_CONTACT, null);
        if (saved) { $('#ride-contact-name').value = saved.name || ''; $('#ride-contact-phone').value = saved.phone || ''; }
        renderSavedContacts();
        $('#start-ride-btn').addEventListener('click', startRide);
        $('#end-ride-btn').addEventListener('click', endRide);
    }

    function renderSavedContacts() {
        const list = $('#contacts-list');
        if (!state.personalContacts.length) { list.innerHTML = '<p style="font-size:0.8rem;color:var(--text-muted)">No saved contacts.</p>'; return; }
        list.innerHTML = state.personalContacts.map(c => `<div class="contact-chip" data-name="${c.name}" data-phone="${c.phone}"><span class="contact-chip-name">${c.name}</span><span class="contact-chip-phone">${c.phone}</span></div>`).join('');
        list.querySelectorAll('.contact-chip').forEach(chip => { chip.addEventListener('click', () => { $('#ride-contact-name').value = chip.dataset.name; $('#ride-contact-phone').value = chip.dataset.phone; }); });
    }

    function startRide() {
        const name = $('#ride-contact-name').value.trim(), phone = $('#ride-contact-phone').value.trim(), dest = $('#ride-dest').value.trim(), vehicle = $('#ride-vehicle').value.trim();
        if (!name || !phone) { showToast('Enter emergency contact', 'warning'); return; }
        saveToStorage(CONFIG.STORAGE_KEYS.RIDE_CONTACT, { name, phone });
        $('#ride-setup-panel').classList.add('hidden'); $('#ride-active-panel').classList.remove('hidden');
        $('#ride-shared-with').textContent = name;
        state.rideActive = true; state.rideStartTime = Date.now();
        if (!state.rideMap) { state.rideMap = L.map('ride-map', { center: CONFIG.PUNE_CENTER, zoom: 14, zoomControl: false }); L.tileLayer(getMapTileUrl(), { subdomains: 'abcd', maxZoom: 19 }).addTo(state.rideMap); }
        setTimeout(() => state.rideMap.invalidateSize(), 200);
        let smsBody = `🚨 Transit Buddy: I'm on a ride.`; if (dest) smsBody += ` To: ${dest}.`; if (vehicle) smsBody += ` Vehicle: ${vehicle}.`;
        window.open(`sms:${phone}?body=${encodeURIComponent(smsBody)}`, '_blank');
        state.rideInterval = setInterval(() => { if (!state.rideActive) return; const t = Math.floor((Date.now() - state.rideStartTime) / 1000); $('#ride-duration').textContent = `${Math.floor(t / 60).toString().padStart(2, '0')}:${(t % 60).toString().padStart(2, '0')}`; }, 1000);
        showToast(`Ride tracking started!`, 'success');
    }

    function endRide() {
        state.rideActive = false; if (state.rideInterval) clearInterval(state.rideInterval);
        if (state.rideWatchId) navigator.geolocation.clearWatch(state.rideWatchId);
        $('#ride-active-panel').classList.add('hidden'); $('#ride-setup-panel').classList.remove('hidden');
        showToast('Ride ended safely! 🎉', 'success');
    }

    // ============================================
    // PERSONAL CONTACTS
    // ============================================
    function initPersonalContacts() {
        state.personalContacts = loadFromStorage(CONFIG.STORAGE_KEYS.PERSONAL_CONTACTS, []);
        renderPersonalContacts();
        $('#add-contact-btn').addEventListener('click', () => {
            const name = $('#new-contact-name').value.trim(), phone = $('#new-contact-phone').value.trim();
            if (!name || !phone) { showToast('Enter name and phone', 'warning'); return; }
            state.personalContacts.push({ name, phone, id: 'c_' + Date.now() });
            saveToStorage(CONFIG.STORAGE_KEYS.PERSONAL_CONTACTS, state.personalContacts);
            renderPersonalContacts(); renderSavedContacts();
            $('#new-contact-name').value = ''; $('#new-contact-phone').value = '';
            showToast(`${name} added`, 'success');
        });
    }

    function renderPersonalContacts() {
        const list = $('#personal-contacts-list');
        if (!state.personalContacts.length) { list.innerHTML = '<p style="font-size:0.85rem;color:var(--text-muted);padding:16px 0;">No contacts yet.</p>'; return; }
        list.innerHTML = state.personalContacts.map(c => `<div class="personal-contact-item"><div class="personal-contact-info"><span class="personal-contact-name">${c.name}</span><span class="personal-contact-phone">${c.phone}</span></div><div class="personal-contact-actions"><a href="tel:${c.phone}" class="contact-del-btn">📞</a><button class="contact-del-btn delete-contact" data-id="${c.id}">✕</button></div></div>`).join('');
        list.querySelectorAll('.delete-contact').forEach(btn => { btn.addEventListener('click', () => { state.personalContacts = state.personalContacts.filter(c => c.id !== btn.dataset.id); saveToStorage(CONFIG.STORAGE_KEYS.PERSONAL_CONTACTS, state.personalContacts); renderPersonalContacts(); renderSavedContacts(); }); });
    }

    // ============================================
    // SOS
    // ============================================
    function initSOS() {
        const fab = $('#sos-fab'); fab.addEventListener('click', activateSOS);
        $('#cancel-sos-btn').addEventListener('click', () => { $('#sos-overlay').classList.add('hidden'); stopAlarm(); });
        $('#sos-alarm-btn').addEventListener('click', toggleAlarm);
        $('#sos-sms-btn').addEventListener('click', sendSOSSMS);
    }

    function activateSOS() {
        $('#sos-overlay').classList.remove('hidden');
        if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(pos => {
                const { latitude, longitude } = pos.coords;
                const url = `https://maps.google.com/?q=${latitude},${longitude}`;
                $('#sos-location').innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s-8-4.5-8-11.8A8 8 0 0 1 12 2a8 8 0 0 1 8 8.2c0 7.3-8 11.8-8 11.8z"/><circle cx="12" cy="10" r="3"/></svg><a href="${url}" target="_blank" style="color:#22d3ee">${latitude.toFixed(5)}, ${longitude.toFixed(5)}</a>`;
            }, () => {}, { enableHighAccuracy: true, timeout: 5000 });
        }
    }

    function sendSOSSMS() {
        if (!state.personalContacts.length) { showToast('No emergency contacts!', 'error'); return; }
        const phones = state.personalContacts.map(c => c.phone).join(',');
        window.open(`sms:${phones}?body=${encodeURIComponent('🆘 EMERGENCY! I need help! — Transit Buddy SOS')}`, '_blank');
    }

    function toggleAlarm() { state.alarmOscillator ? stopAlarm() : startAlarm(); }
    function startAlarm() {
        try {
            state.alarmCtx = new (window.AudioContext || window.webkitAudioContext)();
            state.alarmOscillator = state.alarmCtx.createOscillator();
            const gain = state.alarmCtx.createGain(); state.alarmOscillator.connect(gain); gain.connect(state.alarmCtx.destination);
            state.alarmOscillator.type = 'square'; state.alarmOscillator.frequency.value = 800; gain.gain.value = 0.3;
            const now = state.alarmCtx.currentTime;
            for (let i = 0; i < 100; i++) { state.alarmOscillator.frequency.setValueAtTime(800, now + i * 0.5); state.alarmOscillator.frequency.linearRampToValueAtTime(1200, now + i * 0.5 + 0.25); }
            state.alarmOscillator.start(); $('#sos-alarm-btn span').textContent = 'Stop Alarm';
        } catch { showToast('Alarm failed', 'error'); }
    }
    function stopAlarm() {
        if (state.alarmOscillator) { try { state.alarmOscillator.stop(); state.alarmOscillator.disconnect(); } catch {} state.alarmOscillator = null; }
        if (state.alarmCtx) { state.alarmCtx.close(); state.alarmCtx = null; }
        const btn = $('#sos-alarm-btn span'); if (btn) btn.textContent = 'Sound Alarm';
    }

    // ============================================
    // PARTICLES & SW
    // ============================================
    function initParticles() {
        const c = $('#hero-particles'); if (!c) return;
        for (let i = 0; i < 20; i++) { const p = document.createElement('div'); p.className = 'particle'; const s = Math.random() * 4 + 2; p.style.cssText = `width:${s}px;height:${s}px;left:${Math.random() * 100}%;animation-duration:${Math.random() * 15 + 10}s;animation-delay:${Math.random() * 10}s;`; p.style.background = ['var(--accent-primary)', 'var(--accent-secondary)', 'var(--accent-safety)'][Math.floor(Math.random() * 3)]; c.appendChild(p); }
    }

    function registerSW() { if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {}); }

    // ============================================
    // LIVE SAFETY FEED
    // ============================================
    function initLiveFeed() {
        $$('.feed-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                $$('.feed-filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.feedFilter = btn.dataset.filter;
                renderLiveFeed();
            });
        });
    }

    function renderLiveFeed() {
        const feed = $('#live-feed-list');
        if (!feed) return;
        let zones = [...state.dangerZones];

        // Filter based on selected mode
        if (state.feedFilter === 'ward' && state.userWard) {
            zones = zones.filter(z => z.wardId === state.userWard.id);
        } else if (state.feedFilter === 'nearby' && state.userLocation) {
            zones = zones.filter(z => {
                const dist = turf.distance(turf.point([state.userLocation.lng, state.userLocation.lat]), turf.point([z.lng, z.lat]), { units: 'kilometers' });
                return dist <= CONFIG.NOTIFICATION_RADIUS_KM;
            });
        }

        // Update feed count
        const countEl = $('#feed-count');
        if (countEl) countEl.textContent = zones.length;

        if (!zones.length) {
            feed.innerHTML = '<div class="empty-state"><p>No incidents in your area. Stay safe! ✅</p></div>';
            return;
        }

        feed.innerHTML = zones.slice(0, 50).map(z => {
            const cat = z.category || z.type;
            const p = z.priority || getCategoryPriority(cat);
            const pColor = PRIORITY_COLORS[p] || '#22c55e';
            return `<div class="feed-card" style="border-left: 4px solid ${pColor}">
                <div class="feed-card-header">
                    <span class="feed-card-category">${getCategoryLabel(cat)}</span>
                    <span class="feed-card-time">${formatTimeAgo(z.timestamp)}</span>
                </div>
                <div class="feed-card-location">📍 ${z.location}</div>
                ${z.description ? `<div class="feed-card-desc">${z.description}</div>` : ''}
                ${z.imageBase64 ? `<img class="feed-card-image" src="${z.imageBase64}" alt="Incident photo">` : ''}
                <div class="feed-card-footer">
                    <span class="feed-priority-badge ${getPriorityClass(p)}">${getPriorityLabel(p)}</span>
                    <span class="feed-status-badge ${getStatusClass(z.status)}">${z.status || 'Submitted'}</span>
                    ${getVerificationBadge(z.confirmCount, z.rejectCount)}
                </div>
                <div class="feed-card-authority">
                    ${z.authorityName ? `<span>🏛️ Assigned to: ${z.authorityName}</span>` : ''}
                    ${z.wardName ? `<span class="feed-ward-tag">${z.wardName}</span>` : ''}
                </div>
            </div>`;
        }).join('');
    }

    // ============================================
    // WARD DASHBOARD
    // ============================================
    function renderDashboard() {
        const container = $('#dashboard-content');
        if (!container) return;

        const wardZones = state.userWard
            ? state.dangerZones.filter(z => z.wardId === state.userWard.id)
            : state.dangerZones;

        const total = wardZones.length;
        const pending = wardZones.filter(z => (z.status || 'Submitted') === 'Submitted').length;
        const inProgress = wardZones.filter(z => z.status === 'In Progress').length;
        const resolved = wardZones.filter(z => z.status === 'Resolved').length;

        // Stats
        const statsEl = $('#dash-total'); if (statsEl) statsEl.textContent = total;
        const pendEl = $('#dash-pending'); if (pendEl) pendEl.textContent = pending;
        const progEl = $('#dash-progress'); if (progEl) progEl.textContent = inProgress;
        const resEl = $('#dash-resolved'); if (resEl) resEl.textContent = resolved;

        // Ward info
        const wardInfo = $('#dash-ward-info');
        if (wardInfo && state.userWard) {
            wardInfo.innerHTML = `<div class="dash-ward-name">🏛️ ${state.userWard.name} Ward</div><div class="dash-ward-auth">Authority: ${state.userWard.authority}</div>`;
        } else if (wardInfo) {
            wardInfo.innerHTML = `<div class="dash-ward-name">📍 All Pune</div><div class="dash-ward-auth">Enable location for ward-specific data</div>`;
        }

        // Category breakdown
        const catChart = $('#dash-category-chart');
        if (catChart) {
            const catCounts = {};
            wardZones.forEach(z => {
                const cat = z.category || z.type || 'other';
                catCounts[cat] = (catCounts[cat] || 0) + 1;
            });
            const sorted = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
            const maxCount = sorted.length ? sorted[0][1] : 1;
            catChart.innerHTML = sorted.map(([cat, count]) => {
                const pct = Math.round(count / maxCount * 100);
                const catInfo = CATEGORIES[cat] || { icon: '📋', label: cat };
                const p = catInfo.priority || 'LOW';
                return `<div class="dash-bar-row">
                    <span class="dash-bar-label">${catInfo.icon} ${catInfo.label}</span>
                    <div class="dash-bar-track"><div class="dash-bar-fill" style="width:${pct}%;background:${PRIORITY_COLORS[p]}"></div></div>
                    <span class="dash-bar-count">${count}</span>
                </div>`;
            }).join('');
        }

        // Recent reports
        const recentList = $('#dash-recent');
        if (recentList) {
            const recent = wardZones.slice(0, 8);
            recentList.innerHTML = recent.length ? recent.map(z => {
                const cat = z.category || z.type;
                return `<div class="dash-recent-item">
                    <span class="dash-recent-cat">${getCategoryLabel(cat)}</span>
                    <span class="dash-recent-loc">${z.location}</span>
                    <span class="feed-status-badge ${getStatusClass(z.status)}">${z.status || 'Submitted'}</span>
                    <span class="dash-recent-time">${formatTimeAgo(z.timestamp)}</span>
                </div>`;
            }).join('') : '<p class="text-muted" style="padding:16px;font-size:0.85rem">No reports in this ward yet.</p>';
        }
    }

    // ============================================
    // USER LOCATION INIT
    // ============================================
    async function initUserLocation() {
        const loc = await getUserLocation();
        if (loc) {
            state.userLocation = loc;
            state.userWard = getWardForLocation(loc.lat, loc.lng);
        }
    }

    // ============================================
    // INIT
    // ============================================
    function init() {
        initTheme();
        initAuth();
        initProfile();
        initNavigation();
        initReportSystem();
        initCommunityNetwork();
        initRideTracking();
        initPersonalContacts();
        initSOS();
        initParticles();
        initLiveFeed();
        registerSW();
        initUserLocation();
        state.votedReports = loadFromStorage(CONFIG.STORAGE_KEYS.VOTED_REPORTS, []);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
