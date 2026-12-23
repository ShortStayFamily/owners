/* Open 2027 plan — owners.shortstay.family/open/
   Opened from the buttons in the Family Suite's Open 2027 email to an owner (sent from reservations@shortstay.family).
   The link carries the plan in #m= (base64url JSON):
   {v:1, t: token, h: hook, b: brand (sssa|efhh|stapc), p: property, o: owner first name,
    st: [{w: "11 January 2027", pr: "£12,500", x: "10 nights £15,000" (optional), c: "where it's advertised" (optional), d: "what happens then"}],
    n: note under the plan, ph: phone}
   and optionally &a=agree|suggest|na|call (the email button pressed).
   The owner's answer posts {kind:"owner-approval", t, act, note, at} to the same Zapier workflow as repair approvals
   ("Family Suite — owner approvals"), which saves it for the Family Suite:
     agree   → act "approve"  (the whole plan, including our discretion from May)
     suggest → act "decline"  with the owner's own figures in the note, one per plan date, the same dates as our plan
               ("Suggested prices: 11 January 2027 £9000, min 7 nights; 11 April 2027 £8500, min 4 nights; …")
     na      → act "decline" with the note "Not available for The Open: <reason>[: details]. <note>" — the reason is Own use,
               including family / Sold commercially elsewhere / Other (Jordan, 23 Dec 2026). The Suite reads the note's start.
     call    → act "call" (no longer offered — all contact by email, 15 Dec 2026)
   Nothing is stored on this site. Prices we act on always come from the Suite, never from this page. #demo shows a sample. */
(function () {
  "use strict";
  var BRANDS = {
    sssa: { n: "Short Stay St Andrews", img: "../img/brand-sssa.png" },
    efhh: { n: "East Fife Holiday Homes", img: "../img/brand-efhh.png" },
    stapc: { n: "St Andrews Property Co", img: "../img/brand-stapc.png" }
  };
  var HOOK_OK = /^https:\/\/hooks\.zapier\.com\/hooks\/catch\/\d+\/[A-Za-z0-9]+\/?$/;
  var DEMO = { v: 1, t: "DEMOdemoDEMOdemo0000", h: "", b: "sssa", p: "Flat 2, 9 North Street", o: "Alex", ph: "01334 845 845", demo: true,
    st: [{ w: "11 January 2027", pr: "£9,250", x: "", c: "Our own websites, Open Experiences and Booking.com", d: "Open week offered on our websites, Open Experiences, Airbnb, Booking.com and Vrbo — a 7-night minimum, non-refundable." },
         { w: "11 April 2027", pr: "£8,500", x: "", c: "Our own websites, Open Experiences and Booking.com", d: "We reduce the minimum stay to the right length for demand at that point." },
         { w: "From 11 May 2027", pr: "", x: "", d: "From here it's at our discretion: we have full latitude to reduce the minimum stay, splitting the week into shorter stays, and to price to demand in what is by then a fluid market." }],
    n: "Prices are your rental for the stay — the rate our standard commission is calculated from." };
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
  var P = {};
  function read() {
    location.hash.replace(/^#/, "").split("&").forEach(function (kv) { var i = kv.indexOf("="); if (i > 0) P[kv.slice(0, i)] = kv.slice(i + 1); else if (kv) P[kv] = ""; });
    if ("demo" in P) return DEMO;
    var m = JSON.parse(b64u(P.m || ""));
    if (!m || m.v !== 1 || !/^[A-Za-z0-9_-]{16,64}$/.test(m.t || "") || !Array.isArray(m.st) || !m.st.length) throw new Error("bad");
    return { v: 1, t: m.t, h: HOOK_OK.test(m.h || "") ? m.h : "", b: BRANDS[m.b] ? m.b : "sssa", p: str(m.p, 160), o: str(m.o, 40), ph: str(m.ph, 30) || "01334 845 845",
      st: m.st.slice(0, 5).map(function (s) { return { w: str(s && s.w, 40), pr: str(s && s.pr, 30), x: str(s && s.x, 60), c: str(s && s.c, 200), d: str(s && s.d, 300) }; }), n: str(m.n, 300) };
  }
  var M, S = { act: "", note: "", sug: [], open: false, na: false, why: "", whyO: "", nm: "", sending: false, err: "" };
  var WHY = ["Own use, including family", "Sold commercially elsewhere", "Other"];
  function head(t) { var B = BRANDS[M.b]; return el("div", { class: "top" }, [el("div", {}, [el("div", { class: "eyebrow", text: B.n + " · " + M.p }), el("h1", { text: t })]), el("img", { src: B.img, alt: B.n })]); }
  function num(x, lo, hi) { var v = String(x == null ? "" : x).replace(/[£,\s]/g, ""); if (v === "") return null; if (!/^\d{1,7}(\.\d{1,2})?$/.test(v)) return NaN; v = Math.round(+v); return v < lo || v > hi ? NaN : v; }
  function sugRow(i) { return S.sug[i] = S.sug[i] || { pr: "", min: "" }; }
  /* the owner's own figures: a price and a minimum stay for each of the same dates as our plan (Jordan, 15 Dec 2026) */
  function sugRows() {
    var out = [], bad = -1;
    M.st.forEach(function (s, i) { var r = sugRow(i), pr = num(r.pr, 100, 9999999), mn = num(r.min, 1, 14);
      if (pr !== pr || mn !== mn) { if (bad < 0) bad = i; return; }
      if (pr != null || mn != null) out.push({ w: s.w, pr: pr, min: mn }); });
    return { rows: out, bad: bad };
  }
  function render() {
    app.textContent = "";
    var card = el("div", { class: "card" });
    card.appendChild(head("Your Open week plan"));
    if (M.demo) card.appendChild(el("p", { class: "note", text: "Preview — nothing will be sent." }));
    /* "Hi Craig," on its own line, then the message (Jordan, 23 Dec 2026) */
    if (M.o) card.appendChild(el("p", { class: "hi", text: "Hi " + M.o + "," }));
    card.appendChild(el("p", { text: "As we progress our strategy for the 155th Open (St Andrews, 11–18 July 2027), here is the next stage of the plan for " + M.p + ": the price and minimum stay at each review between now and Open week. Please let us know your answer using one of the options below." }));
    card.appendChild(el("ul", { class: "plan" }, M.st.map(function (s) {
      return el("li", {}, [el("div", { class: "when", text: s.w }), el("div", {}, [s.pr ? el("span", { class: "pr", text: s.pr + " for the week" }) : null, s.x ? el("span", { class: "what", text: s.x }) : null, s.x ? el("br") : null, s.c ? el("span", { class: "ch", text: "Distributed via: " + s.c }) : null, el("span", { class: "what", text: s.d })])]);
    })));
    if (M.n) card.appendChild(el("p", { class: "muted small", text: M.n }));
    /* the owner must answer, and confirms their name when they agree (Jordan, 23 Dec 2026) */
    card.appendChild(el("p", { class: "act", text: "Action needed: please choose one of the options below so we can put your plan in place." }));
    if (!S.na && !S.open) { var nma = el("input", { id: "o-nma", type: "text", maxlength: "80", placeholder: "Your full name", autocomplete: "name" }); nma.value = S.nm; nma.addEventListener("input", function () { S.nm = nma.value; });
      card.appendChild(el("div", { class: "fld nafld" }, [el("label", { class: "small", for: "o-nma", text: "Please confirm your name" }), nma])); }
    if (S.err && !S.na) card.appendChild(el("p", { class: "err", role: "alert", text: S.err }));
    card.appendChild(el("div", { class: "btns" }, [
      el("button", { class: "btn primary report big", type: "button", disabled: S.sending, text: S.sending && S.act === "agree" ? "Sending…" : "Yes — I agree to the full plan", on: { click: function () { send("agree"); } } })
    ]));
    card.appendChild(el("p", { class: "muted small", text: "Agreeing covers every step above until your home is booked for Open week. From May it's at our discretion: we have full latitude to reduce the minimum stay, splitting the week into shorter stays, and to price to demand in what will be a fluid market at that point. We'll let you know as soon as it's booked." }));
    var nt = el("textarea", { id: "o-nt", rows: "2", maxlength: "1000", placeholder: "Anything you'd like us to know (optional)" }); nt.value = S.note;
    nt.addEventListener("input", function () { S.note = nt.value; });
    if (S.open) {
      var rows = M.st.map(function (s, i) { var r = sugRow(i);
        var pi = el("input", { id: "o-pr" + i, type: "text", inputmode: "numeric", maxlength: "10", placeholder: "e.g. 9000", autocomplete: "off", "aria-label": "Price from " + s.w.replace(/^From /, "") });
        var mi = el("input", { id: "o-mn" + i, type: "text", inputmode: "numeric", maxlength: "2", placeholder: i === 0 ? "7" : "", autocomplete: "off", class: "mn", "aria-label": "Minimum stay from " + s.w.replace(/^From /, "") });
        pi.value = r.pr; mi.value = r.min;
        pi.addEventListener("input", function () { r.pr = pi.value; }); mi.addEventListener("input", function () { r.min = mi.value; });
        return el("tr", {}, [el("th", { scope: "row", text: s.w }), el("td", {}, [el("span", { class: "sugrow" }, [el("span", { text: "£" }), pi])]), el("td", {}, [el("span", { class: "sugrow" }, [mi, el("span", { class: "muted small", text: "nights" })])])]);
      });
      card.appendChild(el("div", { class: "fld" }, [
        el("b", { text: "Your own figures" }),
        el("p", { class: "muted small", text: "Give us the price for the week (your rental) and the minimum stay you'd like at each of the same dates as our plan. Leave a line blank to keep ours." }),
        el("table", { class: "sugt" }, [el("thead", {}, [el("tr", {}, [el("th", { text: "From" }), el("th", { text: "Price for the week" }), el("th", { text: "Minimum stay" })])]), el("tbody", {}, rows)]),
        nt,
        el("div", { class: "btns" }, [el("button", { class: "btn primary report", type: "button", disabled: S.sending, text: S.sending && S.act === "suggest" ? "Sending…" : "Send my figures", on: { click: function () { send("suggest"); } } })])
      ]));
    } else if (!S.na) card.appendChild(el("div", { class: "fld" }, [nt]));
    /* no "Call me first": all owner contact about the Open is by email (Jordan, 15 Dec 2026) */
    if (!S.open && !S.na) card.appendChild(el("div", { class: "btns mt" }, [
      el("button", { class: "btn report", type: "button", disabled: S.sending, text: "Suggest my own figures", on: { click: function () { S.open = true; S.na = false; S.err = ""; render(); var g = document.getElementById("o-pr0"); if (g) g.focus(); } } })
    ]));
    /* "My property isn't available for The Open", with why (Jordan, 23 Dec 2026) */
    if (S.na) {
      var sel = el("select", { id: "o-why", "aria-label": "Which fits best" }, [el("option", { value: "", text: "Choose one…" })].concat(WHY.map(function (w) { var o = el("option", { value: w, text: w }); if (S.why === w) o.selected = true; return o; })));
      sel.addEventListener("change", function () { S.why = sel.value; render(); var g = document.getElementById(S.why === "Other" ? "o-whyo" : "o-why"); if (g) g.focus(); });
      var oth = null;
      if (S.why === "Other") { oth = el("input", { id: "o-whyo", type: "text", maxlength: "200", placeholder: "A few words, if you'd like (optional)", autocomplete: "off", "aria-label": "Anything you'd like to add (optional)" }); oth.value = S.whyO; oth.addEventListener("input", function () { S.whyO = oth.value; }); }
      var nmi = el("input", { id: "o-nm", type: "text", maxlength: "80", placeholder: "Your full name", autocomplete: "name" }); nmi.value = S.nm; nmi.addEventListener("input", function () { S.nm = nmi.value; });
      card.appendChild(el("div", { class: "fld nafld" }, [
        el("b", { text: "My property isn't available for The Open" }),
        el("p", { class: "muted small", text: "That's absolutely fine, and thank you for letting us know. So we can update our plans, could you tell us which of these fits best?" }),
        el("label", { class: "small", for: "o-why", text: "Which fits best" }), sel, oth,
        el("label", { class: "small", for: "o-nm", text: "Please confirm your name" }), nmi,
        S.open ? null : nt,
        S.err ? el("p", { class: "err", role: "alert", text: S.err }) : null,
        el("div", { class: "btns" }, [el("button", { class: "btn primary report", type: "button", disabled: S.sending, text: S.sending && S.act === "na" ? "Sending…" : "Send", on: { click: function () { send("na"); } } }),
          el("button", { class: "btn report", type: "button", disabled: S.sending, text: "Cancel", on: { click: function () { S.na = false; S.err = ""; render(); } } })])
      ]));
    } else card.appendChild(el("div", { class: "btns mt" }, [
      el("button", { class: "btn report", type: "button", disabled: S.sending, text: "My property isn't available for The Open", on: { click: function () { S.na = true; S.open = false; S.err = ""; render(); var g = document.getElementById("o-why"); if (g) g.focus(); } } })
    ]));
    card.appendChild(el("p", { class: "muted small", text: "Questions? Just reply to our email." }));
    card.appendChild(el("p", { class: "legal", text: "Short Stay Family, St Andrews Property Co and East Fife Holiday Homes are trading names of Short Stay St Andrews Ltd." }));
    app.appendChild(card);
  }
  function send(act) {
    S.act = act; S.err = "";
    var note = S.note.trim(), v = null;
    if (act === "suggest") {
      v = sugRows();
      if (v.bad >= 0 || !v.rows.length) { S.err = v.bad >= 0 ? "Please check the line for " + M.st[v.bad].w + ": the price in pounds (e.g. 9000) and the minimum stay in nights (1 to 14)." : "Please enter at least one price or minimum stay."; render(); var g = document.getElementById("o-pr" + Math.max(0, v.bad)); if (g) g.focus(); return; }
      note = "Suggested prices: " + v.rows.map(function (r) { return r.w + (r.pr != null ? " £" + r.pr : "") + (r.min != null ? ", min " + r.min + " nights" : ""); }).join("; ") + (note ? ". " + note : "");
    }
    if (act === "agree") {
      if (S.open || S.na) { S.open = false; S.na = false; }
      if (!S.nm.trim()) { S.err = "Please confirm your name."; render(); var na1 = document.getElementById("o-nma"); if (na1) na1.focus(); return; }
      note = "Agreed by " + S.nm.trim().replace(/[.\n]+/g, " ") + "." + (note ? " " + note : "");
    }
    if (act === "na") {
      if (!S.why) { S.err = "Could you pick the option that fits best?"; render(); var w = document.getElementById("o-why"); if (w) w.focus(); return; }
      if (!S.nm.trim()) { S.err = "Please confirm your name."; render(); var nn = document.getElementById("o-nm"); if (nn) nn.focus(); return; }
      note = "Not available for The Open: " + S.why + (S.why === "Other" && S.whyO.trim() ? ": " + S.whyO.trim().replace(/[.\n]+/g, " ") : "") + ". Confirmed by " + S.nm.trim().replace(/[.\n]+/g, " ") + "." + (note ? " " + note : "");
    }
    var body = { kind: "owner-approval", t: M.t, act: act === "agree" ? "approve" : act === "suggest" || act === "na" ? "decline" : "call", note: note.slice(0, 1000), at: new Date().toISOString() };
    if (M.demo || !M.h) { done(v); return; }
    S.sending = true; render();
    var opts = { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify(body) };
    fetch(M.h, opts).then(function (r) { if (!r.ok) throw new Error("http"); })
      .catch(function () { return fetch(M.h, Object.assign({ mode: "no-cors" }, opts)); })
      .then(function () { done(v); })
      .catch(function () { S.sending = false; S.err = "Sorry, that didn't go through. Please try again or reply to our email."; render(); });
  }
  function done(v) {
    app.textContent = "";
    var t = S.act === "agree" ? "Thank you — agreed" : S.act === "suggest" ? "Thank you — figures received" : S.act === "na" ? "Thank you, " + S.nm.trim().split(/\s+/)[0] : "We'll call you";
    var msg = S.act === "agree" ? "We'll put the plan in place for " + M.p + " and let you know as soon as it's booked for Open week."
      : S.act === "suggest" ? "We've got your figures (" + v.rows.map(function (r) { return r.w.replace(/ 20\d\d$/, "") + (r.pr != null ? " £" + r.pr.toLocaleString("en-GB") : "") + (r.min != null ? ", " + r.min + " nights min" : ""); }).join("; ") + "). Our revenue management and reservations team will assess them and be in touch."
      : S.act === "na" ? "We've noted that " + M.p + " won't be available for The Open, and we'll update our plans. If anything changes, just reply to our email and we'll gladly pick it up again."
      : "Our reservations team will call you to talk the plan through before anything changes.";
    app.appendChild(el("div", { class: "card done" }, [head(t), el("p", { text: msg + (M.demo ? " (Preview — nothing was sent.)" : "") }), el("p", { class: "muted small", text: "Questions? Just reply to our email." })]));
    window.scrollTo(0, 0);
  }
  try { M = read(); if (P.a === "suggest") S.open = true; if (P.a === "na") S.na = true; render(); if (P.a === "na") { var y = document.getElementById("o-why"); if (y) y.focus(); } if (P.a === "agree") { var b = app.querySelector(".btns button"); if (b) b.focus(); } else if (P.a === "suggest") { var g = document.getElementById("o-pr0"); if (g) g.focus(); } }
  catch (e) { app.textContent = ""; app.appendChild(el("div", { class: "card" }, [el("h1", { text: "This link isn't complete" }), el("p", { text: "Please use the buttons in our email, or simply reply to it." })])); }
})();
