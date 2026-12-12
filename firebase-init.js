/* ============================================================
   RUBIX TENNIS — firebase-init.js  (Firestore-only version)
   ────────────────────────────────────────────────────────────
   No Firebase Storage. Images are stored as base64 data URLs
   directly in Firestore docs. Free tier friendly.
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

const SUPER_ADMIN_EMAIL = 'abrahamsosu16@gmail.com';

/* ── Downscale an image file → base64 data URL (no Storage needed) ──
   Max 400px wide, JPEG quality 0.7 → usually 30–80 KB.
   Returns a string like "data:image/jpeg;base64,...." */
function imageToDataUrl(file, maxSize = 400) {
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
/* ── ImgBB upload helper ──
   Free tier: 32 MB per image, ~100 images/day.
   Get an API key at https://api.imgbb.com/ (sign up → API).
   Replace the placeholder below with your real key. */
const IMGBB_API_KEY = 'df79aab55ea34c1daeeb7095f5753aa2';

async function uploadToImgBB(file, maxSize = 800) {
  // 1. Downscale first so we never hit the 32 MB limit
  const dataUrl = await imageToDataUrl(file, maxSize);
  // 2. ImgBB wants base64 WITHOUT the "data:image/jpeg;base64," prefix
  const base64 = dataUrl.split(',')[1];
  // 3. Build multipart form and POST
  const form = new FormData();
  form.append('key', IMGBB_API_KEY);
  form.append('image', base64);
  const res = await fetch('https://api.imgbb.com/1/upload', {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error('ImgBB upload failed: ' + (err.error?.message || res.status));
  }
  const json = await res.json();
  // 4. Return the direct image URL
  return json.data.url;
}
const Firebase = {
  auth: fbAuth, db: fbDb,
  currentUser: null,
  userDoc: null,

  // ── AUTH ─────────────────────────────────────────────────
  async signInWithGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    const result = await fbAuth.signInWithPopup(provider);
    return result.user;
  },
  async signOut() { await fbAuth.signOut(); this.currentUser = null; this.userDoc = null; },

  // ── USER DOC ─────────────────────────────────────────────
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
  async updateMe(patch) { 
      /* ── Upload an image file to ImgBB and return the URL ── */
  async uploadImage(file, maxSize = 800) {
    return await uploadToImgBB(file, maxSize);

  },

  // ── ROLE CHECKS ──────────────────────────────────────────
  isSuperAdmin()    { return this.currentUser?.email === SUPER_ADMIN_EMAIL; },
  isEditor()        { return this.userDoc?.role === 'editor'; },
  isAdminOrEditor() { return this.isSuperAdmin() || this.isEditor() || this.userDoc?.role === 'admin'; },

  // ── COURTS ───────────────────────────────────────────────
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
    if (!this.isAdminOrEditor()) throw new Error('Not authorized');
    return fbDb.collection('courts').doc(id).update({
      status: 'approved',
      approvedBy: this.currentUser.uid,
      approvedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },
  async rejectCourt(id) {
    if (!this.isAdminOrEditor()) throw new Error('Not authorized');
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

  // ── CHAT ─────────────────────────────────────────────────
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
      .collection('messages').orderBy('createdAt', 'asc')
      .onSnapshot(snap => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
  },
  // imageDataUrl: pass the base64 string from imageToDataUrl()
  async sendMessage(convId, text, imageDataUrl = null) {
    const msg = {
      from: this.currentUser.uid,
      text: text || '',
      imageDataUrl: imageDataUrl || null,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    };
    await fbDb.collection('conversations').doc(convId)
      .collection('messages').add(msg);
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

  // ── ADMIN ACTIONS ────────────────────────────────────────
  async setUserRole(uid, role) {
    if (!this.isSuperAdmin()) throw new Error('Only super admin');
    return fbDb.collection('users').doc(uid).update({ role });
  },
  async setUserPro(uid, isPro) {
    if (!this.isAdminOrEditor()) throw new Error('Not authorized');
    return fbDb.collection('users').doc(uid).update({ isPro });
  },
  async submitReport(targetId, type, text) {
    return fbDb.collection('reports').add({
      reporterId: this.currentUser.uid,
      targetId, type, text,
      status: 'open',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },
};

// ── Auth state watcher ─────────────────────────────────────
fbAuth.onAuthStateChanged(async (user) => {
  Firebase.currentUser = user;
  if (user) {
    Firebase.userDoc = await Firebase.ensureUserDoc(user);
    console.log('✓ Signed in:', user.email, '· Role:', Firebase.userDoc.role);
  } else {
    Firebase.userDoc = null;
    console.log('Signed out');
  }
  if (window.onFirebaseAuthChanged) {
    window.onFirebaseAuthChanged(user, Firebase.userDoc);
  }
});

// Expose globally + the image helper
window.Firebase = Firebase;
window.imageToDataUrl = imageToDataUrl;
window.uploadToImgBB = uploadToImgBB;
