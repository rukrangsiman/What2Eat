// Data and state
let DATA = [];
let FILTERS = { q: "", type: "all", price: "all", favOnly: false, distanceMaxM: null, sortByDistance: "none", sortGeneral: "none" };
let FAVORITES = new Set();
let REVIEWS = {}; // { [id]: [{rating, comment, ts}] }
let USER_POS = null; // { lat, lng }
let AUTH_USER = null; // { username }

// Elements
const elResults = document.getElementById("results");
const elResultsCount = document.getElementById("resultsCount");
const elSearch = document.getElementById("search");
const elFilterType = document.getElementById("filterType");
const elFilterPrice = document.getElementById("filterPrice");
const elFilterFav = document.getElementById("filterFav");
const elApplyFilters = document.getElementById("applyFilters");
const elClearFilters = document.getElementById("clearFilters");
const elRandomBtn = document.getElementById("randomBtn");
const elGetLocationBtn = document.getElementById("getLocationBtn");
const elDistanceSort = document.getElementById("distanceSort");
const elDistanceFilter = document.getElementById("distanceFilter");
const elClearLocationBtn = document.getElementById("clearLocationBtn");
const elSortGeneral = document.getElementById("sortGeneral");
// Swipe elements
const elSwipeOverlay = document.getElementById("swipeOverlay");
const elSwipeDeck = document.getElementById("swipeDeck");
const elSwipeEmpty = document.getElementById("swipeEmpty");
const elSwipeClose = document.getElementById("swipeCloseBtn");
const elSwipeNo = document.getElementById("swipeNoBtn");
const elSwipeYes = document.getElementById("swipeYesBtn");
const elSwipeHome = document.getElementById("swipeHomeBtn");
// Auth elements
const elAuthGate = document.getElementById("authGate");
const elLoginBtn = document.getElementById("loginBtn");
const elLoginUser = document.getElementById("loginUsername");
const elLoginPass = document.getElementById("loginPassword");
const elLoginError = document.getElementById("loginError");
const elLogoutBtn = document.getElementById("logoutBtn");

// Modal elements
const elModal = document.getElementById("reviewModal");
const elModalTitle = document.getElementById("modalTitle");
const elCloseModalBtn = document.getElementById("closeModalBtn");
const elSaveReviewBtn = document.getElementById("saveReviewBtn");
const elModalRatingSelect = document.getElementById("modalRatingSelect");
const elModalCommentInput = document.getElementById("modalCommentInput");
const elReviewList = document.getElementById("reviewList");

let currentModalItemId = null;

// LocalStorage helpers
const LS_KEYS = {
  fav: "w2e_favorites",
  reviews: "w2e_reviews",
  userPos: "w2e_user_pos",
  auth: "w2e_auth_user"
};

function loadState() {
  try {
    const favRaw = localStorage.getItem(LS_KEYS.fav);
    if (favRaw) FAVORITES = new Set(JSON.parse(favRaw));
  } catch {}
  try {
    const revRaw = localStorage.getItem(LS_KEYS.reviews);
    if (revRaw) REVIEWS = JSON.parse(revRaw);
  } catch {}
  try {
    const posRaw = localStorage.getItem(LS_KEYS.userPos);
    if (posRaw) {
      const p = JSON.parse(posRaw);
      const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
      if (p && typeof p.lat === 'number' && typeof p.lng === 'number' && (!p.ts || (Date.now() - p.ts) < maxAge)) {
        USER_POS = { lat: p.lat, lng: p.lng };
      }
    }
  } catch {}
  try {
    const authRaw = localStorage.getItem(LS_KEYS.auth);
    if (authRaw) {
      const a = JSON.parse(authRaw);
      if (a && typeof a.username === 'string' && a.username.length > 0) {
        AUTH_USER = { username: a.username };
      }
    }
  } catch {}
}

function saveFavorites() {
  localStorage.setItem(LS_KEYS.fav, JSON.stringify(Array.from(FAVORITES)));
}

function saveReviews() {
  localStorage.setItem(LS_KEYS.reviews, JSON.stringify(REVIEWS));
}

// Utilities
function getImageUrl(item) {
  // Prefer local image if provided in data.json
  if (item.image) {
    return `Img/${item.image}`; // e.g., Img/khao_mun_gai.jpg
  }
  const q = encodeURIComponent(item.menu || item.name || "food");
  return `https://source.unsplash.com/800x600/?${q}`;
}

function formatBaht(n) {
  return `${n} บาท`;
}

// Distance helpers (Haversine)
function toRad(d) { return d * Math.PI / 180; }
function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000; // meters
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2)**2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function formatDistance(m) {
  if (m == null) return "";
  if (m < 1000) return `${Math.round(m)} ม.`;
  return `${(m/1000).toFixed(2)} กม.`;
}

function avgRating(item) {
  const base = Array.isArray(item.reviews) ? item.reviews : [];
  const local = REVIEWS[item.id] || [];
  const all = [...base, ...local];
  if (all.length === 0) return item.rating || 0;
  const sum = all.reduce((s, r) => s + Number(r.rating || 0), 0);
  return Math.round((sum / all.length) * 10) / 10;
}

function reviewCount(item) {
  const base = Array.isArray(item.reviews) ? item.reviews.length : 0;
  const local = (REVIEWS[item.id] || []).length;
  return base + local;
}

function applyFilters() {
  let list = [...DATA];
  // search
  if (FILTERS.q) {
    const q = FILTERS.q.toLowerCase();
    list = list.filter(i =>
      (i.name || "").toLowerCase().includes(q) ||
      (i.menu || "").toLowerCase().includes(q)
    );
  }
  // type
  if (FILTERS.type !== "all") {
    list = list.filter(i => String(i.type) === FILTERS.type);
  }
  // price
  if (FILTERS.price !== "all") {
    if (FILTERS.price === "lt50") list = list.filter(i => Number(i.price) < 50);
    if (FILTERS.price === "50to100") list = list.filter(i => Number(i.price) >= 50 && Number(i.price) <= 100);
    if (FILTERS.price === "gt100") list = list.filter(i => Number(i.price) > 100);
  }
  // favorites only
  if (FILTERS.favOnly) {
    list = list.filter(i => FAVORITES.has(i.id));
  }
  // distance filter (requires USER_POS and item.lat/lng)
  if (FILTERS.distanceMaxM && USER_POS) {
    list = list.filter(i => typeof i.lat === 'number' && typeof i.lng === 'number')
               .filter(i => haversineDistanceMeters(USER_POS.lat, USER_POS.lng, i.lat, i.lng) <= FILTERS.distanceMaxM);
  }
  // sort by distance
  if (FILTERS.sortByDistance !== "none" && USER_POS) {
    list = list.slice().sort((a,b) => {
      const da = (typeof a.lat === 'number' && typeof a.lng === 'number') ? haversineDistanceMeters(USER_POS.lat, USER_POS.lng, a.lat, a.lng) : Infinity;
      const db = (typeof b.lat === 'number' && typeof b.lng === 'number') ? haversineDistanceMeters(USER_POS.lat, USER_POS.lng, b.lat, b.lng) : Infinity;
      return FILTERS.sortByDistance === 'nearFirst' ? (da - db) : (db - da);
    });
  } else if (FILTERS.sortGeneral !== "none") {
    // general sort when not using distance sort
    list = list.slice().sort((a,b) => {
      if (FILTERS.sortGeneral === 'priceAsc') return Number(a.price) - Number(b.price);
      if (FILTERS.sortGeneral === 'priceDesc') return Number(b.price) - Number(a.price);
      if (FILTERS.sortGeneral === 'ratingDesc') return avgRating(b) - avgRating(a);
      if (FILTERS.sortGeneral === 'reviewsDesc') return reviewCount(b) - reviewCount(a);
      return 0;
    });
  }
  return list;
}

function populateTypeOptions() {
  const seen = new Set();
  DATA.forEach(i => { if (i.type) seen.add(String(i.type)); });
  const options = ["all", ...Array.from(seen)];
  elFilterType.innerHTML = options.map(v => {
    if (v === "all") return `<option value="all">ทุกประเภท</option>`;
    return `<option value="${v}">${v}</option>`;
  }).join("");
  elFilterType.value = FILTERS.type;
}

// Render
function render(list) {
  elResults.innerHTML = list.map(item => {
    const favorite = FAVORITES.has(item.id);
    const rating = avgRating(item);
    const count = reviewCount(item);
    const img = getImageUrl(item);
    const dist = (USER_POS && typeof item.lat === 'number' && typeof item.lng === 'number')
      ? haversineDistanceMeters(USER_POS.lat, USER_POS.lng, item.lat, item.lng)
      : null;
    return `
      <article class="group bg-white rounded-2xl shadow-md hover:shadow-xl transition overflow-hidden transform hover:-translate-y-0.5">
        <div class="relative">
          <a href="detail.html?id=${item.id}" title="ดูรายละเอียด">
            <img src="${img}" alt="${item.name}" class="w-full h-44 object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" onerror="this.src='https://source.unsplash.com/800x600/?food'" />
          </a>
          <button class="absolute top-2 right-2 p-2 rounded-xl bg-white/90 hover:bg-white shadow transition-transform duration-150 active:scale-95" title="ถูกใจ" data-action="fav" data-id="${item.id}">
            ${favorite ? "❤️" : "🤍"}
          </button>
        </div>
        <div class="p-4 space-y-2">
          <div class="flex items-start justify-between gap-3">
            <h2 class="font-bold text-lg">${item.name}</h2>
            <span class="text-sm px-2 py-1 rounded-lg bg-orange-50 text-orange-700 whitespace-nowrap">${item.type || "-"}</span>
          </div>
          <p class="text-gray-600">${item.menu || "-"}</p>
          <div class="flex items-center justify-between">
            <div class="text-sm text-gray-700">${formatBaht(item.price)}</div>
            <div class="text-yellow-600" title="คะแนนเฉลี่ย">⭐ ${rating} <span class="text-gray-400 text-xs">(${count})</span></div>
          </div>
          ${dist != null ? `<div class=\"text-sm text-gray-600\">📍 ระยะทาง ~ ${formatDistance(dist)}</div>` : ``}
          <div class="pt-1 grid grid-cols-2 md:grid-cols-3 gap-2">
            <button class="px-4 py-2 rounded-2xl bg-orange-500 text-white hover:bg-orange-600 shadow-md transition-transform duration-150 active:scale-95" data-action="open-review" data-id="${item.id}">รีวิว</button>
            <button class="px-4 py-2 rounded-2xl border border-gray-300 hover:bg-gray-50 shadow-sm transition-transform duration-150 active:scale-95" data-action="open-map" data-id="${item.id}">แผนที่</button>
            <button class="px-4 py-2 rounded-2xl border border-gray-300 hover:bg-gray-50 shadow-sm transition-transform duration-150 active:scale-95" data-action="share" data-id="${item.id}">แชร์</button>
          </div>
        </div>
      </article>
    `;
  }).join("");

  elResultsCount.textContent = `พบ ${list.length} รายการ`;
}

// ---------------- Swipe Random (Tinder-like) ----------------
let SWIPE_STACK = [];

function shuffle(arr){ return arr.slice().sort(()=>Math.random()-0.5); }

function showSwipe(show){
  if(!elSwipeOverlay) return;
  if(show){ elSwipeOverlay.classList.remove('hidden'); elSwipeOverlay.classList.add('flex'); }
  else { elSwipeOverlay.classList.add('hidden'); elSwipeOverlay.classList.remove('flex'); }
}

function createSwipeCard(item){
  const rating = avgRating(item);
  const count = reviewCount(item);
  const img = getImageUrl(item);
  const card = document.createElement('div');
  card.className = 'absolute inset-0 bg-white rounded-2xl shadow-xl overflow-hidden touch-none';
  card.setAttribute('data-id', item.id);
  card.innerHTML = `
    <a href="detail.html?id=${item.id}" class="block relative">
      <img src="${img}" alt="${item.name}" class="w-full h-72 object-cover" loading="lazy" onerror="this.src='https://source.unsplash.com/800x600/?food'" />
    </a>
    <div class="p-4 space-y-2">
      <div class="flex items-start justify-between gap-3">
        <h2 class="font-bold text-xl">${item.name}</h2>
        <span class="text-xs px-2 py-1 rounded-lg bg-orange-50 text-orange-700 whitespace-nowrap">${item.type || '-'}</span>
      </div>
      <p class="text-gray-600">${item.menu || '-'}</p>
      <div class="flex items-center justify-between">
        <div class="text-sm text-gray-700">${formatBaht(item.price)}</div>
        <div class="text-yellow-600">⭐ ${rating} <span class="text-gray-400 text-xs">(${count})</span></div>
      </div>
    </div>`;
  attachDrag(card, item);
  return card;
}

function attachDrag(card, item){
  let startX=0,startY=0,curX=0,curY=0,dragging=false;
  const onPointerDown = (e)=>{ dragging=true; startX = e.clientX || e.touches?.[0]?.clientX || 0; startY = e.clientY || e.touches?.[0]?.clientY || 0; card.style.transition='none'; };
  const onPointerMove = (e)=>{ if(!dragging) return; curX = (e.clientX || e.touches?.[0]?.clientX || 0) - startX; curY = (e.clientY || e.touches?.[0]?.clientY || 0) - startY; const rot = curX/20; card.style.transform = `translate(${curX}px, ${curY}px) rotate(${rot}deg)`; };
  const onPointerUp = ()=>{ if(!dragging) return; dragging=false; const threshold = 120; card.style.transition='transform 200ms ease'; if(curX>threshold){ swipeRight(card, item); } else if(curX<-threshold){ swipeLeft(card, item); } else { card.style.transform='translate(0,0) rotate(0deg)'; } };
  // mouse
  card.addEventListener('mousedown', onPointerDown); document.addEventListener('mousemove', onPointerMove); document.addEventListener('mouseup', onPointerUp);
  // touch
  card.addEventListener('touchstart', onPointerDown, {passive:true}); card.addEventListener('touchmove', onPointerMove, {passive:true}); card.addEventListener('touchend', onPointerUp);
}

function swipeRight(card, item){
  card.style.transform = 'translate(600px, 0) rotate(20deg)';
  setTimeout(()=>{ card.remove(); }, 180);
  FAVORITES.add(item.id); saveFavorites();
  showToast && showToast('บันทึกถูกใจแล้ว');
  nextSwipeCard();
}
function swipeLeft(card, item){
  card.style.transform = 'translate(-600px, 0) rotate(-20deg)';
  setTimeout(()=>{ card.remove(); }, 180);
  nextSwipeCard();
}

function buildSwipeDeck(list){
  if(!elSwipeDeck) return;
  elSwipeDeck.querySelectorAll('.swipe-card').forEach(n=>n.remove());
  elSwipeEmpty && elSwipeEmpty.classList.add('hidden');
  const topN = list.slice(0, 20); // cap deck size
  if(topN.length===0){ elSwipeEmpty && elSwipeEmpty.classList.remove('hidden'); return; }
  // create in reverse so first item is on top
  topN.slice().reverse().forEach((item, idx)=>{
    const card = createSwipeCard(item);
    card.classList.add('swipe-card');
    card.style.zIndex = String(10+idx);
    card.style.transform = `translate(0, ${Math.min(idx*2,10)}px)`;
    elSwipeDeck.appendChild(card);
  });
}

function openSwipe(){
  const list = shuffle(applyFilters());
  buildSwipeDeck(list);
  showSwipe(true);
}

function nextSwipeCard(){
  const remaining = elSwipeDeck.querySelectorAll('.swipe-card');
  if(remaining.length===0){ elSwipeEmpty && elSwipeEmpty.classList.remove('hidden'); }
}

// Skeleton loader
function renderSkeleton(n = 6) {
  const card = () => `
    <article class="bg-white rounded-2xl shadow overflow-hidden animate-pulse">
      <div class="w-full h-44 bg-gray-200"></div>
      <div class="p-4 space-y-2">
        <div class="h-5 bg-gray-200 rounded w-2/3"></div>
        <div class="h-4 bg-gray-200 rounded w-full"></div>
        <div class="h-4 bg-gray-200 rounded w-1/2"></div>
        <div class="grid grid-cols-2 gap-2 pt-1">
          <div class="h-9 bg-gray-200 rounded"></div>
          <div class="h-9 bg-gray-200 rounded"></div>
        </div>
      </div>
    </article>`;
  elResults.innerHTML = Array.from({ length: n }).map(card).join("");
  elResultsCount.textContent = `กำลังโหลด...`;
}

// Tiny toast
function showToast(msg = "") {
  const t = document.createElement('div');
  t.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 bg-black/80 text-white text-sm px-3 py-2 rounded-lg shadow z-50';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => { t.remove(); }, 1800);
}

// Modal logic
function openModal(itemId) {
  currentModalItemId = itemId;
  const item = DATA.find(x => x.id === itemId);
  if (!item) return;
  elModalTitle.textContent = `รีวิว - ${item.name}`;
  renderModalReviews(itemId);
  elModal.classList.remove("hidden");
  elModal.classList.add("flex");
}

function closeModal() {
  elModal.classList.add("hidden");
  elModal.classList.remove("flex");
  elModalCommentInput.value = "";
  elModalRatingSelect.value = "5";
}

function renderModalReviews(itemId) {
  const base = DATA.find(i => i.id === itemId)?.reviews || [];
  const local = REVIEWS[itemId] || [];
  const all = [...base, ...local].sort((a,b)=> (b.ts||0) - (a.ts||0));
  if (all.length === 0) {
    elReviewList.innerHTML = `<div class="text-gray-500 text-sm">ยังไม่มีรีวิว มาเป็นคนแรกกันเถอะ!</div>`;
    return;
  }
  elReviewList.innerHTML = all.map(r => {
    const date = r.ts ? new Date(r.ts) : null;
    const dateStr = date ? date.toLocaleString() : "";
    const stars = "⭐".repeat(Math.max(1, Math.min(5, Number(r.rating || 0))));
    const text = (r.comment || "").replace(/</g, "&lt;");
    return `<div class="p-3 border border-gray-200 rounded-xl">
      <div class="flex items-center justify-between text-sm"><span class="text-yellow-600">${stars}</span><span class="text-gray-400">${dateStr}</span></div>
      <p class="mt-1 text-gray-700 text-sm">${text}</p>
    </div>`;
  }).join("");
}
// Event wiring
elSearch.addEventListener("input", (e) => {
  FILTERS.q = e.target.value.trim();
  render(applyFilters());
});

elFilterType.addEventListener("change", (e) => {
  FILTERS.type = e.target.value;
});

elFilterPrice.addEventListener("change", (e) => {
  FILTERS.price = e.target.value;
});

elFilterFav.addEventListener("change", (e) => {
  FILTERS.favOnly = e.target.checked;
  render(applyFilters());
});

elApplyFilters.addEventListener("click", () => {
  render(applyFilters());
});

elClearFilters.addEventListener("click", () => {
  FILTERS = { q: "", type: "all", price: "all", favOnly: false, distanceMaxM: null, sortByDistance: "none", sortGeneral: "none" };
  elSearch.value = "";
  elFilterType.value = "all";
  elFilterPrice.value = "all";
  elFilterFav.checked = false;
  elDistanceFilter.value = "none";
  elDistanceSort.value = "none";
  if (elSortGeneral) elSortGeneral.value = "none";
  render(applyFilters());
});

elRandomBtn.addEventListener("click", () => {
  // Open swipe deck using current filtered list
  openSwipe();
});

// Delegated events for results
elResults.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const action = btn.getAttribute("data-action");
  const id = Number(btn.getAttribute("data-id"));
  if (!id) return;

  if (action === "fav") {
    if (FAVORITES.has(id)) FAVORITES.delete(id); else FAVORITES.add(id);
    saveFavorites();
    render(applyFilters());
  }
  if (action === "open-review") {
    openModal(id);
  }
  if (action === "open-map") {
    const item = DATA.find(x => x.id === id);
    if (!item || typeof item.lat !== 'number' || typeof item.lng !== 'number') return;
    const u = USER_POS;
    if (u) {
      // Open directions from user to shop
      const url = `https://www.google.com/maps/dir/${u.lat},${u.lng}/${item.lat},${item.lng}`;
      window.open(url, "_blank");
    } else {
      // Open place only
      const url = `https://www.google.com/maps/@${item.lat},${item.lng},16z`;
      window.open(url, "_blank");
    }
  }
  if (action === "share") {
    const item = DATA.find(x => x.id === id);
    if (!item) return;
    const hasPos = typeof item.lat === 'number' && typeof item.lng === 'number';
    const url = hasPos ? `https://www.google.com/maps/@${item.lat},${item.lng},16z` : window.location.href;
    const text = `${item.name} • ${item.menu || ''} • ${formatBaht(item.price)}\n`;
    if (navigator.share) {
      navigator.share({ title: item.name, text, url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(`${item.name}\n${url}`).then(() => {
        try { showToast && showToast('คัดลอกลิงก์แล้ว'); } catch {}
      });
    } else {
      alert(url);
    }
  }
});
// Geolocation wiring
elGetLocationBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    alert("เบราว์เซอร์ไม่รองรับ Geolocation");
    return;
  }
  navigator.geolocation.getCurrentPosition(pos => {
    USER_POS = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    try { localStorage.setItem(LS_KEYS.userPos, JSON.stringify({ ...USER_POS, ts: Date.now() })); } catch {}
    render(applyFilters());
  }, err => {
    console.error("Geolocation error", err);
    alert("ขอตำแหน่งไม่สำเร็จ");
  }, { enableHighAccuracy: true, timeout: 10000 });
});

// Clear saved location
elClearLocationBtn.addEventListener("click", () => {
  try { localStorage.removeItem(LS_KEYS.userPos); } catch {}
  USER_POS = null;
  render(applyFilters());
});

elDistanceSort.addEventListener("change", (e) => {
  FILTERS.sortByDistance = e.target.value; // none | nearFirst | farFirst
  render(applyFilters());
});

elDistanceFilter.addEventListener("change", (e) => {
  const v = e.target.value; // none | 300 | 800 | 1200
  FILTERS.distanceMaxM = v === 'none' ? null : Number(v);
  render(applyFilters());
});

// General sort
elSortGeneral && elSortGeneral.addEventListener("change", (e) => {
  FILTERS.sortGeneral = e.target.value; // none | priceAsc | priceDesc | ratingDesc | reviewsDesc
  render(applyFilters());
});

// Auth: login/logout helpers
function showAuthGate(show) {
  if (!elAuthGate) return;
  if (show) { elAuthGate.classList.remove("hidden"); elAuthGate.classList.add("flex"); }
  else { elAuthGate.classList.add("hidden"); elAuthGate.classList.remove("flex"); }
}

function updateAuthUI() {
  if (AUTH_USER) {
    elLogoutBtn && elLogoutBtn.classList.remove("hidden");
    showAuthGate(false);
  } else {
    elLogoutBtn && elLogoutBtn.classList.add("hidden");
    showAuthGate(true);
  }
}

elLoginBtn && elLoginBtn.addEventListener("click", () => {
  const u = (elLoginUser && elLoginUser.value || "").trim();
  const p = (elLoginPass && elLoginPass.value || "").trim();
  if (u.length < 3 || p.length < 3) {
    elLoginError && elLoginError.classList.remove("hidden");
    return;
  }
  elLoginError && elLoginError.classList.add("hidden");
  AUTH_USER = { username: u };
  try { localStorage.setItem(LS_KEYS.auth, JSON.stringify(AUTH_USER)); } catch {}
  updateAuthUI();
});

function attemptLoginOnEnter(e) { if (e.key === 'Enter') elLoginBtn && elLoginBtn.click(); }
elLoginUser && elLoginUser.addEventListener('keydown', attemptLoginOnEnter);
elLoginPass && elLoginPass.addEventListener('keydown', attemptLoginOnEnter);

elLogoutBtn && elLogoutBtn.addEventListener("click", () => {
  AUTH_USER = null;
  try { localStorage.removeItem(LS_KEYS.auth); } catch {}
  updateAuthUI();
});

elCloseModalBtn.addEventListener("click", closeModal);
elModal.addEventListener("click", (e) => {
  if (e.target === elModal) closeModal();
});

elSaveReviewBtn.addEventListener("click", () => {
  if (!currentModalItemId) return;
  const rating = Number(elModalRatingSelect.value || 5);
  const comment = (elModalCommentInput.value || "").trim();
  if (!REVIEWS[currentModalItemId]) REVIEWS[currentModalItemId] = [];
  REVIEWS[currentModalItemId].push({ rating, comment, ts: Date.now() });
  saveReviews();
  renderModalReviews(currentModalItemId);
  render(applyFilters());
  elModalCommentInput.value = "";
  elModalRatingSelect.value = "5";
});

// Boot
loadState();
document.addEventListener("DOMContentLoaded", async () => {
  // show skeletons while fetching data
  renderSkeleton(6);
  try {
    const res = await fetch("data.json", { cache: "no-store" });
    DATA = await res.json();
  } catch (e) {
    // Fallback if running from file:// without server
    console.warn("โหลด data.json ไม่สำเร็จ โปรดรันผ่าน server", e);
    DATA = [];
  }
  populateTypeOptions();
  render(applyFilters());
  updateAuthUI();
});

// Swipe controls wiring
function getTopSwipeCard(){
  const cards = elSwipeDeck ? elSwipeDeck.querySelectorAll('.swipe-card') : [];
  if (!cards || cards.length === 0) return null;
  return cards[cards.length - 1];
}

function programmaticSwipe(dir){
  const card = getTopSwipeCard();
  if(!card) { elSwipeEmpty && elSwipeEmpty.classList.remove('hidden'); return; }
  const id = Number(card.getAttribute('data-id'));
  const item = DATA.find(x => x.id === id);
  if(!item) { card.remove(); nextSwipeCard(); return; }
  card.style.transition = 'transform 220ms ease';
  if(dir==='right'){
    card.style.transform = 'translate(600px, 0) rotate(20deg)';
    setTimeout(()=>{ card.remove(); FAVORITES.add(item.id); saveFavorites(); try{ showToast('บันทึกถูกใจแล้ว'); }catch{} nextSwipeCard(); }, 180);
  } else {
    card.style.transform = 'translate(-600px, 0) rotate(-20deg)';
    setTimeout(()=>{ card.remove(); nextSwipeCard(); }, 180);
  }
}

elSwipeClose && elSwipeClose.addEventListener('click', ()=> showSwipe(false));
elSwipeNo && elSwipeNo.addEventListener('click', ()=> programmaticSwipe('left'));
elSwipeYes && elSwipeYes.addEventListener('click', ()=> programmaticSwipe('right'));
elSwipeHome && elSwipeHome.addEventListener('click', (e)=>{ e.preventDefault(); showSwipe(false); });
