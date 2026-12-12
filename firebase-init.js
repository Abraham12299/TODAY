/* ============================================================
   RUBIX TENNIS — firebase-init.js
   ────────────────────────────────────────────────────────────
   Firestore-only (no Storage, no ImgBB, no Google sign-in).

   Uses ANONYMOUS Firebase auth — every device automatically gets
   a unique ID without any popup. This lets Firestore rules work
   AND lets real users chat with each other across devices.

   Images are downscaled to base64 and stored directly inside
   Firestore documents. Free tier friendly (1 GB limit).
   ============================================================ */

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

firebase.initializeApp(firebaseConfig);
const fbAuth = firebase.auth();
const fbDb   = firebase.firestore();

/* ── Image → base64 data URL (downscaled to keep Firestore happy) ──
   Default 600px wide, JPEG q=0.7 → 30–80 KB per image. */
function imageToDataUrl(file, maxSize = 600) {
  return new Promise((resolve, reject) => {
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('Image must be under 5 MB'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Not a valid image'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ── Main Firebase helper ──────────────────────────────────── */
const Firebase = {
  auth: fbAuth,
  db:   fbDb,
  currentUser: null,
  userDoc: null,

  // ── GET / CREATE USER DOC ──────────────────────────────
  async ensureUserDoc(user) {
    const ref = fbDb.collection('users').doc(user.uid);
    const snap = await ref.get();
    if (!snap.exists) {
      const newDoc = {
        uid: user.uid,
        email: user.email || '',
        name: '',
        photoURL: '',
        role: 'player',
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

  async updateMe(patch) {
    if (!this.currentUser) throw new Error('Not signed in');
    return fbDb.collection('users').doc(this.currentUser.uid).update(patch);
  },

  // ── COURT SUBMISSIONS ───────────────────────────────────
  async submitCourt(data) {
    if (!this.currentUser) throw new Error('Sign in first');
    return fbDb.collection('courts').add({
      ...data,
      status: 'pending',
      submittedBy: this.currentUser.uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  async approveCourt(id) {
    return fbDb.collection('courts').doc(id).update({
      status: 'approved',
      approvedBy: this.currentUser.uid,
      approvedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  async rejectCourt(id) {
    return fbDb.collection('courts').doc(id).update({
      status: 'rejected',
      rejectedBy: this.currentUser.uid,
      rejectedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  onCourts(callback, status = 'approved') {
    const q = status === 'all'
      ? fbDb.collection('courts')
      : fbDb.collection('courts').where('status', '==', status);
    return q.onSnapshot(snap => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  },

  // ── CHAT ────────────────────────────────────────────────
  convIdFor(otherUid) {
    return [this.currentUser.uid, otherUid].sort().join('_');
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

  onMessages(convId, callback) {
    return fbDb.collection('conversations').doc(convId)
      .collection('messages')
      .orderBy('createdAt', 'asc')
      .onSnapshot(snap => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
  },

  // imageDataUrl: the base64 string from imageToDataUrl()
  async sendMessage(convId, text, imageDataUrl = null) {
    await fbDb.collection('conversations').doc(convId)
      .collection('messages').add({
        from: this.currentUser.uid,
        text: text || '',
        imageDataUrl: imageDataUrl || null,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    await fbDb.collection('conversations').doc(convId).update({
      lastMessage: text || '📷 Image',
      lastMessageAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  onMyConversations(callback) {
    return fbDb.collection('conversations')
      .where('participants', 'array-contains', this.currentUser.uid)
      .orderBy('lastMessageAt', 'desc')
      .onSnapshot(snap => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
  },

  // ── REPORTS ─────────────────────────────────────────────
  async submitReport(targetId, type, text) {
    return fbDb.collection('reports').add({
      reporterId: this.currentUser.uid,
      targetId, type, text,
      status: 'open',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },
};

window.Firebase = Firebase;
window.imageToDataUrl = imageToDataUrl;

/* ── Auto anonymous sign-in ────────────────────────────────
   Runs once on load. Gives every device a UID without any popup.
   Free forever, no email required. */
let _anonFailed = false;
fbAuth.onAuthStateChanged(async (user) => {
  if (!user && !_anonFailed) {
    try {
      await fbAuth.signInAnonymously();
      return; // this fires onAuthStateChanged again with the user
    } catch (e) {
      _anonFailed = true;
      console.warn('Anonymous sign-in failed:', e.message);
    }
  }
  Firebase.currentUser = user;
  if (user) {
    Firebase.userDoc = await Firebase.ensureUserDoc(user);
    console.log('✓ Signed in anonymously:', user.uid);
  } else {
    Firebase.userDoc = null;
  }
  if (window.onFirebaseAuthChanged) {
    window.onFirebaseAuthChanged(user, Firebase.userDoc);
  }
});
