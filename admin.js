const C = window.QAREEB || {};
const $ = s => document.querySelector(s);
const db = (C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase) ? supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY) : null;
const ADMIN_EMAIL = 'mohammedabdo@qareeb.local';
const SUDAN_STATES = ["الخرطوم", "الجزيرة", "البحر الأحمر", "كسلا", "القضارف", "سنار", "النيل الأزرق", "النيل الأبيض", "الشمالية", "نهر النيل", "شمال كردفان", "جنوب كردفان", "غرب كردفان", "شمال دارفور", "جنوب دارفور", "شرق دارفور", "غرب دارفور", "وسط دارفور"];

let allUsers = [];

async function checkAuth() {
    if (!db) return;
    const { data: { session } } = await db.auth.getSession();
    
    if (!session || session.user.email !== ADMIN_EMAIL) {
        alert("عذراً، هذه الصفحة مخصصة للإدارة فقط!");
        window.location.href = 'index.html';
        return;
    }
    
$("#adminName").textContent = "مرحباً، " + (session.user.user_metadata?.username || 'المدير');
    
    // تعبئة قائمة الولايات في نافذة التعديل
    $("#editState").innerHTML = SUDAN_STATES.map(s => `<option>${s}</option>`).join("");
    
    loadData();
}

async function loadData() {
    if (!db) {
        alert("خطأ: قاعدة البيانات غير متصلة. تأكد من ملف config.js");
        return;
    }
    
    const { data, error } = await db.from("providers").select("*").order("created_at", { ascending: false });
    
    if (error) {
        alert("حدث خطأ في جلب البيانات: " + error.message);
        console.error(error);
        return;
    }
    
    allUsers = data || [];
    
    // إذا كانت البيانات فارغة حقاً
    if (allUsers.length === 0) {
        alert("تنبيه: قاعدة البيانات متصلة بنجاح، ولكن لا يوجد أي مستخدمين مسجلين حتى الآن!");
    }

    $("#totalUsers").textContent = allUsers.length;
    $("#verifiedUsers").textContent = allUsers.filter(u => u.verified).length;
    
    renderTable(allUsers);
}

function renderTable(users) {
    const tbody = $("#usersTableBody");
    if (users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">لا يوجد مستخدمين مطابقين</td></tr>';
        return;
    }

    tbody.innerHTML = users.map(u => {
        let statusBadge = u.hidden ? '<span class="badge badge-hidden">مخفي</span>' : 
                          (u.verified ? '<span class="badge badge-verified">موثق</span>' : 'عادي');
        
        return `
        <tr>
            <td><strong>${u.name || 'غير محدد'}</strong><br><small style="color:#888;">${u.state || ''} - ${u.city || ''}</small></td>
            <td>${u.profession || '-'}</td>
            <td dir="ltr">${u.phone || '-'}</td>
            <td>${statusBadge}</td>
            <td class="actions">
                <button class="btn-view" onclick="openEditModal('${u.id}')">عرض/تعديل</button>
                <button class="btn-verify" onclick="toggleVerify('${u.id}', ${u.verified})">${u.verified ? 'إلغاء' : 'توثيق'}</button>
                <button class="btn-hide" onclick="toggleHide('${u.id}', ${u.hidden})">${u.hidden ? 'إظهار' : 'إخفاء'}</button>
                <button class="btn-del" onclick="deleteUser('${u.id}')">حذف</button>
            </td>
        </tr>
        `;
    }).join("");
}

// فتح نافذة التعديل وتعبئة البيانات
window.openEditModal = (id) => {
    const user = allUsers.find(u => u.id === id);
    if (!user) return;

    $("#editId").value = user.id;
    $("#editName").value = user.name || "";
    $("#editProf").value = user.profession || "";
    $("#editPhone").value = user.phone || "";
    $("#editState").value = user.state || "";
    $("#editCity").value = user.city || "";
    $("#editArea").value = user.area || "";
    $("#editBio").value = user.bio || "";

    $("#editUserDlg").showModal();
};

// حفظ التعديلات من النافذة
$("#saveEditBtn").addEventListener("click", async () => {
    const id = $("#editId").value;
    const updatedData = {
        name: $("#editName").value.trim(),
        profession: $("#editProf").value.trim(),
        phone: $("#editPhone").value.replace(/\D/g, ""), // إزالة أي رموز
        state: $("#editState").value,
        city: $("#editCity").value.trim(),
        area: $("#editArea").value.trim(),
        bio: $("#editBio").value.trim()
    };

    // معالجة رقم الهاتف (إضافة 249 إذا بدأ بـ 0)
    if (/^0\d{9}$/.test(updatedData.phone)) {
        updatedData.phone = "249" + updatedData.phone.slice(1);
    }

    const btn = $("#saveEditBtn");
    btn.disabled = true; btn.textContent = "جاري الحفظ...";

    const { error } = await db.from("providers").update(updatedData).eq("id", id);
    
    btn.disabled = false; btn.textContent = "حفظ التعديلات";

    if (error) {
        alert("حدث خطأ أثناء الحفظ: " + error.message);
    } else {
        $("#editUserDlg").close();
        loadData(); // إعادة تحميل الجدول بالبيانات الجديدة
        alert("تم حفظ بيانات المستخدم بنجاح!");
    }
});

// التوثيق والإلغاء
window.toggleVerify = async (id, currentStatus) => {
    await db.from("providers").update({ verified: !currentStatus }).eq("id", id);
    loadData();
};

// الإخفاء والإظهار
window.toggleHide = async (id, currentStatus) => {
    await db.from("providers").update({ hidden: !currentStatus }).eq("id", id);
    loadData();
};

// الحذف
window.deleteUser = async (id) => {
    if (!confirm("هل أنت متأكد من حذف هذا المستخدم نهائياً؟")) return;
    await db.from("providers").delete().eq("id", id);
    loadData();
};

// البحث السريع
$("#searchInput").addEventListener("input", (e) => {
    const q = e.target.value.toLowerCase();
    const filtered = allUsers.filter(u => 
        (u.name && u.name.toLowerCase().includes(q)) || 
        (u.profession && u.profession.toLowerCase().includes(q)) || 
        (u.phone && u.phone.includes(q)) ||
        (u.city && u.city.includes(q))
    );
    renderTable(filtered);
});

// تصدير CSV
$("#exportBtn").addEventListener("click", () => {
    if (allUsers.length === 0) return alert("لا توجد بيانات لتصديرها");
    let csvContent = "data:text/csv;charset=utf-8,\uFEFF"; 
    csvContent += "الاسم,المهنة,رقم الواتساب,الولاية,المدينة,المنطقة,تاريخ التسجيل\n";
    allUsers.forEach(u => {
        csvContent += `"${u.name || ''}","${u.profession || ''}","${u.phone || ''}","${u.state || ''}","${u.city || ''}","${u.area || ''}","${new Date(u.created_at).toLocaleDateString('ar-EG')}"\n`;
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "qareeb_users.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
});

// تسجيل الخروج
$("#logoutBtn").addEventListener("click", async (e) => {
    e.preventDefault();
    await db.auth.signOut();
    window.location.href = 'index.html';
});

checkAuth();
