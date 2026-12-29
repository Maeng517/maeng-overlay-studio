import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

// Halaman Browser Source harus tetap dapat dibuka tanpa login.
if (!new URLSearchParams(location.search).has("overlay")) {
  const configured =
    SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("PASTE_") &&
    SUPABASE_PUBLISHABLE_KEY &&
    !SUPABASE_PUBLISHABLE_KEY.includes("PASTE_");

  const style = document.createElement("style");
  style.textContent = `
    #maeng-auth-gate{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;
      padding:20px;background:radial-gradient(circle at top,#1b2230,#080a0f 60%);
      color:#f6f7fb;font-family:Inter,system-ui,Arial,sans-serif}
    #maeng-auth-gate *{box-sizing:border-box}
    .maeng-auth-card{width:min(100%,420px);padding:28px;border:1px solid #30394a;
      border-radius:20px;background:#121722;box-shadow:0 20px 70px #0009}
    .maeng-auth-brand{font-weight:950;letter-spacing:1.5px;font-size:18px;margin-bottom:8px}
    .maeng-auth-brand span{color:#ff3030}
    .maeng-auth-muted{color:#9aa4b5;font-size:13px;line-height:1.5}
    .maeng-auth-tabs{display:flex;gap:8px;margin:22px 0 18px}
    .maeng-auth-tabs button,.maeng-auth-submit{border:0;border-radius:10px;padding:11px 14px;
      font-weight:800;cursor:pointer}
    .maeng-auth-tabs button{flex:1;background:#202938;color:#d9e0ea}
    .maeng-auth-tabs button.active,.maeng-auth-submit{background:#ff3030;color:white}
    .maeng-auth-field{margin:13px 0}
    .maeng-auth-field label{display:block;font-size:12px;font-weight:750;margin-bottom:7px;color:#c8cfda}
    .maeng-auth-field input{width:100%;padding:12px;border-radius:9px;border:1px solid #394456;
      background:#0c111a;color:white;font:inherit}
    .maeng-auth-submit{width:100%;margin-top:10px}
    .maeng-auth-message{min-height:20px;margin-top:13px;font-size:12px;color:#f3c978;line-height:1.5}
    .maeng-auth-user{font-size:12px;color:#b9c3d2;max-width:55vw;overflow-wrap:anywhere}
    #maeng-auth-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
    #maeng-auth-bar button{background:#253044;color:white}
    .maeng-auth-card button:disabled{opacity:.6;cursor:wait}
    @media(max-width:480px){.maeng-auth-card{padding:22px}}
  `;
  document.head.appendChild(style);

  const gate = document.createElement("div");
  gate.id = "maeng-auth-gate";
  gate.innerHTML = `
    <section class="maeng-auth-card">
      <div class="maeng-auth-brand">MAENG<span> OVERLAY</span> STUDIO</div>
      <div class="maeng-auth-muted">Masuk untuk melanjutkan ke Creator Studio.</div>
      <div class="maeng-auth-tabs">
        <button type="button" id="maeng-login-tab" class="active">Login</button>
        <button type="button" id="maeng-register-tab">Register</button>
      </div>
      <form id="maeng-auth-form">
        <div class="maeng-auth-field">
          <label for="maeng-email">EMAIL</label>
          <input id="maeng-email" type="email" autocomplete="email" required placeholder="nama@email.com">
        </div>
        <div class="maeng-auth-field">
          <label for="maeng-password">PASSWORD</label>
          <input id="maeng-password" type="password" minlength="6" autocomplete="current-password" required placeholder="Minimal 6 karakter">
        </div>
        <button class="maeng-auth-submit" id="maeng-auth-submit" type="submit">Login</button>
      </form>
      <div class="maeng-auth-message" id="maeng-auth-message" role="status"></div>
      <div class="maeng-auth-muted">Gunakan email dan password. Jangan bagikan password atau secret key kepada siapa pun.</div>
    </section>`;
  document.body.appendChild(gate);

  const byId = (id) => document.getElementById(id);
  let mode = "login";
  let supabase = null;

  function message(text) { byId("maeng-auth-message").textContent = text; }
  function setMode(next) {
    mode = next;
    byId("maeng-login-tab").classList.toggle("active", mode === "login");
    byId("maeng-register-tab").classList.toggle("active", mode === "register");
    byId("maeng-auth-submit").textContent = mode === "login" ? "Login" : "Buat akun";
    byId("maeng-password").autocomplete = mode === "login" ? "current-password" : "new-password";
    message("");
  }
  byId("maeng-login-tab").addEventListener("click", () => setMode("login"));
  byId("maeng-register-tab").addEventListener("click", () => setMode("register"));

  if (!configured) {
    message("Konfigurasi Supabase belum diisi. Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di supabase-config.js.");
  } else {
    supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    byId("maeng-auth-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const submit = byId("maeng-auth-submit");
      const email = byId("maeng-email").value.trim();
      const password = byId("maeng-password").value;
      submit.disabled = true;
      message(mode === "login" ? "Sedang masuk..." : "Sedang membuat akun...");
      try {
        if (mode === "login") {
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          if (error) throw error;
        } else {
          const { data, error } = await supabase.auth.signUp({ email, password });
          if (error) throw error;
          if (data.session) {
            message("Akun berhasil dibuat. Membuka studio...");
          } else {
            message("Pendaftaran berhasil. Periksa email untuk konfirmasi, lalu login.");
            setMode("login");
            return;
          }
        }
      } catch (error) {
        message(error.message || "Autentikasi gagal. Coba lagi.");
      } finally {
        submit.disabled = false;
      }
    });

    const rupiah = (value) => new Intl.NumberFormat("id-ID", {
      style: "currency", currency: "IDR", maximumFractionDigits: 0
    }).format(Number(value) || 0);

    function setAdminStatus(text, isError = false) {
      const status = document.getElementById("adminDataStatus");
      if (status) {
        status.textContent = text;
        status.style.color = isError ? "#ffb4a8" : "#a7f3c2";
      }
    }

    async function loadAdminData() {
      const revenueEl = document.getElementById("adminRevenue");
      const buyersEl = document.getElementById("adminBuyers");
      if (!revenueEl || !buyersEl) return;

      setAdminStatus("Mengambil transaksi terverifikasi dari Supabase...");
      const paid = [];
      const pageSize = 1000;
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
          .from("transactions")
          .select("user_id,amount")
          .eq("status", "paid")
          .range(from, from + pageSize - 1);
        if (error) {
          revenueEl.textContent = "Tidak tersedia";
          buyersEl.textContent = "Tidak tersedia";
          setAdminStatus("Gagal membaca transaksi: " + error.message, true);
          return;
        }
        paid.push(...(data || []));
        if (!data || data.length < pageSize) break;
      }

      const total = paid.reduce((sum, row) => sum + Number(row.amount || 0), 0);
      const buyers = new Set(paid.map((row) => row.user_id).filter(Boolean));
      revenueEl.textContent = rupiah(total);
      buyersEl.textContent = String(buyers.size);
      setAdminStatus(`Data dimuat: ${paid.length} catatan transaksi berstatus paid. Status paid belum diverifikasi payment gateway karena webhook belum terpasang.`);
    }

    function renderTransactions(rows) {
      const container = document.getElementById("adminTransactions");
      if (!container) return;
      container.replaceChildren();
      container.classList.remove("hidden");

      if (!rows.length) {
        container.textContent = "Belum ada transaksi di database.";
        return;
      }

      const table = document.createElement("table");
      table.style.cssText = "width:100%;border-collapse:collapse;font-size:12px;text-align:left";
      const headers = ["Tanggal", "Status", "Nominal"];
      const thead = document.createElement("thead");
      const headRow = document.createElement("tr");
      headers.forEach((label) => {
        const th = document.createElement("th");
        th.textContent = label;
        th.style.cssText = "padding:9px;border-bottom:1px solid #394456;color:#aeb8c8";
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      rows.forEach((row) => {
        const tr = document.createElement("tr");
        const date = new Date(row.created_at).toLocaleString("id-ID");
        [date, row.status, rupiah(row.amount)].forEach((value) => {
          const td = document.createElement("td");
          td.textContent = value;
          td.style.cssText = "padding:9px;border-bottom:1px solid #293345;color:#e1e6ef";
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      container.appendChild(table);
    }

    async function showTransactions() {
      const button = document.getElementById("transactions");
      const container = document.getElementById("adminTransactions");
      if (!button || !container) return;
      button.disabled = true;
      button.textContent = "Memuat...";
      const { data, error } = await supabase
        .from("transactions")
        .select("id,user_id,amount,status,created_at,provider_reference")
        .order("created_at", { ascending: false })
        .limit(50);
      button.disabled = false;
      button.textContent = "Muat riwayat transaksi";
      if (error) {
        setAdminStatus("Gagal memuat riwayat: " + error.message, true);
        return;
      }
      renderTransactions(data || []);
      setAdminStatus(`${(data || []).length} transaksi terbaru ditampilkan.`);
    }

    async function showStudio(user) {
      // app_metadata dikelola oleh admin/server; RLS tetap menjadi batas keamanan data.
      const isAdmin = user?.app_metadata?.role === "admin";
      const adminPanel = document.getElementById("admin");

      if (adminPanel) {
        adminPanel.classList.toggle("hidden", !isAdmin);
        const adminTag = adminPanel.querySelector(".adminTop .tag");
        if (adminTag) adminTag.textContent = isAdmin ? "ADMIN AKTIF" : "ADMIN";
      }

      gate.remove();
      if (!document.getElementById("maeng-auth-bar")) {
        const bar = document.createElement("div");
        bar.id = "maeng-auth-bar";
        bar.style.cssText = "position:relative;z-index:20;padding:10px 5vw;background:#111722;border-bottom:1px solid #30394a;justify-content:flex-end";
        const email = document.createElement("span");
        email.className = "maeng-auth-user";
        email.textContent = user.email || "Pengguna login";
        const logout = document.createElement("button");
        logout.type = "button";
        logout.textContent = "Logout";
        logout.style.cssText = "border:0;border-radius:9px;padding:9px 13px;font-weight:750;cursor:pointer";
        logout.addEventListener("click", async () => {
          logout.disabled = true;
          const { error } = await supabase.auth.signOut();
          if (error) {
            alert("Logout gagal: " + error.message);
            logout.disabled = false;
          } else {
            location.reload();
          }
        });
        bar.append(email, logout);
        document.body.insertBefore(bar, document.body.firstChild);
      }

      if (isAdmin) {
        await loadAdminData();
        const transactionsButton = document.getElementById("transactions");
        if (transactionsButton) transactionsButton.onclick = showTransactions;
        const withdrawButton = document.getElementById("withdraw");
        if (withdrawButton) withdrawButton.onclick = () => {
          alert("Pencairan belum diaktifkan. Tunggu integrasi payment gateway, ledger saldo, dan verifikasi rekening.");
        };
      }
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) await showStudio(session.user);
    supabase.auth.onAuthStateChange((_event, sessionNow) => {
      if (sessionNow?.user) showStudio(sessionNow.user);
      else location.reload();
    });
  }
}
