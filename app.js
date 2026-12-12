/* ============================================================
   SECTION 10 — ROUTER + STATE + DOM REFS + HELPERS
   ============================================================ */
const nav = { tab:'discover', stack:[] };

const state = {
  discoverFilter:'all',
  rankList:'national', rankQuery:'', rankRegion:'All', rankLevel:'All',
  lfFilter:'all',
  booking:{ date:'Today', time:null },
  vendorDraft:null, coachCourt:null, courtSurface:null, hostFormat:null,
  adminTab:'overview', adminAppTab:'vendors', adminUserQuery:'',
  adminReportFilter:'open',
  gateAdminEmail:'', gateAdminPin:'',
  shopFilter:'all',
  tourneyFilter:'open',
  activeChat:null,
  onboardStep: 1,
  onboardDraft: null,
  onboardRole: null,
  postDraft: null,
  commentDraft: '',
  profileDraft: null,
  requestsSent:{}, topupPick:25,
  feedLikes:{}, feedComments:{},
  feedTab: 'foryou',
  userPos: null   // GPS coords from locateUser()
};

const hdrEl   = document.getElementById('hdr');
const mainEl  = document.getElementById('main');
const tabsEl  = document.getElementById('tabs');
const layerEl = document.getElementById('layer');
const phoneEl = document.getElementById('phone');

const TABS = [
  {id:'discover',   label:'DISCOVER',   icon:'pin'},
  {id:'tournaments',label:'TOURNEYS',   icon:'trophy'},
  {id:'rankings',   label:'RANKINGS',   icon:'chart'},
  {id:'courts',     label:'COURTS',     icon:'ball'},
  {id:'more',       label:'MORE',       icon:'grid'}
];
const VISIBLE_TABS = TABS.map(t => t.id);

function go(screen, params, title){
  nav.stack.push({ screen, params: params || {}, title: title || '' });
  render();
  mainEl.scrollTop = 0;
}
function back(){ nav.stack.pop(); render(); }
function setTab(t){ nav.tab = t; nav.stack = []; render(); mainEl.scrollTop = 0; }

function getMe(){ return DB.users.find(u => u.id === 'me'); }
function userById(id){ return DB.users.find(u => u.id === id); }
function courtById(id){ return DB.courts.find(c => c.id === id); }
function commById(id){ return DB.communities.find(c => c.id === id); }
function shopById(id){ return DB.shop.find(s => s.id === id); }
function tourneyById(id){ return DB.tournaments.find(t => t.id === id); }
function adminById(id){ return ADMINS.find(a => a.id === id); }

function winPct(s){ return s.played ? Math.round(s.wins/s.played*100) : 0; }
function stars(r){ return '<span class="star">★</span> ' + r.toFixed(1); }
function statusDot(a){ return a === 'on' ? 'dot--on' : a === 'soon' ? 'dot--soon' : 'dot--off'; }

/* ── Renders Pro / Coach / National badges next to a name.
   Usage: `${u.name} ${roleBadges(u)}` ── */
function roleBadges(u) {
  if (!u) return '';
  const out = [];
  if (u.isPro) out.push('<span class="badge badge--pro" style="font-size:9px;padding:2px 7px">PRO</span>');
  if (u.role === 'coach') out.push('<span class="badge badge--coach" style="font-size:9px;padding:2px 7px">COACH</span>');
  if (u.isNational) out.push('<span class="badge badge--gold" style="font-size:9px;padding:2px 7px">NATIONAL</span>');
  return out.join(' ');
}

/* ── Avatar with fallback initials ── */
function avatarHTML(u, cls){
  if (!u) return '<div class="av '+(cls||'')+'"></div>';
  const h = u.hue != null ? u.hue : 158;
  const c1 = 'hsl(' + h + ' 78% 58%)';
  const c2 = 'hsl(' + ((h+50)%360) + ' 72% 42%)';
  const src = u.avatarDataUrl ? u.avatarDataUrl : img(u.id + '-' + u.photo, 200, 200);
  const initials = u.initials || '?';
  return '<div class="av ' + (cls||'') + '" style="--c1:' + c1 + ';--c2:' + c2 + '">' +
    '<span class="av__ini">' + initials + '</span>' +
    '<img src="' + src + '" alt="" loading="lazy" onerror="this.remove()">' +
  '</div>';
}

function toast(msg){
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  phoneEl.appendChild(t);
  requestAnimationFrame(() => t.classList.add('is-on'));
  setTimeout(() => { t.classList.remove('is-on'); setTimeout(() => t.remove(), 320); }, 2100);
}
function closeLayer(){ layerEl.innerHTML = ''; layerEl._paywall = null; }

/* ============================================================
   PAYWALL / TOPUP POPUPS
   ============================================================ */
function paywallPopup(opts){
  const me = getMe();
  const enough = me.wallet >= opts.price;
  layerEl.innerHTML =
    '<div class="scrim" data-act="close-layer"></div>' +
    '<div class="popup">' +
      '<div class="popup__pill"><span class="pulse"></span>PAID ACTION</div>' +
      '<h3>' + escapeHTML(opts.title) + '</h3>' +
      '<p>' + escapeHTML(opts.body || '') + '</p>' +
      '<div class="paywall" style="margin-top:16px;text-align:left">' +
        '<div class="paywall__inner">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start">' +
            '<div><div style="font-size:11px;font-weight:900;letter-spacing:.12em;color:rgba(255,255,255,.5)">AMOUNT</div>' +
              '<div class="paywall__price" style="margin-top:6px">' + money(opts.price) + '</div></div>' +
            '<div style="text-align:right"><div style="font-size:10.5px;font-weight:800;letter-spacing:.1em;color:rgba(255,255,255,.5)">WALLET</div>' +
              '<div style="font-size:20px;font-weight:900;letter-spacing:-.04em;margin-top:6px;color:' +
                (enough ? 'var(--green)' : '#FF9B8B') + '">' + money(me.wallet) + '</div></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="popup__btns">' +
        '<button class="btn btn--ghost" data-act="close-layer">Cancel</button>' +
        (enough
          ? '<button class="btn btn--primary" data-act="paywall-confirm">' + escapeHTML(opts.cta || 'Pay ' + money(opts.price)) + '</button>'
          : '<button class="btn btn--gold" data-act="topup">Top up wallet</button>') +
      '</div>' +
    '</div>';
  layerEl._paywall = opts;
}

function topupPopup(){
  layerEl.innerHTML =
    '<div class="scrim" data-act="close-layer"></div>' +
    '<div class="popup">' +
      '<div class="popup__pill" style="background:linear-gradient(140deg,#FFD770,#FFB020);color:#3A2500">ADD FUNDS</div>' +
      '<h3>Top up your wallet</h3>' +
      '<p>Used for chat unlocks, tournament entries, court bookings and coach sessions.</p>' +
      '<div class="chips chips--pad" style="padding:14px 0 0">' +
        [5,10,25,50].map(a =>
          '<button class="chip ' + (a===25?'is-on':'') + '" data-act="topup-pick" data-v="' + a + '">' + money(a) + '</button>'
        ).join('') +
      '</div>' +
      '<div class="popup__btns">' +
        '<button class="btn btn--ghost" data-act="close-layer">Cancel</button>' +
        '<button class="btn btn--primary" data-act="topup-confirm" data-v="25">Add $25</button>' +
      '</div>' +
    '</div>';
}

/* ============================================================
   IMAGE PICKER HELPER
   ============================================================ */
function attachImagePicker(inputId, cb){
  const input = document.getElementById(inputId);
  if (!input || input.dataset.bound) return;
  input.dataset.bound = '1';
  input.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024){ toast('Image must be under 5 MB'); input.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => downscaleImage(reader.result, 1200, 0.85, cb);
    reader.onerror = () => toast('Could not read image');
    reader.readAsDataURL(file);
    input.value = '';
  });
}

function downscaleImage(dataUrl, maxW, quality, cb){
  const image = new Image();
  image.onload = () => {
    if (image.width <= maxW){ cb(dataUrl); return; }
    const scale = maxW / image.width;
    const w = maxW;
    const h = Math.round(image.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(image, 0, 0, w, h);
    try { cb(canvas.toDataURL('image/jpeg', quality)); }
    catch(e){ cb(dataUrl); }
  };
  image.onerror = () => cb(dataUrl);
  image.src = dataUrl;
}

/* ============================================================
   GEOLOCATION + LEAFLET MAP (real GPS)
   ============================================================ */
let _rubixMap = null;

/* Ask the phone for its GPS coords */
function locateUser() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('No geolocation'));
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      err => reject(err),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  });
}

/* Place a point N meters away from a lat/lng at a given bearing */
function metersToLatLng(lat, lng, meters, bearingDeg) {
  const R = 6371000;
  const brng = bearingDeg * Math.PI / 180;
  const dLat = (meters * Math.cos(brng)) / R;
  const dLng = (meters * Math.sin(brng)) / (R * Math.cos(lat * Math.PI / 180));
  return [lat + dLat * 180 / Math.PI, lng + dLng * 180 / Math.PI];
}

/* Deterministic bearing per pin id so markers don't stack */
function bearingFor(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 360;
}

/* Main map init — async because it waits for GPS */
async function initLeafletMap(pins, filter) {
  if (!window.L) return null;
  const el = document.getElementById('leaflet-map');
  if (!el) return null;
  if (_rubixMap) { _rubixMap.remove(); _rubixMap = null; }

  // Try to get GPS — fall back to Accra if denied
  let center = { lat: 5.6037, lng: -0.1870 };
  let gotGps = false;
  try {
    const pos = await locateUser();
    center = pos;
    state.userPos = pos;
    gotGps = true;
  } catch (e) {
    console.warn('GPS unavailable:', e.message || e.code);
  }

  _rubixMap = L.map('leaflet-map', {
    center: [center.lat, center.lng],
    zoom: gotGps ? 14 : 13,
    zoomControl: false,
  });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap',
  }).addTo(_rubixMap);

  // "You are here" dot
  L.marker([center.lat, center.lng], {
    icon: L.divIcon({
      className: '',
      html: '<div style="width:18px;height:18px;border-radius:50%;background:#D8FF3D;' +
            'border:3px solid #fff;box-shadow:0 0 0 2px rgba(216,255,61,.6),' +
            '0 4px 14px rgba(10,18,32,.3)"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    }),
  }).addTo(_rubixMap);

  // Visible pins
  const visible = pins.filter(p =>
    filter === 'all' ||
    p.type === (filter === 'players' ? 'player' : filter === 'courts' ? 'court' : 'club'));

  visible.forEach(pin => {
    // Distance from the seeded data (real meters)
    let dist = 300;
    if (pin.type === 'player') dist = userById(pin.id)?.dist || 300;
    else if (pin.type === 'court') dist = courtById(pin.id)?.dist || 500;
    else dist = commById(pin.id)?.dist || 400;

    const [lat, lng] = metersToLatLng(center.lat, center.lng, dist, bearingFor(pin.id));

    let iconHtml = '🎾';
    if (pin.type === 'player') {
      const u = userById(pin.id);
      if (u) iconHtml = '<img src="' + (u.avatarDataUrl || img(u.id + '-' + u.photo, 80, 80)) +
        '" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
    } else if (pin.type === 'club') {
      iconHtml = '👥';
    }

    const bg = pin.type === 'player' ? 'linear-gradient(140deg,#3DC987,#1F8E5A)' :
               pin.type === 'court'  ? '#0A1220' : '#FF8A3D';

    const icon = L.divIcon({
      className: '',
      html: '<div style="width:38px;height:38px;border-radius:50%;background:' + bg +
            ';border:2.5px solid #fff;box-shadow:0 5px 14px rgba(10,18,32,.25);' +
            'display:grid;place-items:center;font-size:13px;font-weight:900;color:#fff;overflow:hidden">' +
            iconHtml + '</div>',
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });
    const marker = L.marker([lat, lng], { icon }).addTo(_rubixMap);
    marker.on('click', () => {
      const act = pin.type === 'player' ? 'player' : pin.type === 'court' ? 'court' : 'club';
      document.dispatchEvent(new CustomEvent('rubix-map-pin', { detail: { act, id: pin.id } }));
    });
  });

  setTimeout(() => _rubixMap && _rubixMap.invalidateSize(), 150);
  return _rubixMap;
}

/* ============================================================
   SECTION 11 — ENTRY GATE
   ============================================================ */
function screenEntry(){
  return '<div class="gate">'+
    '<div class="gate__inner">'+
      '<div class="gate__logo">◆</div>'+
      '<div class="gate__title">RUBIX TENNIS</div>'+
      '<div class="gate__sub">Find players. Book courts. Join communities.<br>Confirm how you want to continue.</div>'+
      '<div class="gate__cards">'+
        '<button class="entry-card" data-act="enterplayer">'+
          '<div class="entry-card__ico" style="background:rgba(255,255,255,.1)">'+ico('user')+'</div>'+
          '<div class="entry-card__main">'+
            '<div class="entry-card__t">Continue as Player</div>'+
            '<div class="entry-card__s">Create your player profile — takes 30 seconds</div>'+
          '</div>'+ico('chev')+
        '</button>'+
        '<button class="entry-card entry-card--admin" data-act="enteradmin">'+
          '<div class="entry-card__ico">'+ico('shield2')+'</div>'+
          '<div class="entry-card__main">'+
            '<div class="entry-card__t">Enter Admin Console <span class="badge" style="background:rgba(216,255,61,.25);color:var(--green);font-size:9px;padding:2px 7px">RESTRICTED</span></div>'+
            '<div class="entry-card__s">Admins also build a profile on first sign-in</div>'+
          '</div>'+ico('chev')+
        '</button>'+
      '</div>'+
      '<div class="gate__foot">NO ADS · EVER · v1.0</div>'+
    '</div>'+
  '</div>';
}

/* ============================================================
   SECTION 12 — ADMIN LOGIN
   ============================================================ */
function screenAdminLogin(){
  return '<div style="min-height:100%;background:linear-gradient(160deg,#16233A 0%,#0A1220 60%);padding:36px 24px;color:#fff;display:flex;flex-direction:column">'+
    '<div style="text-align:center;margin-bottom:32px">'+
      '<div style="width:72px;height:72px;border-radius:26px;background:var(--green);color:var(--navy);display:grid;place-items:center;margin:0 auto 20px">'+ico('lock')+'</div>'+
      '<div style="font-size:24px;font-weight:900;letter-spacing:-.045em">Admin Sign-in</div>'+
      '<div style="font-size:12.5px;font-weight:600;color:rgba(255,255,255,.55);margin-top:8px">Authorised personnel only</div>'+
    '</div>'+
    '<div style="background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:22px 20px">'+
      '<label style="display:block;font-size:11px;font-weight:800;letter-spacing:.08em;color:rgba(255,255,255,.5);margin-bottom:10px">EMAIL</label>'+
      '<input id="adminEmail" type="email" placeholder="admin@rubix.app" value="'+state.gateAdminEmail+'"'+
        ' style="width:100%;padding:15px;border-radius:14px;background:rgba(0,0,0,.3);border:1.5px solid rgba(255,255,255,.12);color:#fff;font-size:14px;font-weight:600;margin-bottom:16px">'+
      '<label style="display:block;font-size:11px;font-weight:800;letter-spacing:.08em;color:rgba(255,255,255,.5);margin-bottom:10px">PASSCODE</label>'+
      '<input id="adminPin" type="password" inputmode="numeric" maxlength="6" placeholder="••••" value="'+state.gateAdminPin+'"'+
        ' style="width:100%;padding:15px;border-radius:14px;background:rgba(0,0,0,.3);border:1.5px solid rgba(255,255,255,.12);color:#fff;font-size:22px;font-weight:900;text-align:center;letter-spacing:.35em">'+
      '<button class="abtn abtn--ok" style="width:100%;padding:16px;margin-top:18px;font-size:14px" data-act="adminauth">Unlock Console</button>'+
      '<div style="font-size:11px;font-weight:600;color:rgba(255,255,255,.4);text-align:center;margin-top:14px;line-height:1.6">'+
        'Demo: <b style="color:var(--green)">admin@rubix.app</b> · <b style="color:var(--green)">1234</b></div>'+
    '</div>'+
    '<button class="abtn abtn--ghost" style="margin-top:auto" data-act="exitgate">← Back to gate</button>'+
  '</div>';
}

/* ============================================================
   SECTION 13 — ONBOARDING WIZARD
   ============================================================ */
function blankDraft(){
  return {
    avatarDataUrl: null, name: '', level: '3.5', hand: 'Right',
    surface: 'Hard', city: '', region: 'Greater Accra', bio: '',
    playstyle: ['Baseliner'], interests: ['Singles'],
    status: 'Available now', avail: 'on',
    adminEmail: '', adminPin: ''
  };
}
function levelLabel(v){
  const n = parseFloat(v);
  if (n <= 1.5) return 'Beginner';
  if (n <= 2.5) return 'Casual';
  if (n <= 3.5) return 'Competitive';
  if (n <= 4.5) return 'Advanced';
  return 'Elite';
}

function screenOnboarding(){
  if (!state.onboardDraft) state.onboardDraft = blankDraft();
  const d = state.onboardDraft;
  const step = state.onboardStep;
  const isAdmin = state.onboardRole === 'admin';
  const maxSteps = isAdmin ? 2 : 4;

  const progress = [];
  for (let n = 1; n <= maxSteps; n++){
    const cls = n < step ? 'is-done' : (n === step ? 'is-on' : '');
    progress.push('<div class="onboard-progress__seg '+cls+'"></div>');
  }

  let body = '';
  let footer = '';

  if (step === 1){
    const hasPhoto = !!d.avatarDataUrl;
    body =
      '<div class="onboard-eyebrow">'+(isAdmin ? 'ADMIN SETUP' : 'PLAYER SETUP')+' · STEP 1 OF '+maxSteps+'</div>'+
      '<div class="onboard-title">Your photo &amp; name</div>'+
      '<div class="onboard-sub">'+(isAdmin
        ? 'Admins get a real profile too — this is what other admins and moderators will see when you take actions.'
        : 'A clear photo helps other players recognise you at the court. You can change it anytime.'
      )+'</div>'+
      '<div class="onboard-avatar-drop '+(hasPhoto?'has-photo':'')+'" data-act="pick-avatar">'+
        (hasPhoto ? '<img src="'+d.avatarDataUrl+'" alt="">' : '<span class="onboard-avatar-drop__icon">'+ico('camera')+'</span>')+
        '<span class="onboard-avatar-drop__label">'+(hasPhoto?'Tap to change':'Tap to upload')+'</span>'+
      '</div>'+
      '<div class="form-field" style="margin-top:22px">'+
        '<label class="form-label">Full name</label>'+
        '<input class="form-input" data-input="onboard-name" value="'+escapeHTML(d.name)+'" placeholder="'+(isAdmin?'e.g. Nana Adjei':'e.g. Alex Rivera')+'" autocomplete="name">'+
      '</div>'+
      '<button class="btn btn--ghost btn--block btn--sm" data-act="onboard-skip-photo">Skip photo for now</button>';
    footer =
      '<button class="btn btn--ghost" data-act="exitgate">Cancel</button>'+
      '<button class="btn btn--primary" data-act="onboard-next"'+(d.name.trim()?'':' disabled')+'>Continue</button>';
  }

  if (isAdmin && step === 2){
    body =
      '<div class="onboard-eyebrow">ADMIN SETUP · STEP 2 OF 2</div>'+
      '<div class="onboard-title">Your admin credentials</div>'+
      '<div class="onboard-sub">Set the email and passcode you\'ll use to sign into this console. Keep them safe.</div>'+
      '<div class="form-field"><label class="form-label">Admin email</label>'+
        '<input class="form-input" type="email" data-input="onboard-admin-email" value="'+escapeHTML(d.adminEmail)+'" placeholder="you@rubix.app"></div>'+
      '<div class="form-field"><label class="form-label">Passcode (4–6 digits)</label>'+
        '<input class="form-input" type="password" inputmode="numeric" maxlength="6" data-input="onboard-admin-pin" value="'+escapeHTML(d.adminPin)+'" placeholder="••••"></div>'+
      '<div style="background:#F5F7F2;border-radius:14px;padding:14px;font-size:12px;font-weight:600;color:#3A4756;line-height:1.6;margin-top:14px">'+
        '<b>Demo note:</b> the default admin (<b>admin@rubix.app / 1234</b>) still works.</div>';
    const valid = d.adminEmail.trim().length > 3 && d.adminEmail.includes('@') && d.adminPin.length >= 4;
    footer =
      '<button class="btn btn--ghost" data-act="onboard-back">Back</button>'+
      '<button class="btn btn--primary" data-act="onboard-finish"'+(valid?'':' disabled')+'>Create admin account</button>';
  }

  if (!isAdmin && step === 2){
    const val = parseFloat(d.level);
    const pct = ((val - 1) / 4) * 100;
    body =
      '<div class="onboard-eyebrow">PLAYER SETUP · STEP 2 OF 4</div>'+
      '<div class="onboard-title">Your game</div>'+
      '<div class="onboard-sub">Help us match you with players at the right level and runs that fit your style.</div>'+
      '<div class="form-field"><label class="form-label">NTRP rating</label>'+
        '<div class="skill-slider">'+
          '<div class="skill-slider__track">'+
            '<div class="skill-slider__fill" style="width:'+pct+'%"></div>'+
            '<div class="skill-slider__thumb" style="left:'+pct+'%"></div>'+
            '<input type="range" min="1" max="5" step="0.5" value="'+d.level+'" data-input="onboard-level">'+
          '</div>'+
          '<div class="skill-slider__label">'+val.toFixed(1)+' · '+levelLabel(d.level)+'</div>'+
        '</div></div>'+
      '<div class="form-field" style="margin-top:22px"><label class="form-label">Dominant hand</label>'+
        '<div class="form-chips">'+['Right','Left'].map(p =>
          '<button class="form-chip '+(d.hand===p?'is-on':'')+'" data-act="onboard-field" data-f="hand" data-v="'+p+'">'+p+'-handed</button>'
        ).join('')+'</div></div>'+
      '<div class="form-field"><label class="form-label">Favourite surface</label>'+
        '<div class="form-chips">'+['Hard','Clay','Grass','Indoor'].map(p =>
          '<button class="form-chip '+(d.surface===p?'is-on':'')+'" data-act="onboard-field" data-f="surface" data-v="'+p+'">'+p+'</button>'
        ).join('')+'</div></div>';
    footer =
      '<button class="btn btn--ghost" data-act="onboard-back">Back</button>'+
      '<button class="btn btn--primary" data-act="onboard-next">Continue</button>';
  }

  if (!isAdmin && step === 3){
    body =
      '<div class="onboard-eyebrow">PLAYER SETUP · STEP 3 OF 4</div>'+
      '<div class="onboard-title">Where do you play?</div>'+
      '<div class="onboard-sub">We use this to find courts, communities and players near you.</div>'+
      '<div class="form-field"><label class="form-label">City</label>'+
        '<input class="form-input" data-input="onboard-city" value="'+escapeHTML(d.city)+'" placeholder="e.g. Accra"></div>'+
      '<div class="form-field"><label class="form-label">Region</label>'+
        '<input class="form-input" data-input="onboard-region" value="'+escapeHTML(d.region)+'" placeholder="e.g. Greater Accra"></div>'+
      '<div class="form-field"><label class="form-label">Short bio</label>'+
        '<textarea class="form-input" data-input="onboard-bio" maxlength="240" placeholder="What\'s your game like? What are you looking for?">'+escapeHTML(d.bio)+'</textarea>'+
        '<div style="font-size:11px;font-weight:700;color:var(--muted);text-align:right;margin-top:6px">'+d.bio.length+' / 240</div></div>'+
      '<div class="form-field"><label class="form-label">Playstyle (pick any)</label>'+
        '<div class="form-chips">'+['Baseliner','Serve & Volley','All-Court','Counterpuncher','Big Server','Doubles Specialist'].map(p =>
          '<button class="form-chip '+(d.playstyle.includes(p)?'is-on':'')+'" data-act="onboard-toggle" data-f="playstyle" data-v="'+p+'">'+p+'</button>'
        ).join('')+'</div></div>'+
      '<div class="form-field"><label class="form-label">Interests (pick any)</label>'+
        '<div class="form-chips">'+['Singles','Doubles','Social','Coaching','Competitive','Training'].map(p =>
          '<button class="form-chip '+(d.interests.includes(p)?'is-on':'')+'" data-act="onboard-toggle" data-f="interests" data-v="'+p+'">'+p+'</button>'
        ).join('')+'</div></div>';
    footer =
      '<button class="btn btn--ghost" data-act="onboard-back">Back</button>'+
      '<button class="btn btn--primary" data-act="onboard-next"'+(d.city.trim()?'':' disabled')+'>Continue</button>';
  }

  if (!isAdmin && step === 4){
    const tempUser = {
      id:'preview', name: d.name || 'Your name',
      initials: (d.name || 'Y N').split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase(),
      hue: 158, avatarDataUrl: d.avatarDataUrl, photo: 0,
      level: d.level, hand: d.hand, surface: d.surface,
      city: d.city || '—', region: d.region
    };
    body =
      '<div class="onboard-eyebrow">PLAYER SETUP · STEP 4 OF 4</div>'+
      '<div class="onboard-title">All set, '+(d.name.split(' ')[0] || 'friend')+'</div>'+
      '<div class="onboard-sub">Here\'s how your profile will look. You can edit everything later.</div>'+
      '<div style="background:#fff;border-radius:22px;padding:20px;box-shadow:var(--shadow)">'+
        '<div style="display:flex;gap:16px;align-items:center">'+
          avatarHTML(tempUser, 'av--xl')+
          '<div style="flex:1;min-width:0">'+
            '<div style="font-size:20px;font-weight:900;letter-spacing:-.04em">'+escapeHTML(d.name || 'Your name')+'</div>'+
            '<div style="font-size:12px;font-weight:700;color:var(--muted);margin-top:5px">📍 '+escapeHTML(d.city||'—')+' · '+escapeHTML(d.region)+'</div>'+
            '<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">'+
              '<span class="badge badge--green">NTRP '+d.level+'</span>'+
              '<span class="badge badge--soft">'+d.hand+'-handed</span>'+
              '<span class="badge badge--soft">'+d.surface+'</span>'+
            '</div></div></div>'+
        (d.bio ? '<div style="font-size:13px;font-weight:500;color:#3A4756;margin-top:16px;line-height:1.5">'+escapeHTML(d.bio)+'</div>' : '')+
      '</div>';
    footer =
      '<button class="btn btn--ghost" data-act="onboard-back">Edit</button>'+
      '<button class="btn btn--primary" data-act="onboard-finish">Publish my profile</button>';
  }

  return '<div class="onboard-wrap">'+
    '<div class="onboard-progress">'+progress.join('')+'</div>'+
    '<div class="onboard-body">'+body+'</div>'+
    '<div class="onboard-footer">'+footer+'</div>'+
  '</div>';
}

/* ============================================================
   SECTION 14 — DISCOVER (MAP + SHEET)
   ============================================================ */
const PINS = [
  {type:'player',id:'p1'},{type:'player',id:'p2'},{type:'player',id:'p3'},
  {type:'player',id:'p4'},{type:'player',id:'p5'},{type:'player',id:'p6'},
  {type:'player',id:'p7'},{type:'player',id:'p8'},{type:'player',id:'p9'},
  {type:'player',id:'p10'},{type:'player',id:'p11'},{type:'player',id:'p12'},
  {type:'court',id:'c1'},{type:'court',id:'c2'},{type:'court',id:'c3'},
  {type:'court',id:'c4'},{type:'court',id:'c5'},
  {type:'club',id:'k1'},{type:'club',id:'k2'},{type:'club',id:'k3'}
];

function discoverItems(){
  const f = state.discoverFilter;
  const items = [];
  if (f === 'all' || f === 'players')
    DB.users.filter(u => u.id !== 'me' && u.role !== 'admin').forEach(u => items.push({kind:'player', dist:u.dist, ref:u}));
  if (f === 'all' || f === 'courts')
    DB.courts.filter(c => c.status === 'approved').forEach(c => items.push({kind:'court', dist:c.dist, ref:c}));
  if (f === 'all' || f === 'clubs')
    DB.communities.filter(k => k.verified === 'approved').forEach(k => items.push({kind:'club', dist:k.dist, ref:k}));
  return items.sort((a,b) => a.dist - b.dist);
}

function discoverRow(item){
  if (item.kind === 'player'){
    const u = item.ref;
    const sent = state.requestsSent[u.id];
    return '<div class="row" data-act="player" data-id="'+u.id+'">'+
      avatarHTML(u, 'av--sm')+
      '<div class="row__main">'+
        '<div class="row__title">'+u.name+roleBadges(u)+'<span class="lvl">'+u.level+'</span></div>'+
        '<div class="row__sub"><span class="dot '+statusDot(u.avail)+'"></span>'+u.status+' · '+u.dist+' m</div>'+
      '</div>'+
      '<button class="btn btn--sm '+(sent?'is-sent':'btn--primary')+'" data-act="request" data-id="'+u.id+'">'+(sent?'Sent · $'+PRICES.requestPlayer:'Wave')+'</button>'+
    '</div>';
  }
  if (item.kind === 'court'){
    const c = item.ref;
    return '<div class="row" data-act="court" data-id="'+c.id+'">'+
      '<div class="av av--sm" style="--c1:hsl('+c.hue+' 60% 60%);--c2:hsl('+((c.hue+40)%360)+' 55% 42%)">'+
        '<img src="'+img('court-'+c.id,120,120)+'" alt="" onerror="this.remove()">'+
      '</div>'+
      '<div class="row__main">'+
        '<div class="row__title">'+c.name+'</div>'+
        '<div class="row__sub"><span class="star">★</span> '+c.rating.toFixed(1)+' · '+c.surface+' · '+c.dist+' m</div>'+
      '</div>'+
      '<div style="text-align:right"><b style="font-size:13px;font-weight:900;letter-spacing:-.03em">$'+c.price+'</b>'+
        '<div style="font-size:9.5px;color:var(--muted);font-weight:700">+$'+courtFee(c.price)+' fee</div></div>'+
    '</div>';
  }
  const k = item.ref;
  return '<div class="row" data-act="club" data-id="'+k.id+'">'+
    '<div class="av av--sm" style="--c1:hsl('+k.hue+' 80% 60%);--c2:hsl('+((k.hue+40)%360)+' 70% 45%)">'+
      '<img src="'+img('club-'+k.id,120,120)+'" alt="" onerror="this.remove()">'+
    '</div>'+
    '<div class="row__main">'+
      '<div class="row__title">'+k.name+'</div>'+
      '<div class="row__sub">'+k.members.toLocaleString()+' members · '+k.dist+' m</div>'+
    '</div>'+
    '<button class="btn btn--sm btn--ghost" data-act="joinclub" data-id="'+k.id+'">Join</button>'+
  '</div>';
}

function screenDiscover(){
  const f = state.discoverFilter;
  const items = discoverItems();
  const ai = AI.topMatches(1)[0];

  // Kick off the real GPS map after the DOM is inserted
  setTimeout(() => initLeafletMap(PINS, f), 80);

  return ''+
  '<div class="map">'+
    '<div id="leaflet-map"></div>'+
    '<button class="map-locate" data-act="map-locate" title="Center on me">📍</button>'+
  '</div>'+
  '<div class="sheet">'+
    '<div class="sheet__handle"></div>'+
    '<div class="sheet__head">'+
      '<div class="sheet__title">Nearby</div>'+
      '<div class="sheet__count">'+items.length+' results</div>'+
    '</div>'+
    (ai ? '<div class="chips" style="padding-bottom:8px">'+
      '<button class="chip" style="background:linear-gradient(140deg,#3D1F5C,#1F0F30);color:#fff;border:none" data-act="player" data-id="'+ai.u.id+'">'+
        '✨ ' + Math.round(ai.s) + '% match · ' + ai.u.name.split(' ')[0] +
      '</button></div>' : '')+
    '<div class="chips">'+
      [['all','All'],['players','Players'],['courts','Courts'],['clubs','Clubs']].map(([v,l]) =>
        '<button class="chip '+(f===v?'is-on':'')+'" data-act="dfilter" data-v="'+v+'">'+l+'</button>'
      ).join('')+
    '</div>'+
    '<div class="sheet__scroll">'+items.map(discoverRow).join('')+'</div>'+
  '</div>';
}

let proximityShown = false;
function maybeProximity(){
  if (proximityShown) return;
  const near = DB.users.filter(u => u.id !== 'me' && u.role !== 'admin' && u.dist <= 500)
    .sort((a,b) => a.dist - b.dist)[0];
  if (!near) return;
  proximityShown = true;
  setTimeout(() => showProximity(near), 3200);
}
function showProximity(u){
  layerEl.innerHTML =
  '<div class="scrim" data-act="close-layer"></div>'+
  '<div class="popup">'+
    '<div class="popup__pill"><span class="pulse"></span>PROXIMITY ALERT</div>'+
    '<h3>A player is close to you!</h3>'+
    '<p>'+u.name.split(' ')[0]+' is only <b>'+u.dist+' m</b> away right now and is open to a hit.</p>'+
    '<div style="display:flex;align-items:center;gap:13px;background:#F5F7F2;border-radius:20px;padding:13px;margin-top:16px">'+
      avatarHTML(u, 'av--sm')+
      '<div class="row__main">'+
        '<div class="row__title">'+u.name+'<span class="lvl">'+u.level+'</span></div>'+
        '<div class="row__sub"><span class="dot dot--on"></span>'+u.status+' · '+u.city+'</div>'+
      '</div></div>'+
    '<div class="popup__btns">'+
      '<button class="btn btn--ghost" data-act="close-layer">Later</button>'+
      '<button class="btn btn--primary" data-act="request" data-id="'+u.id+'">Send · $'+PRICES.requestPlayer+'</button>'+
    '</div></div>';
}

/* ============================================================
   SECTION 15 — TOURNAMENTS
   ============================================================ */
function tourneyStatusPill(t){
  if (t.completed) return '<span class="badge badge--gold">Completed</span>';
  if (t.status === 'draft') return '<span class="badge badge--soft">Draft</span>';
  if (t.teams.length >= t.maxTeams) return '<span class="badge badge--amber">Full · Starting</span>';
  return '<span class="badge badge--green">Open</span>';
}

function screenTournaments(){
  const f = state.tourneyFilter;
  const list = DB.tournaments.filter(t =>
    f === 'all' ||
    (f === 'open' && !t.completed && t.status !== 'draft') ||
    (f === 'mine' && t.hostId === 'me') ||
    (f === 'completed' && t.completed) ||
    (f === 'draft' && t.status === 'draft')
  );

  return '<div class="pad">'+
    '<div class="seg">'+
      [['open','Open'],['mine','Hosted by me'],['completed','Completed'],['all','All']].map(([v,l]) =>
        '<button class="seg__b '+(f===v?'is-on':'')+'" data-act="tourneyfilter" data-v="'+v+'">'+l+'</button>'
      ).join('')+
    '</div>'+
    '<div class="ai-card">'+
      '<div class="ai-card__inner">'+
        '<div class="ai-card__eyebrow">'+ico('crown')+' NEARBY DOUBLES HOSTING</div>'+
        '<h3>Host a doubles tournament at your nearest court</h3>'+
        '<p>Entry fee from $3. Players have 7 days to agree on match times. You earn the platform split automatically.</p>'+
        '<button class="btn btn--primary btn--block" style="margin-top:14px" data-act="hosttourney">Host Tournament · $'+PRICES.tournamentHost+'</button>'+
      '</div>'+
    '</div>'+
    '<div class="sec-title">'+(f === 'mine' ? 'Your tournaments' : f === 'completed' ? 'Past tournaments' : 'Nearby tournaments')+
      ' <small>'+list.length+'</small></div>'+
    (list.length === 0
      ? '<div class="empty"><div class="empty__ico">🏆</div>No tournaments in this view.</div>'
      : list.map(t => {
          const c1 = 'hsl('+t.hue+' 68% 55%)';
          const c2 = 'hsl('+((t.hue+45)%360)+' 62% 32%)';
          const daysLeft = Math.ceil((t.agreeBy - now()) / 86400000);
          const joined = Tournaments.isRegistered(t, 'me');
          const fillPct = Math.min(100, Math.round(t.teams.length / t.maxTeams * 100));
          const fmtLabel = t.format.startsWith('doubles') ? 'DOUBLES' : 'SINGLES';
          return '<div class="tourney-card" data-act="tourney" data-id="'+t.id+'">'+
            '<div class="tourney-card__banner" style="--c1:'+c1+';--c2:'+c2+'">'+
              '<img src="'+img('tourney-'+t.id,600,300)+'" alt="" onerror="this.remove()">'+
              '<div class="tourney-card__badges">'+
                '<span class="badge badge--dark">'+fmtLabel+'</span>'+
                (joined ? '<span class="badge badge--green">JOINED</span>' : '')+
              '</div>'+
              '<div class="tourney-card__status">'+tourneyStatusPill(t)+'</div>'+
              '<div class="tourney-card__prize"><b>$'+t.prize+'</b><span>PRIZE POOL</span></div>'+
            '</div>'+
            '<div class="tourney-card__body">'+
              '<div class="tourney-card__name">'+t.name+'</div>'+
              '<div class="tourney-card__meta">'+
                '<span>📍 '+ (courtById(t.courts) ? courtById(t.courts).name : 'TBD') +'</span>'+
                '<span>👥 '+t.teams.length+' / '+t.maxTeams+' teams</span>'+
                '<span>💵 $'+t.entry+' entry</span>'+
              '</div>'+
              '<div class="tourney-card__slots">'+
                '<div class="tourney-card__bar"><div style="width:'+fillPct+'%"></div></div>'+
                '<span>'+(daysLeft > 0 ? daysLeft+'d to agree' : 'Agreement closed')+'</span>'+
              '</div>'+
              '<div style="display:flex;gap:8px;margin-top:12px">'+
                '<button class="btn btn--ghost btn--sm" style="flex:1" data-act="tourney" data-id="'+t.id+'">View Bracket</button>'+
                (joined
                  ? '<button class="btn btn--sm" style="flex:1;background:#DFF7E8;color:#12924F" disabled>Registered</button>'
                  : '<button class="btn btn--primary btn--sm" style="flex:1" data-act="tourneyjoin" data-id="'+t.id+'">Join · $'+t.entry+'</button>')+
              '</div>'+
            '</div>'+
          '</div>';
        }).join(''))+
  '</div>';
}

function screenTourney(params){
  const t = tourneyById(params.id);
  if (!t) return '<div class="empty">Tournament not found.</div>';
  const host = userById(t.hostId);
  const c1 = 'hsl('+t.hue+' 68% 55%)';
  const c2 = 'hsl('+((t.hue+45)%360)+' 62% 32%)';
  const joined = Tournaments.isRegistered(t, 'me');
  const daysLeft = Math.max(0, Math.ceil((t.agreeBy - now()) / 86400000));

  const teamsHTML = t.teams.map(team => {
    const members = team.members.map(id => userById(id)).filter(Boolean);
    return '<div class="row" style="background:#fff;border-radius:16px;margin-bottom:8px;box-shadow:var(--shadow)">'+
      '<div style="display:flex">'+
        members.map((m,i) => '<div style="margin-left:'+(i?-14:0)+'px;position:relative;z-index:'+(10-i)+'">'+avatarHTML(m,'av--sm')+'</div>').join('')+
      '</div>'+
      '<div class="row__main">'+
        '<div class="row__title">'+team.name+'</div>'+
        '<div class="row__sub">Joined '+timeAgo(team.joined)+'</div>'+
      '</div></div>';
  }).join('');

  const bracketHTML = t.bracket
    ? t.bracket.rounds.map((round, ri) =>
        '<div class="bracket">'+
          '<div class="bracket__label">Round ' + (ri+1) + '</div>'+
          '<div class="bracket__round">'+
            round.map(m => {
              const a = m.teamA ? m.teamA.name : 'TBD';
              const b = m.teamB ? m.teamB.name : (m.status === 'bye' ? '— BYE —' : 'TBD');
              const cls = m.status === 'completed' ? 'done' : m.status === 'bye' ? 'done' : 'pending';
              const scoreA = m.scoreA != null ? m.scoreA : '';
              const scoreB = m.scoreB != null ? m.scoreB : '';
              return '<div class="match-slot match-slot--'+cls+'">'+
                '<div class="match-slot__team">'+a+'</div>'+
                '<div class="match-slot__score">'+scoreA+'</div>'+
                '<div class="match-slot__vs">VS</div>'+
                '<div class="match-slot__score">'+scoreB+'</div>'+
                '<div class="match-slot__team" style="text-align:right">'+b+'</div>'+
              '</div>';
            }).join('')+
          '</div></div>'
      ).join('')
    : '<div class="empty" style="padding:22px;background:#fff;border-radius:20px;box-shadow:var(--shadow)">'+
        'Bracket will be generated when all teams have registered.<br>'+
        '<b style="color:var(--navy)">'+t.teams.length+' / '+t.maxTeams+' teams</b></div>';

  const myMatches = t.bracket
    ? t.bracket.rounds[t.bracket.currentRound].filter(m =>
        (m.teamA && m.teamA.members.includes('me')) || (m.teamB && m.teamB.members.includes('me'))
      )
    : [];

  return '<div class="pad" style="padding-top:8px">'+
    '<div style="height:170px;border-radius:24px;overflow:hidden;position:relative">'+
      '<div style="position:absolute;inset:0;background:linear-gradient(140deg,'+c1+','+c2+')"></div>'+
      '<img src="'+img('tourney-'+t.id,800,400)+'" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" onerror="this.remove()">'+
      '<div style="position:absolute;inset:0;background:linear-gradient(180deg,transparent 30%,rgba(10,18,32,.78) 100%)"></div>'+
      '<div style="position:absolute;top:12px;left:12px;z-index:2">'+tourneyStatusPill(t)+'</div>'+
      '<div style="position:absolute;left:18px;right:18px;bottom:16px;color:#fff;z-index:2">'+
        '<div style="font-size:11px;font-weight:900;letter-spacing:.12em;color:var(--green)">'+(t.teamSize===1?'SINGLES':'DOUBLES')+' · $'+t.entry+' ENTRY</div>'+
        '<div style="font-size:21px;font-weight:900;letter-spacing:-.04em;margin-top:6px">'+t.name+'</div>'+
        '<div style="font-size:11.5px;font-weight:600;color:rgba(255,255,255,.72);margin-top:4px">Hosted by '+(host?host.name:'—')+' · '+(courtById(t.courts)?courtById(t.courts).name:'TBD')+'</div>'+
      '</div></div>'+
    '<div class="stats" style="margin-top:16px">'+
      '<div class="stat"><b>$'+t.prize+'</b><span>Prize</span></div>'+
      '<div class="stat"><b>'+t.teams.length+'</b><span>Teams</span></div>'+
      '<div class="stat"><b>'+daysLeft+'d</b><span>To agree</span></div>'+
      '<div class="stat stat--hl"><b>$'+t.entry+'</b><span>Entry</span></div>'+
    '</div>'+
    '<div class="verify-pending">'+
      '<div class="verify-pending__ico">🕒</div>'+
      '<div class="row__main">'+
        '<div class="row__title" style="font-size:12.5px">Agreement window</div>'+
        '<div class="row__sub">All matches must be agreed by '+fmtDate(t.agreeBy)+'</div>'+
      '</div></div>'+
    (myMatches.length
      ? '<div class="sec-title">Your active matches <small>'+myMatches.length+'</small></div>'+
        myMatches.map(m => {
          const opp = m.teamA && m.teamA.members.includes('me') ? m.teamB : m.teamA;
          return '<div class="verify-card" style="background:#fff;border-radius:20px;padding:18px;margin-bottom:14px;box-shadow:var(--shadow)">'+
            '<div style="font-size:14px;font-weight:900;letter-spacing:-.025em;margin-bottom:10px">vs '+(opp?opp.name:'TBD')+'</div>'+
            '<div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:12px">Agree a time with the opposing team in chat, then log the score here.</div>'+
            '<div style="display:flex;gap:9px">'+
              '<button class="btn btn--ghost btn--sm" style="flex:1" data-act="tourneybracket" data-id="'+t.id+'">See bracket</button>'+
              '<button class="btn btn--primary btn--sm" style="flex:1" data-act="tourneyreport" data-t="'+t.id+'" data-m="'+m.id+'">Submit Score</button>'+
            '</div></div>';
        }).join('')
      : '')+
    '<div class="sec-title">Bracket</div>'+bracketHTML+
    '<div class="sec-title">Registered teams <small>'+t.teams.length+' / '+t.maxTeams+'</small></div>'+
    (t.teams.length ? teamsHTML : '<div class="empty" style="padding:22px">Be the first to register.</div>')+
    '<div class="sticky-bar">'+
      '<div class="sticky-bar__price" style="flex:1">'+
        '<b>$'+t.entry+'</b>'+
        '<span>per player + $'+tourneyFee(t.entry)+' platform fee</span>'+
      '</div>'+
      (joined
        ? '<button class="btn btn--ok" disabled>✓ Registered</button>'
        : t.status === 'draft'
          ? '<button class="btn btn--ghost" disabled>Not yet open</button>'
          : '<button class="btn btn--primary" data-act="tourneyjoin" data-id="'+t.id+'">Join</button>')+
    '</div>'+
  '</div>';
}
/* ============================================================
   SECTION 45 — EVENT BUS + BOOTSTRAP
   ============================================================ */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const me = getMe();

  switch (act){

    /* ---------- GATE ---------- */
    case 'enterplayer':
      SESSION.mode = 'player';
      state.onboardRole = 'player';
      state.onboardStep = 1;
      state.onboardDraft = blankDraft();
      nav.tab = 'discover';
      nav.stack = [{ screen:'onboarding', params:{}, title:'' }];
      proximityShown = false;
      render();
      break;

    case 'enteradmin':
      nav.stack = [{ screen:'adminlogin', params:{}, title:'Admin Sign-in' }];
      render();
      break;

    case 'exitgate':
      SESSION.mode = null;
      SESSION.adminId = null;
      nav.stack = []; nav.tab = 'discover';
      state.onboardDraft = null;
      state.onboardStep = 1;
      state.onboardRole = null;
      proximityShown = false;
      render();
      break;

    case 'returnadmin':
      SESSION.mode = 'admin';
      nav.stack = [];
      render();
      break;

    case 'adminauth': {
      const email = ((document.getElementById('adminEmail')||{}).value||'').trim().toLowerCase();
      const pin = ((document.getElementById('adminPin')||{}).value||'').trim();
      state.gateAdminEmail = email;
      state.gateAdminPin = pin;
      const a = ADMINS.find(x => x.email.toLowerCase() === email && x.pin === pin);
      if (a){
        a.lastLogin = new Date().toISOString();
        if (!a.profileComplete){
          SESSION.adminId = a.id;
          SESSION.mode = 'admin';
          state.onboardRole = 'admin';
          state.onboardStep = 1;
          state.onboardDraft = blankDraft();
          state.onboardDraft.name = a.name === 'Administrator' ? '' : a.name;
          state.onboardDraft.adminEmail = a.email;
          nav.stack = [{ screen:'onboarding', params:{}, title:'' }];
          render();
          toast('Welcome — set up your admin profile');
        } else {
          SESSION.mode = 'admin';
          SESSION.adminId = a.id;
          nav.stack = [];
          state.adminTab = 'overview';
          render();
          toast('Welcome back, ' + a.name + ' ✓');
        }
      } else toast('Invalid email or passcode');
      break;
    }

    /* ---------- NAVIGATION ---------- */
    case 'tab': setTab(el.dataset.tab); break;
    case 'back': {
      const top = nav.stack[nav.stack.length-1];
      if (top && top.screen === 'onboarding'){
        SESSION.mode = null; SESSION.adminId = null;
        nav.stack = []; state.onboardDraft = null;
        state.onboardStep = 1; state.onboardRole = null;
        render(); break;
      }
      back();
      break;
    }
    case 'close-layer': closeLayer(); break;

    /* ---------- DISCOVER + FILTERS ---------- */
    case 'dfilter': state.discoverFilter = el.dataset.v; render(); break;
    case 'ranklist': state.rankList = el.dataset.v; render(); break;
    case 'region': state.rankRegion = el.dataset.v; render(); break;
    case 'level': state.rankLevel = el.dataset.v; render(); break;
    case 'lffilter': state.lfFilter = el.dataset.v; render(); break;
    case 'tourneyfilter': state.tourneyFilter = el.dataset.v; render(); break;
    case 'reportfilter': state.adminReportFilter = el.dataset.v; render(); break;
    case 'feed-tab': state.feedTab = el.dataset.v; render(); break;

    /* ---------- MAP ---------- */
    case 'map-locate': {
      if (_rubixMap && state.userPos){
        _rubixMap.flyTo([state.userPos.lat, state.userPos.lng], 15, { duration: 1 });
        toast('Centered on your location');
      } else {
        locateUser().then(pos => {
          state.userPos = pos;
          if (_rubixMap) _rubixMap.flyTo([pos.lat, pos.lng], 15, { duration: 1 });
          toast('Location found');
        }).catch(() => toast('Location not available'));
      }
      break;
    }

    /* ---------- OPEN ENTITIES ---------- */
    case 'player': {
      const id = el.dataset.id;
      if (!id) return;
      const u = userById(id);
      if (!u) return;
      if (id === 'me'){ nav.stack = []; nav.tab = 'profile'; render(); return; }
      go('profile', { id }, u.name.split(' ')[0] + "'s Profile");
      break;
    }
    case 'court': {
      const c = courtById(el.dataset.id);
      if (!c) return;
      state.booking = { date:'Today', time:null };
      go('court', { id:c.id }, c.name);
      break;
    }
    case 'club': {
      const k = commById(el.dataset.id);
      if (!k) return;
      go('club', { id:k.id }, 'Community');
      break;
    }
    case 'coach': go('coach', { id:el.dataset.id, court:el.dataset.court }, 'Coach Profile'); break;
    case 'shopitem': go('shopitem', { id:el.dataset.id }, 'Item Details'); break;
    case 'tourney': go('tourney', { id:el.dataset.id }, 'Tournament'); break;

    /* ---------- SHORTCUTS ---------- */
    case 'lostfound':   go('lostfound', {}, 'Lost & Found'); break;
    case 'shop':        go('shop', {}, 'RUBIX Shop'); break;
    case 'idcard':      go('idcard', {}, 'My RUBIX ID'); break;
    case 'editprofile': state.profileDraft = null; go('profileform', {}, 'Edit Profile'); break;
    case 'vendorapply': go('vendorapply', {}, 'Become a Vendor'); break;
    case 'coachapply':  go('coachapply', {}, 'Apply as Coach'); break;
    case 'submitcourt': go('submitcourt', {}, 'Submit a Court'); break;
    case 'coachdash':   go('coachdash', {}, 'Coach Dashboard'); break;
    case 'commdash':    go('commdash', {}, 'Community Dashboard'); break;
    case 'hosttourney': go('hosttourney', {}, 'Host Tournament'); break;
    case 'wallet':      go('wallet', {}, 'RUBIX Wallet'); break;
    case 'chats':       go('chats', {}, 'Chats'); break;
    case 'ai':          go('ai', {}, 'AI Match Recommendations'); break;
    case 'feed':        go('feed', {}, 'RUBIX Feed'); break;
    case 'badges':      go('badges', {}, 'Badges & Streaks'); break;
    case 'safety':      go('safety', {}, 'Trust & Safety'); break;
    case 'notifprefs':  go('notifprefs', {}, 'Notifications'); break;

    /* ---------- IMAGE PICKERS ---------- */
    case 'pick-avatar': document.getElementById('avatar-file').click(); break;
    case 'pick-cover': document.getElementById('cover-file').click(); break;
    case 'pick-post-image': document.getElementById('post-image-file').click(); break;

    /* ---------- ONBOARDING ---------- */
    case 'onboard-next': {
      const step = state.onboardStep;
      const d = state.onboardDraft;
      const isAdmin = state.onboardRole === 'admin';
      if (step === 1 && !d.name.trim()){ toast('Enter your name first'); break; }
      if (!isAdmin && step === 3 && !d.city.trim()){ toast('Enter your city first'); break; }
      const maxSteps = isAdmin ? 2 : 4;
      state.onboardStep = Math.min(maxSteps, step + 1);
      render(); mainEl.scrollTop = 0;
      break;
    }
    case 'onboard-back':
      state.onboardStep = Math.max(1, state.onboardStep - 1);
      render(); mainEl.scrollTop = 0;
      break;
    case 'onboard-skip-photo':
      state.onboardDraft.avatarDataUrl = null;
      render(); toast('You can add a photo later');
      break;
    case 'onboard-field':
      state.onboardDraft[el.dataset.f] = el.dataset.v;
      render(); break;
    case 'onboard-toggle': {
      const f = el.dataset.f, v = el.dataset.v;
      const arr = state.onboardDraft[f];
      const i = arr.indexOf(v);
      if (i > -1) arr.splice(i, 1); else arr.push(v);
      render(); break;
    }
    case 'onboard-finish': {
      const d = state.onboardDraft;
      const isAdmin = state.onboardRole === 'admin';
      if (isAdmin){
        if (!d.adminEmail || d.adminEmail.indexOf('@') < 0 || d.adminPin.length < 4){
          toast('Enter valid email + 4-6 digit passcode'); break;
        }
        const admin = adminById(SESSION.adminId);
        if (admin){
          admin.name = d.name.trim() || 'Admin';
          admin.initials = admin.name.split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase();
          admin.email = d.adminEmail.trim().toLowerCase();
          admin.pin = d.adminPin.trim();
          admin.profileComplete = true;
          if (d.avatarDataUrl) admin.avatarDataUrl = d.avatarDataUrl;
        }
        state.onboardDraft = null; state.onboardStep = 1; state.onboardRole = null;
        nav.stack = []; state.adminTab = 'overview';
        render(); toast('Admin account ready ✓');
        break;
      }
      // PLAYER FLOW — complete save
      me.name = d.name.trim() || 'New Player';
      me.initials = me.name.split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase();
      me.level = d.level || '3.5';
      me.hand = d.hand || 'Right';
      me.surface = d.surface || 'Hard';
      me.city = d.city || '';
      me.region = d.region || 'Greater Accra';
      me.bio = d.bio || '';
      me.playstyle = (d.playstyle || []).slice();
      me.interests = (d.interests || []).slice();
      if (d.avatarDataUrl) me.avatarDataUrl = d.avatarDataUrl;
      me.profileComplete = true;
      if (window.Firebase && Firebase.currentUser){
        Firebase.updateMe({
          name: me.name, level: me.level, hand: me.hand, surface: me.surface,
          city: me.city, region: me.region, bio: me.bio,
          playstyle: me.playstyle, interests: me.interests,
          profileComplete: true
        }).catch(e => console.warn('Firebase save:', e));
      }
      state.onboardDraft = null;
      state.onboardStep = 1;
      state.onboardRole = null;
      nav.stack = [];
      nav.tab = 'discover';
      proximityShown = false;
      render();
      toast('Welcome to RUBIX, ' + me.name.split(' ')[0] + ' ✓');
      break;
    }

    /* ---------- BOOKING ---------- */
    case 'date': state.booking.date = el.dataset.v; render(); break;
    case 'slot': state.booking.time = el.dataset.v; render(); break;
    case 'bookcourt': {
      const c = courtById(el.dataset.id);
      if (!c) break;
      if (!state.booking.time){ toast('Pick a time slot first'); break; }
      const fee = courtFee(c.price);
      paywallPopup({
        title: 'Book ' + c.name,
        body: state.booking.date + ' at ' + state.booking.time + ' · 90 min',
        price: c.price + fee,
        platformFee: fee,
        cta: 'Confirm booking',
        onConfirm: () => {
          const r = charge('me', { kind:'court-booking', amount: c.price + fee, note: c.name + ' · ' + state.booking.time, sourceId: c.id, platformFee: fee });
          if (!r.ok){ toast('Insufficient wallet balance'); return; }
          (c.bookings = c.bookings || []).push({
            id: uid('b'), userId:'me', time: state.booking.time, duration:'90 min',
            status:'upcoming', date: state.booking.date
          });
          closeLayer(); render();
          toast('Booked ✓ $' + (c.price + fee).toFixed(2) + ' charged');
        }
      });
      break;
    }

    /* ---------- REQUESTS / CHAT ---------- */
    case 'request': {
      const id = el.dataset.id;
      if (state.requestsSent[id]){ toast('Request already sent'); break; }
      paywallPopup({
        title: 'Send play request',
        body: 'Reach ' + (userById(id)?.name.split(' ')[0] || 'this player') + ' directly.',
        price: PRICES.requestPlayer,
        cta: 'Send · $' + PRICES.requestPlayer,
        onConfirm: () => {
          const r = charge('me', { kind:'request', amount: PRICES.requestPlayer, note:'Play request' });
          if (!r.ok){ toast('Insufficient wallet'); return; }
          state.requestsSent[id] = true;
          closeLayer(); render(); toast('Request sent ✓');
        }
      });
      break;
    }
    case 'joinclub': {
      const k = commById(el.dataset.id);
      if (!k) break;
      if (k.monthlyFee){
        paywallPopup({
          title: 'Join ' + k.name,
          body: 'Monthly membership · ' + money(k.monthlyFee),
          price: k.monthlyFee + communityFee(k.monthlyFee),
          platformFee: communityFee(k.monthlyFee),
          cta: 'Join · ' + money(k.monthlyFee),
          onConfirm: () => {
            const r = charge('me', { kind:'community-join', amount: k.monthlyFee + communityFee(k.monthlyFee), note:k.name, sourceId: k.id, platformFee: communityFee(k.monthlyFee) });
            if (!r.ok){ toast('Insufficient wallet'); return; }
            closeLayer(); render(); toast('Joined ' + k.name + ' ✓');
          }
        });
      } else {
        toast('Joined ' + k.name + ' ✓');
      }
      break;
    }
    case 'openchat': {
      if (typeof screenChatView !== 'function'){ toast('Chat coming next batch'); break; }
      state.activeChat = el.dataset.id;
      go('chatview', { withId: el.dataset.id }, 'Chat');
      break;
    }

    /* ---------- PAYWALL / TOPUP ---------- */
    case 'paywall-confirm': {
      const opts = layerEl._paywall;
      if (!opts) break;
      if (opts.onConfirm) opts.onConfirm();
      else closeLayer();
      break;
    }
    case 'topup': topupPopup(); break;
    case 'topup-pick': state.topupPick = parseInt(el.dataset.v, 10) || 25; render(); break;
    case 'topup-confirm': {
      const amt = parseInt(el.dataset.v, 10) || 25;
      topup('me', amt);
      closeLayer(); render();
      toast('Added ' + money(amt) + ' ✓');
      break;
    }

    /* ---------- SHOP ---------- */
    case 'shopbuy': {
      const it = shopById(el.dataset.id);
      if (!it) break;
      const fee = shopFee(it.price);
      paywallPopup({
        title: it.title, body: 'Buyer protection included.',
        price: it.price + fee, platformFee: fee,
        cta: 'Pay ' + money(it.price + fee),
        onConfirm: () => {
          const r = charge('me', { kind:'shop-sale', amount: it.price + fee, note: it.title, sourceId: it.sellerId, platformFee: fee });
          if (!r.ok){ toast('Insufficient wallet'); return; }
          closeLayer(); render(); toast('Purchase complete ✓');
        }
      });
      break;
    }

    /* ---------- TOURNAMENTS ---------- */
    case 'tourneyjoin': {
      const t = tourneyById(el.dataset.id);
      if (!t) break;
      if (Tournaments.isRegistered(t, 'me')){ toast('Already registered'); break; }
      const fee = tourneyFee(t.entry);
      paywallPopup({
        title: 'Join ' + t.name,
        body: 'Entry fee ' + money(t.entry) + ' · matches must be agreed within 7 days',
        price: t.entry + fee, platformFee: fee,
        cta: 'Join · ' + money(t.entry),
        onConfirm: () => {
          const r = charge('me', { kind:'tournament-entry', amount: t.entry + fee, note: t.name, sourceId: t.hostId, platformFee: fee });
          if (!r.ok){ toast('Insufficient wallet'); return; }
          const team = { id: uid('tt'), name: (me.name || 'Me') + ' / TBD', members: ['me'], joined: now() };
          t.teams.push(team);
          closeLayer(); render(); toast('Registered ✓');
        }
      });
      break;
    }
    case 'tourneybracket':
      mainEl.scrollTop = 0; toast('Scroll to bracket section');
      break;
    case 'tourneyreport': toast('Score submission coming next batch'); break;
    case 'hosttourneysubmit': {
      const name = (document.getElementById('ht-name')||{}).value || 'Untitled Tournament';
      const court = (document.getElementById('ht-court')||{}).value || 'c1';
      const max = parseInt((document.getElementById('ht-max')||{}).value, 10) || 8;
      const entry = parseFloat((document.getElementById('ht-entry')||{}).value) || 5;
      const prize = parseFloat((document.getElementById('ht-prize')||{}).value) || 60;
      paywallPopup({
        title: 'Host ' + name, body: 'Host fee ' + money(PRICES.tournamentHost) + ' · you keep platform split.',
        price: PRICES.tournamentHost,
        cta: 'Pay & create',
        onConfirm: () => {
          const r = charge('me', { kind:'tournament-host', amount: PRICES.tournamentHost, note: name });
          if (!r.ok){ toast('Insufficient wallet'); return; }
          DB.tournaments.push({
            id: uid('t'), name, hostId:'me',
            format: state.hostFormat || 'singles-elim',
            entry, prize, maxTeams: max, courts: court, hue: 150,
            status:'open', created: now(), agreeBy: now() + 7*86400000,
            teamSize: (state.hostFormat||'').indexOf('doubles') > -1 ? 2 : 1,
            teams: [], bracket: null, completed: false
          });
          closeLayer(); setTab('tournaments');
          toast('Tournament created ✓');
        }
      });
      break;
    }
    case 'hostfield': state.hostFormat = el.dataset.v; render(); break;

    /* ---------- APPLICATIONS ---------- */
    case 'vendorfield': {
      state.vendorDraft = state.vendorDraft || {};
      state.vendorDraft.category = el.dataset.v;
      render(); break;
    }
    case 'vendorsubmit': {
      const itemName = (document.getElementById('v-item')||{}).value || '';
      const price = parseFloat((document.getElementById('v-price')||{}).value) || 0;
      if (!itemName || !price){ toast('Fill item name + price'); break; }
      paywallPopup({
        title: 'List item', body: 'Listing fee ' + money(PRICES.vendorListing),
        price: PRICES.vendorListing, cta: 'Pay & submit',
        onConfirm: () => {
          const r = charge('me', { kind:'vendor-listing', amount: PRICES.vendorListing, note: itemName });
          if (!r.ok){ toast('Insufficient wallet'); return; }
          DB.pending.vendors.push({
            id: uid('pv'), userId:'me', itemName, category: state.vendorDraft?.category || 'Other',
            price, submitted:'just now', note:'', photos:0, weight:'—', shipping:'—', listingFeePaid:true
          });
          closeLayer(); back(); toast('Submitted for review ✓');
        }
      });
      break;
    }
    case 'coachcourt': state.coachCourt = el.dataset.id; render(); break;
    case 'coachsubmit': {
      const spec = (document.getElementById('co-spec')||{}).value || 'General coaching';
      const rate = parseFloat((document.getElementById('co-rate')||{}).value) || 30;
      const exp = (document.getElementById('co-exp')||{}).value || '—';
      if (!state.coachCourt){ toast('Select a court first'); break; }
      DB.pending.coaches.push({
        id: uid('pco'), userId:'me', courtId: state.coachCourt,
        rate, spec, exp, submitted:'just now', cert:'—', availability:'—'
      });
      back(); toast('Application submitted ✓');
      break;
    }
    case 'courtsurface': state.courtSurface = el.dataset.v; render(); break;
    case 'courtsubmit': {
      const name = (document.getElementById('nc-name')||{}).value || '';
      const addr = (document.getElementById('nc-addr')||{}).value || '';
      const price = parseFloat((document.getElementById('nc-price')||{}).value) || 20;
      const count = parseInt((document.getElementById('nc-count')||{}).value, 10) || 4;
      if (!name || !addr){ toast('Fill name + address'); break; }
      const newCourt = {
        id: uid('pct'), name, address: addr, price, surface: state.courtSurface || 'Hard',
        courtCount: count, amenities:[], submittedBy:'me', submitted:'just now',
        contact:'—', hours:'6am – 10pm', notes:''
      };
      if (window.Firebase && Firebase.currentUser){
        Firebase.submitCourt(newCourt).catch(e => console.warn('Firebase:', e));
      }
      DB.pending.courts.push(newCourt);
      back(); toast('Court submitted for review ✓');
      break;
    }

    /* ---------- PROFILE FORM ---------- */
    case 'profile-field': {
      state.profileDraft = state.profileDraft || {};
      state.profileDraft[el.dataset.f] = el.dataset.v;
      render(); break;
    }
    case 'profile-save': {
      const d = state.profileDraft;
      if (!d){ toast('Nothing to save'); break; }
      const name = (document.getElementById('profile-name')||{}).value || d.name;
      const level = (document.getElementById('profile-level')||{}).value || d.level;
      const city = (document.getElementById('profile-city')||{}).value || d.city;
      const region = (document.getElementById('profile-region')||{}).value || d.region;
      const bio = (document.getElementById('profile-bio')||{}).value || d.bio;
      me.name = name;
      me.initials = name.split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase();
      me.level = level; me.city = city; me.region = region; me.bio = bio;
      me.hand = d.hand || me.hand;
      me.surface = d.surface || me.surface;
      if (d.avatarDataUrl) me.avatarDataUrl = d.avatarDataUrl;
      if (window.Firebase && Firebase.currentUser){
        Firebase.updateMe({
          name: me.name, level: me.level, hand: me.hand, surface: me.surface,
          city: me.city, region: me.region, bio: me.bio
        }).catch(e => console.warn('Firebase:', e));
      }
      state.profileDraft = null;
      back(); toast('Profile updated ✓');
      break;
    }

    /* ---------- SAFETY / NOTIFICATIONS ---------- */
    case 'notiftoggle': {
      const k = el.dataset.k;
      me.notifPrefs[k] = !me.notifPrefs[k];
      render(); break;
    }
    case 'safetytoggle': {
      const f = el.dataset.f;
      me.safety[f] = !me.safety[f];
      render(); break;
    }
    case 'unblock': {
      const id = el.dataset.id;
      me.safety.blocked = me.safety.blocked.filter(x => x !== id);
      render(); toast('Unblocked'); break;
    }
    case 'verifyid': me.idVerified = true; render(); toast('ID verification submitted'); break;
    case 'verifyphoto': me.photoVerified = true; render(); toast('Photo verification submitted'); break;
    case 'emergencycontact': toast('Emergency contact editor coming soon'); break;
    case 'report-abuse': toast('Report submitted'); break;

    /* ---------- LOST & FOUND ---------- */
    case 'lfadd': toast('Lost & Found post editor coming soon'); break;

    /* ---------- POSTS / FEED ---------- */
    case 'post-like': {
      const p = DB.posts.find(x => x.id === el.dataset.id);
      if (!p) break;
      p.likes = p.likes || [];
      const idx = p.likes.indexOf('me');
      if (idx > -1) p.likes.splice(idx, 1); else p.likes.push('me');
      render(); break;
    }
    case 'post-share': toast('Share link copied'); break;
    case 'post-menu': toast('Post options coming soon'); break;
    case 'post-open': {
      if (typeof screenPostDetail !== 'function'){ toast('Post detail coming next batch'); break; }
      go('postdetail', { id: el.dataset.id }, 'Post');
      break;
    }
    case 'compose-post': {
      if (typeof screenPostComposer !== 'function'){ toast('Composer coming next batch'); break; }
      state.postDraft = { text:'', imageDataUrl:null, imageUrl:null, visibility:'public' };
      go('postcomposer', {}, 'New Post');
      break;
    }

    /* ---------- ADMIN ---------- */
    case 'admintab': state.adminTab = el.dataset.v; render(); break;
    case 'admingotoapp': state.adminAppTab = el.dataset.v; render(); break;
    case 'adminappdetail': go('admindetail', { type: el.dataset.type, id: el.dataset.id }, 'Application'); break;
    case 'adminuseredit': go('adminuser', { id: el.dataset.id }, 'Edit User'); break;
    case 'approvevendor': {
      const v = DB.pending.vendors.find(x => x.id === el.dataset.id);
      if (!v) break;
      const u = userById(v.userId);
      if (u) u.vendorStatus = 'approved';
      DB.pending.vendors = DB.pending.vendors.filter(x => x.id !== v.id);
      DB.shop.push({ id: uid('s'), title:v.itemName, price:v.price, cond:'New', emoji:'🎾', hue:150, sellerId:v.userId, place:'—', status:'approved' });
      adminDo(() => {}, () => {}, 'Approve vendor ' + v.itemName);
      back(); toast('Vendor approved ✓'); break;
    }
    case 'rejectvendor':
      DB.pending.vendors = DB.pending.vendors.filter(x => x.id !== el.dataset.id);
      back(); toast('Rejected'); break;
    case 'approvecomm': {
      const k = DB.pending.communities.find(x => x.id === el.dataset.id);
      if (!k) break;
      DB.communities.push({ id: uid('k'), name:k.name, members:parseInt(k.members,10)||0, dist:500, hue:30, desc:k.desc, verified:'approved', createdBy:k.creatorId, founded:'2025', events:0, pendingMembers:0, monthlyFee:0 });
      DB.pending.communities = DB.pending.communities.filter(x => x.id !== k.id);
      back(); toast('Community verified ✓'); break;
    }
    case 'rejectcomm':
      DB.pending.communities = DB.pending.communities.filter(x => x.id !== el.dataset.id);
      back(); toast('Rejected'); break;
    case 'approvecoach': {
      const a = DB.pending.coaches.find(x => x.id === el.dataset.id);
      if (!a) break;
      const c = courtById(a.courtId);
      const u = userById(a.userId);
      if (c && u){
        c.coaches.push({ id: uid('co'), userId: u.id, name: 'Coach ' + u.name.split(' ')[0], rate:a.rate, spec:a.spec, exp:a.exp, verified:true });
        u.role = 'coach'; u.coachCourt = c.id;
      }
      DB.pending.coaches = DB.pending.coaches.filter(x => x.id !== a.id);
      back(); toast('Coach verified ✓'); break;
    }
    case 'rejectcoach':
      DB.pending.coaches = DB.pending.coaches.filter(x => x.id !== el.dataset.id);
      back(); toast('Rejected'); break;
    case 'approvecourt': {
      const ct = DB.pending.courts.find(x => x.id === el.dataset.id);
      if (!ct) break;
      DB.courts.push({ ...ct, id: uid('c'), hue: 152, rating: 4.5, dist: 500, status:'approved', coaches:[], playersHere:[], courtStatus:'open', bookings:[] });
      DB.pending.courts = DB.pending.courts.filter(x => x.id !== ct.id);
      back(); toast('Court approved ✓'); break;
    }
    case 'rejectcourt':
      DB.pending.courts = DB.pending.courts.filter(x => x.id !== el.dataset.id);
      back(); toast('Rejected'); break;
    case 'admincredit': {
      const u = userById(el.dataset.id);
      if (!u) break;
      const amt = parseFloat(el.dataset.amount) || 0;
      u.wallet += amt;
      DB.transactions.push({ id: uid('tx'), userId:u.id, kind: amt>0?'admin-credit':'admin-debit', amount: amt, note:'Admin adjustment', ts: now() });
      render(); toast((amt>0?'+':'') + money(amt) + ' to wallet'); break;
    }
    case 'adminrole': {
      const u = userById(el.dataset.id);
      if (!u) break;
      u.role = el.dataset.v;
      if (el.dataset.v === 'community' && !u.communityId) u.communityId = DB.communities[0]?.id;
      render(); toast('Role set to ' + el.dataset.v); break;
    }
    case 'admintoggle': {
      const u = userById(el.dataset.id);
      if (!u) break;
      const f = el.dataset.f;
      if (f === 'verified') u.verified = !u.verified;
      if (f === 'vendor') u.vendorStatus = u.vendorStatus === 'approved' ? 'none' : 'approved';
      if (f === 'national') u.isNational = !u.isNational;
      render(); break;
    }
    case 'adminusersave': {
      const u = userById(el.dataset.id);
      if (!u) break;
      u.name = (document.getElementById('au-name')||{}).value || u.name;
      u.level = (document.getElementById('au-level')||{}).value || u.level;
      u.region = (document.getElementById('au-region')||{}).value || u.region;
      const coachCourt = (document.getElementById('au-coachcourt')||{}).value;
      if (coachCourt) u.coachCourt = coachCourt;
      const commId = (document.getElementById('au-comm')||{}).value;
      if (commId) u.communityId = commId;
      back(); toast('User saved ✓'); break;
    }
    case 'admindelete': {
      const id = el.dataset.id;
      if (id === 'me'){ toast('Cannot delete yourself'); break; }
      DB.users = DB.users.filter(x => x.id !== id);
      back(); toast('User deleted'); break;
    }
    case 'adminadd': toast('Add admin form coming soon'); break;
    case 'addnational': {
      const u = userById(el.dataset.id);
      if (!u) break;
      u.isNational = true;
      const natList = DB.users.filter(x => x.isNational).sort((a,b) => b.points - a.points);
      natList.forEach((x,i) => x.rankN = i+1);
      render(); toast('Added to national team ✓'); break;
    }
    case 'removenational': {
      const u = userById(el.dataset.id);
      if (!u) break;
      u.isNational = false; u.rankN = null;
      recomputeGeneralRanks();
      render(); toast('Removed from national team'); break;
    }
    case 'ptsplus': {
      const u = userById(el.dataset.id);
      if (u){ u.points += 50; recomputeGeneralRanks(); render(); }
      break;
    }
    case 'ptsminus': {
      const u = userById(el.dataset.id);
      if (u){ u.points = Math.max(0, u.points - 50); recomputeGeneralRanks(); render(); }
      break;
    }
    case 'reportresolve': {
      const r = DB.reports.find(x => x.id === el.dataset.id);
      if (r) r.status = 'resolved';
      render(); toast('Report resolved'); break;
    }
    case 'adminlogtoggle': adminToggleLog(el.dataset.id); break;

    /* ---------- GENERIC ---------- */
    case 'toast': toast(el.dataset.msg || ''); break;

    default:
      if (act) toast('Coming next: ' + act);
  }
});

/* ---------- Custom events from the map ---------- */
document.addEventListener('rubix-map-pin', (e) => {
  const { act, id } = e.detail;
  if (act === 'player') go('profile', { id }, userById(id)?.name || 'Player');
  else if (act === 'court') go('court', { id }, courtById(id)?.name || 'Court');
  else if (act === 'club') go('club', { id }, commById(id)?.name || 'Community');
});

/* ---------- Firebase auth bridge ---------- */
window.onFirebaseAuthChanged = async (user, userDoc) => {
  if (!window.Firebase || !user || !userDoc) return;
  const me = getMe();
  me.firebaseUid = user.uid;
  if (userDoc.name) me.name = userDoc.name;
  if (userDoc.photoURL) me.avatarDataUrl = userDoc.photoURL;
  if (userDoc.level) me.level = userDoc.level;
  if (userDoc.city) me.city = userDoc.city;
  if (userDoc.region) me.region = userDoc.region;
  if (userDoc.isPro) me.isPro = true;
  if (userDoc.wallet != null) me.wallet = userDoc.wallet;
  me.profileComplete = userDoc.profileComplete === true;
  if (SESSION.mode === 'player' && nav.stack.length === 0) render();
};

/* ---------- BOOT ---------- */
render();
