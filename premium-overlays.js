import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const DESIGNS = {
  aurora: { name: "Aurora Flow", kicker: "A NEW JOURNEY BEGINS", title: "START<br>SOON", foot: "FOLLOW THE LIGHT • STAY CONNECTED" },
  monolith: { name: "Monolith", kicker: "THE BROADCAST WILL BEGIN", title: "THE<br>PRELUDE", foot: "AN EXCLUSIVE CREATOR EDITION" },
  racer: { name: "Turbo Shift", kicker: "ENGINE READY • SIGNAL LOCKED", title: "GET<br>SET", foot: "SPEED • FOCUS • LIVE" },
  botanical: { name: "Wild Garden", kicker: "A MOMENT TO GATHER", title: "GROW<br>TOGETHER", foot: "ROOTED IN COMMUNITY" },
  holo: { name: "Holo Wave", kicker: "INITIALIZING DIGITAL SPACE", title: "SYSTEM<br>ONLINE", foot: "CONNECTING YOUR WORLD" }
};
const SCENES = {
  starting: ["PREPARE FOR THE EXPERIENCE", "START<br>SOON", "THE BROADCAST IS ALMOST HERE"],
  live: ["SIGNAL IS LIVE", "WE ARE<br>LIVE", "WELCOME TO THE STREAM"],
  brb: ["TEMPORARY PAUSE", "BE RIGHT<br>BACK", "PLEASE STAY WITH US"],
  ending: ["TRANSMISSION COMPLETE", "STREAM<br>ENDED", "THANK YOU FOR BEING HERE"]
};
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));

function addRuntimeStyle() {
  if ($("maeng-premium-runtime-style")) return;
  const style = document.createElement("style");
  style.id = "maeng-premium-runtime-style";
  style.textContent = `
    html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent!important}
    #maeng-premium-runtime{width:100vw;height:100vh;display:grid;place-items:center;background:transparent;color:#fff;font-family:Inter,system-ui,Arial,sans-serif}
    #maeng-premium-runtime .premium-preview{width:min(100vw,56.25vh);height:100vh;max-height:100vh;aspect-ratio:9/16;border-radius:0}
    #maeng-premium-runtime .pv-brand{font-family:Inter,system-ui,Arial,sans-serif}
    #maeng-premium-runtime .pv-logo{position:absolute;z-index:3;top:14%;left:50%;transform:translateX(-50%);width:68px;height:68px;object-fit:contain;border-radius:50%;filter:drop-shadow(0 0 12px var(--premium-accent))}
    #maeng-premium-runtime .pv-title{font-size:clamp(36px,8vw,76px)}
    #maeng-premium-error{color:#fff;background:#111722;border:1px solid #394456;border-radius:16px;padding:22px;max-width:420px;margin:20px;line-height:1.5}
  `;
  document.head.append(style);
}
function renderPremiumStage(payload) {
  const config = payload.config || {};
  const key = payload.overlay_key;
  if (!DESIGNS[key]) throw new Error("Jenis overlay tidak dikenal.");
  const scene = SCENES[config.scene] || SCENES.starting;
  const accent = /^#[0-9a-f]{6}$/i.test(config.accent || "") ? config.accent : "#67f5d0";
  const logo = typeof config.logo === "string" && /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(config.logo) ? config.logo : "";
  addRuntimeStyle();
  document.body.innerHTML = `<div id="maeng-premium-runtime"><div class="premium-preview" data-style="${key}" style="--premium-accent:${accent}">
    <div class="pv-brand">${escapeHTML(config.name || "MAENG CREATOR")}</div>
    <div class="pv-time" id="maeng-premium-clock"></div>
    ${logo ? `<img class="pv-logo" src="${escapeHTML(logo)}" alt="">` : ""}
    <div class="pv-main"><div class="pv-kicker" id="maeng-premium-kicker">${scene[0]}</div><div class="pv-title" id="maeng-premium-title">${scene[1]}</div><div class="pv-sub">${escapeHTML(config.subtitle || "")}</div></div>
    <div class="pv-foot" id="maeng-premium-foot">${scene[2]}</div>
  </div></div>`;
  const tick = () => { const clock = $("maeng-premium-clock"); if (clock) clock.textContent = new Date().toLocaleTimeString("id-ID", { hour12:false }); };
  tick();
  setInterval(tick, 1000);
}
export async function loadPremiumOverlayRoute() {
  const token = new URLSearchParams(location.search).get("premium_overlay");
  if (!token || !/^[0-9a-f-]{36}$/i.test(token)) return showRouteError("Link overlay tidak valid.");
  try {
    const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    const { data, error } = await client.rpc("maeng_get_premium_overlay", { p_token: token });
    if (error) throw error;
    if (!data) throw new Error("Akses Premium tidak aktif atau link sudah tidak berlaku.");
    renderPremiumStage(data);
  } catch (error) {
    showRouteError(error?.message || "Overlay Premium gagal dimuat.");
  }
}
function showRouteError(message) {
  document.body.innerHTML = `<div id="maeng-premium-error"><strong>MAENG PREMIUM OVERLAY</strong><p>${escapeHTML(message)}</p><small>Pastikan langganan Premium masih aktif dan link yang digunakan benar.</small></div>`;
}

export function initPremiumOverlays(client, user, { hasPremium = false, isAdmin = false } = {}) {
  const lock = $("premiumLock"), controls = $("premiumControls");
  if (!lock || !controls) return;
  const accessState = hasPremium ? "premium" : "free";
  if (controls.dataset.initializedUser === user.id && controls.dataset.accessState === accessState) return;
  controls.dataset.initializedUser = user.id;
  controls.dataset.accessState = accessState;
  if (!hasPremium) {
    lock.textContent = "🔒 Lima desain ini khusus member Premium. Pilih paket Premium di bawah untuk membuka editor, menyimpan link, dan mengakses kembali overlay.";
    return;
  }
  lock.classList.add("hidden");
  controls.classList.remove("hidden");
  const cards = [...document.querySelectorAll(".premium-card")];
  let selected = "aurora";
  let logoData = "";
  const preview = $("premiumPreview");
  const sceneDetails = {
    starting: ["A NEW JOURNEY BEGINS", "START<br>SOON", "THE BROADCAST IS ALMOST HERE"],
    live: ["SIGNAL IS LIVE", "WE ARE<br>LIVE", "WELCOME TO THE STREAM"],
    brb: ["TEMPORARY PAUSE", "BE RIGHT<br>BACK", "PLEASE STAY WITH US"],
    ending: ["TRANSMISSION COMPLETE", "STREAM<br>ENDED", "THANK YOU FOR BEING HERE"]
  };
  function updatePreview() {
    const design = DESIGNS[selected];
    const scene = sceneDetails[$("premiumScene").value] || sceneDetails.starting;
    preview.dataset.style = selected;
    preview.style.setProperty("--premium-accent", $("premiumAccent").value);
    $("premiumPreviewBrand").textContent = $("premiumName").value.trim() || "MAENG CREATOR";
    $("premiumPreviewKicker").textContent = scene[0];
    $("premiumPreviewTitle").innerHTML = scene[1];
    $("premiumPreviewSub").textContent = $("premiumSubtitle").value;
    $("premiumPreviewFoot").textContent = scene[2];
    const previewLogo = $("premiumPreviewLogo");
    if (previewLogo) { previewLogo.src = logoData; previewLogo.hidden = !logoData; }
    cards.forEach(card => card.classList.toggle("active", card.dataset.overlay === selected));
  }
  cards.forEach(card => card.addEventListener("click", () => { selected = card.dataset.overlay; updatePreview(); }));
  ["premiumName","premiumAccent","premiumScene","premiumSubtitle"].forEach(id => $(id).addEventListener("input", updatePreview));
  $("premiumLogo").addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) { logoData = ""; return; }
    if (file.size > 1024 * 1024 || !["image/png","image/jpeg","image/webp"].includes(file.type)) {
      $("premiumStatus").textContent = "Logo harus PNG/JPG/WebP maksimal 1 MB.";
      $("premiumStatus").className = "premium-status error";
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { logoData = String(reader.result || ""); updatePreview(); };
    reader.readAsDataURL(file);
  });
  function status(message, type = "") {
    $("premiumStatus").textContent = message;
    $("premiumStatus").className = `premium-status ${type}`;
  }
  async function loadSavedLinks() {
    const host = $("premiumSavedLinks");
    host.textContent = "Memuat daftar link...";
    const { data, error } = await client.from("maeng_overlay_configs")
      .select("public_token,overlay_key,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(30);
    if (error) { host.textContent = "Daftar link belum dapat dimuat. Pastikan SQL Premium sudah dijalankan."; return; }
    host.replaceChildren();
    if (!data?.length) { host.textContent = "Belum ada link tersimpan. Pilih salah satu desain untuk membuat link pertamamu."; return; }
    data.forEach(row => {
      const item = document.createElement("div");
      item.className = "premium-link-row";
      const info = document.createElement("span");
      info.textContent = `${DESIGNS[row.overlay_key]?.name || row.overlay_key} · ${new Date(row.created_at).toLocaleString("id-ID")}`;
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:6px;flex-shrink:0";
      const open = document.createElement("button");
      open.className = "secondary"; open.type = "button"; open.textContent = "Buka";
      const copy = document.createElement("button");
      copy.className = "primary"; copy.type = "button"; copy.textContent = "Salin";
      const url = `${location.origin}${location.pathname}?premium_overlay=${encodeURIComponent(row.public_token)}`;
      open.addEventListener("click", () => window.open(url, "_blank", "noopener"));
      copy.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(url); status("Link overlay berhasil disalin.", "ok"); }
        catch { status("Clipboard tidak tersedia. Buka link lalu salin dari address bar.", "error"); }
      });
      actions.append(open, copy); item.append(info, actions); host.append(item);
    });
  }
  $("savePremiumOverlay").addEventListener("click", async () => {
    const button = $("savePremiumOverlay");
    const config = {
      name: $("premiumName").value.trim() || "MAENG CREATOR",
      accent: $("premiumAccent").value,
      scene: $("premiumScene").value,
      subtitle: $("premiumSubtitle").value.trim(),
      logo: logoData
    };
    button.disabled = true; status("Menyimpan overlay Premium...");
    try {
      const { data, error } = await client.from("maeng_overlay_configs")
        .insert({ user_id: user.id, overlay_key: selected, config })
        .select("public_token,overlay_key,created_at").single();
      if (error) throw error;
      const url = `${location.origin}${location.pathname}?premium_overlay=${encodeURIComponent(data.public_token)}`;
      try { await navigator.clipboard.writeText(url); status("Overlay tersimpan. Link Browser Source berhasil disalin.", "ok"); }
      catch { status(`Overlay tersimpan. Salin link ini: ${url}`, "ok"); }
      await loadSavedLinks();
    } catch (error) {
      status(error?.message || "Gagal menyimpan overlay. Pastikan SQL Premium sudah dijalankan.", "error");
    } finally { button.disabled = false; }
  });
  updatePreview();
  void loadSavedLinks();
  const clock = $("premiumPreviewTime");
  const tick = () => { if (clock) clock.textContent = new Date().toLocaleTimeString("id-ID", { hour12:false }); };
  tick(); setInterval(tick, 1000);
}
