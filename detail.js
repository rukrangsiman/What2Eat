// Detail page logic
let DATA = [];
let ITEM = null;
let REVIEWS = {}; // from localStorage
let USER_POS = null;

const LS_KEYS = {
  reviews: "w2e_reviews",
  userPos: "w2e_user_pos"
};

// helpers
function getParamId() {
  const params = new URLSearchParams(location.search);
  const id = Number(params.get('id'));
  return Number.isFinite(id) ? id : null;
}
function toRad(d){return d*Math.PI/180}
function haversineDistanceMeters(lat1,lng1,lat2,lng2){const R=6371000;const dLat=toRad(lat2-lat1);const dLng=toRad(lng2-lng1);const a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;const c=2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));return R*c}
function formatDistance(m){if(m==null)return"";if(m<1000)return `${Math.round(m)} ม.`;return `${(m/1000).toFixed(2)} กม.`}
function formatBaht(n){return `${n} บาท`}
function avgRating(item){const base=Array.isArray(item.reviews)?item.reviews:[];const local=REVIEWS[item.id]||[];const all=[...base,...local];if(all.length===0) return item.rating||0;const sum=all.reduce((s,r)=>s+Number(r.rating||0),0);return Math.round((sum/all.length)*10)/10}
function reviewCount(item){const base=Array.isArray(item.reviews)?item.reviews.length:0;const local=(REVIEWS[item.id]||[]).length;return base+local}
function getImageUrl(item){ if(item.image){return `Img/${item.image}`} const q=encodeURIComponent(item.menu||item.name||'food'); return `https://source.unsplash.com/1200x900/?${q}` }

function loadState(){
  try{const raw=localStorage.getItem(LS_KEYS.reviews); if(raw) REVIEWS=JSON.parse(raw);}catch{}
  try{const posRaw=localStorage.getItem(LS_KEYS.userPos); if(posRaw){const p=JSON.parse(posRaw); if(p&&typeof p.lat==='number'&&typeof p.lng==='number'){USER_POS={lat:p.lat,lng:p.lng}}}}catch{}
}
function saveReviews(){ try{localStorage.setItem(LS_KEYS.reviews, JSON.stringify(REVIEWS))}catch{} }

// DOM
const elError=document.getElementById('errorBox');
const elHero=document.getElementById('heroImg');
const elName=document.getElementById('name');
const elMenu=document.getElementById('menu');
const elType=document.getElementById('typeTag');
const elPrice=document.getElementById('price');
const elRating=document.getElementById('rating');
const elDistance=document.getElementById('distance');
const elHours=document.getElementById('hours');
const elNavBtn=document.getElementById('navBtn');
const elReviewList=document.getElementById('reviewList');
const elRatingSelect=document.getElementById('ratingSelect');
const elCommentInput=document.getElementById('commentInput');
const elSaveReview=document.getElementById('saveReview');

function renderReviews(){
  const base = Array.isArray(ITEM.reviews)?ITEM.reviews:[];
  const local = REVIEWS[ITEM.id]||[];
  const all = [...base, ...local].sort((a,b)=>(b.ts||0)-(a.ts||0));
  if(all.length===0){
    elReviewList.innerHTML = '<div class="text-gray-500 text-sm">ยังไม่มีรีวิว</div>';
    return;
  }
  elReviewList.innerHTML = all.map(r=>{
    const date=r.ts?new Date(r.ts).toLocaleString():'';
    const stars='⭐'.repeat(Math.max(1,Math.min(5,Number(r.rating||0))));
    const text=(r.comment||'').replace(/</g,'&lt;');
    return `<div class="p-3 border border-gray-200 rounded-xl">
      <div class="flex items-center justify-between text-sm"><span class="text-yellow-600">${stars}</span><span class="text-gray-400">${date}</span></div>
      <p class="mt-1 text-gray-700 text-sm">${text}</p>
    </div>`
  }).join('');
}

function render(){
  if(!ITEM){ elError.classList.remove('hidden'); return; }
  elHero.src = getImageUrl(ITEM);
  elHero.alt = ITEM.name || '';
  elName.textContent = ITEM.name || '-';
  elMenu.textContent = ITEM.menu || '';
  elType.textContent = ITEM.type || '-';
  elPrice.textContent = formatBaht(ITEM.price);
  const rating = avgRating(ITEM);
  elRating.innerHTML = `⭐ ${rating} <span class="text-gray-400 text-sm">(${reviewCount(ITEM)})</span>`;
  const hasCoords = typeof ITEM.lat==='number' && typeof ITEM.lng==='number';
  if(USER_POS && hasCoords){
    const d = haversineDistanceMeters(USER_POS.lat, USER_POS.lng, ITEM.lat, ITEM.lng);
    elDistance.textContent = `📍 ${formatDistance(d)}`;
  } else {
    elDistance.textContent = '';
  }
  // default opening hours if not provided
  elHours.textContent = ITEM.hours || 'ทุกวัน 10:00–20:00';
  renderReviews();
}

elNavBtn.addEventListener('click', ()=>{
  if(!ITEM) return;
  if(typeof ITEM.lat==='number' && typeof ITEM.lng==='number'){
    if(USER_POS){
      const url = `https://www.google.com/maps/dir/${USER_POS.lat},${USER_POS.lng}/${ITEM.lat},${ITEM.lng}`;
      window.open(url, '_blank');
    } else {
      const url = `https://www.google.com/maps/@${ITEM.lat},${ITEM.lng},16z`;
      window.open(url, '_blank');
    }
  }
});

elSaveReview.addEventListener('click', ()=>{
  if(!ITEM) return;
  const rating = Number(elRatingSelect.value||5);
  const comment = (elCommentInput.value||'').trim();
  if(!REVIEWS[ITEM.id]) REVIEWS[ITEM.id] = [];
  REVIEWS[ITEM.id].push({ rating, comment, ts: Date.now() });
  saveReviews();
  elCommentInput.value='';
  elRatingSelect.value='5';
  renderReviews();
});

(async function boot(){
  loadState();
  const id = getParamId();
  if(!id){ render(); return; }
  try{
    const res = await fetch('data.json', { cache: 'no-store' });
    DATA = await res.json();
  }catch(e){ DATA = []; }
  ITEM = DATA.find(x=> Number(x.id)===Number(id));
  render();
})();
