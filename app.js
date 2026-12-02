"use strict";
const C = window.QAREEB || {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const db = (C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase) ? supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY) : null;

const SUDAN_STATES = ["الخرطوم", "الجزيرة", "البحر الأحمر", "كسلا", "القضارف", "سنار", "النيل الأزرق", "النيل الأبيض", "الشمالية", "نهر النيل", "شمال كردفان", "جنوب كردفان", "غرب كردفان", "شمال دارفور", "جنوب دارفور", "شرق دارفور", "غرب دارفور", "وسط دارفور"];

let rows=[], me=null, user=null, pos=null, mine=null, authMode="login", selectedFile=null;

// متغيرات التقييمات
let currentProviderId = null;
let currentRating = 0;

const norm=s=>String(s||"").toLowerCase().replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/\s+/g," ").trim();
const clean=s=>String(s||"").replace(/\s+/g," ").trim();
function toast(t){const e=$("#toast");e.textContent=t;e.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display="none",3000)}
function km(a,b,c,d){const r=x=>x*Math.PI/180,x=r(c-a),y=r(d-b);const h=Math.sin(x/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(y/2)**2;return 12742*Math.asin(Math.sqrt(h))}
const fmtD=d=>d<1?Math.round(d*1000)+" م":d.toFixed(1)+" كم";

function setTheme(t){document.documentElement.dataset.theme=t;ls.set("q_theme",t)}
setTheme(ls.get("q_theme",matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));

async function load(){
  if(db){
    // جلب البيانات مع التقييمات
    const {data,error,count}=await db.from("providers").select("id,name,profession,phone,city,state,area,bio,lat,lng,avatar_url,verified,hidden, reviews(rating)", { count: 'exact' }).eq("hidden",false).order("created_at",{ascending:false}).limit(1000);
    if(error){toast("تعذّر تحميل البيانات");rows=[]}else rows=data||[];
    
    if(count !== null) {
        $("#stat-users").textContent = count;
    }
  }else rows=[]; 
  
  // نظام عد الزوار الحقيقي
  try {
    const { data: visitCount, error: visitError } = await db.rpc('increment_visits');
    if (!visitError && visitCount !== null) {
      $("#stat-visits").textContent = visitCount;
    } else {
      console.error("خطأ في جلب عدد الزوار:", visitError);
    }
  } catch (err) {
    console.error("خطأ غير متوقع:", err);
  }
  
  render();
}

function render(){
  const queryText = $("#q").value.trim();
  const searchWords = norm(queryText).split(" ").filter(w => w.length > 0);
  
  $("#clearSearch").style.display = queryText.length > 0 ? "block" : "none";

  let L=rows.filter(r=>{
      if (searchWords.length === 0) return true;
      const fullText = norm(
          (r.name||"") + " " + (r.profession||"") + " " + (r.bio||"") + " " + (r.state||"") + " " + (r.city||"") + " " + (r.area||"")
      );
      return searchWords.every(word => fullText.includes(word));
  });
  
  if(me)L=L.map(r=>({...r,dist:km(me.lat,me.lng,r.lat,r.lng)})).sort((a,b)=>a.dist-b.dist);
  
  $("#info").textContent=(me?"مرتّبة من الأقرب إليك • ":"")+L.length+" نتيجة";
  $("#list").innerHTML=L.length?L.map(card).join(""): '<div class="empty">لم نجد أحداً يطابق بحثك، تأكد من كتابة الاسم أو المدينة بشكل صحيح.</div>';
}

function card(r){
  const ph=String(r.phone||"").replace(/\D/g,"");
  const badge=r.verified?' <span class="tag">موثّق</span>':"";
  const d=r.dist!=null&&isFinite(r.dist)?`<div class="dist">${fmtD(r.dist)}<br>منك</div>`:"";
  const msg=encodeURIComponent("السلام عليكم، وجدتك في منصة قريب وأحتاج خدمة "+r.profession);
  const name=esc(r.name||"صاحب حرفة");
  
  const avatarHtml = r.avatar_url 
    ? `<img src="${esc(r.avatar_url)}" class="av" loading="lazy" alt="${name}">` 
    : `<div class="av">${esc(name[0])}</div>`;

  const locationStr = [r.state, r.city, r.area].filter(Boolean).join(' - ');

  // حساب التقييمات
  let ratingHtml = `<span style="color:var(--mute); font-size:0.85rem;">جديد</span>`;
  if (r.reviews && r.reviews.length > 0) {
    const sum = r.reviews.reduce((acc, curr) => acc + curr.rating, 0);
    const avg = (sum / r.reviews.length).toFixed(1);
    ratingHtml = `<span style="color:var(--gold); font-weight:700; font-size:0.9rem;">⭐ ${avg}</span> <span style="color:var(--mute); font-size:0.8rem;">(${r.reviews.length})</span>`;
  }

  return `<article class="card">
    <div class="top">${avatarHtml}
      <div>
        <h3>${name}${badge}</h3>
        <div style="display:flex; gap:10px; align-items:center; margin-top:4px;">
          <span class="tag">${esc(r.profession)}</span>
          ${ratingHtml}
        </div>
      </div>
      ${d}
    </div>
    <p class="bio">${esc(r.bio||"")}</p>
    <p class="bio">📍 ${esc(locationStr)}</p>
    <div class="acts">
      ${ph?`<a class="wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/${ph}?text=${msg}">واتساب</a><a href="tel:+${ph}" class="call">اتصال</a>`:""}
      <button class="btn ghost" style="flex:0 0 45px; padding:0; font-size: 1.2rem;" onclick="openReviews('${r.id}', '${name}')" title="التقييمات">⭐</button>
    </div>
  </article>`;
}

function getPos(ok,fail){
  if(!navigator.geolocation)return toast("المتصفح لا يدعم تحديد الموقع");
  navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lng:p.coords.longitude}),fail||(()=>toast("اسمح للموقع بالوصول إلى موقعك")),{enableHighAccuracy:true,timeout:10000});
}

async function initAuth(){
  if(!db)return;
  const {data}=await db.auth.getSession();user=data.session?.user||null;
  db.auth.onAuthStateChange((_e,s)=>{user=s?.user||null;updateAccountButton()});
  updateAccountButton();
}

function updateAccountButton(){
  $("#accountBtn").textContent=user?"حسابي":"تسجيل الدخول";
}

function usernameToEmail(username){return `${username.toLowerCase()}@qareeb.local`}
function validUsername(username){return /^[A-Za-z0-9_]{3,30}$/.test(username)}

function setAuthMode(mode){
  authMode=mode;
  $("#authTitle").textContent=mode==="signup"?"إنشاء حساب":"تسجيل الدخول";
  $("#authSubmit").textContent=mode==="signup"?"إنشاء الحساب":"دخول";
  $("#confirmPasswordLabel").hidden=mode!=="signup";
  $("#authMsg").textContent="";

  const loginBtn = document.querySelector('[data-a="show-login"]');
  const signupBtn = document.querySelector('[data-a="show-signup"]');
  
  if(loginBtn && signupBtn) {
      if(mode === 'login') {
          loginBtn.classList.add('active');
          signupBtn.classList.remove('active');
      } else {
          signupBtn.classList.add('active');
          loginBtn.classList.remove('active');
      }
  }
}

async function openAccount(){
  if(!db)return toast("إعداد Supabase غير متاح");
  if(user){await openProfile();return}
  setAuthMode("login");$("#authUsername").value="";$("#authPassword").value="";$("#authPasswordConfirm").value="";$("#authDlg").showModal();
}

async function authSubmit(){
  if(!db)return;
  const username=clean($("#authUsername").value).toLowerCase();
  const password=$("#authPassword").value;
  const confirm=$("#authPasswordConfirm").value;
  $("#authMsg").textContent="";
  
  if(!validUsername(username))return $("#authMsg").textContent="اسم المستخدم غير صالح.";
  if(password.length<8)return $("#authMsg").textContent="كلمة المرور يجب ألا تقل عن 8 أحرف.";
  if(authMode==="signup"&&password!==confirm)return $("#authMsg").textContent="كلمتا المرور غير متطابقتين.";

  const email=usernameToEmail(username);
  const btn = $("#authSubmit");
  const originalText = btn.textContent;
  btn.disabled = true; btn.textContent = "جاري المعالجة...";

  const result=authMode==="signup"
    ?await db.auth.signUp({email,password,options:{data:{username}}})
    :await db.auth.signInWithPassword({email,password});

  btn.disabled = false; btn.textContent = originalText;

  if(result.error){ console.error(result.error); $("#authMsg").textContent = result.error.message; return; }

  user=result.data.session?.user || result.data.user || null;
  if(!user){ const session=await db.auth.getSession(); user=session.data.session?.user||null; }
  if(!user)return $("#authMsg").textContent="تمت العملية، يرجى المحاولة مجددًا.";
  
  $("#authDlg").close(); updateAccountButton(); toast("تم تسجيل الدخول!"); await openProfile();
}

async function openProfile(){
  mine=null;pos=null;selectedFile=null;
  $("#rs").innerHTML = '<option value="">اختر الولاية</option>' + SUDAN_STATES.map(s => `<option>${esc(s)}</option>`).join("");
  
  const {data,error}=await db.from("providers").select("*").eq("user_id",user.id).maybeSingle();
  if(error){ console.error(error); return toast("خطأ: " + error.message); }
  
  mine=data;
  const set=(id,v)=>$(id).value=v||"";
  set("#rn",mine?.name); set("#rp",mine?.profession); set("#rt",mine?.phone);
  set("#rs",mine?.state); set("#rc",mine?.city); set("#ra",mine?.area); set("#rb",mine?.bio);
  
  if(mine?.lat!=null&&mine?.lng!=null)pos={lat:mine.lat,lng:mine.lng};
  $("#rm").textContent=pos?"الموقع محفوظ":"لم يُحدَّد الموقع";
  $("#regTitle").textContent=mine?"تعديل بياناتك":"استكمال بياناتك";
  $("#delBtn").hidden=!mine;
  
  const prev = $("#avatarPreview");
  if(mine?.avatar_url){ prev.innerHTML = `<img src="${mine.avatar_url}">`; }
  else { prev.innerHTML = "صورة"; }
  
  $("#regDlg").showModal();
}

async function save(){
  const name=clean($("#rn").value), profession=clean($("#rp").value), state=$("#rs").value, city=clean($("#rc").value), area=clean($("#ra").value), bio=clean($("#rb").value);
  let phone=$("#rt").value.replace(/\D/g,"");
  if(/^0\d{9}$/.test(phone))phone="249"+phone.slice(1);
  
  if(name.length<2)return toast("اكتب اسمك");
  if(profession.length<2)return toast("اكتب مهنتك");
  if(!/^\d{9,15}$/.test(phone))return toast("رقم واتساب غير صحيح");
  if(!state)return toast("اختر الولاية");
  if(city.length<2)return toast("اكتب المدينة");
  if(!pos)return toast("حدّد موقعك ليظهر لمن حولك");

  const btn = $("[data-a='save']");
  btn.disabled = true; btn.textContent = "جاري الحفظ...";

  let avatar_url = mine?.avatar_url || null;

  if(selectedFile) {
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const { data: uploadData, error: uploadError } = await db.storage.from('avatars').upload(fileName, selectedFile);
      
      if(uploadError) {
          console.error("Upload Error:", uploadError);
          toast("تنبيه: تعذر رفع الصورة، سيتم حفظ البيانات بدونها.");
      } else {
          const { data: publicUrlData } = db.storage.from('avatars').getPublicUrl(fileName);
          avatar_url = publicUrlData.publicUrl;
      }
  }

  const {data:usernameData}=await db.from("providers").select("username").eq("user_id",user.id).maybeSingle();
  let username=usernameData?.username;
  if(!username){ const metaUsername=user.user_metadata?.username; if(validUsername(metaUsername||""))username=metaUsername.toLowerCase(); }
  
  const rec={name,profession,phone,state,city,area,bio,lat:pos.lat,lng:pos.lng,avatar_url,username};
  
  const result=mine
    ?await db.from("providers").update(rec).eq("user_id",user.id)
    :await db.from("providers").insert({...rec,user_id:user.id});
    
  btn.disabled = false; btn.textContent = "حفظ";
  
  if(result.error){ console.error(result.error); return toast("تعذّر الحفظ: "+result.error.message); }
  
  $("#regDlg").close();toast("تم الحفظ بنجاح");await load();
}

async function del(){
  if(!confirm("سيُحذف حسابك نهائياً. متأكد؟"))return;
  const {error}=await db.from("providers").delete().eq("user_id",user.id);
  if(error)return toast("تعذّر الحذف");
  await db.auth.signOut();user=null;updateAccountButton();$("#regDlg").close();toast("تم حذف الحساب");await load();
}

async function logout(){await db.auth.signOut();user=null;mine=null;$("#regDlg").close();updateAccountButton();toast("تم تسجيل الخروج")}

document.addEventListener("change", e => {
    if(e.target.id === "rf") {
        const file = e.target.files[0];
        if(file) {
            selectedFile = file;
            const reader = new FileReader();
            reader.onload = (ev) => { $("#avatarPreview").innerHTML = `<img src="${ev.target.result}">`; };
            reader.readAsDataURL(file);
        }
    }
});

document.addEventListener("click",e=>{
  const b=e.target.closest("[data-a]");if(!b)return;
  const a=b.dataset.a;
  if(a==="theme")setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
  else if(a==="account")openAccount();
  else if(a==="show-login")setAuthMode("login");
  else if(a==="show-signup")setAuthMode("signup");
  else if(a==="auth-submit")authSubmit();
  else if(a==="near")getPos(p=>{me=p;b.textContent="تم تحديد موقعك";render()},()=>{b.textContent="الأقرب إليّ"});
  else if(a==="close")b.closest("dialog")?.close();
  else if(a==="pos")getPos(p=>{pos=p;$("#rm").textContent="تم تحديد الموقع"});
  else if(a==="save")save();
  else if(a==="del")del();
  else if(a==="logout")logout();
});

$("#q").addEventListener("input",render);
$("#q").addEventListener("keydown",e=>{if(e.key==="Enter")render()});
$("#clearSearch").addEventListener("click", () => {
    $("#q").value = "";
    render();
    $("#q").focus();
});

initAuth().then(load);

// ==========================================
// --- إدارة نظام التقييمات ---
// ==========================================

window.openReviews = async (providerId, providerName) => {
    currentProviderId = providerId;
    currentRating = 0;
    $("#revComment").value = "";
    updateStars(0);
    
    const dlg = $("#reviewsDlg");
    dlg.style.display = "block";
    dlg.showModal();

    const { data, error } = await db.from("reviews")
        .select("rating, comment, created_at, user_id")
        .eq("provider_id", providerId)
        .order("created_at", { ascending: false });

    const list = $("#revList");
    list.innerHTML = '<div style="text-align:center; padding:20px; color:var(--mute);">جاري التحميل...</div>';

    if (error) {
        list.innerHTML = '<div style="text-align:center; padding:20px; color:var(--red);">حدث خطأ في تحميل التقييمات</div>';
        return;
    }

    const total = data.length;
    let avg = 0;
    if (total > 0) {
        const sum = data.reduce((acc, curr) => acc + curr.rating, 0);
        avg = (sum / total).toFixed(1);
    }

    $("#revAvgScore").textContent = total > 0 ? avg : "0.0";
    $("#revCount").textContent = total > 0 ? `${total} مراجعة` : "لا توجد مراجعات بعد";
    
    const fullStars = Math.round(avg);
    $("#revStarsDisplay").innerHTML = "★".repeat(fullStars) + "☆".repeat(5 - fullStars);

    if (total === 0) {
        list.innerHTML = '<div style="text-align:center; padding:20px; color:var(--mute);">كن أول من يضيف تقييماً!</div>';
    } else {
        list.innerHTML = data.map(rev => {
            const userName = "مستخدم " + rev.user_id.substring(0, 3);
            const date = new Date(rev.created_at).toLocaleDateString('ar-EG');
            return `
            <div class="rev-item">
                <div class="rev-item-top">
                    <span class="rev-user">${userName}</span>
                    <span class="rev-date">${date}</span>
                </div>
                <div class="rev-item-stars">${"★".repeat(rev.rating)}${"☆".repeat(5-rev.rating)}</div>
                ${rev.comment ? `<div class="rev-text">${esc(rev.comment)}</div>` : ""}
            </div>`;
        }).join("");
    }

    if (user) {
        $("#revFormWrap").style.display = "block";
        $("#revLoginMsg").style.display = "none";
    } else {
        $("#revFormWrap").style.display = "none";
        $("#revLoginMsg").style.display = "block";
    }
};

document.querySelectorAll('#revStarInput span').forEach(star => {
    star.addEventListener('click', (e) => {
        currentRating = parseInt(e.target.dataset.val);
        updateStars(currentRating);
    });
    star.addEventListener('mouseenter', (e) => {
        updateStars(parseInt(e.target.dataset.val));
    });
});
document.getElementById('revStarInput').addEventListener('mouseleave', () => {
    updateStars(currentRating);
});

function updateStars(val) {
    document.querySelectorAll('#revStarInput span').forEach(star => {
        if (parseInt(star.dataset.val) <= val) {
            star.classList.add('active');
        } else {
            star.classList.remove('active');
        }
    });
}

window.submitReview = async () => {
    if (!currentRating) return toast("الرجاء اختيار عدد النجوم أولاً");
    if (!user) return toast("يجب تسجيل الدخول أولاً");

    const btn = $("#revSubmitBtn");
    btn.disabled = true;
    btn.textContent = "جاري الإرسال...";

    const comment = $("#revComment").value.trim();

    const { error } = await db.from("reviews").upsert({
        provider_id: currentProviderId,
        user_id: user.id,
        rating: currentRating,
        comment: comment
    }, { onConflict: 'provider_id, user_id' });

    btn.disabled = false;
    btn.textContent = "إرسال التقييم";

    if (error) {
        toast("حدث خطأ: " + error.message);
    } else {
        toast("تم إرسال تقييمك بنجاح! شكراً لك.");
        $("#revComment").value = "";
        updateStars(0);
        currentRating = 0;
        openReviews(currentProviderId);
        load(); 
    }
};

// تسجيل PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(registration => {
      registration.update();
    }).catch(err => console.error('فشل تسجيل Service Worker:', err));
  });
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) { refreshing = true; window.location.reload(); }
  });
}
