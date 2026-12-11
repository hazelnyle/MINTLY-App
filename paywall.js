// MINTLY trial and pricing. Checked in the browser, so it is a gentle gate, not bank-grade security.
const WA = "923009560955";
const TRIAL_DAYS = 14, MIN_USD = 2, UNLOCK_DAYS = 31;
const HASHES = ["431e79ee834623089762aac77974e52355ac3d91c65d85dd69e24a30ded0a080", "53b962f71c6f254070b64d6daf85c63560a1f4d635c8ef8be2409c810df97803", "26e19a32565811c42b016371fcbce406a0e853f33c56b04c175c996164cd6977", "f4c7f1078be785dfcfcadde662ba74f3b2ebf8803d9062e07c1e311151a34f7a", "013997cfed8b49b76865dbc4aa1785c938974714d6d37fb81b5bb00a10fbf0ab", "1881686c4cb46fa1b38b469d9f0e813af5d3f350ddbb97842d394d76885d9772", "f79db72cdb92622b0bd0577a78fdd5f1fb76a866bd5d18989afc0cb7a52e17b9", "d72646539fd7c8fcb996aff52b255ea86d9ba686a3cff3303632e5e1d7bb1bbd", "be2c6988db95f4e16a241845c364ab369521538995a60e8dfbe85ad876367382", "5c05283a7f308042c27d48f8f4d6f0e6ad578d629da64955ca8d2c094585dd5d", "2646a742653ff83c2b8ae9a611f91b340977cd7152821b915be82dadae7f8a70", "ddfbe6dd3c223d63d8453a6b5bee41a65c41e1763498d0838cb8f452d9e656a7", "5eb4c3eb70c6e4952145fda4095053312eeb3004ad4bbd7ae961bf82f2891c24", "108d528fa0f47f3a257f39ab72c6f25193210e7613a2f9c42340bad42a524a48", "f9782c30aa7f69fc5f4b80a6ed35c33b8f5d33929e3ad457992dea3a7801f919", "4b5f3ae6db08948d7ca22cf8f4337fb9b383efb65a6b69c256b0f77d0d0de9f3", "de8b1f73d310b9e9345fd1a913b5b9e49c27bef65a9a652f61b55b90d937540d", "9072cac16c1c83eaa679716958d5295b84a4135550388ae5f4b0386410bc043a", "94dd925c7152bd0d14e084a68095c2daf32a07eea524944f3f54e603d0a4b23c", "a1834c4322a48726a97bb9aa9818ddfe0ec9c84c4d6ae5e130df62fcb5641a22", "cd6127d35659bc499e778a09458faab224b9caa83b5bc1be683fb9b1ff65c534", "1bd3b58c223c01bb657529ef6a39f9c0e959c4220f36f71d2d4f3eef0f6ee2b8", "e52905a699f32c97fd2e01613f14a7f49db3c8204b41e7962d9296727198bdb4", "86bf46b0f9956216d141653c517ec83082b7636d6d2fe40fcb6048f9e8096d6a", "d63121062ce806dca014653073f2f60a4d926ecaef041ba65bfc4032f6edcd34", "33f38014f216acb911635d7a6b76b15033bd015234aca226e81a349957f5a4fc", "e331ebefc24c51f1aa4801c32bb755997caefcd6fb0b5da3309ca11a52f472ad", "43599031c19c7fa0c43b8d7d634beb9c680de57058771e205ca7c0a5b001204a", "1e3b5952777ba4e9188eaaccfcc2565c28cb5dd7b873f7ad89e76ba4f22c4682", "a99113008f0924cdb94c867dc6920fafae6abeeb272d116fda711b6137028b57"];
const PAY = [["Skrill email", atob("SGF6ZWwuTnlsZUBnbWFpbC5jb20=")], ["Easypaisa account (IBAN)", atob("UEsxN1RNRkIwMDAwMDAwMDYxMjg0MDQ5")]];
const $ = id => document.getElementById(id);
let sb = null, current = null;

const storeKey = u => "mintly-unlock-" + u.id;

export function status(user) {
  const created = new Date(user.created_at).getTime() || Date.now();
  const trialLeft = Math.max(0, TRIAL_DAYS - Math.floor((Date.now() - created) / 864e5));
  let until = Number(user.user_metadata?.mintly_until || 0);
  try { until = Math.max(until, Number(localStorage.getItem(storeKey(user)) || 0)); } catch (e) {}
  const subscribed = until > Date.now();
  return { trialLeft, until, subscribed, locked: !subscribed && trialLeft === 0 };
}

async function sha(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, "0")).join("");
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function render() {
  const st = status(current), box = $("paywall");
  box.replaceChildren();
  box.append(el("h1", null, st.locked ? "Your free trial has ended" : st.subscribed ? "You're subscribed" : "Pricing"));
  box.append(el("p", "sub", st.locked
    ? "Unlock MINTLY to keep using it. Your records stay safe in your account."
    : st.subscribed
      ? "Unlocked until " + new Date(st.until).toLocaleDateString() + ". Thank you!"
      : st.trialLeft + " day" + (st.trialLeft === 1 ? "" : "s") + " left in your free trial. You can unlock any time."));
  box.append(el("div", "notice", "Pay $" + MIN_USD + " or more (minimum $" + MIN_USD + ") to unlock MINTLY for " + UNLOCK_DAYS + " days. Pay with Skrill or Easypaisa, send proof on WhatsApp, and you will get a code."));
  PAY.forEach(p => {
    const row = el("div", "paybox");
    row.append(el("div", "small", p[0]));
    const line = el("div", "row");
    line.append(el("b", null, p[1]));
    const copy = el("button", "secondary", "Copy");
    copy.type = "button";
    copy.onclick = () => { try { navigator.clipboard.writeText(p[1]); copy.textContent = "Copied"; } catch (e) { copy.textContent = "Select and copy"; } };
    line.append(copy);
    row.append(line);
    box.append(row);
  });
  box.append(el("p", "small", "For Easypaisa, the equivalent in rupees will be deducted. Amount may vary according to the rate and bank charges."));
  const wa = el("button", null, "Paid? Send proof on WhatsApp");
  wa.type = "button";
  wa.onclick = () => window.open("https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi, I have paid $" + MIN_USD + " to unlock MINTLY. Account: " + (current.email || "")), "_blank", "noopener");
  const waRow = el("div", "actions"); waRow.append(wa); box.append(waRow);
  box.append(el("label", null, "Have a code?"));
  const input = el("input"); input.id = "unlockCode"; input.placeholder = "MT-XXXX-XXXX"; input.autocomplete = "off";
  box.append(input);
  const go = el("button", null, "Unlock"); go.type = "button";
  const msg = el("div", "small"); msg.setAttribute("role", "status");
  go.onclick = async () => {
    const code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length < 6) { msg.textContent = "Enter the code you were sent."; return; }
    let h;
    try { h = await sha(code); } catch (e) { msg.textContent = "This browser cannot check codes on this page."; return; }
    if (!HASHES.includes(h)) { msg.textContent = "That code did not match. Check it and try again."; return; }
    const until = Date.now() + UNLOCK_DAYS * 864e5;
    try { localStorage.setItem(storeKey(current), String(until)); } catch (e) {}
    try { await sb.auth.updateUser({ data: { mintly_until: until } }); } catch (e) {}
    current = Object.assign({}, current, { user_metadata: Object.assign({}, current.user_metadata, { mintly_until: until }) });
    applyGate(current);
  };
  const a2 = el("div", "actions"); a2.append(go);
  if (!st.locked) { const back = el("button", "secondary", "Back to MINTLY"); back.type = "button"; back.onclick = () => applyGate(current); a2.append(back); }
  box.append(a2, msg);
}

function showPricing() {
  render();
  $("app").classList.add("hidden");
  $("paywall").classList.remove("hidden");
  scrollTo(0, 0);
}

export function applyGate(user) {
  current = user;
  const st = status(user);
  const btn = $("pricingBtn");
  if (btn) btn.textContent = st.subscribed ? "Subscribed" : st.locked ? "Unlock" : "Pricing · " + st.trialLeft + "d left";
  if (st.locked) { showPricing(); return; }
  $("paywall").classList.add("hidden");
  $("app").classList.remove("hidden");
}

export function initPaywall(supabase) {
  sb = supabase;
  const btn = $("pricingBtn");
  if (btn) btn.onclick = () => { if (current) showPricing(); };
}
