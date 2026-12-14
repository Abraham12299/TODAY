/* =========================================================
   DUKETENNIS — Accra Tennis Club app
   Firebase (Auth + Firestore) · Leaflet map · Chart.js analytics
   ========================================================= */

// ===================== FIREBASE CONFIG =====================
const firebaseConfig = {
  apiKey: "AIzaSyAbWWK4e0TGCFoBQIgofxwUlgdHh1ty70o",
  authDomain: "duketennis-gh.firebaseapp.com",
  databaseURL: "https://duketennis-gh-default-rtdb.firebaseio.com",
  projectId: "duketennis-gh",
  storageBucket: "duketennis-gh.firebasestorage.app",
  messagingSenderId: "1060208106177",
  appId: "1:1060208106177:web:cb703ca666a492688b5240",
  measurementId: "G-1W1L3JMZ82"
};

const ADMIN_EMAILS = [
  'abrahamsosu16@gmail.com',
  'abrahamsosu59@gmail.com',
  'duketennis4@gmail.com'
];

// Club defaults — the coach can move the pin and edit these from the Courts screen.
const CLUB_DEFAULTS = {
  name: 'Rolider Sports Complex',
  address: 'Accra, Ghana',
  lat: 5.6037,
  lng: -0.1870,
  zoom: 15,
  hours: 'Mon – Sun · 6:00am – 8:00pm',
  phone: '',
  courts: 'Hard courts · floodlit evening play',
  notes: '',
  locationSet: false
};

const PROGRAMS = [
  { name: 'Private Lesson', desc: '1-on-1 with the coach' },
  { name: 'Group Lesson', desc: 'Small group drills' },
  { name: 'Kids Training', desc: 'Juniors programme' },
  { name: 'Cardio Tennis', desc: 'High-energy fitness' }
];
const SESSION_HOURS = Array.from({ length: 14 }, (_, i) => 6 + i); // 06:00 – 19:00 starts
const BOOK_AHEAD_HOURS = 48;
const CANCEL_NOTICE_HOURS = 6;
const SKILLS = ['Beginner', 'Intermediate', 'Advanced', 'Competitive'];

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const FV = firebase.firestore.FieldValue;
try { db.enablePersistence({ synchronizeTabs: true }).catch(() => {}); } catch (e) { /* offline cache unavailable */ }

// ===================== GLOBAL STATE =====================
let currentUser = null;
let userProfile = null;
let currentScreen = null;
let renderSeq = 0;
let screenCleanups = [];
let allUsersCache = [];
let clientAttendanceMonth = monthKeyOf(new Date());
let adminAttendanceMonth = monthKeyOf(new Date());
let notifications = [];
let unreadCount = 0;
let notifUnsub = null;
let notifReady = false;
let pendingDirectTo = null;
let pendingConversation = null;
let onboardingPhoto = undefined; // undefined = unchanged, null = removed, string = data URL

// ===================== ICONS =====================
const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  megaphone: '<path d="M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>',
  bell: '<path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z"/><path d="M17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/>',
  live: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 010 8.4M7.8 16.2a6 6 0 010-8.4M19.1 4.9a10 10 0 010 14.2M4.9 19.1a10 10 0 010-14.2"/>',
  chat: '<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>',
  map: '<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>',
  user: '<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  users: '<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  chart: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
  star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><path d="M9 14l2 2 4-4"/>',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>',
  moon: '<path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>',
  logout: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
  locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/>',
  nav: '<path d="M3 11l19-9-9 19-2-8-8-2z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  phone: '<path d="M22 16.92v3a2 2 0 01-2.18 2 19.8 19.8 0 01-8.63-3.07 19.5 19.5 0 01-6-6A19.8 19.8 0 012.12 4.18 2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>'
};
function icon(name, cls = '') {
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

// ===================== UTILITIES =====================
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const h = escapeHtml;

function pad(n) { return String(n).padStart(2, '0'); }
function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function monthKeyOf(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  return monthKeyOf(new Date(y, m - 1 + delta, 1));
}
function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}
function toDate(ts) {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate();
  const d = new Date(ts);
  return isNaN(d) ? null : d;
}
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d)) return h(dateStr);
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
function formatDateTime(d) {
  d = toDate(d);
  if (!d) return '';
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function timeAgo(d) {
  d = toDate(d);
  if (!d) return 'just now';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
function displayName(u) { return (u && (u.username || u.name)) || 'Player'; }
function initials(name) {
  return String(name || '?').trim().split(/[\s_.-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
}
function avatarHtml(u, size = '') {
  const cls = `avatar ${size ? 'avatar-' + size : ''}`;
  if (u && u.photoURL) return `<div class="${cls}"><img src="${h(u.photoURL)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>`;
  return `<div class="${cls}">${h(initials(displayName(u)))}</div>`;
}
function isAdmin() { return !!userProfile && userProfile.role === 'admin'; }
function loadingHtml() { return '<div class="loading"><div class="spinner"></div></div>'; }
function emptyHtml(text) { return `<div class="empty">${h(text)}</div>`; }
function statusBadge(status) {
  const map = { booked: 'badge-green', attended: 'badge-blue', cancelled: 'badge-red', 'no-show': 'badge-yellow' };
  return `<span class="badge ${map[status] || 'badge-yellow'}">${h(status || 'unknown')}</span>`;
}
function stars(n) { n = Math.round(n || 0); return `<span class="stars" aria-label="${n} out of 5">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`; }
function getDecayedPoints(points, lastActive) {
  points = Number(points) || 0;
  const lastDate = toDate(lastActive);
  if (!lastDate) return points;
  const diffWeeks = Math.floor((Date.now() - lastDate.getTime()) / (7 * 24 * 60 * 60 * 1000));
  if (diffWeeks <= 8) return points;
  return Math.max(0, Math.round(points * Math.pow(0.9, diffWeeks - 8)));
}
function bookingStart(b) {
  const at = toDate(b.startAt);
  if (at) return at;
  const t = b.time || '08:00';
  return new Date(`${b.date}T${t}:00`);
}
function weekBounds(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const day = (d.getDay() + 6) % 7; // Monday = 0
  const start = new Date(d); start.setDate(d.getDate() - day);
  const end = new Date(start); end.setDate(start.getDate() + 6);
  return [ymd(start), ymd(end)];
}
function normalizeSession(s) {
  if (s === true || s === 'attended') return 'attended';
  if (s === 'booked') return 'booked';
  return 'none';
}
function chunk(arr, size) { const out = []; for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size)); return out; }
function friendlyError(e) {
  const code = e && e.code;
  if (code === 'permission-denied') return 'You don\'t have permission to do that. (Check the Firestore security rules.)';
  if (code === 'unavailable') return 'You appear to be offline. Try again when connected.';
  return (e && e.message) || 'Something went wrong.';
}

// ---------- Toasts ----------
function toast(message, type = '') {
  const root = $('#toastRoot');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 3200);
  setTimeout(() => el.remove(), 3600);
}

// ---------- Modals ----------
function openModal(innerHtml, { onClose } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'overlay';
  wrap.innerHTML = `<div class="sheet-card" role="dialog" aria-modal="true">${innerHtml}</div>`;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', esc); if (onClose) onClose(); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  document.addEventListener('keydown', esc);
  $('#modalRoot').appendChild(wrap);
  const first = wrap.querySelector('input, select, textarea');
  if (first && window.matchMedia('(pointer: fine)').matches) setTimeout(() => first.focus(), 50);
  return { el: wrap, close };
}
function confirmModal(message, { title = 'Please confirm', okText = 'Confirm', danger = false } = {}) {
  return new Promise(resolve => {
    let done = false;
    const m = openModal(`
      <h3>${h(title)}</h3>
      <p class="muted" style="margin:8px 0 18px;white-space:pre-wrap;">${h(message)}</p>
      <div class="form-actions">
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${h(okText)}</button>
        <button class="btn btn-ghost" data-cancel>Cancel</button>
      </div>`, { onClose: () => { if (!done) resolve(false); } });
    m.el.querySelector('[data-ok]').onclick = () => { done = true; m.close(); resolve(true); };
    m.el.querySelector('[data-cancel]').onclick = () => { done = true; m.close(); resolve(false); };
  });
}

async function withBusy(btn, fn) {
  if (!btn) return fn();
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>';
  try { return await fn(); }
  finally { btn.disabled = false; btn.innerHTML = old; }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (err) { /* ignore */ }
    ta.remove();
  }
  toast('Copied to clipboard', 'success');
}

function compressImage(file, max = 256, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('Please choose an image file.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image.'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const side = Math.round(Math.min(img.width, img.height) * scale);
        const canvas = document.createElement('canvas');
        canvas.width = side; canvas.height = side;
        const ctx = canvas.getContext('2d');
        // centre-crop to a square
        const sSide = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - sSide) / 2, (img.height - sSide) / 2, sSide, sSide, 0, 0, side, side);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function haversineKm(a, b) {
  const R = 6371, toRad = x => x * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// ---------- Screen lifecycle ----------
function onCleanup(fn) { screenCleanups.push(fn); }
function runCleanups() {
  screenCleanups.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } });
  screenCleanups = [];
}
function stale(seq) { return seq !== renderSeq; }

// ---------- Data helpers ----------
async function loadUsers(force = false) {
  if (!force && allUsersCache.length) return allUsersCache;
  const snap = await db.collection('users').get();
  allUsersCache = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
  return allUsersCache;
}
function userById(uid) { return allUsersCache.find(u => u.uid === uid); }

async function notify(userId, title, body, type = 'info', link = '') {
  try {
    await db.collection('notifications').add({
      userId, title, body, type, link, readBy: [],
      createdAt: FV.serverTimestamp()
    });
  } catch (e) { console.warn('Notification not sent:', e); }
}

async function getClubSettings() {
  try {
    const snap = await db.collection('settings').doc('club').get();
    return { ...CLUB_DEFAULTS, ...(snap.exists ? snap.data() : {}) };
  } catch (e) { return { ...CLUB_DEFAULTS }; }
}

// ===================== THEME =====================
function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
function updateThemeIcon() {
  const btn = $('#themeToggleBtn');
  if (btn) btn.innerHTML = icon(currentTheme() === 'dark' ? 'sun' : 'moon');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', currentTheme() === 'dark' ? '#0E0F0D' : '#CCFF00');
}
function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('dt-theme', next); } catch (e) { /* ignore */ }
  updateThemeIcon();
  if (currentScreen === 'admin-analytics') renderCurrentScreen();
}
$('#themeToggleBtn').addEventListener('click', toggleTheme);
updateThemeIcon();

// ===================== AUTH =====================
function isStandalone() {
  return window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

$('#googleSignInBtn').addEventListener('click', async () => {
  const provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    if (isStandalone()) { await auth.signInWithRedirect(provider); return; }
    await auth.signInWithPopup(provider);
  } catch (error) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'].includes(error.code)) {
      try { await auth.signInWithRedirect(provider); } catch (e2) { toast('Sign-in failed: ' + e2.message, 'error'); }
    } else if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error.code)) {
      console.error('Google sign-in error:', error);
      toast('Google sign-in failed: ' + error.message, 'error');
    }
  }
});
auth.getRedirectResult().catch(e => { if (e && e.code) toast('Sign-in failed: ' + e.message, 'error'); });

$('#emailLoginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  await withBusy(btn, async () => {
    try {
      await auth.signInWithEmailAndPassword($('#loginEmail').value.trim(), $('#loginPassword').value);
    } catch (err) { toast('Sign-in failed: ' + err.message, 'error'); }
  });
});
$('#resetPasswordBtn').addEventListener('click', async () => {
  const email = $('#loginEmail').value.trim();
  if (!email) return toast('Enter your email first.', 'error');
  try { await auth.sendPasswordResetEmail(email); toast('Password reset email sent.', 'success'); }
  catch (err) { toast(err.message, 'error'); }
});

async function signOut() {
  if (!(await confirmModal('Sign out of DUKETENNIS?', { okText: 'Sign out' }))) return;
  await auth.signOut();
}
$('#sideSignOutBtn').innerHTML = `${icon('logout')}<span class="lbl">Sign out</span>`;
$('#sideSignOutBtn').addEventListener('click', signOut);
$('#topAvatarBtn').addEventListener('click', () => navigateTo('profile'));
$('#topBellBtn').addEventListener('click', () => navigateTo('alerts'));

auth.onAuthStateChanged(async (user) => {
  if (user) {
    currentUser = user;
    try {
      await ensureUserProfile(user);
      $('#authScreen').hidden = true;
      $('#appScreen').hidden = false;
      $('#bottomNav').hidden = false;
      buildNav();
      updateTopAvatar();
      startNotificationListener();
      if (!userProfile.gender || !userProfile.username || !String(userProfile.username).trim()) showOnboarding();
      else hideOnboarding();
      const fromHash = location.hash.replace('#', '');
      navigateTo(SCREENS[fromHash] && canSee(fromHash) ? fromHash : defaultScreen(), true);
    } catch (error) {
      console.error('Profile loading error:', error);
      toast('Error loading profile: ' + friendlyError(error), 'error');
      auth.signOut();
    }
  } else {
    runCleanups();
    if (notifUnsub) { notifUnsub(); notifUnsub = null; }
    currentUser = null; userProfile = null; allUsersCache = []; notifications = []; unreadCount = 0; notifReady = false;
    currentScreen = null;
    $('#authScreen').hidden = false;
    $('#appScreen').hidden = true;
    $('#bottomNav').hidden = true;
    $('#moreSheet').hidden = true;
    hideOnboarding();
  }
});

async function ensureUserProfile(user) {
  const userRef = db.collection('users').doc(user.uid);
  const docSnap = await userRef.get();
  const shouldBeAdmin = ADMIN_EMAILS.includes((user.email || '').toLowerCase());
  if (docSnap.exists) {
    userProfile = { uid: user.uid, ...docSnap.data() };
    const patch = { lastActive: FV.serverTimestamp() };
    if (shouldBeAdmin && userProfile.role !== 'admin') { patch.role = 'admin'; userProfile.role = 'admin'; }
    if (!userProfile.photoURL && user.photoURL) { patch.photoURL = user.photoURL; userProfile.photoURL = user.photoURL; }
    try { await userRef.update(patch); } catch (e) { /* non-critical */ }
  } else {
    const newProfile = {
      uid: user.uid,
      email: user.email || '',
      name: user.displayName || 'Tennis Player',
      photoURL: user.photoURL || '',
      role: shouldBeAdmin ? 'admin' : 'client',
      skillCategory: 'Beginner',
      weeklySessions: 1,
      points: 0,
      matchesWon: 0,
      matchesLost: 0,
      username: '',
      usernameLower: '',
      gender: '',
      lastActive: FV.serverTimestamp(),
      createdAt: FV.serverTimestamp()
    };
    await userRef.set(newProfile);
    userProfile = { ...newProfile };
  }
}

function updateTopAvatar() {
  $('#topAvatarBtn').innerHTML = avatarHtml(userProfile);
}

// ===================== ONBOARDING =====================
function showOnboarding() {
  onboardingPhoto = undefined;
  $('#genderInput').value = userProfile.gender || '';
  $('#usernameInput').value = userProfile.username || '';
  $('#usernameError').textContent = '';
  $('#onboardAvatarPreview').outerHTML = `<div class="avatar avatar-xl" id="onboardAvatarPreview">${userProfile.photoURL ? `<img src="${h(userProfile.photoURL)}" alt="" referrerpolicy="no-referrer">` : h(initials(userProfile.name))}</div>`;
  $('#onboardingOverlay').hidden = false;
}
function hideOnboarding() { $('#onboardingOverlay').hidden = true; }

$('#profilePicInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    onboardingPhoto = await compressImage(file);
    $('#onboardAvatarPreview').innerHTML = `<img src="${onboardingPhoto}" alt="">`;
  } catch (err) { $('#usernameError').textContent = err.message; }
});

async function isUsernameTaken(username) {
  const lower = username.toLowerCase();
  const [a, b] = await Promise.all([
    db.collection('users').where('usernameLower', '==', lower).get(),
    db.collection('users').where('username', '==', username).get()
  ]);
  return [...a.docs, ...b.docs].some(d => d.id !== userProfile.uid);
}
function validUsername(u) { return /^[A-Za-z0-9_.-]{3,24}$/.test(u); }

$('#saveUsernameBtn').addEventListener('click', async (e) => {
  const username = $('#usernameInput').value.trim();
  const gender = $('#genderInput').value;
  const errorEl = $('#usernameError');
  errorEl.textContent = '';
  if (!gender) { errorEl.textContent = 'Please select your gender.'; return; }
  if (!validUsername(username)) { errorEl.textContent = 'Username: 3–24 letters, numbers, _ . or -'; return; }
  await withBusy(e.currentTarget, async () => {
    try {
      if (await isUsernameTaken(username)) { errorEl.textContent = 'Username already taken. Please choose another.'; return; }
      const patch = { username, usernameLower: username.toLowerCase(), gender };
      if (onboardingPhoto !== undefined) patch.photoURL = onboardingPhoto || '';
      await db.collection('users').doc(userProfile.uid).update(patch);
      Object.assign(userProfile, patch);
      updateTopAvatar();
      hideOnboarding();
      toast('Profile saved. Welcome!', 'success');
      renderCurrentScreen();
    } catch (err) { errorEl.textContent = friendlyError(err); }
  });
});

// ===================== NAVIGATION =====================
const CLIENT_NAV = [
  { id: 'dashboard', label: 'Home', icon: 'home', primary: true },
  { id: 'booking', label: 'Book', icon: 'calendar', primary: true },
  { id: 'map', label: 'Courts', icon: 'map', primary: true },
  { id: 'messages', label: 'Chat', icon: 'chat', primary: true },
  { id: 'bookings', label: 'My Bookings', icon: 'list' },
  { id: 'live', label: 'Live', icon: 'live' },
  { id: 'rankings', label: 'Rankings', icon: 'trophy' },
  { id: 'announcements', label: 'News', icon: 'megaphone' },
  { id: 'alerts', label: 'Alerts', icon: 'bell' },
  { id: 'profile', label: 'Profile', icon: 'user' }
];
const ADMIN_NAV = [
  { id: 'admin-home', label: 'Home', icon: 'home', primary: true },
  { id: 'admin-bookings', label: 'Bookings', icon: 'list', primary: true },
  { id: 'admin-attendance', label: 'Attendance', icon: 'clipboard', primary: true },
  { id: 'messages', label: 'Chat', icon: 'chat', primary: true },
  { id: 'admin-live', label: 'Live', icon: 'live' },
  { id: 'map', label: 'Courts', icon: 'map' },
  { id: 'admin-announcements', label: 'News', icon: 'megaphone' },
  { id: 'admin-users', label: 'Users', icon: 'users' },
  { id: 'admin-rankings', label: 'Rankings', icon: 'trophy' },
  { id: 'admin-reviews', label: 'Reviews', icon: 'star' },
  { id: 'admin-analytics', label: 'Analytics', icon: 'chart' },
  { id: 'alerts', label: 'Alerts', icon: 'bell' },
  { id: 'profile', label: 'Profile', icon: 'user' }
];

function navItems() { return isAdmin() ? ADMIN_NAV : CLIENT_NAV; }
function defaultScreen() { return isAdmin() ? 'admin-home' : 'dashboard'; }
function canSee(id) { return navItems().some(n => n.id === id); }
function badgeHtml(id) {
  if (id === 'alerts' && unreadCount > 0) return `<span class="badge-dot">${unreadCount > 99 ? '99+' : unreadCount}</span>`;
  return '';
}

function buildNav() {
  const items = navItems();
  $('#sideNavLinks').innerHTML = items.map(n => `
    <button class="side-link" data-nav="${n.id}" title="${h(n.label)}" type="button">${icon(n.icon)}<span class="lbl">${h(n.label)}</span>${badgeHtml(n.id)}</button>
  `).join('');
  const primary = items.filter(n => n.primary);
  const secondary = items.filter(n => !n.primary);
  const moreBadge = unreadCount > 0 ? `<span class="badge-dot">${unreadCount > 99 ? '99+' : unreadCount}</span>` : '';
  $('#bottomNav').innerHTML = primary.map(n => `
    <button class="nav-btn" data-nav="${n.id}" type="button">${icon(n.icon)}<span class="lbl">${h(n.label)}</span>${badgeHtml(n.id)}</button>
  `).join('') + `<button class="nav-btn" data-more type="button">${icon('more')}<span class="lbl">More</span>${moreBadge}</button>`;
  $('#moreGrid').innerHTML = secondary.map(n => `
    <button class="more-item" data-nav="${n.id}" type="button">${icon(n.icon)}<span>${h(n.label)}</span>${badgeHtml(n.id)}</button>
  `).join('');
  $('#topBellBtn').innerHTML = icon('bell') + badgeHtml('alerts');
  markActiveNav();
}
function markActiveNav() {
  $$('[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === currentScreen));
  const secondaryIds = navItems().filter(n => !n.primary).map(n => n.id);
  const moreBtn = $('#bottomNav [data-more]');
  if (moreBtn) moreBtn.classList.toggle('active', secondaryIds.includes(currentScreen));
}

document.addEventListener('click', (e) => {
  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) { $('#moreSheet').hidden = true; navigateTo(navBtn.dataset.nav); return; }
  if (e.target.closest('[data-more]')) { $('#moreSheet').hidden = false; return; }
});
$('#moreSheet').addEventListener('click', (e) => { if (e.target.id === 'moreSheet') $('#moreSheet').hidden = true; });

function navigateTo(screen, replace = false) {
  if (!SCREENS[screen] || !canSee(screen)) screen = defaultScreen();
  if (location.hash.replace('#', '') !== screen) {
    if (replace) history.replaceState(null, '', '#' + screen);
    else { location.hash = screen; return; } // hashchange renders
  }
  currentScreen = screen;
  renderCurrentScreen();
}
window.addEventListener('hashchange', () => {
  if (!userProfile) return;
  const s = location.hash.replace('#', '');
  currentScreen = SCREENS[s] && canSee(s) ? s : defaultScreen();
  renderCurrentScreen();
});
window.navigateTo = navigateTo;

async function renderCurrentScreen() {
  if (!currentUser || !userProfile) return;
  runCleanups();
  const seq = ++renderSeq;
  const def = SCREENS[currentScreen] || SCREENS[defaultScreen()];
  markActiveNav();
  $('#pageTitle').textContent = def.title;
  document.title = `${def.title} · DUKETENNIS`;
  const content = $('#mainContent');
  content.innerHTML = loadingHtml();
  content.scrollTop = 0;
  window.scrollTo({ top: 0 });
  try {
    await def.render(content, seq);
  } catch (error) {
    console.error(error);
    if (!stale(seq)) content.innerHTML = `<div class="card"><h3>Couldn't load this page</h3><p class="muted">${h(friendlyError(error))}</p><div class="form-actions"><button class="btn btn-outline" data-action="retry">Try again</button></div></div>`;
  }
}

// ===================== DELEGATED ACTIONS =====================
const ACTIONS = {
  retry: () => renderCurrentScreen(),
  nav: (el) => navigateTo(el.dataset.target)
};
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (!fn) return;
  e.preventDefault();
  e.stopPropagation();
  try { await fn(el, e); }
  catch (err) { console.error(err); toast(friendlyError(err), 'error'); }
});

// ===================== NOTIFICATIONS =====================
function startNotificationListener() {
  if (notifUnsub) notifUnsub();
  notifReady = false;
  const targets = [userProfile.uid, 'all'];
  if (isAdmin()) targets.push('admins');
  notifUnsub = db.collection('notifications').where('userId', 'in', targets).onSnapshot(snap => {
    const cutoff = Date.now() - 60 * 24 * 3600 * 1000;
    if (notifReady) {
      snap.docChanges().forEach(ch => {
        if (ch.type === 'added' && !ch.doc.metadata.hasPendingWrites) {
          const n = ch.doc.data();
          if (!(n.readBy || []).includes(userProfile.uid) && currentScreen !== 'alerts') toast(`🔔 ${n.title}`);
        }
      });
    }
    notifReady = true;
    notifications = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(n => { const d = toDate(n.createdAt); return !d || d.getTime() > cutoff; })
      .sort((a, b) => (toDate(b.createdAt) || new Date()) - (toDate(a.createdAt) || new Date()));
    unreadCount = notifications.filter(n => !(n.readBy || []).includes(userProfile.uid)).length;
    buildNav();
    if (currentScreen === 'alerts') renderAlertsList();
  }, err => console.warn('Notifications unavailable:', err));
}

const ALERT_ICONS = { booking: 'calendar', announcement: 'megaphone', match: 'trophy', live: 'live', message: 'chat', attendance: 'clipboard', info: 'info' };

async function renderAlerts(container) {
  container.innerHTML = `
    <div class="card">
      <div class="row-between" style="margin-bottom:6px;">
        <h3 style="margin:0;">Notifications</h3>
        <button class="btn btn-ghost btn-sm" data-action="alerts-read-all">Mark all read</button>
      </div>
      <div id="alertsList"></div>
    </div>`;
  renderAlertsList();
}
function renderAlertsList() {
  const list = $('#alertsList');
  if (!list) return;
  if (!notifications.length) { list.innerHTML = emptyHtml('You\'re all caught up. Booking updates, coach news, match results and live scores will appear here.'); return; }
  list.innerHTML = notifications.map(n => {
    const unread = !(n.readBy || []).includes(userProfile.uid);
    return `<div class="alert-item ${unread ? 'unread' : ''}" data-action="alert-open" data-id="${n.id}" data-link="${h(n.link || '')}">
      <div class="alert-ico">${icon(ALERT_ICONS[n.type] || 'info')}</div>
      <div class="grow"><h4>${h(n.title)}</h4><p>${h(n.body)}</p><small class="muted">${timeAgo(n.createdAt)}</small></div>
    </div>`;
  }).join('');
}
ACTIONS['alert-open'] = async (el) => {
  db.collection('notifications').doc(el.dataset.id).update({ readBy: FV.arrayUnion(userProfile.uid) }).catch(() => {});
  if (el.dataset.link && canSee(el.dataset.link)) navigateTo(el.dataset.link);
};
ACTIONS['alerts-read-all'] = async () => {
  const unread = notifications.filter(n => !(n.readBy || []).includes(userProfile.uid));
  for (const part of chunk(unread, 400)) {
    const batch = db.batch();
    part.forEach(n => batch.update(db.collection('notifications').doc(n.id), { readBy: FV.arrayUnion(userProfile.uid) }));
    await batch.commit();
  }
  toast('All caught up', 'success');
};

// ===================== CLIENT DASHBOARD =====================
async function loadAttendance(uid, monthKey, totalSlots) {
  const snap = await db.collection('attendance').doc(`${uid}_${monthKey}`).get();
  let sessions = Array(totalSlots).fill('none');
  if (snap.exists) {
    sessions = (snap.data().sessions || []).map(normalizeSession);
    while (sessions.length < totalSlots) sessions.push('none');
    if (sessions.length > totalSlots) sessions = sessions.slice(0, totalSlots);
  }
  return sessions;
}

async function renderClientDashboard(container, seq) {
  const monthKey = clientAttendanceMonth;
  const weeklyLimit = userProfile.weeklySessions || 1;
  const totalSessions = weeklyLimit * 4;
  const todayStr = ymd(new Date());

  const [sessions, bookingsSnap, reviewsSnap, annSnap, liveSnap, club] = await Promise.all([
    loadAttendance(userProfile.uid, monthKey, totalSessions),
    db.collection('bookings').where('userId', '==', userProfile.uid).get(),
    db.collection('reviews').where('userId', '==', userProfile.uid).get(),
    db.collection('announcements').orderBy('createdAt', 'desc').limit(3).get(),
    db.collection('liveMatches').where('status', '==', 'live').get().catch(() => ({ docs: [] })),
    getClubSettings()
  ]);
  if (stale(seq)) return;

  const attendedCount = sessions.filter(s => s === 'attended').length;
  const bookings = bookingsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const upcoming = bookings.filter(b => b.status === 'booked' && b.date >= todayStr).sort((a, b) => bookingStart(a) - bookingStart(b));
  const reviewedIds = new Set(reviewsSnap.docs.map(d => d.data().bookingId));
  const pendingReviews = bookings.filter(b => b.status === 'attended' && !reviewedIds.has(b.id)).slice(0, 5);
  const announcements = annSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const liveCount = liveSnap.docs.length;
  const progress = totalSessions ? Math.min(100, Math.round((attendedCount / totalSessions) * 100)) : 0;
  const pts = getDecayedPoints(userProfile.points, userProfile.lastMatchAt || userProfile.lastActive);

  container.innerHTML = `
    <div class="card card-hero">
      <div class="row" style="gap:14px;position:relative;z-index:1;">
        ${avatarHtml(userProfile, 'xl')}
        <div class="grow">
          <h2>Welcome, ${h(displayName(userProfile))}</h2>
          <p class="muted">${h(userProfile.skillCategory || 'Beginner')} player · ${h(club.name)}</p>
        </div>
      </div>
      <div class="grid-stats" style="margin-top:16px;position:relative;z-index:1;">
        <div class="stat-card"><div class="value">${weeklyLimit}×</div><div class="label">per week</div></div>
        <div class="stat-card"><div class="value">${attendedCount}/${totalSessions}</div><div class="label">attended this month</div></div>
        <div class="stat-card"><div class="value">${pts}</div><div class="label">ranking points</div></div>
        <div class="stat-card"><div class="value">${userProfile.matchesWon || 0}-${userProfile.matchesLost || 0}</div><div class="label">match W-L</div></div>
      </div>
    </div>

    ${liveCount ? `<div class="card card-accent row-between" data-action="nav" data-target="live" style="cursor:pointer;">
      <div><span class="live-pulse">LIVE</span> <strong style="margin-left:6px;">${liveCount} match${liveCount > 1 ? 'es' : ''} in progress</strong></div>
      <span class="btn btn-dark btn-sm">Watch</span></div>` : ''}

    <div class="grid-2" style="margin-bottom:16px;">
      <button class="btn btn-primary" data-action="nav" data-target="booking">${icon('calendar', 'ico-sm')} Book a session</button>
      <button class="btn btn-outline" data-action="message-coach">${icon('chat', 'ico-sm')} Message coach</button>
    </div>

    ${pendingReviews.length ? `
      <div class="card card-accent">
        <h3>Rate your sessions</h3>
        <p class="muted small" style="margin-bottom:8px;">${pendingReviews.length} attended session(s) awaiting your review.</p>
        <div class="row">${pendingReviews.map(b => `<button class="btn btn-ghost btn-sm" data-action="review" data-id="${b.id}" data-date="${h(b.date)}" data-program="${h(b.programType)}">${icon('star', 'ico-sm')} ${h(b.programType)} · ${formatDate(b.date)}</button>`).join('')}</div>
      </div>` : ''}

    <div class="grid">
      <div class="card">
        <div class="row-between"><h3 style="margin:0;">Monthly attendance</h3><span class="badge badge-ball">${progress}%</span></div>
        <div class="month-nav mt">
          <button class="icon-btn" data-action="client-month" data-delta="-1" aria-label="Previous month">${icon('back')}</button>
          <input type="month" id="clientMonthPicker" value="${monthKey}">
          <button class="icon-btn" data-action="client-month" data-delta="1" aria-label="Next month" style="transform:scaleX(-1);">${icon('back')}</button>
        </div>
        <p class="mt"><strong>${attendedCount}</strong> of ${totalSessions} sessions in ${monthLabel(monthKey)}</p>
        <div class="progress"><div style="width:${progress}%"></div></div>
        <div class="dots">${sessions.map(s => `<div class="dot ${s}">${s === 'attended' ? '✓' : s === 'booked' ? 'B' : '–'}</div>`).join('')}</div>
        <div class="legend"><span><i style="background:#43A047"></i>Attended</span><span><i style="background:#F9A825"></i>Booked</span><span><i style="background:var(--gray-200)"></i>Not marked</span></div>
      </div>

      <div class="card">
        <div class="row-between"><h3 style="margin:0;">Upcoming sessions</h3><button class="btn btn-ghost btn-sm" data-action="nav" data-target="bookings">All</button></div>
        <div class="mt">${upcoming.length ? upcoming.slice(0, 4).map(b => `
          <div class="list-item">
            <div class="grow"><strong>${h(b.programType)}</strong><div class="meta">${formatDate(b.date)}${b.time ? ' · ' + h(b.time) : ''}</div></div>
            ${statusBadge(b.status)}
          </div>`).join('') : emptyHtml('No upcoming sessions. Book one!')}</div>
      </div>

      <div class="card">
        <div class="row-between"><h3 style="margin:0;">Find the courts</h3><button class="btn btn-ghost btn-sm" data-action="nav" data-target="map">Open map</button></div>
        <div id="miniMap" style="height:190px;border-radius:14px;margin-top:12px;overflow:hidden;cursor:pointer;" data-action="nav" data-target="map"></div>
        <p class="small muted mt">${h(club.address)}</p>
      </div>

      <div class="card">
        <div class="row-between"><h3 style="margin:0;">Coach announcements</h3><button class="btn btn-ghost btn-sm" data-action="nav" data-target="announcements">All</button></div>
        <div class="mt">${announcements.length ? announcements.map(a => `
          <div class="announcement-item"><h4>${h(a.title)}</h4><p>${h(a.body)}</p><small>${timeAgo(a.createdAt)}</small></div>`).join('') : emptyHtml('No announcements yet.')}</div>
      </div>
    </div>
  `;

  $('#clientMonthPicker').addEventListener('change', (e) => {
    if (e.target.value) { clientAttendanceMonth = e.target.value; renderCurrentScreen(); }
  });
  mountMiniMap($('#miniMap'), club);
}
ACTIONS['client-month'] = (el) => { clientAttendanceMonth = shiftMonth(clientAttendanceMonth, Number(el.dataset.delta)); renderCurrentScreen(); };
ACTIONS['message-coach'] = async () => {
  const users = await loadUsers(true);
  const coach = users.find(u => u.role === 'admin' && u.uid !== userProfile.uid);
  if (!coach) return toast('No coach account found yet.', 'error');
  pendingDirectTo = coach.uid;
  navigateTo('messages');
};

// ===================== REVIEWS =====================
ACTIONS.review = (el) => showReviewPrompt(el.dataset.id, el.dataset.date, el.dataset.program);
function showReviewPrompt(bookingId, date, programType) {
  let rating = 5;
  const m = openModal(`
    <h3>Rate your session</h3>
    <p class="muted">${h(programType)} · ${formatDate(date)}</p>
    <div class="star-input mt" id="starInput">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${i}" class="on" aria-label="${i} stars">★</button>`).join('')}</div>
    <label for="reviewComment">Comment (optional)</label>
    <textarea id="reviewComment" rows="3" placeholder="What went well? What could be better?"></textarea>
    <div class="form-actions"><button class="btn btn-primary" id="submitReviewBtn">Submit review</button><button class="btn btn-ghost" id="cancelReviewBtn">Cancel</button></div>
  `);
  const paint = () => $$('#starInput button', m.el).forEach(b => b.classList.toggle('on', Number(b.dataset.star) <= rating));
  $$('#starInput button', m.el).forEach(b => b.addEventListener('click', () => { rating = Number(b.dataset.star); paint(); }));
  $('#cancelReviewBtn', m.el).onclick = m.close;
  $('#submitReviewBtn', m.el).onclick = (e) => withBusy(e.currentTarget, async () => {
    try {
      await db.collection('reviews').add({
        bookingId, userId: userProfile.uid, rating, programType, sessionDate: date,
        comment: $('#reviewComment', m.el).value.trim(),
        createdAt: FV.serverTimestamp()
      });
      notify('admins', 'New review', `${displayName(userProfile)} rated ${programType} ${rating}/5`, 'info', 'admin-reviews');
      toast('Thank you for your review!', 'success');
      m.close();
      renderCurrentScreen();
    } catch (error) { toast(friendlyError(error), 'error'); }
  });
}

// ===================== BOOKING =====================
async function renderBookingForm(container, seq) {
  const snap = await db.collection('bookings').where('userId', '==', userProfile.uid).get();
  if (stale(seq)) return;
  const myBookings = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(b => b.status === 'booked' || b.status === 'attended');
  const weeklyLimit = userProfile.weeklySessions || 1;
  const earliest = new Date(Date.now() + BOOK_AHEAD_HOURS * 3600 * 1000);
  const minDate = ymd(earliest);
  const maxDate = ymd(new Date(Date.now() + 60 * 24 * 3600 * 1000));
  const state = { date: '', time: '', program: PROGRAMS[0].name };

  container.innerHTML = `
    <div class="card card-accent">
      <h3>Book a session</h3>
      <p class="muted small">Bookings must be made at least ${BOOK_AHEAD_HOURS} hours ahead. Cancellations need ${CANCEL_NOTICE_HOURS} hours' notice. Your plan: <strong>${weeklyLimit}× per week</strong>.</p>
    </div>
    <div class="grid">
      <div class="card">
        <h3>1. Pick a date</h3>
        <input type="date" id="bookingDate" min="${minDate}" max="${maxDate}">
        <p id="weekInfo" class="small muted"></p>
        <h3 class="mt">2. Pick a time</h3>
        <div class="slot-grid" id="slotGrid"><p class="muted small">Choose a date first.</p></div>
      </div>
      <div class="card">
        <h3>3. Choose a programme</h3>
        <div class="program-grid" id="programGrid">
          ${PROGRAMS.map((p, i) => `<button type="button" class="program ${i === 0 ? 'selected' : ''}" data-program="${h(p.name)}"><strong>${h(p.name)}</strong><small>${h(p.desc)}</small></button>`).join('')}
        </div>
        <label for="bookingNotes">Notes for the coach (optional)</label>
        <textarea id="bookingNotes" rows="2" placeholder="e.g. Want to work on my backhand"></textarea>
        <div id="bookingSummary" class="mt small muted"></div>
        <button class="btn btn-primary btn-block mt" id="confirmBookingBtn" disabled>Confirm booking</button>
      </div>
    </div>
  `;

  const dateInput = $('#bookingDate');
  const slotGrid = $('#slotGrid');
  const btn = $('#confirmBookingBtn');

  function weekCount(dateStr) {
    const [ws, we] = weekBounds(dateStr);
    return myBookings.filter(b => b.date >= ws && b.date <= we).length;
  }
  function refresh() {
    const limitHit = state.date && weekCount(state.date) >= weeklyLimit;
    $('#weekInfo').innerHTML = state.date
      ? `This week: <strong>${weekCount(state.date)} / ${weeklyLimit}</strong> sessions booked${limitHit ? ' — <span style="color:var(--red)">weekly limit reached</span>' : ''}`
      : '';
    if (state.date) {
      slotGrid.innerHTML = SESSION_HOURS.map(hr => {
        const t = `${pad(hr)}:00`;
        const start = new Date(`${state.date}T${t}:00`);
        const tooSoon = start < earliest;
        const dup = myBookings.some(b => b.date === state.date && b.time === t && b.status === 'booked');
        return `<button type="button" class="slot ${state.time === t ? 'selected' : ''}" data-time="${t}" ${tooSoon || dup ? 'disabled' : ''}>${t}</button>`;
      }).join('');
    }
    const ready = state.date && state.time && state.program && !limitHit;
    btn.disabled = !ready;
    $('#bookingSummary').innerHTML = ready ? `${h(state.program)} on <strong>${formatDate(state.date)}</strong> at <strong>${state.time}</strong>` : '';
  }
  dateInput.addEventListener('change', () => {
    state.date = dateInput.value;
    if (state.date && state.date < minDate) { toast(`Please book at least ${BOOK_AHEAD_HOURS} hours ahead.`, 'error'); state.date = ''; dateInput.value = ''; }
    state.time = '';
    refresh();
  });
  slotGrid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-time]');
    if (!b || b.disabled) return;
    state.time = b.dataset.time; refresh();
  });
  $('#programGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-program]');
    if (!b) return;
    state.program = b.dataset.program;
    $$('#programGrid .program').forEach(x => x.classList.toggle('selected', x === b));
    refresh();
  });
  btn.addEventListener('click', async () => {
    const start = new Date(`${state.date}T${state.time}:00`);
    if (start < new Date(Date.now() + BOOK_AHEAD_HOURS * 3600 * 1000)) return toast(`Bookings must be at least ${BOOK_AHEAD_HOURS} hours ahead.`, 'error');
    const ok = await confirmModal(
      `${state.program}\n${formatDate(state.date)} at ${state.time}\n\nCancellation policy: cancellations require at least ${CANCEL_NOTICE_HOURS} hours' notice. Do you agree?`,
      { title: 'Confirm booking', okText: 'I agree — book it' });
    if (!ok) return;
    await withBusy(btn, async () => {
      try {
        await db.collection('bookings').add({
          userId: userProfile.uid,
          clientName: displayName(userProfile),
          programType: state.program,
          date: state.date,
          time: state.time,
          startAt: firebase.firestore.Timestamp.fromDate(start),
          notes: $('#bookingNotes').value.trim(),
          groupSession: state.program === 'Group Lesson',
          status: 'booked',
          manualEntry: false,
          createdAt: FV.serverTimestamp(),
          updatedAt: FV.serverTimestamp()
        });
        notify('admins', 'New booking', `${displayName(userProfile)} booked ${state.program} on ${formatDate(state.date)} at ${state.time}`, 'booking', 'admin-bookings');
        toast('Booking confirmed!', 'success');
        navigateTo('bookings');
      } catch (error) { toast('Booking failed: ' + friendlyError(error), 'error'); }
    });
  });
}

// ===================== MY BOOKINGS =====================
let myBookingsTab = 'upcoming';
async function renderMyBookings(container, seq) {
  const [snap, reviewsSnap] = await Promise.all([
    db.collection('bookings').where('userId', '==', userProfile.uid).get(),
    db.collection('reviews').where('userId', '==', userProfile.uid).get()
  ]);
  if (stale(seq)) return;
  const reviewed = new Set(reviewsSnap.docs.map(d => d.data().bookingId));
  const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const now = new Date();
  const groups = {
    upcoming: all.filter(b => b.status === 'booked' && bookingStart(b) >= now).sort((a, b) => bookingStart(a) - bookingStart(b)),
    past: all.filter(b => b.status === 'attended' || b.status === 'no-show' || (b.status === 'booked' && bookingStart(b) < now)).sort((a, b) => bookingStart(b) - bookingStart(a)),
    cancelled: all.filter(b => b.status === 'cancelled').sort((a, b) => bookingStart(b) - bookingStart(a))
  };
  const list = groups[myBookingsTab];
  container.innerHTML = `
    <div class="tabs">
      ${['upcoming', 'past', 'cancelled'].map(t => `<button class="tab-btn ${t === myBookingsTab ? 'active' : ''}" data-action="mybookings-tab" data-tab="${t}">${t[0].toUpperCase() + t.slice(1)} (${groups[t].length})</button>`).join('')}
    </div>
    <div class="card">
      ${list.length ? list.map(b => {
        const hoursLeft = (bookingStart(b) - now) / 3600000;
        const canCancel = b.status === 'booked' && hoursLeft >= CANCEL_NOTICE_HOURS;
        const lateCancel = b.status === 'booked' && hoursLeft > 0 && hoursLeft < CANCEL_NOTICE_HOURS;
        return `<div class="list-item">
          <div class="grow">
            <strong>${h(b.programType)}</strong>
            ${b.groupSession ? '<span class="badge badge-blue">Group</span>' : ''} ${b.manualEntry ? '<span class="badge badge-yellow">Manual</span>' : ''}
            <div class="meta">${formatDate(b.date)}${b.time ? ' · ' + h(b.time) : ''}</div>
            ${b.notes ? `<div class="meta">“${h(b.notes)}”</div>` : ''}
          </div>
          <div class="row" style="justify-content:flex-end;">
            ${statusBadge(b.status)}
            ${canCancel ? `<button class="btn btn-danger btn-sm" data-action="cancel-booking" data-id="${b.id}">Cancel</button>` : ''}
            ${lateCancel ? `<span class="small muted">Under ${CANCEL_NOTICE_HOURS}h — message coach to cancel</span>` : ''}
            ${b.status === 'attended' && !reviewed.has(b.id) ? `<button class="btn btn-ghost btn-sm" data-action="review" data-id="${b.id}" data-date="${h(b.date)}" data-program="${h(b.programType)}">Review</button>` : ''}
          </div>
        </div>`;
      }).join('') : emptyHtml(myBookingsTab === 'upcoming' ? 'No upcoming bookings.' : 'Nothing here yet.')}
    </div>
    ${myBookingsTab === 'upcoming' ? '<button class="btn btn-primary btn-block" data-action="nav" data-target="booking">Book a new session</button>' : ''}
  `;
}
ACTIONS['mybookings-tab'] = (el) => { myBookingsTab = el.dataset.tab; renderCurrentScreen(); };
ACTIONS['cancel-booking'] = async (el) => {
  const ref = db.collection('bookings').doc(el.dataset.id);
  const snap = await ref.get();
  if (!snap.exists) return;
  const b = snap.data();
  const hoursLeft = (bookingStart(b) - new Date()) / 3600000;
  if (!isAdmin() && hoursLeft < CANCEL_NOTICE_HOURS) return toast(`Cancellations need ${CANCEL_NOTICE_HOURS} hours' notice. Please message the coach.`, 'error');
  if (!(await confirmModal(`Cancel ${b.programType} on ${formatDate(b.date)}${b.time ? ' at ' + b.time : ''}?`, { okText: 'Cancel booking', danger: true }))) return;
  await ref.update({ status: 'cancelled', cancelledBy: userProfile.uid, updatedAt: FV.serverTimestamp() });
  if (isAdmin()) notify(b.userId, 'Booking cancelled', `Your ${b.programType} on ${formatDate(b.date)} was cancelled by the coach.`, 'booking', 'bookings');
  else notify('admins', 'Booking cancelled', `${displayName(userProfile)} cancelled ${b.programType} on ${formatDate(b.date)}`, 'booking', 'admin-bookings');
  toast('Booking cancelled.');
  renderCurrentScreen();
};

// ===================== ANNOUNCEMENTS =====================
async function renderAnnouncements(container, seq) {
  const snap = await db.collection('announcements').orderBy('createdAt', 'desc').get();
  if (stale(seq)) return;
  const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  container.innerHTML = items.length ? items.map(a => `
    <div class="card"><h3>${h(a.title)}</h3><p style="white-space:pre-wrap;">${h(a.body)}</p><small class="muted">${formatDateTime(a.createdAt)}</small></div>
  `).join('') : `<div class="card">${emptyHtml('No announcements yet.')}</div>`;
}

// ===================== RANKINGS & H2H =====================
let rankingsTab = 'all';
async function renderRankings(container, seq) {
  const [usersSnap, matchesSnap] = await Promise.all([
    db.collection('users').where('role', '==', 'client').get(),
    db.collection('matches').get()
  ]);
  if (stale(seq)) return;
  const allPlayers = usersSnap.docs.map(d => ({ uid: d.id, ...d.data() })).filter(p => p.gender)
    .map(p => ({ ...p, effectivePoints: getDecayedPoints(p.points, p.lastMatchAt || p.lastActive) }))
    .sort((a, b) => b.effectivePoints - a.effectivePoints || (b.matchesWon || 0) - (a.matchesWon || 0));
  const matches = matchesSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0));
  const nameOf = (uid) => displayName(allPlayers.find(p => p.uid === uid)) ;

  const h2h = (a, b) => {
    let w = 0, l = 0;
    matches.forEach(m => { if (m.winnerId === a && m.loserId === b) w++; if (m.winnerId === b && m.loserId === a) l++; });
    return { w, l };
  };
  const filtered = rankingsTab === 'men' ? allPlayers.filter(p => p.gender === 'Male')
    : rankingsTab === 'women' ? allPlayers.filter(p => p.gender === 'Female') : allPlayers;
  const myOpponents = [...new Set(matches.flatMap(m => m.winnerId === userProfile.uid ? [m.loserId] : m.loserId === userProfile.uid ? [m.winnerId] : []))];

  container.innerHTML = `
    <div class="tabs">
      <button class="tab-btn ${rankingsTab === 'all' ? 'active' : ''}" data-action="rank-tab" data-tab="all">All players</button>
      <button class="tab-btn ${rankingsTab === 'men' ? 'active' : ''}" data-action="rank-tab" data-tab="men">Men</button>
      <button class="tab-btn ${rankingsTab === 'women' ? 'active' : ''}" data-action="rank-tab" data-tab="women">Women</button>
    </div>
    <div class="grid">
      <div class="card span-2">
        <h3>🏆 ${rankingsTab === 'men' ? "Men's" : rankingsTab === 'women' ? "Women's" : 'Club'} rankings</h3>
        <div class="table-wrap"><table>
          <tr><th>#</th><th>Player</th><th>Points</th><th>W-L</th></tr>
          ${filtered.map((p, i) => `<tr class="${p.uid === userProfile.uid ? 'me' : ''}">
            <td class="${i === 0 ? 'rank-1' : ''}">${i + 1}</td>
            <td><div class="row" style="flex-wrap:nowrap;">${avatarHtml(p, 'sm')}<span>${h(displayName(p))}</span></div></td>
            <td><strong>${p.effectivePoints}</strong></td>
            <td>${p.matchesWon || 0}-${p.matchesLost || 0}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No players yet.</td></tr>'}
        </table></div>
        <p class="small muted mt">Points decay 10% per week after 8 weeks without a recorded match.</p>
      </div>
      ${!isAdmin() ? `<div class="card">
        <h3>My head-to-head</h3>
        ${myOpponents.length ? `<div class="table-wrap"><table><tr><th>Opponent</th><th>Record</th></tr>
          ${myOpponents.map(o => { const r = h2h(userProfile.uid, o); return `<tr><td>${h(nameOf(o))}</td><td><strong>${r.w} - ${r.l}</strong></td></tr>`; }).join('')}
        </table></div>` : emptyHtml('No recorded matches yet.')}
      </div>` : ''}
      <div class="card">
        <h3>Compare two players</h3>
        <div class="form-grid">
          <select id="comparePlayer1"><option value="">Player 1</option>${allPlayers.map(p => `<option value="${p.uid}">${h(displayName(p))}</option>`).join('')}</select>
          <select id="comparePlayer2"><option value="">Player 2</option>${allPlayers.map(p => `<option value="${p.uid}">${h(displayName(p))}</option>`).join('')}</select>
        </div>
        <div id="compareResult" class="muted">Select two different players.</div>
      </div>
      <div class="card">
        <h3>Recent results</h3>
        ${matches.length ? matches.slice(0, 8).map(m => `<div class="list-item"><div class="grow"><strong>${h(nameOf(m.winnerId))}</strong> beat ${h(nameOf(m.loserId))}${m.score ? `<div class="meta">${h(m.score)}</div>` : ''}</div><span class="meta">${formatDate(m.date)}</span></div>`).join('') : emptyHtml('No matches recorded yet.')}
      </div>
    </div>
  `;
  const update = () => {
    const a = $('#comparePlayer1').value, b = $('#comparePlayer2').value;
    const out = $('#compareResult');
    if (!a || !b || a === b) { out.className = 'muted'; out.textContent = 'Select two different players.'; return; }
    const pa = allPlayers.find(p => p.uid === a), pb = allPlayers.find(p => p.uid === b);
    const r = h2h(a, b);
    out.className = '';
    out.innerHTML = `<div class="table-wrap"><table>
      <tr><th></th><th>${h(displayName(pa))}</th><th>${h(displayName(pb))}</th></tr>
      <tr><td>Head-to-head</td><td><strong>${r.w}</strong></td><td><strong>${r.l}</strong></td></tr>
      <tr><td>Points</td><td>${pa.effectivePoints}</td><td>${pb.effectivePoints}</td></tr>
      <tr><td>Overall W-L</td><td>${pa.matchesWon || 0}-${pa.matchesLost || 0}</td><td>${pb.matchesWon || 0}-${pb.matchesLost || 0}</td></tr>
      <tr><td>Rank</td><td>#${allPlayers.indexOf(pa) + 1}</td><td>#${allPlayers.indexOf(pb) + 1}</td></tr>
    </table></div>`;
  };
  $('#comparePlayer1').addEventListener('change', update);
  $('#comparePlayer2').addEventListener('change', update);
}
ACTIONS['rank-tab'] = (el) => { rankingsTab = el.dataset.tab; renderCurrentScreen(); };

// ===================== LIVE SCORING =====================
// Score state is kept in plain arrays in memory; Firestore cannot store nested
// arrays, so sets are saved as [{a, b}, ...].
function newScoreState(bestOf, server) {
  return { sets: [[0, 0]], pts: [0, 0], tb: false, server, bestOf, finished: false, winner: null, tbFirstServer: null };
}
function scoreFromDoc(d) {
  return {
    sets: (d.sets || [{ a: 0, b: 0 }]).map(s => [s.a || 0, s.b || 0]),
    pts: [d.ptsA || 0, d.ptsB || 0],
    tb: !!d.tiebreak, server: d.server || 0, bestOf: d.bestOf || 3,
    finished: d.status === 'finished', winner: d.winner ?? null,
    tbFirstServer: d.tbFirstServer ?? null
  };
}
function scoreToDoc(s) {
  return {
    sets: s.sets.map(([a, b]) => ({ a, b })), ptsA: s.pts[0], ptsB: s.pts[1], tiebreak: s.tb,
    server: s.server, bestOf: s.bestOf, status: s.finished ? 'finished' : 'live', winner: s.winner,
    tbFirstServer: s.tbFirstServer
  };
}
function scorePoint(s0, i) {
  const s = JSON.parse(JSON.stringify(s0));
  if (s.finished) return s;
  const o = 1 - i;
  s.pts[i]++;
  if (s.tb) {
    if (s.pts[i] >= 7 && s.pts[i] - s.pts[o] >= 2) winGame(s, i);
    else if ((s.pts[0] + s.pts[1]) % 2 === 1) s.server = 1 - s.server;
  } else if (s.pts[i] >= 4 && s.pts[i] - s.pts[o] >= 2) {
    winGame(s, i);
  }
  return s;
}
function winGame(s, i) {
  const o = 1 - i;
  const set = s.sets[s.sets.length - 1];
  set[i]++;
  const wasTb = s.tb;
  s.pts = [0, 0];
  s.tb = false;
  s.server = wasTb && s.tbFirstServer !== null ? 1 - s.tbFirstServer : 1 - s.server;
  const setWon = (set[i] >= 6 && set[i] - set[o] >= 2) || set[i] === 7;
  if (setWon) {
    const won = s.sets.filter(x => x[i] > x[o]).length;
    if (won >= Math.ceil(s.bestOf / 2)) { s.finished = true; s.winner = i; }
    else s.sets.push([0, 0]);
  } else if (set[0] === 6 && set[1] === 6) {
    s.tb = true;
    s.tbFirstServer = s.server;
  }
}
function pointLabel(s, i) {
  if (s.tb) return String(s.pts[i]);
  const a = s.pts[i], b = s.pts[1 - i];
  if (a >= 3 && b >= 3) return a === b ? '40' : a > b ? 'AD' : '40';
  return ['0', '15', '30', '40'][Math.min(a, 3)];
}
function scoreSummary(s) { return s.sets.filter(x => x[0] + x[1] > 0).map(x => `${x[0]}-${x[1]}`).join(', '); }

function scoreboardHtml(m) {
  const s = scoreFromDoc(m);
  const names = [m.p1Name || 'Player 1', m.p2Name || 'Player 2'];
  const row = (i) => `<tr class="${s.finished && s.winner === i ? 'winner' : ''}">
    <td class="name">${h(names[i])}${!s.finished && s.server === i ? '<span class="serve" title="Serving"></span>' : ''}</td>
    ${s.sets.map((x, si) => `<td class="set ${si === s.sets.length - 1 && !s.finished ? 'cur' : ''}">${x[i]}</td>`).join('')}
    ${!s.finished ? `<td class="pts">${pointLabel(s, i)}</td>` : ''}
  </tr>`;
  return `<div class="live-scoreboard">
    <div class="live-head">
      <span>${h(m.court || 'Court')} · Best of ${s.bestOf}${s.tb ? ' · Tie-break' : ''}</span>
      ${s.finished ? '<span class="badge badge-ball">FINAL</span>' : '<span class="live-pulse">LIVE</span>'}
    </div>
    <table class="sb-table">${row(0)}${row(1)}</table>
    ${!s.finished && s.pts[0] >= 3 && s.pts[1] >= 3 && s.pts[0] === s.pts[1] && !s.tb ? '<div class="small" style="color:var(--ball);margin-top:6px;font-weight:800;">DEUCE</div>' : ''}
    <div class="live-head" style="margin:8px 0 0;"><span>Updated ${timeAgo(m.updatedAt)}</span></div>
  </div>`;
}

function subscribeLive(cb) {
  const unsub = db.collection('liveMatches').onSnapshot(snap => {
    const items = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || (toDate(b.updatedAt) || new Date()) - (toDate(a.updatedAt) || new Date()));
    cb(items);
  }, err => toast(friendlyError(err), 'error'));
  onCleanup(unsub);
}

async function renderLive(container) {
  container.innerHTML = `<div id="liveList">${loadingHtml()}</div>`;
  subscribeLive(items => {
    const el = $('#liveList');
    if (!el) return;
    const live = items.filter(m => m.status === 'live');
    const done = items.filter(m => m.status !== 'live').slice(0, 6);
    el.innerHTML = `
      <div class="grid">
        ${live.length ? live.map(m => `<div>${scoreboardHtml(m)}</div>`).join('') : `<div class="card span-2">${emptyHtml('No matches are live right now. Scores update here in real time when the coach starts one.')}</div>`}
      </div>
      ${done.length ? `<h3 style="margin:8px 0 12px;">Recent finals</h3><div class="grid">${done.map(m => `<div>${scoreboardHtml(m)}</div>`).join('')}</div>` : ''}`;
  });
}

async function renderAdminLive(container) {
  const users = await loadUsers();
  const clients = users.filter(u => u.role === 'client');
  container.innerHTML = `
    <div class="card card-accent">
      <h3>Start a live match</h3>
      <form id="liveForm">
        <div class="form-grid">
          <div><label>Player 1</label><select id="liveP1"><option value="">Select player</option>${clients.map(u => `<option value="${u.uid}">${h(displayName(u))}</option>`).join('')}<option value="__guest">Guest (type name)</option></select>
            <input id="liveP1Guest" placeholder="Guest name" hidden></div>
          <div><label>Player 2</label><select id="liveP2"><option value="">Select player</option>${clients.map(u => `<option value="${u.uid}">${h(displayName(u))}</option>`).join('')}<option value="__guest">Guest (type name)</option></select>
            <input id="liveP2Guest" placeholder="Guest name" hidden></div>
          <div><label>Format</label><select id="liveBestOf"><option value="3">Best of 3 sets</option><option value="1">1 set</option><option value="5">Best of 5 sets</option></select></div>
          <div><label>Court</label><input id="liveCourt" placeholder="e.g. Court 1" value="Court 1"></div>
          <div><label>First to serve</label><select id="liveServer"><option value="0">Player 1</option><option value="1">Player 2</option></select></div>
        </div>
        <button class="btn btn-primary mt" type="submit">${icon('live', 'ico-sm')} Go live</button>
      </form>
    </div>
    <div id="adminLiveList">${loadingHtml()}</div>
  `;
  ['P1', 'P2'].forEach(p => $(`#live${p}`).addEventListener('change', (e) => { $(`#live${p}Guest`).hidden = e.target.value !== '__guest'; }));
  $('#liveForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pick = (p) => {
      const v = $(`#live${p}`).value;
      if (v === '__guest') return { id: '', name: $(`#live${p}Guest`).value.trim() };
      const u = userById(v);
      return u ? { id: u.uid, name: displayName(u) } : { id: '', name: '' };
    };
    const a = pick('P1'), b = pick('P2');
    if (!a.name || !b.name) return toast('Choose both players.', 'error');
    if (a.id && a.id === b.id) return toast('Pick two different players.', 'error');
    const state = newScoreState(Number($('#liveBestOf').value), Number($('#liveServer').value));
    await withBusy(e.submitter, async () => {
      await db.collection('liveMatches').add({
        p1Id: a.id, p1Name: a.name, p2Id: b.id, p2Name: b.name, court: $('#liveCourt').value.trim() || 'Court',
        ...scoreToDoc(state), undo: [], recorded: false,
        createdBy: userProfile.uid, createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp()
      });
      notify('all', 'Live match started', `${a.name} vs ${b.name} is live now on ${$('#liveCourt').value.trim() || 'court'}`, 'live', 'live');
      toast('Match is live!', 'success');
      e.target.reset();
    });
  });

  subscribeLive(items => {
    const el = $('#adminLiveList');
    if (!el) return;
    el.innerHTML = items.length ? `<div class="grid">${items.slice(0, 12).map(m => {
      const s = scoreFromDoc(m);
      return `<div class="card">
        ${scoreboardHtml(m)}
        ${!s.finished ? `
          <div class="score-controls">
            <button class="btn btn-primary" data-action="live-point" data-id="${m.id}" data-p="0">Point<br>${h(m.p1Name)}</button>
            <button class="btn btn-primary" data-action="live-point" data-id="${m.id}" data-p="1">Point<br>${h(m.p2Name)}</button>
          </div>` : (m.p1Id && m.p2Id && !m.recorded ? `<button class="btn btn-dark btn-block mt" data-action="live-record" data-id="${m.id}">Record result in rankings</button>` : '')}
        <div class="row mt">
          <button class="btn btn-ghost btn-sm" data-action="live-undo" data-id="${m.id}" ${(m.undo || []).length ? '' : 'disabled'}>Undo</button>
          ${!s.finished ? `<button class="btn btn-ghost btn-sm" data-action="live-server" data-id="${m.id}">Switch server</button>
          <button class="btn btn-ghost btn-sm" data-action="live-end" data-id="${m.id}">End match</button>` : ''}
          <button class="btn btn-danger btn-sm" data-action="live-delete" data-id="${m.id}">Delete</button>
        </div>
      </div>`;
    }).join('')}</div>` : `<div class="card">${emptyHtml('No live matches yet.')}</div>`;
  });
}

async function liveTransact(id, mutate) {
  const ref = db.collection('liveMatches').doc(id);
  let result = null;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error('Match no longer exists.');
    const data = snap.data();
    const s = scoreFromDoc(data);
    const next = mutate(s, data);
    if (!next) return;
    const undo = (data.undo || []).concat(JSON.stringify(scoreToDoc(s))).slice(-30);
    tx.update(ref, { ...scoreToDoc(next), undo, updatedAt: FV.serverTimestamp() });
    result = { before: s, after: next, data };
  });
  return result;
}
ACTIONS['live-point'] = async (el) => {
  const r = await liveTransact(el.dataset.id, (s) => scorePoint(s, Number(el.dataset.p)));
  if (r && r.after.finished && !r.before.finished) {
    const winnerName = r.after.winner === 0 ? r.data.p1Name : r.data.p2Name;
    notify('all', 'Match finished', `${winnerName} won ${r.data.p1Name} vs ${r.data.p2Name} (${scoreSummary(r.after)})`, 'match', 'live');
    toast(`Game, set and match — ${winnerName}!`, 'success');
  }
};
ACTIONS['live-server'] = (el) => liveTransact(el.dataset.id, (s) => ({ ...s, server: 1 - s.server }));
ACTIONS['live-undo'] = async (el) => {
  const ref = db.collection('liveMatches').doc(el.dataset.id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const undo = (snap.data().undo || []).slice();
    if (!undo.length) return;
    const prev = JSON.parse(undo.pop());
    tx.update(ref, { ...prev, undo, updatedAt: FV.serverTimestamp() });
  });
};
ACTIONS['live-end'] = async (el) => {
  const snap = await db.collection('liveMatches').doc(el.dataset.id).get();
  const m = snap.data();
  const m2 = openModal(`
    <h3>End match</h3>
    <p class="muted">Who won ${h(m.p1Name)} vs ${h(m.p2Name)}? (Use this for retirements or shortened matches.)</p>
    <div class="form-actions">
      <button class="btn btn-primary" data-w="0">${h(m.p1Name)}</button>
      <button class="btn btn-primary" data-w="1">${h(m.p2Name)}</button>
      <button class="btn btn-ghost" data-w="none">No result</button>
    </div>`);
  $$('[data-w]', m2.el).forEach(b => b.onclick = async () => {
    const w = b.dataset.w;
    await liveTransact(el.dataset.id, (s) => ({ ...s, finished: true, winner: w === 'none' ? null : Number(w) }));
    m2.close();
  });
};
ACTIONS['live-delete'] = async (el) => {
  if (!(await confirmModal('Delete this match from the live board?', { okText: 'Delete', danger: true }))) return;
  await db.collection('liveMatches').doc(el.dataset.id).delete();
};
ACTIONS['live-record'] = async (el) => {
  const ref = db.collection('liveMatches').doc(el.dataset.id);
  const m = (await ref.get()).data();
  if (m.winner === null || m.winner === undefined) return toast('This match has no winner to record.', 'error');
  const winnerId = m.winner === 0 ? m.p1Id : m.p2Id;
  const loserId = m.winner === 0 ? m.p2Id : m.p1Id;
  if (!(await confirmModal(`Record ${m.winner === 0 ? m.p1Name : m.p2Name} as the winner in the club rankings?`, { okText: 'Record result' }))) return;
  await recordMatchResult(winnerId, loserId, scoreSummary(scoreFromDoc(m)));
  await ref.update({ recorded: true });
};

// ===================== MAP (COURTS) =====================
function leafletReady(container) {
  if (window.L) return true;
  container.innerHTML = `<div class="card"><h3>Map unavailable</h3><p class="muted">The map library couldn't load. Check your internet connection and try again.</p><div class="form-actions"><button class="btn btn-outline" data-action="retry">Retry</button></div></div>`;
  return false;
}
function clubIcon() {
  return L.divIcon({ className: 'club-pin-wrap', html: '<div class="club-pin" style="position:relative"></div>', iconSize: [38, 38], iconAnchor: [19, 46], popupAnchor: [0, -42] });
}
function meIcon() { return L.divIcon({ className: '', html: '<div class="me-pin"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }); }
function baseLayers() {
  return {
    'Streets': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }),
    'Satellite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery &copy; Esri' })
  };
}
function keepMapSized(map, el) {
  const fix = () => { try { map.invalidateSize(); } catch (e) { /* removed */ } };
  requestAnimationFrame(fix);
  const t1 = setTimeout(fix, 250), t2 = setTimeout(fix, 800);
  let ro = null;
  if ('ResizeObserver' in window) { ro = new ResizeObserver(fix); ro.observe(el); }
  window.addEventListener('orientationchange', fix);
  onCleanup(() => { clearTimeout(t1); clearTimeout(t2); if (ro) ro.disconnect(); window.removeEventListener('orientationchange', fix); map.remove(); });
}
function directionsUrl(c) { return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`; }

function mountMiniMap(el, club) {
  if (!el || !window.L) return;
  const map = L.map(el, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, attributionControl: false })
    .setView([club.lat, club.lng], club.zoom || 15);
  baseLayers().Streets.addTo(map);
  L.marker([club.lat, club.lng], { icon: clubIcon(), interactive: false }).addTo(map);
  keepMapSized(map, el);
}

async function renderMap(container, seq) {
  const club = await getClubSettings();
  if (stale(seq)) return;
  if (!leafletReady(container)) return;

  container.innerHTML = `
    <div class="map-wrap">
      <div id="clubMap" role="application" aria-label="Map of ${h(club.name)}"></div>
      <div class="map-banner" id="mapBanner" hidden></div>
      <div class="map-fab">
        <button class="icon-btn" id="mapLocateBtn" title="Show my location" aria-label="Show my location">${icon('locate')}</button>
        <button class="icon-btn" id="mapCenterBtn" title="Centre on courts" aria-label="Centre on courts">${icon('target')}</button>
      </div>
    </div>
    <div class="grid">
      <div class="card">
        <h3>${h(club.name)}</h3>
        <div class="info-list">
          <div class="row">${icon('map')}<div>${h(club.address)}<div class="small muted">${club.lat.toFixed(5)}, ${club.lng.toFixed(5)}</div></div></div>
          ${club.hours ? `<div class="row">${icon('clock')}<div>${h(club.hours)}</div></div>` : ''}
          ${club.courts ? `<div class="row">${icon('target')}<div>${h(club.courts)}</div></div>` : ''}
          ${club.phone ? `<div class="row">${icon('phone')}<a href="tel:${h(club.phone.replace(/\s+/g, ''))}" style="color:inherit;">${h(club.phone)}</a></div>` : ''}
          ${club.notes ? `<div class="row">${icon('info')}<div style="white-space:pre-wrap;">${h(club.notes)}</div></div>` : ''}
        </div>
        <p id="distanceInfo" class="small muted mt"></p>
      </div>
      <div class="card">
        <h3>Getting there</h3>
        <div class="stack">
          <a class="btn btn-primary btn-block" href="${directionsUrl(club)}" target="_blank" rel="noopener">${icon('nav', 'ico-sm')} Directions (Google Maps)</a>
          <a class="btn btn-outline btn-block" href="https://maps.apple.com/?daddr=${club.lat},${club.lng}" target="_blank" rel="noopener">Open in Apple Maps</a>
          <button class="btn btn-ghost btn-block" data-action="copy-coords" data-c="${club.lat.toFixed(6)}, ${club.lng.toFixed(6)}">${icon('copy', 'ico-sm')} Copy coordinates</button>
        </div>
        ${isAdmin() ? `
          <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">
          <h3>Coach tools</h3>
          ${!club.locationSet ? '<p class="small" style="color:var(--red);margin-bottom:8px;">The court pin hasn\'t been placed yet — members currently see central Accra.</p>' : ''}
          <div class="stack">
            <button class="btn btn-dark btn-block" id="editPinBtn">${icon('map', 'ico-sm')} Set court location</button>
            <button class="btn btn-ghost btn-block" id="editClubBtn">${icon('edit', 'ico-sm')} Edit club details</button>
          </div>` : ''}
      </div>
    </div>
  `;

  const mapEl = $('#clubMap');
  const layers = baseLayers();
  const map = L.map(mapEl, { zoomControl: true, tap: true }).setView([club.lat, club.lng], club.zoom || 15);
  layers.Streets.addTo(map);
  L.control.layers(layers, null, { position: 'topright' }).addTo(map);
  L.control.scale({ imperial: false }).addTo(map);
  const marker = L.marker([club.lat, club.lng], { icon: clubIcon() }).addTo(map)
    .bindPopup(`<h4>${h(club.name)}</h4><div>${h(club.address)}</div><a href="${directionsUrl(club)}" target="_blank" rel="noopener">Get directions →</a>`);
  keepMapSized(map, mapEl);

  let meMarker = null, accuracyCircle = null;
  $('#mapCenterBtn').onclick = () => map.setView(marker.getLatLng(), club.zoom || 16, { animate: true });
  $('#mapLocateBtn').onclick = () => {
    if (!navigator.geolocation) return toast('Location is not supported on this device.', 'error');
    toast('Finding your location…');
    navigator.geolocation.getCurrentPosition((pos) => {
      if (stale(seq)) return;
      const me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (meMarker) meMarker.remove();
      if (accuracyCircle) accuracyCircle.remove();
      accuracyCircle = L.circle([me.lat, me.lng], { radius: pos.coords.accuracy, color: '#1E88E5', weight: 1, fillOpacity: 0.1 }).addTo(map);
      meMarker = L.marker([me.lat, me.lng], { icon: meIcon() }).addTo(map).bindPopup('You are here');
      const c = marker.getLatLng();
      map.fitBounds(L.latLngBounds([[me.lat, me.lng], [c.lat, c.lng]]).pad(0.3));
      const km = haversineKm(me, { lat: c.lat, lng: c.lng });
      $('#distanceInfo').innerHTML = `📍 You are about <strong>${km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km'}</strong> from the courts (straight line).`;
    }, (err) => toast(err.code === 1 ? 'Location permission denied. Enable it in your browser settings.' : 'Couldn\'t get your location.', 'error'),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };

  if (!isAdmin()) return;

  // ---- Admin: move the court pin ----
  let editing = false, original = marker.getLatLng();
  const banner = $('#mapBanner');
  const onMapClick = (e) => { if (editing) marker.setLatLng(e.latlng); };
  map.on('click', onMapClick);
  $('#editPinBtn').onclick = () => {
    if (editing) return;
    editing = true;
    original = marker.getLatLng();
    marker.dragging.enable();
    marker.closePopup();
    banner.hidden = false;
    banner.innerHTML = `<div class="row-between"><span><strong>Tap the map</strong> or drag the pin onto the courts.</span>
      <span class="row"><button class="btn btn-ghost btn-sm" id="pinHereBtn">Use my location</button><button class="btn btn-primary btn-sm" id="pinSaveBtn">Save</button><button class="btn btn-ghost btn-sm" id="pinCancelBtn">Cancel</button></span></div>`;
    map.setView(marker.getLatLng(), Math.max(map.getZoom(), 17));
    mapEl.closest('.map-wrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('#pinCancelBtn').onclick = () => { marker.setLatLng(original); stopEdit(); };
    $('#pinHereBtn').onclick = () => navigator.geolocation && navigator.geolocation.getCurrentPosition(
      (p) => { marker.setLatLng([p.coords.latitude, p.coords.longitude]); map.setView(marker.getLatLng(), 18); },
      () => toast('Couldn\'t get your location.', 'error'), { enableHighAccuracy: true, timeout: 15000 });
    $('#pinSaveBtn').onclick = async (e) => withBusy(e.currentTarget, async () => {
      const ll = marker.getLatLng();
      await db.collection('settings').doc('club').set({ lat: ll.lat, lng: ll.lng, zoom: Math.min(map.getZoom(), 17), locationSet: true, updatedAt: FV.serverTimestamp() }, { merge: true });
      toast('Court location saved for all members.', 'success');
      stopEdit();
      renderCurrentScreen();
    });
  };
  function stopEdit() { editing = false; marker.dragging.disable(); banner.hidden = true; }

  $('#editClubBtn').onclick = () => {
    const m = openModal(`
      <h3>Club details</h3>
      <form id="clubForm">
        <label>Name</label><input id="cName" value="${h(club.name)}" required>
        <label>Address / directions</label><input id="cAddress" value="${h(club.address)}">
        <label>Opening hours</label><input id="cHours" value="${h(club.hours)}">
        <label>Courts</label><input id="cCourts" value="${h(club.courts)}">
        <label>Phone</label><input id="cPhone" type="tel" value="${h(club.phone)}">
        <label>Notes (parking, entrance…)</label><textarea id="cNotes" rows="3">${h(club.notes)}</textarea>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Save</button><button class="btn btn-ghost" type="button" id="cCancel">Cancel</button></div>
      </form>`);
    $('#cCancel', m.el).onclick = m.close;
    $('#clubForm', m.el).onsubmit = async (e) => {
      e.preventDefault();
      await withBusy(e.submitter, async () => {
        await db.collection('settings').doc('club').set({
          name: $('#cName', m.el).value.trim() || CLUB_DEFAULTS.name,
          address: $('#cAddress', m.el).value.trim(), hours: $('#cHours', m.el).value.trim(),
          courts: $('#cCourts', m.el).value.trim(), phone: $('#cPhone', m.el).value.trim(),
          notes: $('#cNotes', m.el).value.trim(), updatedAt: FV.serverTimestamp()
        }, { merge: true });
        toast('Club details saved.', 'success');
        m.close();
        renderCurrentScreen();
      });
    };
  };
}
ACTIONS['copy-coords'] = (el) => copyText(el.dataset.c);

// ===================== MESSAGING =====================
async function ensureGeneralConversation() {
  const ref = db.collection('conversations').doc('general');
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({ type: 'general', name: 'General Chat', participants: [], lastMessage: '', createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp() });
  }
}
function conversationTitle(c) {
  if (c.id === 'general' || c.type === 'general') return 'General Chat';
  if (c.type === 'group' && c.name) return c.name;
  const others = (c.participants || []).filter(p => p !== userProfile.uid);
  const names = (others.length ? others : c.participants || []).map(pid => displayName(userById(pid))).join(', ');
  return names || 'Conversation';
}

async function renderMessaging(container, seq) {
  await Promise.all([loadUsers(true), ensureGeneralConversation().catch(() => {})]);
  if (stale(seq)) return;

  container.innerHTML = `
    <div class="chat-layout" id="chatLayout">
      <div class="conv-panel">
        <div class="card">
          <div class="row-between"><h3 style="margin:0;">Conversations</h3></div>
          <div class="row mt">
            <button class="btn btn-ghost btn-sm" data-action="chat-new-direct">${icon('plus', 'ico-sm')} Direct</button>
            <button class="btn btn-ghost btn-sm" data-action="chat-new-group">${icon('users', 'ico-sm')} Group</button>
          </div>
          <div id="conversationList" class="mt">${loadingHtml()}</div>
        </div>
      </div>
      <div class="chat-panel" id="chatPanel">
        <div class="card">${emptyHtml('Select a conversation to start chatting.')}</div>
      </div>
    </div>`;

  let conversations = [];
  const paintList = () => {
    const list = $('#conversationList');
    if (!list) return;
    const sorted = conversations.slice().sort((a, b) => {
      if (a.id === 'general') return -1;
      if (b.id === 'general') return 1;
      return (toDate(b.updatedAt) || new Date()) - (toDate(a.updatedAt) || new Date());
    });
    list.innerHTML = sorted.map(c => {
      const title = conversationTitle(c);
      const other = c.type === 'direct' ? userById((c.participants || []).find(p => p !== userProfile.uid)) : null;
      const ic = other ? avatarHtml(other) : `<div class="conv-icon">${icon(c.type === 'group' ? 'users' : 'chat', 'ico-sm')}</div>`;
      return `<div class="conv-item ${c.id === pendingConversation ? 'active' : ''}" data-action="chat-open" data-id="${c.id}">
        ${ic}
        <div class="conv-text"><strong class="ellipsis" style="display:block;">${h(title)}</strong><div>${h(c.lastMessage || 'No messages yet')}</div></div>
        <small class="muted">${c.updatedAt ? timeAgo(c.updatedAt) : ''}</small>
      </div>`;
    }).join('') || emptyHtml('No conversations yet.');
  };

  const handle = (snap, isGeneral) => {
    const docs = isGeneral ? (snap.exists ? [{ id: snap.id, ...snap.data() }] : []) : snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (isGeneral) conversations = conversations.filter(c => c.id !== 'general').concat(docs);
    else conversations = conversations.filter(c => c.id === 'general').concat(docs.filter(d => d.id !== 'general'));
    paintList();
  };
  const errH = (err) => console.warn('Conversations listener:', err);
  if (isAdmin()) {
    onCleanup(db.collection('conversations').onSnapshot(snap => {
      conversations = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (!conversations.some(c => c.id === 'general')) conversations.push({ id: 'general', type: 'general' });
      paintList();
    }, errH));
  } else {
    onCleanup(db.collection('conversations').doc('general').onSnapshot(s => handle(s, true), errH));
    onCleanup(db.collection('conversations').where('participants', 'array-contains', userProfile.uid).onSnapshot(s => handle(s, false), errH));
  }

  if (pendingDirectTo) { const to = pendingDirectTo; pendingDirectTo = null; await openDirectWith(to); }
  else if (pendingConversation && window.matchMedia('(min-width: 1100px)').matches) openConversation(pendingConversation);
}

async function openDirectWith(otherUid) {
  const snap = await db.collection('conversations').where('participants', 'array-contains', userProfile.uid).get();
  const existing = snap.docs.find(d => {
    const c = d.data();
    return c.type === 'direct' && (c.participants || []).length === 2 && c.participants.includes(otherUid);
  });
  let id = existing && existing.id;
  if (!id) {
    const ref = await db.collection('conversations').add({
      participants: [userProfile.uid, otherUid].sort(), type: 'direct', lastMessage: '',
      createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp()
    });
    id = ref.id;
  }
  openConversation(id);
}

let chatUnsub = null;
function openConversation(convId) {
  pendingConversation = convId;
  if (chatUnsub) { chatUnsub(); chatUnsub = null; }
  const layout = $('#chatLayout');
  const panel = $('#chatPanel');
  if (!layout || !panel) return;
  layout.classList.add('chat-open');
  $$('.conv-item').forEach(x => x.classList.toggle('active', x.dataset.id === convId));

  panel.innerHTML = `
    <div class="chat-container">
      <div class="chat-header">
        <button class="icon-btn chat-back" data-action="chat-back" aria-label="Back to conversations">${icon('back', 'ico-sm')}</button>
        <span class="grow ellipsis" id="chatTitle">Chat</span>
        ${isAdmin() ? `<button class="btn btn-danger btn-sm" data-action="chat-delete-thread" data-id="${convId}">${convId === 'general' ? 'Clear' : 'Delete'}</button>` : ''}
      </div>
      <div class="chat-messages" id="chatMessages">${loadingHtml()}</div>
      <form class="chat-input" id="chatForm">
        <input id="messageInput" placeholder="Type a message…" autocomplete="off" maxlength="2000">
        <button class="btn btn-primary" type="submit" aria-label="Send">${icon('send', 'ico-sm')}</button>
      </form>
    </div>`;

  const convRef = db.collection('conversations').doc(convId);
  convRef.get().then(s => { const t = $('#chatTitle'); if (t && s.exists) t.textContent = conversationTitle({ id: s.id, ...s.data() }); }).catch(() => {});

  const messagesDiv = $('#chatMessages');
  chatUnsub = convRef.collection('messages').onSnapshot((snap) => {
    if (!document.body.contains(messagesDiv)) return;
    const nearBottom = messagesDiv.scrollHeight - messagesDiv.scrollTop - messagesDiv.clientHeight < 120;
    if (snap.empty) { messagesDiv.innerHTML = emptyHtml('No messages yet. Say hello 👋'); return; }
    const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (toDate(a.createdAt) || new Date()) - (toDate(b.createdAt) || new Date()));
    messagesDiv.innerHTML = msgs.map(msg => {
      const mine = msg.senderId === userProfile.uid;
      const sender = userById(msg.senderId);
      return `<div class="message ${mine ? 'sent' : 'received'}">
        ${!mine ? `<div class="sender">${h(displayName(sender))}${sender && sender.role === 'admin' ? ' · Coach' : ''}</div>` : ''}
        <div>${h(msg.text)}</div>
        <div class="meta"><span>${msg.createdAt ? formatDateTime(msg.createdAt) : 'sending…'}</span>${isAdmin() ? `<button data-action="chat-delete-msg" data-conv="${convId}" data-id="${msg.id}">Delete</button>` : ''}</div>
      </div>`;
    }).join('');
    if (nearBottom || snap.docChanges().some(c => c.type === 'added' && c.doc.data().senderId === userProfile.uid)) messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }, err => { messagesDiv.innerHTML = `<p class="error-text">${h(friendlyError(err))}</p>`; });
  onCleanup(() => { if (chatUnsub) { chatUnsub(); chatUnsub = null; } });
  setTimeout(() => { messagesDiv.scrollTop = messagesDiv.scrollHeight; }, 300);

  $('#chatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#messageInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    try {
      await convRef.collection('messages').add({ senderId: userProfile.uid, text, createdAt: FV.serverTimestamp() });
      await convRef.update({ lastMessage: text.slice(0, 120), lastSenderId: userProfile.uid, updatedAt: FV.serverTimestamp() });
      const conv = (await convRef.get()).data() || {};
      if (conv.type === 'direct' || conv.type === 'group') {
        (conv.participants || []).filter(p => p !== userProfile.uid).forEach(p =>
          notify(p, `Message from ${displayName(userProfile)}`, text.slice(0, 100), 'message', 'messages'));
      }
    } catch (error) { input.value = text; toast('Failed to send: ' + friendlyError(error), 'error'); }
  });
  if (window.matchMedia('(pointer: fine)').matches) $('#messageInput').focus();
}
ACTIONS['chat-open'] = (el) => openConversation(el.dataset.id);
ACTIONS['chat-back'] = () => {
  if (chatUnsub) { chatUnsub(); chatUnsub = null; }
  pendingConversation = null;
  const layout = $('#chatLayout');
  if (layout) layout.classList.remove('chat-open');
  $$('.conv-item').forEach(x => x.classList.remove('active'));
};
ACTIONS['chat-new-direct'] = () => {
  const others = allUsersCache.filter(u => u.uid !== userProfile.uid)
    .sort((a, b) => (b.role === 'admin') - (a.role === 'admin') || displayName(a).localeCompare(displayName(b)));
  const m = openModal(`
    <h3>New direct message</h3>
    <input id="dmSearch" placeholder="Search people…">
    <div id="dmList" style="max-height:50vh;overflow-y:auto;"></div>
    <div class="form-actions"><button class="btn btn-ghost" id="dmCancel">Close</button></div>`);
  const paint = (q = '') => {
    $('#dmList', m.el).innerHTML = others.filter(u => displayName(u).toLowerCase().includes(q.toLowerCase()) || (u.name || '').toLowerCase().includes(q.toLowerCase()))
      .map(u => `<div class="conv-item" data-uid="${u.uid}">${avatarHtml(u)}<div class="conv-text"><strong>${h(displayName(u))}</strong><div>${u.role === 'admin' ? 'Coach' : h(u.skillCategory || 'Player')}</div></div></div>`).join('') || emptyHtml('No one found.');
  };
  paint();
  $('#dmSearch', m.el).oninput = (e) => paint(e.target.value);
  $('#dmList', m.el).onclick = async (e) => {
    const it = e.target.closest('[data-uid]');
    if (!it) return;
    m.close();
    await openDirectWith(it.dataset.uid);
  };
  $('#dmCancel', m.el).onclick = m.close;
};
ACTIONS['chat-new-group'] = () => {
  const others = allUsersCache.filter(u => u.uid !== userProfile.uid).sort((a, b) => displayName(a).localeCompare(displayName(b)));
  const m = openModal(`
    <h3>Create group</h3>
    <label>Group name</label><input id="grpName" placeholder="e.g. Saturday doubles" maxlength="40">
    <label>Members</label>
    <div style="max-height:40vh;overflow-y:auto;border:1px solid var(--border);border-radius:12px;padding:6px 10px;">
      ${others.map(u => `<label class="row" style="font-weight:500;margin:6px 0;flex-wrap:nowrap;"><input type="checkbox" value="${u.uid}" style="width:auto;margin:0;"> ${avatarHtml(u, 'sm')} ${h(displayName(u))}</label>`).join('')}
    </div>
    <div class="form-actions"><button class="btn btn-primary" id="grpCreate">Create</button><button class="btn btn-ghost" id="grpCancel">Cancel</button></div>`);
  $('#grpCancel', m.el).onclick = m.close;
  $('#grpCreate', m.el).onclick = (e) => withBusy(e.currentTarget, async () => {
    const selected = $$('input[type=checkbox]:checked', m.el).map(i => i.value);
    if (!selected.length) return toast('Select at least one member.', 'error');
    const ref = await db.collection('conversations').add({
      participants: [userProfile.uid, ...selected].sort(), type: 'group', name: $('#grpName', m.el).value.trim(),
      lastMessage: '', createdBy: userProfile.uid, createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp()
    });
    m.close();
    openConversation(ref.id);
  });
};
ACTIONS['chat-delete-msg'] = async (el) => {
  if (!(await confirmModal('Delete this message?', { okText: 'Delete', danger: true }))) return;
  await db.collection('conversations').doc(el.dataset.conv).collection('messages').doc(el.dataset.id).delete();
};
ACTIONS['chat-delete-thread'] = async (el) => {
  const id = el.dataset.id;
  const general = id === 'general';
  if (!(await confirmModal(general ? 'Clear all messages in General Chat?' : 'Delete this entire conversation and all its messages?', { okText: general ? 'Clear' : 'Delete', danger: true }))) return;
  const convRef = db.collection('conversations').doc(id);
  const snap = await convRef.collection('messages').get();
  for (const part of chunk(snap.docs, 450)) {
    const batch = db.batch();
    part.forEach(d => batch.delete(d.ref));
    await batch.commit();
  }
  if (general) await convRef.set({ lastMessage: '', updatedAt: FV.serverTimestamp() }, { merge: true });
  else { await convRef.delete(); ACTIONS['chat-back'](); }
  toast(general ? 'General Chat cleared.' : 'Conversation deleted.');
};

// ===================== PROFILE =====================
async function renderProfile(container) {
  const u = userProfile;
  const pts = getDecayedPoints(u.points, u.lastMatchAt || u.lastActive);
  container.innerHTML = `
    <div class="grid">
      <div class="card">
        <div class="profile-head">
          ${avatarHtml(u, 'xl')}
          <div class="grow">
            <h2 style="font-size:1.3rem;">${h(displayName(u))}</h2>
            <p class="muted">${h(u.name)} · ${h(u.email)}</p>
            <p class="mt"><span class="badge badge-ball">${u.role === 'admin' ? 'Coach / Admin' : h(u.skillCategory || 'Beginner')}</span></p>
          </div>
        </div>
        ${u.role !== 'admin' ? `<div class="grid-stats mt">
          <div class="stat-card"><div class="value">${pts}</div><div class="label">points</div></div>
          <div class="stat-card"><div class="value">${u.matchesWon || 0}-${u.matchesLost || 0}</div><div class="label">W-L</div></div>
          <div class="stat-card"><div class="value">${u.weeklySessions || 1}×</div><div class="label">weekly plan</div></div>
          <div class="stat-card"><div class="value">${h(u.gender || '—')}</div><div class="label">category</div></div>
        </div>` : ''}
      </div>
      <div class="card">
        <h3>Edit profile</h3>
        <div class="avatar-picker">
          <div id="profileAvatarPreview">${avatarHtml(u, 'xl')}</div>
          <div class="stack">
            <label class="btn btn-outline btn-sm" for="profilePhotoInput" style="margin:0;">Change photo</label>
            ${u.photoURL ? '<button class="link-btn" id="removePhotoBtn" type="button">Remove photo</button>' : ''}
          </div>
          <input type="file" id="profilePhotoInput" accept="image/*" hidden>
        </div>
        <label for="pUsername">Username</label><input id="pUsername" value="${h(u.username || '')}" maxlength="24">
        <label for="pGender">Gender</label>
        <select id="pGender"><option value="Male" ${u.gender === 'Male' ? 'selected' : ''}>Male</option><option value="Female" ${u.gender === 'Female' ? 'selected' : ''}>Female</option></select>
        <p class="error-text" id="pError"></p>
        <button class="btn btn-primary btn-block" id="pSave">Save changes</button>
      </div>
      <div class="card">
        <h3>Settings</h3>
        <div class="list-item"><span>Dark mode</span><button class="btn btn-ghost btn-sm" data-action="theme">${currentTheme() === 'dark' ? 'On' : 'Off'}</button></div>
        <div class="list-item"><span>Install app</span><span class="small muted">Use your browser's “Add to Home Screen”</span></div>
        <button class="btn btn-danger btn-block mt" data-action="signout">${icon('logout', 'ico-sm')} Sign out</button>
      </div>
    </div>`;

  let photo;
  $('#profilePhotoInput').onchange = async (e) => {
    try {
      photo = await compressImage(e.target.files[0]);
      $('#profileAvatarPreview').innerHTML = `<div class="avatar avatar-xl"><img src="${photo}" alt=""></div>`;
    } catch (err) { toast(err.message, 'error'); }
  };
  const rm = $('#removePhotoBtn');
  if (rm) rm.onclick = () => { photo = null; $('#profileAvatarPreview').innerHTML = `<div class="avatar avatar-xl">${h(initials(displayName(u)))}</div>`; };
  $('#pSave').onclick = (e) => withBusy(e.currentTarget, async () => {
    const username = $('#pUsername').value.trim();
    const err = $('#pError');
    err.textContent = '';
    if (!validUsername(username)) { err.textContent = 'Username: 3–24 letters, numbers, _ . or -'; return; }
    try {
      if (username !== u.username && await isUsernameTaken(username)) { err.textContent = 'Username already taken.'; return; }
      const patch = { username, usernameLower: username.toLowerCase(), gender: $('#pGender').value };
      if (photo !== undefined) patch.photoURL = photo || '';
      await db.collection('users').doc(u.uid).update(patch);
      Object.assign(userProfile, patch);
      updateTopAvatar();
      toast('Profile updated.', 'success');
      renderCurrentScreen();
    } catch (e2) { err.textContent = friendlyError(e2); }
  });
}
ACTIONS.theme = () => { toggleTheme(); if (currentScreen === 'profile') renderCurrentScreen(); };
ACTIONS.signout = () => signOut();

// ===================== ADMIN: HOME =====================
async function renderAdminHome(container, seq) {
  const todayStr = ymd(new Date());
  const [users, bookingsSnap, reviewsSnap, liveSnap, club] = await Promise.all([
    loadUsers(true),
    db.collection('bookings').get(),
    db.collection('reviews').get(),
    db.collection('liveMatches').where('status', '==', 'live').get().catch(() => ({ docs: [] })),
    getClubSettings()
  ]);
  if (stale(seq)) return;
  const bookings = bookingsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const clients = users.filter(u => u.role === 'client');
  const today = bookings.filter(b => b.date === todayStr && b.status !== 'cancelled').sort((a, b) => bookingStart(a) - bookingStart(b));
  const upcoming = bookings.filter(b => b.status === 'booked' && b.date > todayStr).sort((a, b) => bookingStart(a) - bookingStart(b));
  const month = monthKeyOf(new Date());
  const monthAttended = bookings.filter(b => b.status === 'attended' && (b.date || '').startsWith(month)).length;
  const ratings = reviewsSnap.docs.map(d => d.data().rating).filter(Boolean);
  const avg = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '—';

  container.innerHTML = `
    <div class="card card-hero">
      <h2>Hello, Coach ${h(displayName(userProfile))}</h2>
      <p class="muted">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · ${h(club.name)}</p>
      <div class="grid-stats" style="margin-top:16px;position:relative;z-index:1;">
        <div class="stat-card"><div class="value">${clients.length}</div><div class="label">members</div></div>
        <div class="stat-card"><div class="value">${today.length}</div><div class="label">sessions today</div></div>
        <div class="stat-card"><div class="value">${monthAttended}</div><div class="label">attended this month</div></div>
        <div class="stat-card"><div class="value">${avg}</div><div class="label">avg rating</div></div>
      </div>
    </div>
    ${!club.locationSet ? `<div class="card card-accent row-between"><div><strong>Set the court location</strong><div class="small muted">Members' map currently points at central Accra.</div></div><button class="btn btn-dark btn-sm" data-action="nav" data-target="map">Open map</button></div>` : ''}
    <div class="grid">
      <div class="card">
        <h3>Today's sessions</h3>
        ${today.length ? today.map(b => adminBookingRow(b)).join('') : emptyHtml('No sessions today.')}
      </div>
      <div class="card">
        <div class="row-between"><h3 style="margin:0;">Upcoming</h3><button class="btn btn-ghost btn-sm" data-action="nav" data-target="admin-bookings">All bookings</button></div>
        <div class="mt">${upcoming.slice(0, 6).map(b => adminBookingRow(b)).join('') || emptyHtml('Nothing booked ahead.')}</div>
      </div>
      <div class="card span-2">
        <h3>Quick actions</h3>
        <div class="row">
          <button class="btn btn-primary btn-sm" data-action="nav" data-target="admin-live">${icon('live', 'ico-sm')} Live scoring ${liveSnap.docs.length ? `(${liveSnap.docs.length})` : ''}</button>
          <button class="btn btn-ghost btn-sm" data-action="nav" data-target="admin-announcements">${icon('megaphone', 'ico-sm')} Post news</button>
          <button class="btn btn-ghost btn-sm" data-action="manual-attendance">${icon('clipboard', 'ico-sm')} Manual attendance</button>
          <button class="btn btn-ghost btn-sm" data-action="nav" data-target="admin-rankings">${icon('trophy', 'ico-sm')} Record match</button>
          <button class="btn btn-ghost btn-sm" data-action="nav" data-target="admin-analytics">${icon('chart', 'ico-sm')} Analytics</button>
        </div>
      </div>
    </div>`;
}

// ===================== ADMIN: BOOKINGS =====================
let adminBookingFilter = 'upcoming';
let adminBookingSearch = '';
function adminBookingRow(b) {
  return `<div class="list-item">
    <div class="grow">
      <strong>${h(b.clientName)}</strong> · ${h(b.programType)}
      ${b.groupSession ? '<span class="badge badge-blue">Group</span>' : ''} ${b.manualEntry ? '<span class="badge badge-yellow">Manual</span>' : ''}
      <div class="meta">${formatDate(b.date)}${b.time ? ' · ' + h(b.time) : ''}</div>
      ${b.notes ? `<div class="meta">“${h(b.notes)}”</div>` : ''}
    </div>
    <div class="row" style="justify-content:flex-end;">
      ${statusBadge(b.status)}
      ${b.status === 'booked' ? `
        <button class="btn btn-primary btn-sm" data-action="mark-attended" data-id="${b.id}">Attended</button>
        <button class="btn btn-ghost btn-sm" data-action="mark-noshow" data-id="${b.id}">No-show</button>
        <button class="btn btn-ghost btn-sm" data-action="cancel-booking" data-id="${b.id}">Cancel</button>` : ''}
    </div>
  </div>`;
}
async function renderAdminBookings(container, seq) {
  const snap = await db.collection('bookings').get();
  if (stale(seq)) return;
  const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const now = new Date();
  const filters = {
    upcoming: b => b.status === 'booked' && bookingStart(b) >= new Date(now.getTime() - 3 * 3600000),
    booked: b => b.status === 'booked',
    attended: b => b.status === 'attended',
    cancelled: b => b.status === 'cancelled' || b.status === 'no-show',
    all: () => true
  };
  const draw = () => {
    const q = adminBookingSearch.toLowerCase();
    let list = all.filter(filters[adminBookingFilter]).filter(b => !q || (b.clientName || '').toLowerCase().includes(q) || (b.programType || '').toLowerCase().includes(q) || (b.date || '').includes(q));
    list.sort((a, b) => adminBookingFilter === 'upcoming' ? bookingStart(a) - bookingStart(b) : bookingStart(b) - bookingStart(a));
    $('#adminBookingList').innerHTML = list.length ? list.slice(0, 300).map(adminBookingRow).join('') : emptyHtml('No bookings match.');
    $('#bookingCount').textContent = `${list.length} booking${list.length === 1 ? '' : 's'}`;
  };
  container.innerHTML = `
    <div class="tabs">${Object.keys(filters).map(f => `<button class="tab-btn ${f === adminBookingFilter ? 'active' : ''}" data-filter="${f}">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}</div>
    <div class="card">
      <div class="row-between"><input id="bookingSearch" placeholder="Search by client, programme or date (YYYY-MM-DD)" value="${h(adminBookingSearch)}" style="margin:0;flex:1;min-width:200px;"><span class="small muted" id="bookingCount"></span></div>
      <div id="adminBookingList" class="mt"></div>
    </div>`;
  $$('.tabs [data-filter]').forEach(b => b.onclick = () => {
    adminBookingFilter = b.dataset.filter;
    $$('.tabs [data-filter]').forEach(x => x.classList.toggle('active', x === b));
    draw();
  });
  $('#bookingSearch').oninput = (e) => { adminBookingSearch = e.target.value; draw(); };
  draw();
}

async function markAttendanceSlot(userId, dateStr) {
  const month = dateStr.slice(0, 7);
  const attRef = db.collection('attendance').doc(`${userId}_${month}`);
  const [attSnap, userSnap] = await Promise.all([attRef.get(), db.collection('users').doc(userId).get()]);
  const totalSlots = ((userSnap.exists && userSnap.data().weeklySessions) || 1) * 4;
  let sessions = attSnap.exists ? (attSnap.data().sessions || []).map(normalizeSession) : [];
  while (sessions.length < totalSlots) sessions.push('none');
  let idx = sessions.indexOf('booked');
  if (idx === -1) idx = sessions.indexOf('none');
  if (idx === -1) { sessions.push('attended'); } else sessions[idx] = 'attended';
  await attRef.set({ userId, month, sessions }, { merge: true });
}
ACTIONS['mark-attended'] = async (el) => {
  const ref = db.collection('bookings').doc(el.dataset.id);
  const b = (await ref.get()).data();
  await ref.update({ status: 'attended', updatedAt: FV.serverTimestamp() });
  try { await markAttendanceSlot(b.userId, b.date); } catch (e) { console.warn(e); }
  notify(b.userId, 'Session attended ✓', `Thanks for training! ${b.programType} on ${formatDate(b.date)} is marked attended. Tap to leave a review.`, 'attendance', 'bookings');
  toast('Marked attended & attendance updated.', 'success');
  renderCurrentScreen();
};
ACTIONS['mark-noshow'] = async (el) => {
  if (!(await confirmModal('Mark this booking as a no-show?', { okText: 'No-show' }))) return;
  const ref = db.collection('bookings').doc(el.dataset.id);
  const b = (await ref.get()).data();
  await ref.update({ status: 'no-show', updatedAt: FV.serverTimestamp() });
  notify(b.userId, 'Missed session', `You were marked absent for ${b.programType} on ${formatDate(b.date)}.`, 'booking', 'bookings');
  renderCurrentScreen();
};

// ===================== ADMIN: ATTENDANCE =====================
async function renderAdminAttendance(container, seq) {
  const month = adminAttendanceMonth;
  const [clientsSnap, attSnap] = await Promise.all([
    db.collection('users').where('role', '==', 'client').get(),
    db.collection('attendance').where('month', '==', month).get()
  ]);
  if (stale(seq)) return;
  const clients = clientsSnap.docs.map(d => ({ uid: d.id, ...d.data() })).sort((a, b) => displayName(a).localeCompare(displayName(b)));
  const attendanceMap = {};
  attSnap.docs.forEach(d => { attendanceMap[d.data().userId] = (d.data().sessions || []).map(normalizeSession); });
  const maxSessions = Math.max(4, ...clients.map(c => (c.weeklySessions || 1) * 4));

  let rows = '';
  clients.forEach(client => {
    const totalSlots = (client.weeklySessions || 1) * 4;
    const sessions = (attendanceMap[client.uid] || []).slice(0, totalSlots);
    while (sessions.length < totalSlots) sessions.push('none');
    const att = sessions.filter(s => s === 'attended').length;
    rows += `<tr><td class="sticky-col"><strong>${h(displayName(client))}</strong><div class="small muted">${att}/${totalSlots}</div></td>`;
    for (let i = 0; i < maxSessions; i++) {
      if (i < totalSlots) {
        const v = sessions[i];
        rows += `<td style="text-align:center;padding:6px;"><button class="dot ${v}" data-action="att-toggle" data-user="${client.uid}" data-index="${i}" data-val="${v}" aria-label="Session ${i + 1}: ${v}">${v === 'attended' ? '✓' : v === 'booked' ? 'B' : '–'}</button></td>`;
      } else rows += '<td></td>';
    }
    rows += '</tr>';
  });

  container.innerHTML = `
    <div class="card">
      <div class="month-nav">
        <button class="icon-btn" data-action="admin-month" data-delta="-1" aria-label="Previous month">${icon('back')}</button>
        <input type="month" id="adminMonthPicker" value="${month}">
        <button class="icon-btn" data-action="admin-month" data-delta="1" aria-label="Next month" style="transform:scaleX(-1);">${icon('back')}</button>
      </div>
      <div class="row mt">
        <button class="btn btn-primary btn-sm" data-action="manual-attendance">${icon('plus', 'ico-sm')} Manual attendance</button>
        <button class="btn btn-ghost btn-sm" data-action="copy-client-att">${icon('copy', 'ico-sm')} Copy client</button>
        <button class="btn btn-ghost btn-sm" data-action="copy-all-att">${icon('copy', 'ico-sm')} Copy all</button>
        <button class="btn btn-danger btn-sm" data-action="delete-month">Delete month</button>
      </div>
    </div>
    <div class="card">
      <h3>Attendance · ${monthLabel(month)}</h3>
      ${clients.length ? `<div class="table-wrap"><table>
        <tr><th class="sticky-col">Client</th>${Array.from({ length: maxSessions }, (_, i) => `<th style="text-align:center;">S${i + 1}</th>`).join('')}</tr>
        ${rows}
      </table></div>` : emptyHtml('No clients yet.')}
      <div class="legend"><span><i style="background:#43A047"></i>Attended</span><span><i style="background:#F9A825"></i>Booked</span><span><i style="background:var(--gray-200)"></i>None</span><span>Tap a circle to cycle.</span></div>
    </div>`;
  $('#adminMonthPicker').onchange = (e) => { if (e.target.value) { adminAttendanceMonth = e.target.value; renderCurrentScreen(); } };
}
ACTIONS['admin-month'] = (el) => { adminAttendanceMonth = shiftMonth(adminAttendanceMonth, Number(el.dataset.delta)); renderCurrentScreen(); };
ACTIONS['att-toggle'] = async (el) => {
  const cycle = { none: 'booked', booked: 'attended', attended: 'none' };
  const next = cycle[el.dataset.val] || 'booked';
  // optimistic UI
  el.className = `dot ${next}`; el.dataset.val = next; el.textContent = next === 'attended' ? '✓' : next === 'booked' ? 'B' : '–';
  await updateAttendance(el.dataset.user, adminAttendanceMonth, Number(el.dataset.index), next);
};
async function updateAttendance(userId, month, index, value) {
  const attRef = db.collection('attendance').doc(`${userId}_${month}`);
  const doc = await attRef.get();
  let sessions;
  if (doc.exists) sessions = (doc.data().sessions || []).map(normalizeSession);
  else {
    const userDoc = await db.collection('users').doc(userId).get();
    sessions = Array(((userDoc.exists && userDoc.data().weeklySessions) || 1) * 4).fill('none');
  }
  while (sessions.length <= index) sessions.push('none');
  sessions[index] = value;
  await attRef.set({ userId, month, sessions }, { merge: true });
}
ACTIONS['delete-month'] = async () => {
  if (!(await confirmModal(`Delete ALL attendance records for ${monthLabel(adminAttendanceMonth)}? This cannot be undone.`, { okText: 'Delete month', danger: true }))) return;
  const snap = await db.collection('attendance').where('month', '==', adminAttendanceMonth).get();
  for (const part of chunk(snap.docs, 450)) {
    const batch = db.batch(); part.forEach(d => batch.delete(d.ref)); await batch.commit();
  }
  toast('Month deleted.');
  renderCurrentScreen();
};
ACTIONS['manual-attendance'] = async () => {
  const users = await loadUsers(true);
  const clients = users.filter(u => u.role === 'client').sort((a, b) => displayName(a).localeCompare(displayName(b)));
  const m = openModal(`
    <h3>Manual attendance</h3>
    <p class="muted small">Records an attended session (e.g. walk-ins) and fills the next attendance slot.</p>
    <form id="manualAttendanceForm">
      <label>Client</label>
      <select id="manualClientSelect" required><option value="">Select client…</option>${clients.map(u => `<option value="${u.uid}">${h(displayName(u))}</option>`).join('')}</select>
      <label>Date</label><input type="date" id="manualDate" value="${ymd(new Date())}" required>
      <label>Programme</label><select id="manualProgram">${PROGRAMS.map(p => `<option>${h(p.name)}</option>`).join('')}</select>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Mark attendance</button><button type="button" class="btn btn-ghost" id="maCancel">Cancel</button></div>
    </form>`);
  $('#maCancel', m.el).onclick = m.close;
  $('#manualAttendanceForm', m.el).onsubmit = async (e) => {
    e.preventDefault();
    const userId = $('#manualClientSelect', m.el).value;
    const date = $('#manualDate', m.el).value;
    const program = $('#manualProgram', m.el).value;
    if (!userId || !date) return toast('Please fill all fields.', 'error');
    const user = userById(userId);
    await withBusy(e.submitter, async () => {
      await db.collection('bookings').add({
        userId, clientName: displayName(user), programType: program, date, time: '',
        groupSession: program === 'Group Lesson', status: 'attended', manualEntry: true,
        createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp()
      });
      await markAttendanceSlot(userId, date);
      toast('Manual attendance recorded.', 'success');
      m.close();
      if (currentScreen === 'admin-attendance' || currentScreen === 'admin-home') renderCurrentScreen();
    });
  };
};
ACTIONS['copy-client-att'] = async () => {
  const users = await loadUsers();
  const clients = users.filter(u => u.role === 'client').sort((a, b) => displayName(a).localeCompare(displayName(b)));
  const m = openModal(`
    <h3>Copy client attendance</h3>
    <select id="ccSelect"><option value="">Select client</option>${clients.map(c => `<option value="${c.uid}">${h(displayName(c))}</option>`).join('')}</select>
    <div class="form-actions"><button class="btn btn-primary" id="ccGo">Copy</button><button class="btn btn-ghost" id="ccCancel">Cancel</button></div>`);
  $('#ccCancel', m.el).onclick = m.close;
  $('#ccGo', m.el).onclick = async () => {
    const id = $('#ccSelect', m.el).value;
    if (!id) return toast('Select a client.', 'error');
    const c = userById(id);
    const sessions = await loadAttendance(id, adminAttendanceMonth, (c.weeklySessions || 1) * 4);
    const text = `Attendance for ${displayName(c)} (${monthLabel(adminAttendanceMonth)}): ${sessions.filter(s => s === 'attended').length}/${sessions.length}\n` +
      sessions.map((s, i) => `Session ${i + 1}: ${s}`).join('\n');
    await copyText(text);
    m.close();
  };
};
ACTIONS['copy-all-att'] = async () => {
  const [clientsSnap, attSnap] = await Promise.all([
    db.collection('users').where('role', '==', 'client').get(),
    db.collection('attendance').where('month', '==', adminAttendanceMonth).get()
  ]);
  const map = {};
  attSnap.docs.forEach(d => { map[d.data().userId] = (d.data().sessions || []).map(normalizeSession); });
  const lines = [`Attendance for ${monthLabel(adminAttendanceMonth)}:`];
  clientsSnap.docs.map(d => ({ uid: d.id, ...d.data() })).sort((a, b) => displayName(a).localeCompare(displayName(b))).forEach(c => {
    const s = map[c.uid] || [];
    lines.push(`${displayName(c)} (${s.filter(x => x === 'attended').length}/${(c.weeklySessions || 1) * 4}): ` + (s.map(x => x === 'attended' ? 'A' : x === 'booked' ? 'B' : '-').join(', ') || 'no records'));
  });
  await copyText(lines.join('\n'));
};

// ===================== ADMIN: ANNOUNCEMENTS =====================
async function renderAdminAnnouncements(container, seq) {
  const annSnap = await db.collection('announcements').orderBy('createdAt', 'desc').get();
  if (stale(seq)) return;
  const anns = annSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  container.innerHTML = `
    <div class="grid">
      <div class="card">
        <h3>Post announcement</h3>
        <form id="announcementForm">
          <label>Title</label><input id="annTitle" maxlength="100" required>
          <label>Message</label><textarea id="annBody" rows="5" required></textarea>
          <label class="row" style="font-weight:500;"><input type="checkbox" id="annNotify" checked style="width:auto;margin:0;"> Send an alert to all members</label>
          <button class="btn btn-primary mt" type="submit">Post</button>
        </form>
      </div>
      <div class="card">
        <h3>Posted (${anns.length})</h3>
        ${anns.length ? anns.map(a => `<div class="announcement-item">
          <div class="row-between"><h4>${h(a.title)}</h4><button class="btn btn-danger btn-sm" data-action="delete-ann" data-id="${a.id}">Delete</button></div>
          <p>${h(a.body)}</p><small>${formatDateTime(a.createdAt)}</small></div>`).join('') : emptyHtml('No announcements.')}
      </div>
    </div>`;
  $('#announcementForm').onsubmit = async (e) => {
    e.preventDefault();
    const title = $('#annTitle').value.trim(), body = $('#annBody').value.trim();
    if (!title || !body) return;
    await withBusy(e.submitter, async () => {
      await db.collection('announcements').add({ coachId: currentUser.uid, title, body, createdAt: FV.serverTimestamp() });
      if ($('#annNotify').checked) notify('all', `📢 ${title}`, body.slice(0, 140), 'announcement', 'announcements');
      toast('Posted!', 'success');
      renderCurrentScreen();
    });
  };
}
ACTIONS['delete-ann'] = async (el) => {
  if (!(await confirmModal('Delete this announcement?', { okText: 'Delete', danger: true }))) return;
  await db.collection('announcements').doc(el.dataset.id).delete();
  renderCurrentScreen();
};

// ===================== ADMIN: USERS =====================
function secondaryAuth() {
  const existing = firebase.apps.find(a => a.name === 'secondary');
  return (existing || firebase.initializeApp(firebaseConfig, 'secondary')).auth();
}
let usersSearch = '';
async function renderAdminUsers(container, seq) {
  const users = await loadUsers(true);
  if (stale(seq)) return;
  container.innerHTML = `
    <div class="card">
      <div class="row-between">
        <input id="userSearch" placeholder="Search users…" value="${h(usersSearch)}" style="margin:0;flex:1;min-width:180px;">
        <button class="btn btn-primary btn-sm" data-action="add-user">${icon('plus', 'ico-sm')} Add user</button>
      </div>
    </div>
    <div class="card">
      <h3>All users (<span id="userCount">${users.length}</span>)</h3>
      <div class="table-wrap"><table id="usersTable"></table></div>
    </div>`;
  const draw = () => {
    const q = usersSearch.toLowerCase();
    const list = users.filter(u => !q || [u.username, u.name, u.email].some(x => (x || '').toLowerCase().includes(q)))
      .sort((a, b) => (b.role === 'admin') - (a.role === 'admin') || displayName(a).localeCompare(displayName(b)));
    $('#userCount').textContent = list.length;
    $('#usersTable').innerHTML = `<tr><th class="sticky-col">User</th><th>Role</th><th>Gender</th><th>Skill</th><th>Weekly</th><th>Points</th><th></th></tr>` +
      list.map(u => `<tr>
        <td class="sticky-col"><div class="row" style="flex-wrap:nowrap;">${avatarHtml(u, 'sm')}<div><strong>${h(u.username || 'Not set')}</strong><div class="small muted">${h(u.name)} · ${h(u.email)}</div></div></div></td>
        <td><select data-field="role" data-uid="${u.uid}"><option value="client" ${u.role === 'client' ? 'selected' : ''}>Client</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option></select></td>
        <td><select data-field="gender" data-uid="${u.uid}"><option value="" ${!u.gender ? 'selected' : ''}>—</option><option value="Male" ${u.gender === 'Male' ? 'selected' : ''}>Male</option><option value="Female" ${u.gender === 'Female' ? 'selected' : ''}>Female</option></select></td>
        <td><select data-field="skillCategory" data-uid="${u.uid}">${SKILLS.map(s => `<option ${(u.skillCategory || 'Beginner') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
        <td><select data-field="weeklySessions" data-uid="${u.uid}">${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${(u.weeklySessions || 1) === n ? 'selected' : ''}>${n}×</option>`).join('')}</select></td>
        <td>${u.points || 0}</td>
        <td>${u.uid !== userProfile.uid ? `<button class="btn btn-danger btn-sm" data-action="remove-user" data-uid="${u.uid}">Remove</button>` : '<span class="small muted">You</span>'}</td>
      </tr>`).join('');
  };
  draw();
  $('#userSearch').oninput = (e) => { usersSearch = e.target.value; draw(); };
  $('#usersTable').addEventListener('change', async (e) => {
    const sel = e.target.closest('select[data-field]');
    if (!sel) return;
    const field = sel.dataset.field;
    let value = sel.value;
    if (field === 'weeklySessions') {
      value = Number(value);
      if (!(await confirmModal('Changing weekly sessions changes the number of attendance slots for this client. Continue?'))) { draw(); return; }
    }
    if (field === 'role' && sel.dataset.uid === userProfile.uid && value !== 'admin') {
      if (!(await confirmModal('You are removing your own admin access. Continue?', { danger: true }))) { draw(); return; }
    }
    try {
      await db.collection('users').doc(sel.dataset.uid).update({ [field]: value });
      const u = userById(sel.dataset.uid); if (u) u[field] = value;
      toast('Updated.', 'success');
    } catch (err) { toast(friendlyError(err), 'error'); draw(); }
  });
}
ACTIONS['add-user'] = () => {
  const m = openModal(`
    <h3>Add new user</h3>
    <p class="small muted">Creates an email/password account. Share the password with the member — they can sign in with “Sign in with email”.</p>
    <form id="addUserForm">
      <label>Full name</label><input id="newUserName" required>
      <label>Email</label><input type="email" id="newUserEmail" required>
      <label>Temporary password</label><input type="text" id="newUserPassword" required minlength="6" value="${Math.random().toString(36).slice(2, 10)}">
      <div class="form-grid">
        <div><label>Role</label><select id="newUserRole"><option value="client">Client</option><option value="admin">Admin</option></select></div>
        <div><label>Gender</label><select id="newUserGender"><option value="Male">Male</option><option value="Female">Female</option></select></div>
        <div><label>Weekly sessions</label><select id="newUserWeekly">${[1, 2, 3, 4, 5].map(n => `<option value="${n}">${n}×</option>`).join('')}</select></div>
        <div><label>Skill</label><select id="newUserSkill">${SKILLS.map(s => `<option>${s}</option>`).join('')}</select></div>
      </div>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Create user</button><button type="button" class="btn btn-ghost" id="auCancel">Cancel</button></div>
    </form>`);
  $('#auCancel', m.el).onclick = m.close;
  $('#addUserForm', m.el).onsubmit = async (e) => {
    e.preventDefault();
    const name = $('#newUserName', m.el).value.trim();
    const email = $('#newUserEmail', m.el).value.trim();
    const password = $('#newUserPassword', m.el).value;
    if (password.length < 6) return toast('Password must be at least 6 characters.', 'error');
    await withBusy(e.submitter, async () => {
      // A secondary Firebase app creates the account so the coach stays signed in.
      const sAuth = secondaryAuth();
      try {
        const cred = await sAuth.createUserWithEmailAndPassword(email, password);
        await cred.user.updateProfile({ displayName: name });
        await db.collection('users').doc(cred.user.uid).set({
          uid: cred.user.uid, email, name, photoURL: '',
          role: $('#newUserRole', m.el).value, gender: $('#newUserGender', m.el).value,
          skillCategory: $('#newUserSkill', m.el).value, weeklySessions: Number($('#newUserWeekly', m.el).value),
          points: 0, matchesWon: 0, matchesLost: 0, username: '', usernameLower: '',
          lastActive: FV.serverTimestamp(), createdAt: FV.serverTimestamp()
        });
        await sAuth.signOut();
        m.close();
        await copyText(`DUKETENNIS login\nEmail: ${email}\nPassword: ${password}`);
        toast('User created — login details copied.', 'success');
        renderCurrentScreen();
      } catch (error) {
        try { await sAuth.signOut(); } catch (e2) { /* ignore */ }
        toast('Failed to create user: ' + friendlyError(error), 'error');
      }
    });
  };
};
ACTIONS['remove-user'] = async (el) => {
  const uid = el.dataset.uid;
  const u = userById(uid);
  if (!(await confirmModal(`Remove ${displayName(u)}? This deletes their profile, bookings and attendance from the club records.`, { okText: 'Remove user', danger: true }))) return;
  const [bookingsSnap, attSnap] = await Promise.all([
    db.collection('bookings').where('userId', '==', uid).get(),
    db.collection('attendance').where('userId', '==', uid).get()
  ]);
  const refs = [...bookingsSnap.docs, ...attSnap.docs].map(d => d.ref);
  for (const part of chunk(refs, 450)) { const batch = db.batch(); part.forEach(r => batch.delete(r)); await batch.commit(); }
  await db.collection('users').doc(uid).delete();
  toast('User removed.');
  renderCurrentScreen();
};

// ===================== ADMIN: RANKINGS =====================
async function recordMatchResult(winnerUid, loserUid, score = '') {
  const [wSnap, lSnap] = await Promise.all([db.collection('users').doc(winnerUid).get(), db.collection('users').doc(loserUid).get()]);
  if (!wSnap.exists || !lSnap.exists) throw new Error('Both players must be registered members.');
  const winner = wSnap.data(), loser = lSnap.data();
  let points = 50;
  if ((winner.points || 0) < (loser.points || 0)) points += 25; // upset bonus
  const batch = db.batch();
  batch.update(wSnap.ref, { points: FV.increment(points), matchesWon: FV.increment(1), lastMatchAt: FV.serverTimestamp() });
  batch.update(lSnap.ref, { matchesLost: FV.increment(1), lastMatchAt: FV.serverTimestamp() });
  batch.set(db.collection('matches').doc(), { winnerId: winnerUid, loserId: loserUid, score, pointsAwarded: points, date: ymd(new Date()), createdAt: FV.serverTimestamp() });
  await batch.commit();
  notify(winnerUid, 'Match win recorded 🏆', `You beat ${displayName(loser)}${score ? ' (' + score + ')' : ''} and gained ${points} points.`, 'match', 'rankings');
  notify(loserUid, 'Match result recorded', `${displayName(winner)} won${score ? ' (' + score + ')' : ''}. Keep training!`, 'match', 'rankings');
  toast(`Match recorded. ${displayName(winner)} gained ${points} points.`, 'success');
}

async function renderAdminRankings(container, seq) {
  const [playersSnap, matchesSnap] = await Promise.all([
    db.collection('users').where('role', '==', 'client').get(),
    db.collection('matches').get()
  ]);
  if (stale(seq)) return;
  const players = playersSnap.docs.map(d => ({ uid: d.id, ...d.data() }))
    .map(p => ({ ...p, effectivePoints: getDecayedPoints(p.points, p.lastMatchAt || p.lastActive) }))
    .sort((a, b) => b.effectivePoints - a.effectivePoints);
  const byName = players.slice().sort((a, b) => displayName(a).localeCompare(displayName(b)));
  const matches = matchesSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0));
  const nameOf = (uid) => displayName(players.find(p => p.uid === uid));
  const opts = byName.map(p => `<option value="${p.uid}">${h(displayName(p))} (${p.points || 0})</option>`).join('');

  container.innerHTML = `
    <div class="grid">
      <div class="card">
        <h3>Record match result</h3>
        <form id="matchForm">
          <label>Winner</label><select id="winnerSelect" required><option value="">Select winner</option>${opts}</select>
          <label>Loser</label><select id="loserSelect" required><option value="">Select loser</option>${opts}</select>
          <label>Score (optional)</label><input id="matchScore" placeholder="e.g. 6-4, 7-5">
          <button class="btn btn-primary mt" type="submit">Submit match</button>
          <p class="small muted mt">Winner earns 50 points, +25 for beating a higher-ranked player.</p>
        </form>
      </div>
      <div class="card">
        <h3>Adjust player points</h3>
        <form id="adjustPointsForm">
          <label>Player</label><select id="adjustPlayerSelect" required><option value="">Select player</option>${opts}</select>
          <label>Points to add (negative to reduce)</label><input type="number" id="pointsDelta" required value="0" inputmode="numeric">
          <button type="submit" class="btn btn-outline mt">Apply adjustment</button>
        </form>
      </div>
      <div class="card">
        <h3>Current rankings</h3>
        <div class="table-wrap"><table><tr><th>#</th><th>Player</th><th>Pts</th><th>Raw</th><th>W-L</th></tr>
          ${players.map((p, i) => `<tr><td>${i + 1}</td><td>${h(displayName(p))}</td><td><strong>${p.effectivePoints}</strong></td><td class="muted">${p.points || 0}</td><td>${p.matchesWon || 0}-${p.matchesLost || 0}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No players.</td></tr>'}
        </table></div>
      </div>
      <div class="card">
        <h3>Match history</h3>
        ${matches.length ? matches.slice(0, 20).map(m => `<div class="list-item"><div class="grow"><strong>${h(nameOf(m.winnerId))}</strong> d. ${h(nameOf(m.loserId))}<div class="meta">${formatDate(m.date)}${m.score ? ' · ' + h(m.score) : ''}${m.pointsAwarded ? ' · +' + m.pointsAwarded + ' pts' : ''}</div></div></div>`).join('') : emptyHtml('No matches yet.')}
      </div>
    </div>`;

  $('#adjustPointsForm').onsubmit = async (e) => {
    e.preventDefault();
    const uid = $('#adjustPlayerSelect').value;
    const delta = parseInt($('#pointsDelta').value, 10);
    if (!uid || isNaN(delta) || delta === 0) return toast('Select a player and enter a non-zero number.', 'error');
    await withBusy(e.submitter, async () => {
      await db.collection('users').doc(uid).update({ points: FV.increment(delta) });
      toast('Points updated.', 'success');
      renderCurrentScreen();
    });
  };
  $('#matchForm').onsubmit = async (e) => {
    e.preventDefault();
    const w = $('#winnerSelect').value, l = $('#loserSelect').value;
    if (!w || !l || w === l) return toast('Select two different players.', 'error');
    await withBusy(e.submitter, async () => {
      await recordMatchResult(w, l, $('#matchScore').value.trim());
      renderCurrentScreen();
    });
  };
}

// ===================== ADMIN: REVIEWS =====================
async function renderAdminReviews(container, seq) {
  const [reviewsSnap] = await Promise.all([db.collection('reviews').orderBy('createdAt', 'desc').get(), loadUsers(true)]);
  if (stale(seq)) return;
  const reviews = reviewsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const avg = reviews.length ? reviews.reduce((a, r) => a + (r.rating || 0), 0) / reviews.length : 0;
  const grouped = {};
  reviews.forEach(r => {
    const key = monthKeyOf(toDate(r.createdAt) || new Date());
    (grouped[key] = grouped[key] || []).push(r);
  });
  const months = Object.keys(grouped).sort().reverse();
  container.innerHTML = `
    <div class="card card-hero">
      <div class="grid-stats" style="position:relative;z-index:1;">
        <div class="stat-card"><div class="value">${avg ? avg.toFixed(1) : '—'}</div><div class="label">average rating</div></div>
        <div class="stat-card"><div class="value">${reviews.length}</div><div class="label">reviews</div></div>
        <div class="stat-card"><div class="value">${reviews.filter(r => r.rating >= 4).length}</div><div class="label">4★ and above</div></div>
        <div class="stat-card"><div class="value">${reviews.filter(r => r.rating <= 2).length}</div><div class="label">2★ or lower</div></div>
      </div>
    </div>
    ${months.length ? months.map(mk => {
      const list = grouped[mk];
      const mAvg = list.reduce((a, r) => a + (r.rating || 0), 0) / list.length;
      return `<div class="card"><div class="row-between"><h3 style="margin:0;">${monthLabel(mk)}</h3><span>${stars(mAvg)} <span class="small muted">${mAvg.toFixed(1)} · ${list.length}</span></span></div>
        ${list.map(r => { const u = userById(r.userId) || {}; return `<div class="announcement-item">
          <div class="row-between"><div class="row" style="flex-wrap:nowrap;">${avatarHtml(u, 'sm')}<strong>${h(displayName(u))}</strong></div>${stars(r.rating)}</div>
          ${r.programType ? `<div class="small muted">${h(r.programType)}${r.sessionDate ? ' · ' + formatDate(r.sessionDate) : ''}</div>` : ''}
          <p>${h(r.comment || 'No comment')}</p><small>${formatDateTime(r.createdAt)}</small></div>`; }).join('')}</div>`;
    }).join('') : `<div class="card">${emptyHtml('No reviews yet.')}</div>`}`;
}

// ===================== ADMIN: ANALYTICS =====================
async function renderAdminAnalytics(container, seq) {
  const [bookingsSnap, reviewsSnap, users] = await Promise.all([
    db.collection('bookings').get(), db.collection('reviews').get(), loadUsers(true)
  ]);
  if (stale(seq)) return;
  if (!window.Chart) { container.innerHTML = `<div class="card">${emptyHtml('Charts library failed to load. Check your connection.')}</div>`; return; }
  const bookings = bookingsSnap.docs.map(d => d.data());
  const reviews = reviewsSnap.docs.map(d => d.data());
  const clients = users.filter(u => u.role === 'client');

  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(monthKeyOf(new Date()), i - 5));
  const count = (status, mk) => bookings.filter(b => b.status === status && (b.date || '').startsWith(mk)).length;
  const attended = bookings.filter(b => b.status === 'attended').length;
  const cancelled = bookings.filter(b => b.status === 'cancelled').length;
  const cancelRate = bookings.length ? Math.round((cancelled / bookings.length) * 100) : 0;

  container.innerHTML = `
    <div class="grid-stats" style="margin-bottom:16px;">
      <div class="stat-card"><div class="value">${bookings.length}</div><div class="label">total bookings</div></div>
      <div class="stat-card"><div class="value">${attended}</div><div class="label">attended</div></div>
      <div class="stat-card"><div class="value">${cancelRate}%</div><div class="label">cancellation rate</div></div>
      <div class="stat-card"><div class="value">${clients.length}</div><div class="label">members</div></div>
    </div>
    <div class="grid">
      <div class="card span-2"><h3>Bookings · last 6 months</h3><div class="chart-box"><canvas id="chMonthly"></canvas></div></div>
      <div class="card"><h3>Programme mix</h3><div class="chart-box"><canvas id="chPrograms"></canvas></div></div>
      <div class="card"><h3>Ratings</h3><div class="chart-box"><canvas id="chRatings"></canvas></div></div>
      <div class="card"><h3>Members by plan</h3><div class="chart-box"><canvas id="chPlans"></canvas></div></div>
      <div class="card"><h3>Members by category</h3><div class="chart-box"><canvas id="chGender"></canvas></div></div>
    </div>`;

  const css = getComputedStyle(document.documentElement);
  const text = css.getPropertyValue('--text').trim();
  const muted = css.getPropertyValue('--muted').trim();
  const grid = css.getPropertyValue('--border').trim();
  Chart.defaults.color = muted;
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  const palette = ['#A8D400', '#1565C0', '#F59E0B', '#D32F2F', '#7E57C2', '#26A69A'];
  const charts = [];
  const base = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: text, boxWidth: 12 } } } };
  const axes = { x: { grid: { color: grid }, ticks: { color: muted } }, y: { beginAtZero: true, grid: { color: grid }, ticks: { color: muted, precision: 0 } } };

  charts.push(new Chart($('#chMonthly'), {
    type: 'bar',
    data: {
      labels: months.map(mk => { const [y, m] = mk.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short' }); }),
      datasets: [
        { label: 'Attended', data: months.map(mk => count('attended', mk)), backgroundColor: palette[0], borderRadius: 6 },
        { label: 'Booked', data: months.map(mk => count('booked', mk)), backgroundColor: palette[1], borderRadius: 6 },
        { label: 'Cancelled', data: months.map(mk => count('cancelled', mk)), backgroundColor: palette[3], borderRadius: 6 }
      ]
    },
    options: { ...base, scales: { x: { ...axes.x, stacked: true }, y: { ...axes.y, stacked: true } } }
  }));
  charts.push(new Chart($('#chPrograms'), {
    type: 'doughnut',
    data: { labels: PROGRAMS.map(p => p.name), datasets: [{ data: PROGRAMS.map(p => bookings.filter(b => b.programType === p.name && b.status !== 'cancelled').length), backgroundColor: palette, borderWidth: 0 }] },
    options: { ...base, cutout: '62%' }
  }));
  charts.push(new Chart($('#chRatings'), {
    type: 'bar',
    data: { labels: ['1★', '2★', '3★', '4★', '5★'], datasets: [{ label: 'Reviews', data: [1, 2, 3, 4, 5].map(n => reviews.filter(r => r.rating === n).length), backgroundColor: '#F5B301', borderRadius: 6 }] },
    options: { ...base, plugins: { legend: { display: false } }, scales: axes }
  }));
  charts.push(new Chart($('#chPlans'), {
    type: 'bar',
    data: { labels: ['1×', '2×', '3×', '4×', '5×'], datasets: [{ label: 'Members', data: [1, 2, 3, 4, 5].map(n => clients.filter(c => (c.weeklySessions || 1) === n).length), backgroundColor: palette[1], borderRadius: 6 }] },
    options: { ...base, plugins: { legend: { display: false } }, scales: axes }
  }));
  charts.push(new Chart($('#chGender'), {
    type: 'doughnut',
    data: { labels: ['Men', 'Women', 'Not set'], datasets: [{ data: [clients.filter(c => c.gender === 'Male').length, clients.filter(c => c.gender === 'Female').length, clients.filter(c => !c.gender).length], backgroundColor: [palette[1], palette[0], '#9E9E9E'], borderWidth: 0 }] },
    options: { ...base, cutout: '62%' }
  }));
  onCleanup(() => charts.forEach(c => c.destroy()));
}

// ===================== SCREEN REGISTRY =====================
const SCREENS = {
  // client
  dashboard: { title: 'Dashboard', render: renderClientDashboard },
  booking: { title: 'Book a Session', render: renderBookingForm },
  bookings: { title: 'My Bookings', render: renderMyBookings },
  announcements: { title: 'Coach News', render: renderAnnouncements },
  rankings: { title: 'Rankings & H2H', render: renderRankings },
  live: { title: 'Live Scores', render: renderLive },
  // shared
  messages: { title: 'Messages', render: renderMessaging },
  map: { title: 'Courts & Map', render: renderMap },
  alerts: { title: 'Alerts', render: renderAlerts },
  profile: { title: 'My Profile', render: renderProfile },
  // admin
  'admin-home': { title: 'Coach Dashboard', render: renderAdminHome },
  'admin-bookings': { title: 'Bookings', render: renderAdminBookings },
  'admin-attendance': { title: 'Attendance', render: renderAdminAttendance },
  'admin-live': { title: 'Live Scoring', render: renderAdminLive },
  'admin-announcements': { title: 'Announcements', render: renderAdminAnnouncements },
  'admin-users': { title: 'Users', render: renderAdminUsers },
  'admin-rankings': { title: 'Rankings', render: renderAdminRankings },
  'admin-reviews': { title: 'Reviews', render: renderAdminReviews },
  'admin-analytics': { title: 'Analytics', render: renderAdminAnalytics }
};

// ===================== INITIAL STATE =====================
$('#appScreen').hidden = true;
$('#bottomNav').hidden = true;
hideOnboarding();
