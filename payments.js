import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const PLANS = {
  premium_1_month: { name: 'Premium 1 Bulan', amount: 20000 },
  premium_3_months: { name: 'Premium 3 Bulan', amount: 50000 },
  premium_lifetime: { name: 'Premium Lifetime', amount: 200000 }
};
const BANK = { name: 'BCA', account: '4310813562', holder: 'HERMAWAN' };
const rupiah = n => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n || 0));
const el = (tag, props = {}, text = '') => { const node = document.createElement(tag); Object.assign(node, props); if (text) node.textContent = text; return node; };

export function initPayments(client, user) {
  if (!client || !user || document.body.classList.contains('overlay')) return;
  const notice = document.getElementById('paymentNotice');
  if (!notice || document.getElementById('maeng-payment-box')) return;

  const style = el('style');
  style.textContent = `#maeng-payment-box{margin-top:14px;padding:16px;border:1px solid #39465a;border-radius:14px;background:#0b111b;color:#f6f7fb}#maeng-payment-box input,#maeng-payment-box select{width:100%;padding:11px;border-radius:9px;border:1px solid #394456;background:#101824;color:white;margin:6px 0 12px}#maeng-payment-box label{display:block;font-size:12px;color:#c8cfda;font-weight:700}#maeng-payment-box button{margin:5px 5px 5px 0;background:#ff3030;color:white}#maeng-payment-box .muted{color:#9aa4b5;font-size:12px;line-height:1.5}#maeng-payment-box .bank{padding:12px;background:#151e2b;border-radius:10px;margin:10px 0}#maeng-payment-box .payment-row{border-top:1px solid #30394a;padding:10px 0;font-size:12px}#maeng-payment-box .admin-action{background:#253044}#maeng-payment-box .ok{color:#9ee6b8}#maeng-payment-box .err{color:#ff9b9b}`;
  document.head.append(style);

  const box = el('section', { id: 'maeng-payment-box' });
  box.append(el('h3', {}, 'Pembayaran transfer BCA'));
  box.append(el('p', { className: 'muted' }, 'Pilih paket untuk membuat tagihan. Premium aktif setelah admin memeriksa mutasi rekening dan menyetujui bukti transfer.'));
  const status = el('p', { className: 'muted', ariaLive: 'polite' }, 'Pembayaran manual tersedia untuk ketiga paket.');
  const history = el('div');
  box.append(status, history);
  notice.insertAdjacentElement('afterend', box);

  document.querySelectorAll('.upgrade').forEach(button => {
    button.addEventListener('click', async () => {
      const code = button.dataset.planCode;
      const plan = PLANS[code];
      if (!plan) { status.textContent = 'Kode paket tidak dikenali.'; return; }
      button.disabled = true;
      status.textContent = 'Membuat tagihan...';
      try {
        const { data, error } = await client.from('transactions').insert({
          user_id: user.id, plan_code: code, amount: plan.amount, status: 'pending'
        }).select('id,amount,plan_code,status,created_at').single();
        if (error) throw error;
        renderCheckout(data);
        status.textContent = 'Tagihan berhasil dibuat. Lanjutkan transfer sesuai nominal.';
      } catch (error) {
        status.textContent = `Gagal membuat tagihan: ${error.message}. Pastikan SQL MAENG sudah dijalankan.`;
        status.className = 'err';
      } finally { button.disabled = false; }
    });
  });

  function renderCheckout(tx) {
    const plan = PLANS[tx.plan_code];
    const checkout = el('div');
    checkout.append(el('h4', {}, `Tagihan ${plan.name} — ${rupiah(tx.amount)}`));
    const bank = el('div', { className: 'bank' });
    bank.append(el('strong', {}, `Bank ${BANK.name}`));
    bank.append(el('p', {}, BANK.account));
    bank.append(el('p', {}, `a.n. ${BANK.holder}`));
    bank.append(el('p', { className: 'muted' }, 'Transfer tepat sesuai nominal tagihan. Pastikan nomor rekening dan nama pemilik sudah diisi pemilik MAENG sebelum website dipublikasikan.'));
    const form = el('form');
    const nameLabel = el('label', {}, 'Nama pengirim');
    const name = el('input', { required: true, maxLength: 100, placeholder: 'Nama sesuai rekening pengirim' });
    const refLabel = el('label', {}, 'Catatan / berita transfer (opsional)');
    const ref = el('input', { maxLength: 100, placeholder: 'Contoh: MAENG-1234' });
    const fileLabel = el('label', {}, 'Bukti transfer (JPG, PNG, atau PDF; maksimal 5 MB)');
    const file = el('input', { type: 'file', required: true, accept: 'image/jpeg,image/png,application/pdf' });
    const submit = el('button', { type: 'submit' }, 'Kirim bukti transfer');
    form.append(nameLabel, name, refLabel, ref, fileLabel, file, submit);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const f = file.files?.[0];
      if (!f || f.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','application/pdf'].includes(f.type)) {
        status.textContent = 'Pilih bukti JPG, PNG, atau PDF maksimal 5 MB.'; status.className = 'err'; return;
      }
      submit.disabled = true; status.textContent = 'Mengunggah bukti transfer...';
      try {
        const ext = f.type === 'application/pdf' ? 'pdf' : f.type === 'image/png' ? 'png' : 'jpg';
        const path = `${user.id}/${tx.id}.${ext}`;
        const { error: uploadError } = await client.storage.from('payment-proofs').upload(path, f, { upsert: true, contentType: f.type });
        if (uploadError) throw uploadError;
        const { error: updateError } = await client.from('transactions').update({ payer_name: name.value.trim(), transfer_note: ref.value.trim() || null, proof_path: path }).eq('id', tx.id).eq('user_id', user.id).eq('status', 'pending');
        if (updateError) throw updateError;
        status.textContent = 'Bukti berhasil dikirim. Status menunggu verifikasi admin.'; status.className = 'ok';
        checkout.replaceChildren(el('p', { className: 'ok' }, 'Bukti transfer sudah diterima. Jangan melakukan pembayaran kedua untuk tagihan ini.'));
        await loadOwnHistory();
      } catch (error) { status.textContent = `Upload gagal: ${error.message}`; status.className = 'err'; submit.disabled = false; }
    });
    checkout.append(bank, form); history.prepend(checkout);
  }

  async function loadOwnHistory() {
    const { data, error } = await client.from('transactions').select('id,plan_code,amount,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10);
    if (error) { status.textContent = `Riwayat belum dapat dimuat: ${error.message}`; return; }
    const wrap = el('div'); wrap.append(el('h4', {}, 'Riwayat pembayaran'));
    for (const tx of data || []) {
      const row = el('div', { className: 'payment-row' }, `${PLANS[tx.plan_code]?.name || tx.plan_code} • ${rupiah(tx.amount)} • ${tx.status.toUpperCase()} • ${new Date(tx.created_at).toLocaleString('id-ID')}`);
      wrap.append(row);
    }
    const old = box.querySelector('[data-own-history]'); if (old) old.remove();
    wrap.dataset.ownHistory = 'true'; box.append(wrap);
  }
  void loadOwnHistory();

  if (user.app_metadata?.role === 'admin') initAdminReview(client, box, status);
}

function initAdminReview(client, parent, status) {
  const section = el('section'); section.style.cssText = 'margin-top:18px;border-top:1px solid #30394a;padding-top:12px';
  section.append(el('h3', {}, 'Verifikasi transfer masuk'));
  const list = el('div'); section.append(list); parent.append(section);
  async function refresh() {
    list.replaceChildren(el('p', { className: 'muted' }, 'Memuat pembayaran menunggu verifikasi...'));
    const { data, error } = await client.from('transactions').select('id,user_id,plan_code,amount,status,created_at,payer_name,transfer_note,proof_path').eq('status','pending').order('created_at',{ascending:true});
    list.replaceChildren();
    if (error) { list.append(el('p',{className:'err'},`Tidak dapat membaca antrean: ${error.message}`)); return; }
    if (!data?.length) { list.append(el('p',{className:'muted'},'Tidak ada pembayaran yang menunggu verifikasi.')); return; }
    for (const tx of data) {
      const row = el('div',{className:'payment-row'});
      row.append(el('strong',{},`${PLANS[tx.plan_code]?.name || tx.plan_code} — ${rupiah(tx.amount)}`));
      row.append(el('p',{className:'muted'},`User: ${tx.user_id} | Pengirim: ${tx.payer_name || '-'} | ${new Date(tx.created_at).toLocaleString('id-ID')} | Catatan: ${tx.transfer_note || '-'}`));
      if (tx.proof_path) {
        const { data: signed, error: signError } = await client.storage.from('payment-proofs').createSignedUrl(tx.proof_path, 120);
        if (!signError && signed?.signedUrl) { const a=el('a',{href:signed.signedUrl,target:'_blank',rel:'noopener noreferrer'},'Lihat bukti transfer'); a.style.color='#9fc5ff'; row.append(a); }
      } else row.append(el('p',{className:'muted'},'Bukti transfer belum diunggah.'));
      const approve = el('button',{className:'admin-action'},'Setujui setelah cek mutasi');
      const reject = el('button',{className:'admin-action'},'Tolak');
      approve.addEventListener('click',()=>review(tx.id,'approve',approve));
      reject.addEventListener('click',()=>review(tx.id,'reject',reject));
      row.append(approve,reject); list.append(row);
    }
  }
  async function review(id, action, button) {
    if (!confirm(action === 'approve' ? 'Pastikan dana sudah terlihat di mutasi BCA. Setujui pembayaran ini?' : 'Tolak pembayaran ini?')) return;
    button.disabled = true;
    const { error } = await client.rpc('maeng_review_payment', { p_transaction_id: id, p_action: action });
    if (error) { status.textContent = `Gagal memproses: ${error.message}`; status.className='err'; button.disabled=false; return; }
    status.textContent = action === 'approve' ? 'Pembayaran disetujui dan akses Premium diperbarui.' : 'Pembayaran ditolak.'; status.className='ok';
    await refresh();
  }
  const refreshButton = el('button',{className:'admin-action'},'Muat ulang antrean');
  refreshButton.addEventListener('click',refresh); section.insertBefore(refreshButton,list); void refresh();
}
