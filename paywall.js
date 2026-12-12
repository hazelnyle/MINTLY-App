// MINTLY trial, plans and payment review. The unlock lives in your Supabase account (subscriptions table),
// so it follows the account to every device. The owner approves a payment claim to unlock the account.
const WA = "923009560955";
const TRIAL_DAYS = 14;
const PLANS = { monthly: { label: "$2 / month", price: 2, name: "monthly" }, yearly: { label: "$20 / year", price: 20, name: "yearly" } };
const METHODS = { skrill: ["Skrill email", atob("SGF6ZWwuTnlsZUBnbWFpbC5jb20=")], easypaisa: ["Easypaisa account (IBAN)", atob("UEsxN1RNRkIwMDAwMDAwMDYxMjg0MDQ5")], remitly: ["Remitly payment link (US, Canada or UK payers)", "https://remit.ly/pay/hazelnylem9427"] };
const $ = id => document.getElementById(id);
let sb = null, current = null, subRow = null, claims = [], plan = "monthly", method = "skrill", note = "";

export function status(user) {
  const created = new Date(user.created_at).getTime() || Date.now();
  const trialLeft = Math.max(0, TRIAL_DAYS - Math.floor((Date.now() - created) / 864e5));
  const until = subRow ? new Date(subRow.active_until).getTime() : 0;
  const subscribed = until > Date.now();
  return { trialLeft, until, subscribed, locked: !subscribed && trialLeft === 0 };
}

async function refresh() {
  try {
    const s = await sb.from("subscriptions").select("plan,active_until").maybeSingle();
    if (!s.error) subRow = s.data || null;
    const c = await sb.from("payment_claims").select("plan,method,reference,status,created_at").order("created_at", { ascending: false }).limit(5);
    if (!c.error) claims = c.data || [];
  } catch (e) { console.error("MINTLY subscription check failed", e); }
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function chips(items, selected, onPick) {
  const box = el("div", "tabs");
  items.forEach(([id, label]) => {
    const b = el("button", id === selected ? "active" : "", label);
    b.type = "button";
    b.onclick = () => onPick(id);
    box.append(b);
  });
  return box;
}

function render() {
  const st = status(current), box = $("paywall");
  box.replaceChildren();
  box.append(el("h1", null, st.locked ? "Your free trial has ended" : st.subscribed ? "You're subscribed" : "Pricing"));
  box.append(el("p", "sub", st.locked
    ? "Choose a plan to keep using MINTLY. Your records stay safe in your account."
    : st.subscribed
      ? "Unlocked until " + new Date(st.until).toLocaleDateString() + ". Thank you!"
      : st.trialLeft + " day" + (st.trialLeft === 1 ? "" : "s") + " left in your free trial. You can subscribe any time."));

  const pending = claims.find(c => c.status === "pending");
  if (pending) box.append(el("div", "notice", "We received your " + pending.plan + " payment (ref " + pending.reference + ") and are checking it. You'll be unlocked once it is approved. Tap Check status to refresh."));
  else if (claims[0] && claims[0].status === "rejected") box.append(el("div", "notice err", "Your last payment could not be matched. Check the reference and send it again, or message us on WhatsApp."));

  box.append(el("label", null, "1. Plan"));
  box.append(chips(Object.entries(PLANS).map(([id, p]) => [id, p.label]), plan, id => { plan = id; render(); }));
  box.append(el("label", null, "2. Pay with"));
  box.append(chips(Object.entries(METHODS).map(([id, m]) => [id, ({ skrill: "Skrill", easypaisa: "Easypaisa", remitly: "Remitly" })[id]]), method, id => { method = id; render(); }));

  const m = METHODS[method], row = el("div", "paybox");
  row.append(el("div", "small", "Send $" + PLANS[plan].price + " (" + plan + ") to " + m[0]));
  const line = el("div", "row");
  line.append(el("b", null, m[1]));
  const copy = el("button", "secondary", "Copy");
  copy.type = "button";
  copy.onclick = () => { try { navigator.clipboard.writeText(m[1]); copy.textContent = "Copied"; } catch (e) { copy.textContent = "Select and copy"; } };
  line.append(copy);
  row.append(line);
  box.append(row);
  if (method === "easypaisa") box.append(el("p", "small", "For Easypaisa, the equivalent in rupees will be deducted. Amount may vary according to the rate and bank charges."));

  if (method === "remitly") box.append(el("p", "small", "Open the link in Remitly and pay in your own currency. Then add the reference Remitly shows after paying."));
  box.append(el("label", null, "3. Payment reference"));
  const input = el("input"); input.id = "payRef"; input.maxLength = 120; input.autocomplete = "off";
  input.placeholder = "Transaction ID, or the name or number you paid from"; input.value = note;
  input.oninput = () => { note = input.value; };
  box.append(input);

  const msg = el("div", "small"); msg.setAttribute("role", "status");
  const paid = el("button", null, "I've paid"); paid.type = "button";
  paid.onclick = async () => {
    const ref = input.value.trim();
    if (ref.length < 3) { msg.textContent = "Add the transaction ID or the name or number you paid from."; return; }
    paid.disabled = true;
    const { error } = await sb.from("payment_claims").insert({ user_id: current.id, plan, method, reference: ref });
    paid.disabled = false;
    if (error) { msg.textContent = "Could not send your payment details: " + error.message; return; }
    note = "";
    await refresh();
    render();
    window.open("https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi, I paid $" + PLANS[plan].price + " (" + plan + ") for MINTLY via " + method + ". Ref: " + ref + ". Account: " + (current.email || "")), "_blank", "noopener");
  };
  const check = el("button", "secondary", "Check status"); check.type = "button";
  check.onclick = async () => { await refresh(); applyGate(current, true); };
  const actions = el("div", "actions"); actions.append(paid, check);
  if (!st.locked) { const back = el("button", "secondary", "Back to MINTLY"); back.type = "button"; back.onclick = () => applyGate(current); actions.append(back); }
  box.append(actions, msg);
}

function showPricing() {
  render();
  $("app").classList.add("hidden");
  $("paywall").classList.remove("hidden");
  scrollTo(0, 0);
}

export async function applyGate(user, keepOpen) {
  current = user;
  if (!keepOpen) await refresh();
  const st = status(user);
  const btn = $("pricingBtn");
  if (btn) btn.textContent = st.subscribed ? "Subscribed" : st.locked ? "Subscribe" : "Pricing · " + st.trialLeft + "d left";
  if (st.locked || keepOpen && !$("paywall").classList.contains("hidden") && !st.subscribed) { showPricing(); return; }
  $("paywall").classList.add("hidden");
  $("app").classList.remove("hidden");
}

export function initPaywall(supabase) {
  sb = supabase;
  const btn = $("pricingBtn");
  if (btn) btn.onclick = async () => { if (current) { await refresh(); showPricing(); } };
}
