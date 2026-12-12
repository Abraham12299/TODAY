/* ============================================================
   RUBIX TENNIS — firebase-init.js
   ────────────────────────────────────────────────────────────
   This file connects RUBIX to Firebase.
   Load it in index.html BEFORE app.js.

   What this file does:
     1. Initializes Firebase (Auth + Firestore + Storage)
     2. Handles Google sign-in
     3. Syncs the current user into the app's `DB.users` array
     4. Provides helper methods for courts, chat, admin actions
     5. Watches auth state so the app re-renders on login/logout
   ============================================================ */

// ── Paste your Firebase config exactly as given ──────────────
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

// ── Boot Firebase (compat SDK so `firebase.*` globals work) ──
firebase.initializeApp(firebaseConfig);
const fbAuth    = firebase.auth();
const fbDb      = firebase.firestore();
const fbStorage = firebase.storage();

// ── The one email that automatically becomes admin ──────────
const SUPER_ADMIN_EMAIL = 'abrahamsosu16@gmail.com';

// ============================================================
//  Firebase helper object — everything goes through this
// ============================================================
const Firebase = {

  // Direct access if you ever need raw instances
  auth: fbAuth, db: fbDb, storage: fbStorage,

  currentUser: null,   // Firebase Auth user object
  userDoc: null,       // Their Firestore /users/{uid} document

  // ── SIGN IN / OUT ─────────────────────────────────────────
  // Opens the Google popup. Resolves with the Firebase user.
  async signInWithGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      const result = await fbAuth.signInWithPopup(provider);
      return result.user;
    } catch (err) {
      // Common errors: popup-blocked, unauthorized-domain
      console.error('Google sign-in failed:', err.code, err.message);
      throw err;
    }
  },

  async signOut() {
    await fbAuth.signOut();
    this.currentUser = null;
    this.userDoc = null;
  },

  // ── CREATE / FETCH USER DOC ───────────────────────────────
  // Called automatically after sign-in. Creates the doc if it's the first time.
  async ensureUserDoc(user) {
    const ref = fbDb.collection('users').doc(user.uid);
    const snap = await ref.get();

    if (!snap.exists) {
      const isSuper = (user.email === SUPER_ADMIN_EMAIL);
      const newDoc = {
        uid: user.uid,
        email: user.email,
        name: user.displayName || '',
        photoURL: user.photoURL || '',
        role: isSuper ? 'admin' : 'player',
        profileComplete: false,
        wallet: 24.50,
        isPro: false,
        level: '3.5',
        city: '',
        region: 'Greater Accra',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };
      await ref.set(newDoc);
      return newDoc;
    }
    return snap.data();
  },

  async getUserDoc(uid) {
    const u = uid || this.currentUser?.uid;
    if (!u) return null;
    const snap = await fbDb.collection('users').doc(u).get();
    return snap.exists ? snap.data() : null;
  },

  // Save a partial update to the current user's Firestore doc
  async updateMe(patch) {
    if (!this.currentUser) throw new Error('Not signed in');
    return await fbDb.collection('users').doc(this.currentUser.uid)
      .update(patch);
  },

  // ── ROLE CHECKS (mirror of your firestore.rules) ─────────
  isSuperAdmin() {
    return this.currentUser?.email === SUPER_ADMIN_EMAIL;
  },
  isEditor() {
    return this.userDoc?.role === 'editor';
  },
  isAdminOrEditor() {
    return this.isSuperAdmin() || this.isEditor() || this.userDoc?.role === 'admin';
  },

  // ── IMAGE UPLOAD (avatars, posts, chat images) ───────────
  // file: an HTML File/Blob from <input type="file">
  // path: e.g. 'avatars/{uid}.jpg' or 'chat/{convId}/{msgId}.jpg'
  async uploadImage(file, path) {
    const ref = fbStorage.ref().child(path);
    await ref.put(file);
    return await ref.getDownloadURL();
  },

  // ── COURTS ────────────────────────────────────────────────
  async submitCourt(data) {
    if (!this.currentUser) throw new Error('Sign in first');
    return await fbDb.collection('courts').add({
      ...data,
      status: 'pending',
      submittedBy: this.currentUser.uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  async approveCourt(courtId) {
    if (!this.isAdminOrEditor()) throw new Error('Not authorized');
    return await fbDb.collection('courts').doc(courtId).update({
      status: 'approved',
      approvedBy: this.currentUser.uid,
      approvedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  async rejectCourt(courtId) {
    if (!this.isAdminOrEditor()) throw new Error('Not authorized');
    return await fbDb.collection('courts').doc(courtId).update({
      status: 'rejected',
      rejectedBy: this.currentUser.uid,
      rejectedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  // Live listener on courts — call once, get updates forever
  onCourts(callback, status = 'approved') {
    const q = status === 'all'
      ? fbDb.collection('courts')
      : fbDb.collection('courts').where('status', '==', status);
    return q.onSnapshot(snap => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  },

  // ── CHAT ──────────────────────────────────────────────────
  // Conversation id is deterministic: sorted uids joined by '_'
  convIdFor(otherUid) {
    const a = this.currentUser.uid;
    return [a, otherUid].sort().join('_');
  },

  async getOrCreateConversation(otherUid) {
    const convId = this.convIdFor(otherUid);
    const ref = fbDb.collection('conversations').doc(convId);
    const snap = await ref.get();
    if (!snap.exists) {
      await ref.set({
        participants: [this.currentUser.uid, otherUid],
        lastMessage: '',
        lastMessageAt: firebase.firestore.FieldValue.serverTimestamp(),
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    }
    return convId;
  },

  // Live message feed — snapshots stream new messages automatically
  onMessages(convId, callback) {
    return fbDb.collection('conversations').doc(convId)
      .collection('messages')
      .orderBy('createdAt', 'asc')
      .onSnapshot(snap => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
  },

  // Send text, image, or both. Firebase auto-syncs across devices.
  async sendMessage(convId, text, imageUrl = null) {
    const msg = {
      from: this.currentUser.uid,
      text: text || '',
      imageUrl: imageUrl || null,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    };
    await fbDb.collection('conversations').doc(convId)
      .collection('messages').add(msg);
    await fbDb.collection('conversations').doc(convId).update({
      lastMessage: text || '📷 Image',
      lastMessageAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  // List all conversations the current user is in
  onMyConversations(callback) {
    return fbDb.collection('conversations')
      .where('participants', 'array-contains', this.currentUser.uid)
      .orderBy('lastMessageAt', 'desc')
      .onSnapshot(snap => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
  },

  // ── ADMIN: appoint / demote editors ──────────────────────
  // Only the super admin can change roles per your rules.
  async setUserRole(uid, role) {
    if (!this.isSuperAdmin()) throw new Error('Only super admin');
    return await fbDb.collection('users').doc(uid).update({ role });
  },

  // ── REPORTS / ANNOUNCEMENTS ──────────────────────────────
  async submitReport(targetId, type, text) {
    return await fbDb.collection('reports').add({
      reporterId: this.currentUser.uid,
      targetId, type, text,
      status: 'open',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  async createAnnouncement(data) {
    if (!this.isAdminOrEditor()) throw new Error('Not authorized');
    return await fbDb.collection('announcements').add({
      ...data,
      createdBy: this.currentUser.uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },
};

// ============================================================
//  Auth state watcher — fires on every login/logout
// ============================================================
fbAuth.onAuthStateChanged(async (user) => {
  Firebase.currentUser = user;

  if (user) {
    Firebase.userDoc = await Firebase.ensureUserDoc(user);
    console.log('✓ Signed in:', user.email, '· Role:', Firebase.userDoc.role);
  } else {
    Firebase.userDoc = null;
    console.log('Signed out');
  }

  // The app sets this — see app.js Patch #5 below
  if (window.onFirebaseAuthChanged) {
    window.onFirebaseAuthChanged(user, Firebase.userDoc);
  }
});

// Expose globally
window.Firebase = Firebase;
