const C = window.QAREEB || {};
const $ = s => document.querySelector(s);
const db = (C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase) ? supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY) : null;
const ADMIN_EMAIL = 'mohammedabdo@qareeb.local';

let allUsers = [];

async function checkAuth() {
    if (!db) return;
    const { data: { session } } = await db.auth.getSession();
    
    // التحقق من أن المستخدم هو الأدمن
    if (!session || session.user.email !== ADMIN_EMAIL) {
        alert("عذراً، هذه الصفحة مخصصة للإدارة فقط!");
        window.location.href = 'index.html';
        return;
    }
    
    $("#adminName").textContent = "مرحباً، " + session.user.user_metadata.username;
    loadData();
}

async function loadData() {
    const { data, error } = await db.from("providers").select("*").order("created_at", { ascending: false });
    if (error) return console.error(error);
    
    allUsers = data || [];
    $("#totalUsers").textContent = allUsers.length;
    $("#verifiedUsers").textContent = allUsers.filter(u => u.verified).length;
    
    renderTable(allUsers);
}

function renderTable(users) {
    const tbody = $("#usersTableBody");
    if (users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">لا يوجد مستخدمين مطابقين</td></tr>';
        return;
    }

    tbody.innerHTML = users.map(u => {
        let statusBadge = u.hidden ? '<span class="badge badge-hidden">مخفي</span>' : 
                          (u.verified ? '<span class="badge badge-verified">موثق</span>' : 'عادي');
        
        return `
        <tr>
            <td><strong>${u.name || 'غير محدد'}</strong><br><small style="color:#888;">${u.state} - ${u.area || ''}</small></td>
            <td>${u.profession || '-'}</td>
            <td dir="ltr">${u.phone || '-'}</td>
            <td>${u.city || '-'}</td>
            <td>${statusBadge}</td>
            <td class="actions">
                <button class="btn-verify" onclick="toggleVerify('${u.id}', ${u.verified})">${u.verified ? 'إلغاء' : 'توثيق'}</button>
                <button class="btn-hide" onclick="toggleHide('${u.id}', ${u.hidden})">${u.hidden ? 'إظهار' : 'إخفاء'}</button>
                <button class="btn-del" onclick="deleteUser('${u.id}')">حذف</button>
            </td>
        </tr>
        `;
    }).join("");
}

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

// البحث السريع في الجدول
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

// تصدير البيانات إلى CSV
$("#exportBtn").addEventListener("click", () => {
    if (allUsers.length === 0) return alert("لا توجد بيانات لتصديرها");
    
    let csvContent = "data:text/csv;charset=utf-8,\uFEFF"; // \uFEFF لدعم اللغة العربية في الإكسل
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

// تشغيل التحقق عند فتح الصفحة
checkAuth();