/* Winter works requests (+ smart heating interest, "heating", 19 Dec 2026) — owners.shortstay.family/winter/
   Opened from the Request a quote buttons in the quarterly Owner Update (Brevo). Each owner's link carries a summary in #m=
   (base64url JSON): {v:1, t: token, h: hook, b: "sssa"|"efhh", n: first name, p: [property names], x: expiry YYYY-MM-DD}
   and optionally &s=clean|report|outdoor (the section whose button they pressed, opened first). Nothing is sent until
   they press Send here, so email link scanners can't request anything. The press posts
   {kind:"winter-works", t, props, clean, report, outdoor, note, at} to the Zapier workflow
   "Family Suite — winter works requests", which emails clients@ and saves it for the Family Suite.
   Nothing is stored on this site. #demo shows a sample. */
(function () {
  "use strict";
  var HOOK_OK = /^https:\/\/hooks\.zapier\.com\/hooks\/catch\/\d+\/[A-Za-z0-9]+\/?$/;
  var PHONE = "01334 845 845", MAIL = "clients@shortstay.family";
  var DEMO = { v: 1, t: "DEMOdemoDEMOdemo0000", h: "", b: "sssa", n: "Fiona", p: ["3 Rose Wynd", "Harbour View, Cellardyke"], demo: true };
  var SECT = [
    { k: "clean", h: "Winter deep clean and maintenance", w: "Done in the quieter months, with minimal disruption to bookings.", items: [
      ["deep", "Winter deep clean", "A thorough clean after the busy season"],
      ["power", "Power washing", "Paths, patios, driveways and outside areas"],
      ["carpet", "Carpet and upholstery cleaning", "A one-off clean this winter"],
      ["repairs", "Remedial repairs and preventative maintenance", "Small repairs and checks before the season starts"],
      ["regular", "Regular or quarterly carpet and upholstery cleaning", "Booked in through the year"]] },
    { k: "report", h: "Property condition report", w: "A report on your property's condition and presentation, with recommended maintenance, improvements or upgrades to choose from.", items: [
      ["report", "Yes, please send me a winter condition report", "We'll prioritise owners ready to take recommendations forward"]] },
    { k: "outdoor", h: "Gardens, windows and landscaping", w: "Get in touch early so we can schedule the work ahead of the 2027 season.", items: [
      ["garden", "Seasonal garden work", ""],
      ["landscape", "Landscaping", ""],
      ["windows", "Extra window cleaning", ""]] },
    { k: "heating", h: "Smart heating control", w: "Using Seam, compatible smart thermostats connect to our booking system, so the heating is turned down between stays and during empty periods, then warmed up again before guests arrive. Estimated cost £10 + VAT a month.", items: [
      ["heating", "Yes, I'm interested in smart heating control", "Lower energy bills through greater control of heating between stays and during voids"]] }
  ];
  var app = document.getElementById("app");
  function el(tag, a, kids) {
    var n = document.createElement(tag); a = a || {};
    Object.keys(a).forEach(function (k) {
      if (k === "text") n.textContent = a[k];
      else if (k === "on") Object.keys(a.on).forEach(function (ev) { n.addEventListener(ev, a.on[ev]); });
      else if (a[k] === true) n.setAttribute(k, "");
      else if (a[k] !== false && a[k] != null) n.setAttribute(k, a[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function str(v, max) { return String(v == null ? "" : v).slice(0, max || 200); }
  function b64u(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(out);
  }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  var P = {};
  function read() {
    location.hash.replace(/^#/, "").split("&").forEach(function (kv) { var i = kv.indexOf("="); if (i > 0) P[kv.slice(0, i)] = kv.slice(i + 1); else if (kv) P[kv] = ""; });
    if ("demo" in P) return DEMO;
    var m = JSON.parse(b64u(P.m || ""));
    if (!m || m.v !== 1 || !/^[A-Za-z0-9_-]{16,64}$/.test(m.t || "")) throw new Error("bad");
    var props = (Array.isArray(m.p) ? m.p : [m.p]).map(function (x) { return str(x, 120).trim(); }).filter(Boolean).slice(0, 40);
    return { v: 1, t: m.t, h: HOOK_OK.test(m.h || "") ? m.h : "", b: m.b === "efhh" ? "efhh" : "sssa", n: str(m.n, 40) || "there", p: props,
      x: /^\d{4}-\d{2}-\d{2}$/.test(m.x || "") ? m.x : "" };
  }
  var M, S = { props: {}, pick: {}, note: "", sending: false, err: "" };
  function brandImg() { return M.b === "efhh" ? ["../img/brand-efhh.png", "East Fife Holiday Homes"] : ["../img/brand-sssa.png", "Short Stay St Andrews"]; }
  function head(t) { var b = brandImg(); return el("div", { class: "top" }, [el("div", {}, [el("div", { class: "eyebrow", text: "Owner Update · Winter works" }), el("h1", { text: t })]), el("img", { src: b[0], alt: b[1] })]); }
  function legal() { return el("p", { class: "legal", text: "Short Stay Family, Short Stay St Andrews and East Fife Holiday Homes are trading names of Short Stay St Andrews Ltd." }); }
  function row(checked, onchange, title, why, disabled) {
    var cb = el("input", { type: "checkbox", disabled: disabled }); cb.checked = !!checked;
    cb.addEventListener("change", function () { onchange(cb.checked); });
    return el("label", { class: "row" }, [cb, el("span", { class: "txt" }, [el("b", { text: title }), why ? el("span", { class: "why", text: why }) : null])]);
  }
  function render() {
    app.textContent = "";
    var card = el("div", { class: "card" });
    card.appendChild(head("Winter works"));
    if (M.demo) card.appendChild(el("p", { class: "note", text: "Preview — nothing will be sent." }));
    card.appendChild(el("p", { text: "Hi " + M.n + ", tick anything you'd like us to arrange this winter. The works are chargeable: one of our contractors will quote first, and we'll send you the quote to approve." }));
    if (M.p.length > 1) {
      card.appendChild(el("h2", { text: "Which properties?" }));
      var pl = el("div", { class: "list" });
      M.p.forEach(function (p) { pl.appendChild(row(S.props[p], function (v) { S.props[p] = v; }, p, "", S.sending)); });
      card.appendChild(pl);
    } else if (M.p.length === 1) {
      card.appendChild(el("div", { class: "note" }, ["For ", el("b", { text: M.p[0] })]));
    }
    var first = SECT.filter(function (s) { return s.k === P.s; }).concat(SECT.filter(function (s) { return s.k !== P.s; }));
    first.forEach(function (s) {
      card.appendChild(el("h2", { text: s.h }));
      card.appendChild(el("p", { class: "muted small", text: s.w }));
      var l = el("div", { class: "list" });
      s.items.forEach(function (it) { var id = s.k + ":" + it[0]; l.appendChild(row(S.pick[id], function (v) { S.pick[id] = v; }, it[1], it[2], S.sending)); });
      card.appendChild(l);
    });
    card.appendChild(el("h2", { text: "Anything else?" }));
    var nt = el("textarea", { rows: "3", maxlength: "1000", placeholder: "Dates to avoid, access, or anything you'd like us to know (optional)" }); nt.value = S.note;
    nt.addEventListener("input", function () { S.note = nt.value; });
    card.appendChild(nt);
    card.appendChild(el("p", { class: "muted small", text: "These services are chargeable and not part of your management or cleaning fees. Nothing is booked until you've approved the quote." }));
    if (S.err) card.appendChild(el("p", { class: "err", role: "alert", text: S.err }));
    card.appendChild(el("div", { class: "btns" }, [el("button", { class: "btn primary report", type: "button", disabled: S.sending, text: S.sending ? "Sending…" : "Request my quotes", on: { click: send } })]));
    card.appendChild(el("p", { class: "muted small" }, ["Questions? Email ", el("a", { href: "mailto:" + MAIL, text: MAIL }), " or call " + PHONE + "."]));
    card.appendChild(legal());
    app.appendChild(card);
  }
  function picked(k) { return Object.keys(S.pick).filter(function (id) { return S.pick[id] && id.indexOf(k + ":") === 0; }).map(function (id) { return id.slice(k.length + 1); }); }
  function send() {
    S.err = "";
    var props = M.p.length > 1 ? M.p.filter(function (p) { return S.props[p]; }) : M.p.slice();
    var body = { kind: "winter-works", t: M.t, props: props, clean: picked("clean"), report: picked("report").length > 0, outdoor: picked("outdoor"), heating: picked("heating").length > 0, note: S.note.trim().slice(0, 1000), at: new Date().toISOString() };
    if (M.p.length > 1 && !props.length) { S.err = "Please tick which properties this is for."; render(); return; }
    if (!body.clean.length && !body.report && !body.outdoor.length && !body.heating && !body.note) { S.err = "Please tick at least one thing, or tell us what you'd like in the box."; render(); return; }
    if (M.demo || !M.h) { done(body); return; }
    S.sending = true; render();
    var opts = { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify(body) };
    fetch(M.h, opts).then(function (r) { if (!r.ok) throw new Error("http"); })
      .catch(function () { return fetch(M.h, Object.assign({ mode: "no-cors" }, opts)); })
      .then(function () { done(body); })
      .catch(function () { S.sending = false; S.err = "Sorry, that didn't go through. Please try again, email " + MAIL + " or call " + PHONE + "."; render(); });
  }
  function done(body) {
    app.textContent = "";
    var card = el("div", { class: "card" });
    card.appendChild(head("Thank you"));
    if (M.demo) card.appendChild(el("p", { class: "note", text: "Preview — nothing was sent." }));
    card.appendChild(el("div", { class: "tick" }, [el("span", { text: "✓" })]));
    card.appendChild(el("p", {}, [el("b", { text: "Thanks, " + M.n + " — we've got your request." })]));
    var works = body.clean.length || body.report || body.outdoor.length;
    if (works) card.appendChild(el("p", { text: "One of our contractors will quote for what you've asked for, and we'll send you the quote to approve. Nothing is booked until you've approved it." }));
    if (body.heating) card.appendChild(el("p", { text: "We've noted your interest in smart heating control and will be in touch with the details." }));
    card.appendChild(el("p", { class: "muted small", text: "Want to change something? Just open the link in our email again and send it again — we'll use your latest answers." }));
    card.appendChild(legal());
    app.appendChild(card);
  }
  try { M = read(); } catch (e) { M = null; }
  if (!M) {
    app.textContent = "";
    app.appendChild(el("div", { class: "card" }, [el("h1", { text: "This link isn't complete" }), el("p", {}, ["Please use the button in our email again, email ", el("a", { href: "mailto:" + MAIL, text: MAIL }), " or call us on " + PHONE + "."]), legal()]));
    return;
  }
  if (M.x && M.x < today()) {
    app.textContent = "";
    app.appendChild(el("div", { class: "card" }, [head("This link has expired"), el("p", {}, ["Please email ", el("a", { href: "mailto:" + MAIL, text: MAIL }), " or call " + PHONE + " and we'll arrange it for you."]), legal()]));
    return;
  }
  M.p.forEach(function (p) { S.props[p] = true; });
  render();
})();
