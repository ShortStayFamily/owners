/* Winter works requests (+ smart heating, sale and investment interest: "heating", "sale", "saleOther", "invest", 19 Dec 2026) — owners.shortstay.family/winter/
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
    { k: "clean", h: "Winter cleaning", w: "Done in the quieter months, with minimal disruption to bookings. We'll get a quote for each service you tick and send it to you to approve.", items: [
      ["deep", "Winter deep clean", "A thorough clean of the whole property after the busy season"],
      ["carpet", "Carpet and upholstery clean", "A deep clean of carpets and soft furnishings this winter"],
      ["oven", "Oven clean", "Oven, hob and extractor filters, cleaned ready for the new season"],
      ["power", "Power washing", "Paths, patios, driveways and outside areas"]] },
    { k: "report", h: "Property condition report", w: "A report on your property's condition and presentation, with recommended maintenance, repairs, improvements or upgrades to choose from. We'll get a quote for the report and send it to you to approve.", items: [
      ["report", "Yes, please send me a winter condition report", "We'll prioritise owners ready to take recommendations forward"]] },
    { k: "outdoor", h: "Gardens, windows and landscaping", w: "Tick what you'd like and one of our contractors will visit to see what's needed, then quote for each service. We'll send you the quote to approve, and once you're happy we'll book the work in ahead of the 2027 season and let you know when it's done. Spring dates fill up quickly, so the earlier you let us know, the better.", items: [
      ["garden", "Seasonal garden work", "Cutting back, weeding, clearing leaves and tidying lawns, beds and paths, ready for spring"],
      ["landscape", "Landscaping", "Larger projects, such as new planting, paving or reshaping an area. We'll talk through what you'd like before we ask for a quote"],
      ["windows", "Extra window cleaning", "An extra window clean ahead of the new season, on top of any regular cleans"]] },
    { k: "heating", h: "Smart heating control", w: "Using Seam, compatible smart thermostats connect to our booking system, so the heating is turned down between stays and during empty periods, then warmed up again before guests arrive. Estimated cost £10 + VAT a month.", items: [
      ["heating", "Yes, I'm interested in smart heating control", "Lower energy bills through greater control of heating between stays and during voids"]] },
    { k: "sale", h: "Properties for sale", w: "We currently have two properties in our portfolio for sale, fully licensed and ready to go.", items: [
      ["sale", "Please send me the details", "We'll email you the details of both properties"],
      ["other", "I know someone who might be interested", "Tell us how to reach them in the box below, or pass on our email address"]] },
    { k: "invest", h: "Future investment opportunities", w: "We're looking at future property investment opportunities, which may include an investment syndicate for sophisticated investors.", fine: "This is not an offer or invitation to invest.", items: [
      ["invest", "Keep me informed about future investment opportunities", "We'll be in touch as opportunities develop"]] }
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
    card.appendChild(el("p", { text: "Hi " + M.n + ", tick anything you'd like us to arrange this winter. The works are chargeable, so we'll get a quote for each service you tick and send it to you to approve before anything is booked." }));
    if (M.p.length > 1) {
      card.appendChild(el("h2", { text: "Which properties?" }));
      var pl = el("div", { class: "list" });
      M.p.forEach(function (p) { pl.appendChild(row(S.props[p], function (v) { S.props[p] = v; }, p, "", S.sending)); });
      card.appendChild(pl);
    } else if (M.p.length === 1) {
      card.appendChild(el("div", { class: "note" }, ["For ", el("b", { text: M.p[0] })]));
    }
    /* winter works sections: the one whose button they pressed comes first; sale and investment always stay at the bottom, just above "Anything else?", and the page scrolls to them (Jordan, 19 Dec 2026) */
    var stay = P.s === "sale" || P.s === "invest";
    var first = stay ? SECT.slice() : SECT.filter(function (s) { return s.k === P.s; }).concat(SECT.filter(function (s) { return s.k !== P.s; }));
    first.forEach(function (s) {
      card.appendChild(el("h2", { id: "sec-" + s.k, text: s.h }));
      card.appendChild(el("p", { class: "muted small", text: s.w }));
      var l = el("div", { class: "list" });
      s.items.forEach(function (it) { var id = s.k + ":" + it[0]; l.appendChild(row(S.pick[id], function (v) { S.pick[id] = v; }, it[1], it[2], S.sending)); });
      card.appendChild(l);
      if (s.fine) card.appendChild(el("p", { class: "muted small", text: s.fine }));
    });
    card.appendChild(el("h2", { text: "Anything else?" }));
    var nt = el("textarea", { rows: "3", maxlength: "1000", placeholder: "Dates to avoid, access, someone to pass the sale details to, or anything else you'd like us to know (optional)" }); nt.value = S.note;
    nt.addEventListener("input", function () { S.note = nt.value; });
    card.appendChild(nt);
    card.appendChild(el("p", { class: "muted small", text: "These services are chargeable and not part of your management or cleaning fees. Nothing is booked until you've approved the quote." }));
    if (S.err) card.appendChild(el("p", { class: "err", role: "alert", text: S.err }));
    card.appendChild(el("div", { class: "btns" }, [el("button", { class: "btn primary report", type: "button", disabled: S.sending, text: S.sending ? "Sending…" : "Send my request", on: { click: send } })]));
    card.appendChild(el("p", { class: "muted small" }, ["Questions? Email ", el("a", { href: "mailto:" + MAIL, text: MAIL }), " or call " + PHONE + "."]));
    card.appendChild(legal());
    app.appendChild(card);
    if (stay && !S.scrolled) { S.scrolled = true; var tg = document.getElementById("sec-" + P.s); if (tg && tg.scrollIntoView) tg.scrollIntoView(); }
  }
  function picked(k) { return Object.keys(S.pick).filter(function (id) { return S.pick[id] && id.indexOf(k + ":") === 0; }).map(function (id) { return id.slice(k.length + 1); }); }
  function send() {
    S.err = "";
    var props = M.p.length > 1 ? M.p.filter(function (p) { return S.props[p]; }) : M.p.slice();
    var body = { kind: "winter-works", t: M.t, props: props, clean: picked("clean"), report: picked("report").length > 0, outdoor: picked("outdoor"), heating: picked("heating").length > 0, sale: picked("sale").length > 0, saleOther: picked("sale").indexOf("other") >= 0, invest: picked("invest").length > 0, note: S.note.trim().slice(0, 1000), at: new Date().toISOString() };
    if (M.p.length > 1 && !props.length && (body.clean.length || body.report || body.outdoor.length || body.heating)) { S.err = "Please tick which properties this is for."; render(); return; }
    if (!body.clean.length && !body.report && !body.outdoor.length && !body.heating && !body.sale && !body.invest && !body.note) { S.err = "Please tick at least one thing, or tell us what you'd like in the box."; render(); return; }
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
    if (body.sale) card.appendChild(el("p", { text: "We'll be in touch with the details of the properties for sale." }));
    if (body.invest) card.appendChild(el("p", { text: "We'll keep you informed as future investment opportunities develop." }));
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
