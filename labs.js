/* Interactive explainers and games for the Code Notebook.
   LABS.trick(l), LABS.docs(l) -> HTML strings
   LABS.mountViz(el, l, ctx), LABS.mountGames(el, l, ctx), LABS.cleanup()
   ctx = { sql: Promise<SQL lib|null>, store, save } */
(function (root) {
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TIMERS = new Set(), OBS = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { TIMERS.delete(t); fn(); }, RM() ? 0 : ms); TIMERS.add(t); return t; };
  function cleanup() { TIMERS.forEach(t => { clearTimeout(t); clearInterval(t); }); TIMERS.clear(); OBS.forEach(o => o.disconnect()); OBS.clear(); }

  /* ---------- shared step player ---------- */
  const ctrlHtml = () => `<div class="lab-ctrl"><button data-s="play" class="primary">▶ Play</button><button data-s="back" aria-label="Previous step">←</button><button data-s="next" aria-label="Next step">→</button><button data-s="reset" aria-label="Start again">↺</button><span class="lab-count" aria-live="polite"></span></div>`;
  function stepper(ctrl, n, render, speed) {
    let i = -1, timer = null;
    const pb = ctrl.querySelector("[data-s=play]"), bk = ctrl.querySelector("[data-s=back]"), nx = ctrl.querySelector("[data-s=next]"), ct = ctrl.querySelector(".lab-count");
    const upd = () => { pb.textContent = timer ? "⏸ Pause" : i >= n - 1 ? "↺ Play again" : i < 0 ? "▶ Play" : "▶ Continue"; bk.disabled = i < 0; nx.disabled = i >= n - 1; ct.textContent = i < 0 ? `${n} steps` : `Step ${i + 1} of ${n}`; };
    const stop = () => { if (timer) { clearInterval(timer); TIMERS.delete(timer); timer = null; } upd(); };
    const go = k => { i = Math.max(-1, Math.min(n - 1, k)); render(i); upd(); };
    const api = {
      play() { if (timer) return stop(); if (i >= n - 1) go(-1); go(i + 1); timer = setInterval(() => { if (i >= n - 1) return stop(); go(i + 1); }, RM() ? 500 : speed); TIMERS.add(timer); upd(); },
      back() { stop(); go(i - 1); }, next() { stop(); go(i + 1); }, reset() { stop(); go(-1); }, stop,
      get i() { return i; },
    };
    upd(); render(-1);
    return api;
  }
  function wire(el, get) { el.addEventListener("click", e => { const b = e.target.closest("[data-s]"); if (b && get()) get()[b.dataset.s](); }); }

  /* ---------- school data (same as the SQL engine) ---------- */
  const KIDS = [
    { roll: 1, name: "Ravi", cls: 6, city: "Chennai", marks: 88 }, { roll: 2, name: "Asha", cls: 6, city: "Nellore", marks: 95 },
    { roll: 3, name: "Kiran", cls: 7, city: "Chennai", marks: 72 }, { roll: 4, name: "Meena", cls: 7, city: "Madurai", marks: 60 },
    { roll: 5, name: "Arjun", cls: 6, city: "Chennai", marks: 45 }, { roll: 6, name: "Divya", cls: null, city: "Nellore", marks: 81 },
  ];
  const DOORS = [{ no: 6, teacher: "Mrs. Rao" }, { no: 7, teacher: "Mr. Khan" }, { no: 8, teacher: "Ms. Iyer" }];
  const HUE = ["#ffd84a", "#8fd3ff", "#ffb3c7", "#b9f0b0", "#d6c2ff", "#ffcf9e", "#9ee6dc", "#f7a6a6"];
  const avatar = (name, k) => `<span class="av" style="background:${HUE[k % HUE.length]}">${esc(name[0])}</span>`;
  function tableHtml(cols, rows, cls) {
    return `<table class="lab-t"><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r, k) => `<tr class="${cls ? cls(r, k) : ""}">${r.map(v => v === null || v === undefined ? `<td class="null">NULL</td>` : `<td class="${typeof v === "number" ? "n" : ""}">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }

  /* =====================================================================
     JoinLab: kids with tickets walk to classroom doors
     ===================================================================== */
  const JOIN = {
    INNER: { rhyme: "Only kids who find a partner get on stage.", sql: "SELECT s.name, s.class_no AS ticket, c.class_no AS door, c.teacher\nFROM students s\nJOIN classes c ON s.class_no = c.class_no;" },
    LEFT: { rhyme: "Every LEFT kid comes on stage, even alone (empty chair = NULL).", sql: "SELECT s.name, s.class_no AS ticket, c.class_no AS door, c.teacher\nFROM students s\nLEFT JOIN classes c ON s.class_no = c.class_no;" },
    RIGHT: { rhyme: "Every RIGHT door comes on stage, even with nobody (empty seat = NULL).", sql: "SELECT s.name, s.class_no AS ticket, c.class_no AS door, c.teacher\nFROM students s\nRIGHT JOIN classes c ON s.class_no = c.class_no;" },
    FULL: { rhyme: "Everybody comes: pairs, lonely kids and lonely doors.", sql: "SELECT s.name, s.class_no AS ticket, c.class_no AS door, c.teacher\nFROM students s\nFULL OUTER JOIN classes c ON s.class_no = c.class_no;" },
    CROSS: { rhyme: "Everyone shakes hands with everyone. No ON, no tickets.", sql: "SELECT s.name, s.class_no AS ticket, c.class_no AS door, c.teacher\nFROM students s\nCROSS JOIN classes c;" },
    SELF: { rhyme: "The table looks in a mirror: a and b are the same register.", sql: "SELECT a.name AS kid, b.name AS buddy, a.city\nFROM students a\nJOIN students b ON a.city = b.city AND a.roll_no < b.roll_no;" },
  };
  function joinSteps(mode, kids) {
    const st = [], hit = d => kids.filter(k => k.cls === d.no);
    const doorOf = k => DOORS.findIndex(d => k.cls !== null && d.no === k.cls);
    const why = k => k.cls === null ? `${k.name} has no ticket (NULL)` : `${k.name}'s ticket ${k.cls} matches no door`;
    if (mode === "SELF") {
      kids.forEach((a, i) => {
        const bs = kids.map((b, j) => [b, j]).filter(([b]) => b.city === a.city && b.roll > a.roll);
        st.push({ k: [i], b: bs.map(x => x[1]), lines: bs.map(([, j]) => [i, "b" + j]), rows: bs.map(([b]) => [a.name, b.name, a.city]),
          msg: bs.length ? `${a.name} (${a.city}) looks in the mirror and finds later classmates from ${a.city}: ${bs.map(x => x[0].name).join(", ")} → ${bs.length} row(s).` : `${a.name} (${a.city}) finds no later classmate from ${a.city} → no row.` });
      });
    } else if (mode === "CROSS") {
      kids.forEach((k, i) => st.push({ k: [i], d: [0, 1, 2], lines: [[i, 0], [i, 1], [i, 2]], rows: DOORS.map(d => [k.name, k.cls, d.no, d.teacher]), msg: `${k.name} shakes hands with all 3 doors. Tickets don't matter → 3 rows.` }));
    } else if (mode === "RIGHT") {
      DOORS.forEach((d, j) => {
        const ks = kids.map((k, i) => [k, i]).filter(([k]) => k.cls === d.no);
        st.push(ks.length
          ? { d: [j], k: ks.map(x => x[1]), lines: ks.map(([, i]) => [i, j]), rows: ks.map(([k]) => [k.name, k.cls, d.no, d.teacher]), msg: `Door ${d.no} (${d.teacher}) calls everyone with ticket ${d.no}: ${ks.map(x => x[0].name).join(", ")} → ${ks.length} row(s).` }
          : { d: [j], lines: [], rows: [[null, null, d.no, d.teacher]], empty: "door" + j, msg: `Door ${d.no} (${d.teacher}): nobody has ticket ${d.no}. RIGHT JOIN still keeps the door, with an empty kid seat (name = NULL).` });
      });
      const lost = kids.map((k, i) => [k, i]).filter(([k]) => doorOf(k) < 0);
      if (lost.length) st.push({ k: lost.map(x => x[1]), out: lost.map(x => x[1]), lines: [], rows: [], msg: `${lost.map(x => x[0].name).join(", ")} found no door, so RIGHT JOIN leaves them out.` });
    } else {
      kids.forEach((k, i) => {
        const j = doorOf(k);
        if (j >= 0) st.push({ k: [i], d: [j], lines: [[i, j]], rows: [[k.name, k.cls, DOORS[j].no, DOORS[j].teacher]], msg: `${k.name} has ticket ${k.cls} → walks to door ${k.cls} (${DOORS[j].teacher}). They hold hands: 1 row.` });
        else if (mode === "INNER") st.push({ k: [i], out: [i], lines: [], rows: [], msg: `${why(k)} → no partner, so ${k.name} stays off the stage. INNER keeps only pairs.` });
        else st.push({ k: [i], lines: [], rows: [[k.name, k.cls, null, null]], empty: "kid" + i, msg: `${why(k)} → ${mode} JOIN still brings ${k.name} on stage with an empty chair: door and teacher are NULL.` });
      });
      if (mode === "FULL") DOORS.forEach((d, j) => { if (!hit(d).length) st.push({ d: [j], lines: [], rows: [[null, null, d.no, d.teacher]], empty: "door" + j, msg: `Door ${d.no} (${d.teacher}): nobody came. FULL JOIN keeps the door too, with an empty kid seat (name = NULL).` }); });
      if (mode === "INNER") DOORS.forEach((d, j) => { if (!hit(d).length) st.push({ d: [j], dout: [j], lines: [], rows: [], msg: `Door ${d.no} (${d.teacher}): nobody has ticket ${d.no}, so this door isn't in an INNER JOIN either.` }); });
      if (mode === "LEFT") DOORS.forEach((d, j) => { if (!hit(d).length) st.push({ d: [j], dout: [j], lines: [], rows: [], msg: `Door ${d.no} (${d.teacher}) has no kid. LEFT JOIN only promises the left side, so this door stays out.` }); });
    }
    const total = st.reduce((a, s) => a + s.rows.length, 0);
    st.push({ lines: [], rows: [], final: true, msg: `Finished: ${total} row(s). ${JOIN[mode].rhyme}` });
    return st;
  }
  function venn(mode) {
    if (mode === "CROSS") return `<svg viewBox="0 0 120 64" class="venn" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(r => [0, 1, 2].map(c => `<rect x="${30 + c * 22}" y="${4 + r * 9.5}" width="18" height="7" rx="2" fill="var(--accent)" stroke="var(--ink)" stroke-width=".6"/>`).join("")).join("")}</svg>`;
    if (mode === "SELF") return `<svg viewBox="0 0 120 64" class="venn" aria-hidden="true"><circle cx="38" cy="32" r="24" fill="var(--accent)" stroke="var(--ink)"/><line x1="60" y1="4" x2="60" y2="60" stroke="var(--ink)" stroke-dasharray="3 3"/><circle cx="82" cy="32" r="24" fill="var(--accent)" stroke="var(--ink)" opacity=".55"/><text x="38" y="36" text-anchor="middle" font-size="11" font-weight="800" fill="#1f2a44">a</text><text x="82" y="36" text-anchor="middle" font-size="11" font-weight="800" fill="#1f2a44">b</text></svg>`;
    const L = mode === "LEFT" || mode === "FULL", R = mode === "RIGHT" || mode === "FULL", id = "v" + Math.random().toString(36).slice(2, 7);
    return `<svg viewBox="0 0 120 64" class="venn" aria-hidden="true"><defs><clipPath id="${id}"><circle cx="46" cy="32" r="26"/></clipPath></defs>
      <circle cx="46" cy="32" r="26" fill="${L ? "var(--accent)" : "none"}"/><circle cx="74" cy="32" r="26" fill="${R ? "var(--accent)" : "none"}"/>
      <circle cx="74" cy="32" r="26" fill="var(--accent)" clip-path="url(#${id})"/>
      <circle cx="46" cy="32" r="26" fill="none" stroke="var(--ink)" stroke-width="1.5"/><circle cx="74" cy="32" r="26" fill="none" stroke="var(--ink)" stroke-width="1.5"/>
      <text x="30" y="35" font-size="8" font-weight="800" text-anchor="middle" fill="var(--ink)">kids</text><text x="90" y="35" font-size="8" font-weight="800" text-anchor="middle" fill="var(--ink)">doors</text></svg>`;
  }
  function joinLab(el, l, ctx) {
    const kids = KIDS.map(k => ({ ...k }));
    let mode = l.viz.mode || "INNER", st = null, steps = [], guess = null;
    el.innerHTML = `<div class="lab-hd"><b>Join Lab</b><span>Kids hold tickets with a class number. Doors have numbers. A JOIN walks each kid to the matching door.</span></div>
      <div class="jl-modes" role="group" aria-label="Join type">${Object.keys(JOIN).map(m => `<button data-m="${m}">${m === "FULL" ? "FULL OUTER" : m}</button>`).join("")}</div>
      <div class="jl-top"><div class="jl-venn"></div><div><div class="jl-rhyme"></div><pre class="jl-sql"><code></code></pre></div></div>
      <div class="jl-guess"><label>Guess first: how many rows? <input type="number" min="0" max="40" inputmode="numeric" class="jl-g"></label><span class="small">Then press Play.</span></div>
      <div class="jl-stage"><svg class="jl-lines" aria-hidden="true"></svg><div class="jl-col jl-kids"></div><div class="jl-gap"></div><div class="jl-col jl-doors"></div></div>
      <div class="lab-msg" aria-live="polite"></div>${ctrlHtml()}
      <div class="jl-res"><div class="outl">Result rows</div><div class="jl-tab"></div></div>
      <div class="lab-foot"><button data-x="real">▶ Run the real SQL on these tickets</button><span class="small">Change any kid's ticket above, then play again.</span></div><div class="jl-real"></div>`;
    const q = s => el.querySelector(s), svg = q(".jl-lines");
    function cards() {
      const self = mode === "SELF";
      q(".jl-kids").innerHTML = `<div class="jl-h">${self ? "students a" : "students (kids)"}</div>` + kids.map((k, i) => `<div class="kid" data-i="${i}">${avatar(k.name, i)}<b>${esc(k.name)}</b>${self ? `<span class="tkt">${esc(k.city)}</span>` : `<select data-t="${i}" aria-label="${esc(k.name)}'s ticket">${[6, 7, 8, 9, null].map(v => `<option value="${v}" ${v === k.cls ? "selected" : ""}>${v === null ? "no ticket" : "ticket " + v}</option>`).join("")}</select>`}<span class="chair" hidden>🪑 NULL</span></div>`).join("");
      q(".jl-doors").innerHTML = `<div class="jl-h">${self ? "students b (mirror)" : "classes (doors)"}</div>` + (self ? kids.map((k, i) => `<div class="kid door" data-b="${i}">${avatar(k.name, i)}<b>${esc(k.name)}</b><span class="tkt">${esc(k.city)}</span></div>`).join("")
        : DOORS.map((d, j) => `<div class="door" data-j="${j}"><span class="dn">${d.no}</span><span><b>${esc(d.teacher)}</b><small>Class ${d.no}</small></span><span class="chair" hidden>🪑 NULL</span></div>`).join(""));
    }
    function anchor(node, side) {
      const a = node.getBoundingClientRect(), s = q(".jl-stage").getBoundingClientRect();
      return [side === "r" ? a.right - s.left : a.left - s.left, a.top - s.top + a.height / 2];
    }
    function draw(i) {
      const s = q(".jl-stage").getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${s.width} ${s.height}`);
      let h = "";
      steps.slice(0, i + 1).forEach((stp, k) => stp.lines.forEach(([a, b]) => {
        const A = q(`.kid[data-i="${a}"]`), B = typeof b === "string" ? q(`[data-b="${b.slice(1)}"]`) : q(`.door[data-j="${b}"]`);
        if (!A || !B) return;
        const [x1, y1] = anchor(A, "r"), [x2, y2] = anchor(B, "l"), mx = (x1 + x2) / 2;
        h += `<path d="M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" class="${k === i ? "now" : "old"}"/>`;
      }));
      svg.innerHTML = h;
    }
    function render(i) {
      const cur = steps[i] || {};
      el.querySelectorAll(".kid,.door").forEach(n => n.classList.remove("on", "in", "out"));
      el.querySelectorAll(".chair").forEach(c => (c.hidden = true));
      const rows = [];
      steps.slice(0, i + 1).forEach((s, k) => {
        (s.out || []).forEach(x => q(`.kid[data-i="${x}"]`).classList.add("out"));
        (s.dout || []).forEach(x => q(`.door[data-j="${x}"]`).classList.add("out"));
        s.lines.forEach(([a, b]) => { q(`.kid[data-i="${a}"]`).classList.add("in"); (typeof b === "string" ? q(`[data-b="${b.slice(1)}"]`) : q(`.door[data-j="${b}"]`)).classList.add("in"); });
        if (s.empty) { const n = s.empty.startsWith("kid") ? q(`.kid[data-i="${s.empty.slice(3)}"]`) : q(`.door[data-j="${s.empty.slice(4)}"]`); n.classList.add("in"); n.querySelector(".chair").hidden = false; }
        s.rows.forEach(r => rows.push([r, k === i]));
      });
      (cur.k || []).forEach(x => q(`.kid[data-i="${x}"]`).classList.add("on"));
      (cur.d || []).forEach(x => q(`.door[data-j="${x}"]`).classList.add("on"));
      (cur.b || []).forEach(x => q(`[data-b="${x}"]`).classList.add("on"));
      draw(i);
      let msg = i < 0 ? "Press ▶ Play and watch every kid look for a door." : esc(cur.msg);
      if (cur.final && guess !== null) msg += guess === rows.length ? ` <span class="stamp ok">You guessed ${guess}. Right!</span>` : ` <span class="stamp bad">You guessed ${guess}, it's ${rows.length}</span>`;
      q(".lab-msg").innerHTML = msg;
      const cols = mode === "SELF" ? ["kid", "buddy", "city"] : ["name", "ticket", "door", "teacher"];
      q(".jl-tab").innerHTML = rows.length ? tableHtml(cols, rows.map(r => r[0]), (r, k) => (rows[k][1] ? "new" : "")) : `<div class="small">No rows yet.</div>`;
    }
    function setMode(m) {
      mode = m; if (st) st.stop();
      el.querySelectorAll("[data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m));
      q(".jl-venn").innerHTML = venn(m);
      q(".jl-rhyme").textContent = "Rhyme: " + JOIN[m].rhyme;
      q(".jl-sql code").textContent = JOIN[m].sql;
      q(".jl-real").innerHTML = "";
      cards(); steps = joinSteps(m, kids);
      st = stepper(q(".lab-ctrl"), steps.length, render, 1500);
    }
    wire(el, () => st);
    el.addEventListener("click", async e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.m) setMode(b.dataset.m);
      if (b.dataset.x === "real") {
        const S = await ctx.sql, out = q(".jl-real");
        if (!S) { out.innerHTML = `<div class="tip">The SQL engine couldn't load.</div>`; return; }
        const db = PG.freshDb(S);
        try { db.exec("PRAGMA foreign_keys=OFF;" + kids.map(k => `UPDATE students SET class_no = ${k.cls === null ? "NULL" : k.cls} WHERE roll_no = ${k.roll};`).join("")); } catch (err) { /* ignore */ }
        const r = PG.runSql(db, JOIN[mode].sql); db.close();
        const last = r.results[r.results.length - 1];
        out.innerHTML = r.error ? `<div class="tip">${esc(r.error)}</div>` : `<div class="outl">The database's answer (${last ? last.values.length : 0} rows). Same as the stage?</div>${last ? tableHtml(last.columns, last.values) : ""}`;
      }
    });
    el.addEventListener("change", e => {
      if (e.target.dataset.t != null) { const v = e.target.value; kids[+e.target.dataset.t].cls = v === "null" ? null : +v; setMode(mode); }
      if (e.target.classList.contains("jl-g")) guess = e.target.value === "" ? null : +e.target.value;
    });
    el.querySelector(".jl-g").addEventListener("input", e => { guess = e.target.value === "" ? null : +e.target.value; });
    const ro = new ResizeObserver(() => st && draw(st.i)); ro.observe(q(".jl-stage")); OBS.add(ro);
    setMode(mode);
  }

  /* =====================================================================
     SetsLab: two clubs, UNION / UNION ALL / INTERSECT / MINUS
     ===================================================================== */
  function setsLab(el) {
    const A = ["Ravi", "Asha", "Kiran"], B = ["Asha", "Meena", "Kiran", "Divya"];
    const OPS = {
      "UNION": { r: [...new Set([...A, ...B])], fill: "a b ab", say: "Everyone from both clubs, each name once." },
      "UNION ALL": { r: [...A, ...B], fill: "a b ab", say: "Everyone, repeats kept: Asha and Kiran appear twice." },
      "INTERSECT": { r: A.filter(x => B.includes(x)), fill: "ab", say: "Only kids who are in BOTH clubs." },
      "MINUS": { r: A.filter(x => !B.includes(x)), fill: "a", say: "Kids in the cricket club who are NOT in dance." },
    };
    el.innerHTML = `<div class="lab-hd"><b>Set Lab</b><span>Two clubs. Each club list is a query result. Set operators combine the two lists.</span></div>
      <div class="jl-modes">${Object.keys(OPS).map(o => `<button data-o="${o}">${o}</button>`).join("")}</div>
      <div class="sets"><svg viewBox="0 0 300 170" class="setsvg" role="img" aria-label="Venn diagram of the two clubs"></svg><div><pre class="jl-sql"><code></code></pre><div class="lab-msg"></div><div class="sets-r"></div></div></div>`;
    const svg = el.querySelector("svg");
    function show(o) {
      const op = OPS[o], f = op.fill.split(" ");
      el.querySelectorAll("[data-o]").forEach(b => b.setAttribute("aria-pressed", b.dataset.o === o));
      svg.innerHTML = `<defs><clipPath id="ca"><circle cx="115" cy="85" r="72"/></clipPath><mask id="ma"><rect width="300" height="170" fill="#fff"/><circle cx="185" cy="85" r="72" fill="#000"/></mask><mask id="mb"><rect width="300" height="170" fill="#fff"/><circle cx="115" cy="85" r="72" fill="#000"/></mask></defs>
        <circle cx="115" cy="85" r="72" fill="${f.includes("a") ? "var(--accent)" : "none"}" mask="url(#ma)"/>
        <circle cx="185" cy="85" r="72" fill="${f.includes("b") ? "var(--accent)" : "none"}" mask="url(#mb)"/>
        <circle cx="185" cy="85" r="72" fill="${f.includes("ab") ? "var(--accent)" : "none"}" clip-path="url(#ca)"/>
        <circle cx="115" cy="85" r="72" fill="none" stroke="var(--ink)" stroke-width="2"/><circle cx="185" cy="85" r="72" fill="none" stroke="var(--ink)" stroke-width="2"/>
        <text x="70" y="22" font-weight="800" font-size="13" fill="var(--ink)">Cricket 🏏</text><text x="190" y="22" font-weight="800" font-size="13" fill="var(--ink)">Dance 💃</text>
        <text x="80" y="90" font-size="14" font-weight="700" fill="var(--ink)" text-anchor="middle">Ravi</text>
        <text x="150" y="78" font-size="14" font-weight="700" fill="var(--ink)" text-anchor="middle">Asha</text><text x="150" y="102" font-size="14" font-weight="700" fill="var(--ink)" text-anchor="middle">Kiran</text>
        <text x="222" y="78" font-size="14" font-weight="700" fill="var(--ink)" text-anchor="middle">Meena</text><text x="222" y="102" font-size="14" font-weight="700" fill="var(--ink)" text-anchor="middle">Divya</text>`;
      el.querySelector(".jl-sql code").textContent = `SELECT name FROM cricket_club\n${o}\nSELECT name FROM dance_club;`;
      el.querySelector(".lab-msg").textContent = op.say;
      el.querySelector(".sets-r").innerHTML = `<div class="outl">${op.r.length} row(s)</div><div class="chips">${op.r.map(n => `<span class="chipn">${esc(n)}</span>`).join("")}</div>`;
    }
    el.addEventListener("click", e => { const b = e.target.closest("[data-o]"); if (b) show(b.dataset.o); });
    show("UNION");
  }

  /* =====================================================================
     PipelineLab: watch a query change the rows, clause by clause
     ===================================================================== */
  async function pipelineLab(el, l, ctx) {
    const stages = l.viz.stages;
    el.innerHTML = `<div class="lab-hd"><b>Query Machine</b><span>Watch the rows change, one clause at a time. Rows that leave turn red first.</span></div>
      <ol class="pl-chips">${stages.map((s, i) => `<li><button data-p="${i}">${i + 1}. ${esc(s[0])}</button></li>`).join("")}</ol>
      <pre class="jl-sql"><code></code></pre><div class="pl-tab"><div class="small">Loading the SQL engine…</div></div>${ctrlHtml()}`;
    const S = await ctx.sql;
    if (!el.isConnected) return;
    if (!S) { el.querySelector(".pl-tab").innerHTML = `<div class="tip">The SQL engine couldn't load.</div>`; return; }
    const res = stages.map(s => { const d = PG.freshDb(S); const r = PG.runSql(d, s[1]); d.close(); return r.results[r.results.length - 1] || { columns: [], values: [] }; });
    let shown = -1, st;
    const key = r => String(r[0]);
    function paint(i, leaving) {
      const r = res[i], gcol = stages[i][2], gi = gcol ? r.columns.findIndex(c => c.toLowerCase() === gcol.toLowerCase()) : -1;
      const groups = gi >= 0 ? [...new Set(r.values.map(v => String(v[gi])))] : [];
      el.querySelector(".pl-tab").innerHTML = `<div class="outl">${r.values.length} row(s)</div>` + tableHtml(r.columns, r.values, (row, k) => {
        let c = gi >= 0 ? "g" + (groups.indexOf(String(row[gi])) % 8) : "";
        if (leaving && leaving.has(key(row))) c += " leave";
        if (!leaving && shown >= 0 && i > shown && !res[shown].values.some(v => key(v) === key(row))) c += " new";
        return c;
      });
    }
    function render(i) {
      el.querySelectorAll("[data-p]").forEach((b, k) => b.setAttribute("aria-pressed", k === i));
      if (i < 0) { el.querySelector(".jl-sql code").textContent = "Press ▶ Play to start the machine."; el.querySelector(".pl-tab").innerHTML = ""; shown = -1; return; }
      el.querySelector(".jl-sql code").textContent = stages[i][1].replace(/;\s*/g, ";\n");
      const prev = shown;
      if (prev >= 0 && i === prev + 1 && res[prev].columns[0] === res[i].columns[0]) {
        const keep = new Set(res[i].values.map(key)), leaving = new Set(res[prev].values.map(key).filter(k => !keep.has(k)));
        if (leaving.size) { paint(prev, leaving); later(() => { paint(i); shown = i; }, 900); return; }
      }
      paint(i); shown = i;
    }
    st = stepper(el.querySelector(".lab-ctrl"), stages.length, render, 2400);
    wire(el, () => st);
    el.addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b) { st.stop(); shown = -1; render(+b.dataset.p); } });
  }

  /* =====================================================================
     FlowPlayer: a token travels between boxes, with a caption per step
     ===================================================================== */
  function flowLab(el, l) {
    const { nodes, steps } = l.viz;
    el.innerHTML = `<div class="lab-hd"><b>Watch it move</b><span>Follow the yellow ball. Each step says what is happening.</span></div>
      <div class="fp"><div class="fp-nodes">${nodes.map((n, i) => { const [a, b] = n.split("|"); return `<div class="fp-n" data-n="${i}"><span class="fp-i">${i + 1}</span><b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ""}</div>`; }).join("")}</div><span class="fp-ball" aria-hidden="true"></span></div>
      <div class="lab-msg" aria-live="polite"></div>${ctrlHtml()}`;
    const ball = el.querySelector(".fp-ball"), wrap = el.querySelector(".fp");
    const at = i => { const n = el.querySelector(`[data-n="${i}"]`).getBoundingClientRect(), w = wrap.getBoundingClientRect(); return [n.left - w.left + n.width / 2 - 11, n.top - w.top - 11]; };
    function place(i, animate) { const [x, y] = at(i); ball.style.transition = animate && !RM() ? "transform .8s cubic-bezier(.5,0,.2,1)" : "none"; ball.style.transform = `translate(${x}px,${y}px)`; }
    function render(i) {
      el.querySelectorAll(".fp-n").forEach(n => n.classList.remove("from", "to", "seen"));
      if (i < 0) { ball.style.opacity = 0; el.querySelector(".lab-msg").textContent = "Press ▶ Play to start."; return; }
      steps.slice(0, i).forEach(s => { el.querySelector(`[data-n="${s[0]}"]`).classList.add("seen"); el.querySelector(`[data-n="${s[1]}"]`).classList.add("seen"); });
      const [a, b, msg] = steps[i];
      el.querySelector(`[data-n="${a}"]`).classList.add("from"); el.querySelector(`[data-n="${b}"]`).classList.add("to");
      ball.style.opacity = 1; place(a, false); void ball.offsetWidth; place(b, true);
      el.querySelector(".lab-msg").innerHTML = `<b>${i + 1}.</b> ${esc(msg)}`;
    }
    const st = stepper(el.querySelector(".lab-ctrl"), steps.length, render, 2200);
    wire(el, () => st);
    const ro = new ResizeObserver(() => { if (st.i >= 0) place(steps[st.i][1], false); }); ro.observe(wrap); OBS.add(ro);
  }

  /* =====================================================================
     CursorLab: OPEN, FETCH, CLOSE with a pointing finger
     ===================================================================== */
  function cursorLab(el, l) {
    let open = false, pos = -1, rc = 0, found = null, vName = null, vMarks = null, log = [];
    el.innerHTML = `<div class="lab-hd"><b>Cursor Lab</b><span>The cursor is your finger on the stack of report cards. Press the buttons in order and watch the attributes.</span></div>
      <pre class="jl-sql"><code>CURSOR c_kids IS\n  SELECT name, marks FROM students ORDER BY roll_no;</code></pre>
      <div class="cl"><div class="cl-stack"></div><div class="cl-side"><div class="cl-vars"></div><div class="cl-attr"></div></div></div>
      <div class="cl-btns"><button data-c="open">OPEN</button><button data-c="fetch" class="primary">FETCH … INTO</button><button data-c="close">CLOSE</button><button data-c="auto">🤖 Cursor FOR loop (does it all)</button><button data-c="reset">↺</button></div>
      <div class="lab-msg" aria-live="polite"></div><div class="outl">What ran</div><pre class="out cl-log"><code></code></pre>`;
    const msg = (t, bad) => { el.querySelector(".lab-msg").innerHTML = bad ? `<span class="stamp bad">Error</span> ${esc(t)}` : esc(t); };
    function paint() {
      el.querySelector(".cl-stack").innerHTML = KIDS.map((k, i) => `<div class="cl-card ${i === pos ? "on" : ""} ${i < pos ? "used" : ""} ${open ? "" : "shut"}">${i === pos ? `<span class="finger" aria-hidden="true">👉</span>` : ""}${avatar(k.name, i)}<b>${esc(k.name)}</b><span class="n">${k.marks}</span></div>`).join("") + (open && pos >= KIDS.length ? `<div class="cl-card on end"><span class="finger">👉</span>(no more cards)</div>` : "");
      el.querySelector(".cl-vars").innerHTML = `<div class="outl">Variables</div><div class="vbox"><span>v_name</span><b>${vName === null ? "NULL" : esc(vName)}</b></div><div class="vbox"><span>v_marks</span><b>${vMarks === null ? "NULL" : vMarks}</b></div>`;
      const b = (n, v) => `<div class="attr ${v === true ? "t" : v === false ? "f" : ""}"><span>${n}</span><b>${v === null ? "NULL" : String(v).toUpperCase()}</b></div>`;
      el.querySelector(".cl-attr").innerHTML = `<div class="outl">Cursor attributes</div>${b("%ISOPEN", open)}${b("%FOUND", open ? found : null)}${b("%NOTFOUND", open && found !== null ? !found : null)}${b("%ROWCOUNT", open ? rc : null)}`;
      el.querySelector(".cl-log code").textContent = log.join("\n") || "(nothing yet)";
    }
    function act(c) {
      if (c === "reset") { open = false; pos = -1; rc = 0; found = null; vName = vMarks = null; log = []; msg("Start with OPEN."); }
      if (c === "open") { if (open) return msg("ORA-06511: cursor already open. Close it first.", true); open = true; pos = 0; rc = 0; found = null; log.push("OPEN c_kids;"); msg("OPEN runs the query and puts your finger on the first card. Nothing is in the variables yet."); }
      if (c === "fetch") {
        if (!open) return msg("ORA-01001: invalid cursor. You must OPEN before FETCH.", true);
        log.push("FETCH c_kids INTO v_name, v_marks;");
        if (pos < KIDS.length) { vName = KIDS[pos].name; vMarks = KIDS[pos].marks; found = true; rc++; log.push(`  -- got ${vName}, ${vMarks}`); msg(`FETCH copied ${vName}'s card into the variables and moved the finger down. %ROWCOUNT is now ${rc}.`); pos++; }
        else { found = false; log.push("  -- no row: %NOTFOUND is TRUE → EXIT"); msg("No more cards! %NOTFOUND became TRUE, so the loop should EXIT now. Notice the variables still hold the LAST row."); }
      }
      if (c === "close") { if (!open) return msg("ORA-01001: invalid cursor. It's already closed.", true); open = false; log.push("CLOSE c_kids;"); msg("CLOSE puts the stack away and frees the memory. Always close what you open."); }
      if (c === "auto") {
        act("reset"); log.push("FOR r IN c_kids LOOP   -- opens for you"); open = true; pos = 0; paint();
        let k = 0;
        const tick = () => {
          if (k < KIDS.length) { vName = KIDS[k].name; vMarks = KIDS[k].marks; found = true; rc = k + 1; pos = k + 1; log.push(`  DBMS_OUTPUT.PUT_LINE(r.name || ' ' || r.marks); -- ${vName} ${vMarks}`); msg(`The robot fetched ${vName} for you (row ${rc}).`); k++; paint(); later(tick, 700); }
          else { log.push("END LOOP;               -- closes for you"); open = false; msg("Done. The cursor FOR loop opened, fetched every row, exited and closed by itself. Less code, no forgotten CLOSE."); paint(); }
        };
        later(tick, 500); return;
      }
      paint();
    }
    el.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) act(b.dataset.c); });
    act("reset");
  }

  /* =====================================================================
     HashMapLab: pigeonholes
     ===================================================================== */
  function hashLab(el) {
    const N = 8, B = Array.from({ length: N }, () => []);
    const h = k => [...k].reduce((a, c) => a + c.charCodeAt(0), 0);
    el.innerHTML = `<div class="lab-hd"><b>HashMap Lab</b><span>A HashMap is a wall of 8 pigeonholes. The key's hash number picks the hole; equals() finds the right letter inside.</span></div>
      <div class="hm-in"><label>Key <input class="hm-k" maxlength="12" value="Kiran" autocomplete="off"></label><label>Value <input class="hm-v" type="number" value="72" inputmode="numeric"></label>
      <button data-h="put" class="primary">map.put</button><button data-h="get">map.get</button><button data-h="remove">map.remove</button></div>
      <div class="hm-math lab-msg" aria-live="polite"></div><div class="hm-grid"></div><div class="small">Toy hash for learning: we add up the letter codes. Real Java calls key.hashCode(), but the idea is the same.</div>`;
    function paint(hi, hk) {
      el.querySelector(".hm-grid").innerHTML = B.map((b, i) => `<div class="hm-b ${i === hi ? "on" : ""}"><span class="hm-i">${i}</span>${b.map(([k, v]) => `<span class="hm-e ${k === hk ? "hit" : ""}">${esc(k)} → ${esc(v)}</span>`).join("")}${b.length > 1 ? `<span class="tag">collision: ${b.length} keys</span>` : ""}</div>`).join("");
    }
    function op(kind, k, v) {
      k = k.trim(); if (!k) { el.querySelector(".hm-math").textContent = "Type a key first."; return; }
      const sum = h(k), i = sum % N, b = B[i], at = b.findIndex(e => e[0] === k);
      const math = `"${k}": ${[...k].map(c => `${c}(${c.charCodeAt(0)})`).join(" + ")} = ${sum} → ${sum} % ${N} = hole ${i}. `;
      let say = "";
      if (kind === "put") { if (at >= 0) { say = `Same key already there (equals() is true), so the value is replaced: ${b[at][1]} → ${v}.`; b[at][1] = v; } else { b.push([k, v]); say = b.length > 1 ? `Hole ${i} already had a letter. That's a collision: both live in the same hole, and equals() tells them apart.` : `Stored in hole ${i}.`; } }
      if (kind === "get") say = at >= 0 ? `Went straight to hole ${i}, found "${k}" → returns ${b[at][1]}. No need to search the other holes!` : `Hole ${i} has no "${k}" → returns null.`;
      if (kind === "remove") { if (at >= 0) { b.splice(at, 1); say = `Removed "${k}" from hole ${i}.`; } else say = `Nothing to remove: returns null.`; }
      const size = B.reduce((a, x) => a + x.length, 0);
      el.querySelector(".hm-math").innerHTML = `<code>${esc(math)}</code><br>${esc(say)} <span class="tag">map.size() = ${size}</span>`;
      paint(i, k);
    }
    [["Ravi", 88], ["Asha", 95]].forEach(([k, v]) => { const i = h(k) % N; B[i].push([k, v]); });
    paint(-1);
    el.querySelector(".hm-math").textContent = "Ravi and Asha are already inside. Try put Kiran, then put Ravi again with a new value, then get.";
    el.addEventListener("click", e => { const b = e.target.closest("[data-h]"); if (b) op(b.dataset.h, el.querySelector(".hm-k").value, +el.querySelector(".hm-v").value || 0); });
  }

  /* =====================================================================
     StreamLab: a conveyor belt (Java streams or RxJS)
     ===================================================================== */
  function streamLab(el, l) {
    const rx = l.id.startsWith("angular");
    const data = [88, 95, 72, 60, 45, 81];
    const F = { ">= 50": m => m >= 50, ">= 80": m => m >= 80, "even": m => m % 2 === 0 };
    const M = { "+ 5": m => m + 5, "× 2": m => m * 2, "grade": m => (m >= 90 ? "A" : m >= 75 ? "B" : m >= 50 ? "C" : "D") };
    const T = rx ? ["toArray", "count", "sum", "max"] : ["toList", "count", "sum", "max"];
    el.innerHTML = `<div class="lab-hd"><b>${rx ? "Observable" : "Stream"} Conveyor</b><span>Marks ride the belt one by one. Each item goes all the way to the end before the next one starts: that's "lazy".</span></div>
      <div class="sl-ops"><label>filter <select class="sl-f">${Object.keys(F).map(k => `<option>${esc(k)}</option>`).join("")}</select></label>
      <label>map <select class="sl-m">${Object.keys(M).map(k => `<option>${esc(k)}</option>`).join("")}</select></label>
      <label>${rx ? "end" : "terminal"} <select class="sl-t">${T.map(k => `<option>${k}</option>`).join("")}</select></label></div>
      <pre class="jl-sql"><code></code></pre><div class="sl-belt"></div><div class="lab-msg" aria-live="polite"></div>${ctrlHtml()}`;
    let st;
    const q = s => el.querySelector(s);
    function build() {
      const f = q(".sl-f").value, m = q(".sl-m").value, t = q(".sl-t").value;
      const jf = f === "even" ? "m -> m % 2 == 0" : `m -> m ${f}`, jm = m === "grade" ? `m -> m >= 90 ? "A" : m >= 75 ? "B" : m >= 50 ? "C" : "D"` : m === "× 2" ? "m -> m * 2" : "m -> m + 5";
      if (m === "grade" && (t === "sum" || t === "max")) q(".sl-t").value = t === "sum" ? "count" : (rx ? "toArray" : "toList");
      const tt = q(".sl-t").value;
      const jt = { toList: ".collect(Collectors.toList())", count: ".count()", sum: ".mapToInt(Integer::intValue).sum()", max: ".max(Integer::compare)" }[tt];
      const rt = { toArray: "toArray()", count: "count()", sum: "reduce((a, b) => a + b, 0)", max: "max()" }[tt];
      q(".jl-sql code").textContent = rx
        ? `from([${data}]).pipe(\n  filter(${jf.replace("->", "=>").replace("==", "===")}),\n  map(${jm.replace("->", "=>")}),\n  ${rt}\n).subscribe(result => console.log(result));`
        : `List<Integer> marks = List.of(${data.join(", ")});\nvar result = marks.stream()\n    .filter(${jf})\n    .map(${jm})\n    ${jt};`;
      const steps = [], out = [];
      data.forEach((v, i) => {
        if (!F[f](v)) { steps.push({ i, at: 1, v, drop: true, msg: `${v} reaches filter(${f}) → fails, so it falls off the belt.` }); return; }
        steps.push({ i, at: 1, v, msg: `${v} reaches filter(${f}) → passes.` });
        const nv = M[m](v); steps.push({ i, at: 2, v: nv, msg: `map(${m}) changes ${v} into ${nv}.` });
        out.push(nv); steps.push({ i, at: 3, v: nv, msg: `${nv} drops into the ${tt} box.`, out: out.slice() });
      });
      const nums = out.filter(x => typeof x === "number");
      const fin = { toList: `[${out.join(", ")}]`, toArray: `[${out.join(", ")}]`, count: out.length, sum: nums.reduce((a, b) => a + b, 0), max: nums.length ? (rx ? Math.max(...nums) : `Optional[${Math.max(...nums)}]`) : (rx ? "(nothing emitted)" : "Optional.empty") }[tt];
      steps.push({ fin: true, msg: `Belt finished. ${tt} gives: ${fin}`, out: out.slice() });
      function render(k) {
        const s = steps[k] || {}, done = {};
        steps.slice(0, k + 1).forEach(x => { if (x.i != null) done[x.i] = x; });
        q(".sl-belt").innerHTML = `<div class="sl-row sl-h"><span>source</span><span>filter ${esc(f)}</span><span>map ${esc(m)}</span><span>${esc(tt)}</span></div>` + data.map((v, i) => {
          const d = done[i], cur = s.i === i;
          const cell = c => { if (!d) return c === 0 ? `<span class="pill">${v}</span>` : ""; if (d.drop) return c === 0 ? `<span class="pill dim">${v}</span>` : c === 1 ? `<span class="pill bad">✗ ${v}</span>` : ""; if (c === 0) return `<span class="pill dim">${v}</span>`; if (c === 1) return d.at >= 1 ? `<span class="pill ok">✓ ${v}</span>` : ""; if (c === 2) return d.at >= 2 ? `<span class="pill">${esc(M[m](v))}</span>` : ""; return d.at >= 3 ? `<span class="pill ok">${esc(M[m](v))}</span>` : ""; };
          return `<div class="sl-row ${cur ? "on" : ""}">${[0, 1, 2, 3].map(c => `<span class="${cur && s.at === c ? "here" : ""}">${cell(c)}</span>`).join("")}</div>`;
        }).join("");
        q(".lab-msg").innerHTML = k < 0 ? "Choose the operations, then press ▶ Play." : (s.fin ? `<span class="stamp ok">Result</span> ` : "") + esc(s.msg);
      }
      if (st) st.stop();
      st = stepper(q(".lab-ctrl"), steps.length, render, 1100);
    }
    wire(el, () => st);
    el.addEventListener("change", build);
    build();
  }

  /* =====================================================================
     MemoryLab: stack (desk) and heap (cupboard)
     ===================================================================== */
  function memoryLab(el) {
    const S = [
      { code: 'Student s1 = new Student("Ravi", 88);', vars: { s1: 1 }, objs: [1], msg: "new builds a Ravi object in the cupboard (heap). s1 on the desk (stack) only holds its address." },
      { code: 'Student s2 = new Student("Asha", 95);', vars: { s1: 1, s2: 2 }, objs: [1, 2], msg: "A second object, a second address." },
      { code: "Student s3 = s1;", vars: { s1: 1, s2: 2, s3: 1 }, objs: [1, 2], msg: "No new object! s3 copies the ADDRESS, so s1 and s3 point to the same Ravi." },
      { code: "s3.marks = 90;", vars: { s1: 1, s2: 2, s3: 1 }, objs: [1, 2], ravi: 90, msg: "Changing through s3 changes the one Ravi object, so s1.marks is now 90 too." },
      { code: "s1 = null;", vars: { s1: null, s2: 2, s3: 1 }, objs: [1, 2], ravi: 90, msg: "s1 lets go. Ravi is still reachable through s3, so it stays." },
      { code: "s3 = null;", vars: { s1: null, s2: 2, s3: null }, objs: [1, 2], ravi: 90, orphan: 1, msg: "Nobody points to Ravi now. The object is unreachable." },
      { code: "// later… the garbage collector runs", vars: { s1: null, s2: 2, s3: null }, objs: [2], swept: 1, msg: "The cleaner (GC) removes unreachable objects and frees the cupboard space. You never call free() in Java." },
    ];
    el.innerHTML = `<div class="lab-hd"><b>Memory Lab</b><span>Desk = stack (variables of the running method). Cupboard = heap (objects made with new).</span></div>
      <div class="ml"><pre class="ml-code"><code></code></pre><div class="ml-desk"><div class="outl">Desk (stack)</div><div class="ml-vars"></div></div><div class="ml-cup"><div class="outl">Cupboard (heap)</div><div class="ml-objs"></div></div></div>
      <div class="lab-msg" aria-live="polite"></div>${ctrlHtml()}`;
    const C = { 1: HUE[0], 2: HUE[1] };
    function render(i) {
      el.querySelector(".ml-code code").innerHTML = S.map((s, k) => `<span class="ln ${k === i ? "on" : k < i ? "past" : ""}">${esc(s.code)}</span>`).join("\n");
      const s = S[i] || { vars: {}, objs: [] };
      el.querySelector(".ml-vars").innerHTML = Object.entries(s.vars).map(([n, v]) => `<div class="vbox"><span>${n}</span><b style="${v ? `background:${C[v]};color:#1f2a44` : ""}">${v ? "→ obj #" + v : "null"}</b></div>`).join("") || `<div class="small">empty</div>`;
      el.querySelector(".ml-objs").innerHTML = [1, 2].map(o => {
        if (!s.objs.includes(o)) return s.swept === o ? `<div class="obj swept">🧹 freed</div>` : "";
        const name = o === 1 ? "Ravi" : "Asha", marks = o === 1 ? (s.ravi || 88) : 95;
        return `<div class="obj ${s.orphan === o ? "orphan" : ""}" style="border-color:${C[o]}"><span class="tag" style="background:${C[o]};color:#1f2a44">obj #${o}</span><div>name = "${name}"</div><div>marks = ${marks}</div>${s.orphan === o ? `<small>nobody points here</small>` : ""}</div>`;
      }).join("");
      el.querySelector(".lab-msg").textContent = i < 0 ? "Press ▶ Play and watch the desk and the cupboard." : s.msg;
    }
    const st = stepper(el.querySelector(".lab-ctrl"), S.length, render, 2600);
    wire(el, () => st);
  }

  /* =====================================================================
     BindingLab: Angular data binding, live
     ===================================================================== */
  function bindingLab(el) {
    const m = { name: "Ravi", marks: 88 };
    el.innerHTML = `<div class="lab-hd"><b>Binding Lab</b><span>Left: the component class (data). Right: the page (template). Change either side and watch the arrows.</span></div>
      <div class="bl"><div class="bl-cls"><div class="outl">student-card.component.ts</div><pre><code class="bl-code"></code></pre></div>
      <div class="bl-mid" aria-hidden="true"><span class="bl-a out">{{ }} [ ] →</span><span class="bl-a in">← ( )</span><span class="bl-a two">⇄ [( )]</span></div>
      <div class="bl-view"><div class="outl">What the user sees</div>
        <div class="bl-card"><h4>Hello, <span class="bl-int"></span>!</h4>
          <label>Name <input class="bl-in" value="Ravi" autocomplete="off"></label>
          <label>Marks <input type="range" min="0" max="100" class="bl-r"></label>
          <button class="bl-btn" data-bl="plus">+5 grace marks</button>
          <button class="bl-cert">Print pass certificate</button></div></div></div>
      <div class="lab-msg" aria-live="polite">Type a new name, slide the marks, or press +5.</div>`;
    const q = s => el.querySelector(s);
    const flash = (s, msg) => { const n = q(s); n.classList.remove("flash"); void n.offsetWidth; n.classList.add("flash"); if (msg) q(".lab-msg").innerHTML = msg; };
    function paint() {
      q(".bl-code").innerHTML = esc(`export class StudentCard {\n  name = '${m.name}';\n  marks = ${m.marks};\n  addGrace() { this.marks += 5; }\n}`);
      q(".bl-int").textContent = m.name;
      q(".bl-r").value = m.marks;
      q(".bl-cert").disabled = m.marks < 50;
      q(".bl-cert").textContent = m.marks < 50 ? `Locked: marks ${m.marks} < 50` : `Print pass certificate (marks ${m.marks})`;
    }
    q(".bl-in").addEventListener("input", e => { m.name = e.target.value.slice(0, 20); paint(); flash(".bl-a.two", `<b>Two-way</b> <code>[(ngModel)]="name"</code>: typing changed the class's <code>name</code>, and <code>{{ name }}</code> in the heading updated by itself.`); });
    q(".bl-r").addEventListener("input", e => { m.marks = +e.target.value; paint(); flash(".bl-a.out", `<b>Property binding</b> <code>[disabled]="marks &lt; 50"</code>: the button locks or unlocks from the class's data.`); });
    el.addEventListener("click", e => { if (e.target.closest("[data-bl=plus]")) { m.marks = Math.min(100, m.marks + 5); paint(); flash(".bl-a.in", `<b>Event binding</b> <code>(click)="addGrace()"</code>: the click ran a method in the class, then the page redrew.`); } });
    paint();
  }

  function mountViz(el, l, ctx) {
    if (!l.viz) { el.hidden = true; return; }
    el.hidden = false;
    const f = { join: joinLab, sets: setsLab, pipeline: pipelineLab, flow: flowLab, cursor: cursorLab, hashmap: hashLab, stream: streamLab, memory: memoryLab, binding: bindingLab }[l.viz.type];
    if (f) f(el, l, ctx); else el.hidden = true;
  }

  /* =====================================================================
     Games for every lesson
     ===================================================================== */
  const KW = {
    sql: "SELECT FROM WHERE ORDER BY GROUP HAVING JOIN LEFT RIGHT FULL ON INSERT INTO VALUES UPDATE SET DELETE COMMIT ROLLBACK SAVEPOINT CREATE TABLE VIEW INDEX SEQUENCE ALTER DROP TRUNCATE PRIMARY KEY FOREIGN REFERENCES CHECK UNIQUE NULL NOT DISTINCT AS AND OR IN BETWEEN LIKE CASE WHEN THEN ELSE END COUNT SUM AVG MAX MIN NVL UNION INTERSECT MINUS EXISTS OVER PARTITION ROW_NUMBER RANK FETCH FIRST ROWS ONLY DESC ASC NEXTVAL DECLARE BEGIN EXCEPTION LOOP EXIT OPEN CLOSE CURSOR IS RETURN PROCEDURE FUNCTION PACKAGE BODY TRIGGER BEFORE AFTER FOR EACH ROW RAISE ELSIF IF WHILE BULK COLLECT FORALL LIMIT EXECUTE IMMEDIATE USING PRAGMA AUTONOMOUS_TRANSACTION ROWTYPE TYPE OTHERS NO_DATA_FOUND DBMS_OUTPUT PUT_LINE RAISE_APPLICATION_ERROR SQLERRM SQLCODE NUMBER VARCHAR2 DATE".split(" "),
    java: "public private protected static final void class interface extends implements new return if else for while do switch case break continue try catch finally throw throws this super import package int double boolean String List Map Set ArrayList HashMap stream filter map collect forEach Optional synchronized Thread @Override @Autowired @Service @RestController @GetMapping @PostMapping @Transactional @Entity @Id @Repository @Component @Bean @Test @PathVariable @RequestBody @Valid".split(" "),
    ts: "import export class interface const let return if else for of new constructor private readonly signal computed inject subscribe pipe map filter @Component @Injectable @Input @Output selector template standalone providers ngOnInit ngOnDestroy routerLink @if @for @else track FormGroup Validators HttpClient Observable".split(" "),
  };
  const kwSet = lang => new Set(lang === "sql" ? KW.sql : lang === "java" ? KW.java : KW.ts);
  const langOf = l => /sql/i.test(l.codeLang) || l.id.startsWith("sql") || l.id.startsWith("plsql") ? "sql" : /java/.test(l.codeLang) || l.id.startsWith("java") || l.id.startsWith("spring") ? "java" : "ts";
  function shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

  function tidy(l) {
    let src = l.code || "";
    if (langOf(l) === "sql" && src.split("\n").filter(x => x.trim()).length < 3)
      src = src.replace(/\s+(FROM|WHERE|GROUP BY|HAVING|ORDER BY|(?:LEFT |RIGHT |FULL |INNER |CROSS )?(?:OUTER )?JOIN|ON|FETCH FIRST|VALUES|SET|UNION ALL|UNION|INTERSECT|MINUS)\b/gi, "\n$1");
    return src;
  }
  function blanksFor(l) {
    const code = tidy(l), lang = langOf(l), set = kwSet(lang), cands = [], seen = new Set();
    let off = 0;
    for (const line of code.split("\n")) {
      const cut = line.search(lang === "sql" ? /--/ : /\/\/|^\s*\*|\/\*/);
      const part = cut >= 0 ? line.slice(0, cut) : line;
      const strip = part.replace(/'[^']*'|"[^"]*"/g, s => " ".repeat(s.length));
      for (const m of strip.matchAll(/@?[A-Za-z_][\w]*/g)) {
        const w = m[0], k = lang === "sql" ? w.toUpperCase() : w;
        if (set.has(k) && !seen.has(k)) { seen.add(k); cands.push({ w, k, at: off + m.index }); }
      }
      off += line.length + 1;
    }
    if (cands.length < 3) return null;
    const n = Math.min(5, cands.length), pick = [];
    for (let i = 0; i < n; i++) pick.push(cands[Math.round(i * (cands.length - 1) / Math.max(1, n - 1))]);
    const uniq = [...new Map(pick.map(p => [p.k, p])).values()].sort((a, b) => a.at - b.at);
    const extra = shuffle([...set].filter(k => !seen.has(k))).slice(0, 2).map(k => (lang === "sql" ? k : k));
    return { code, blanks: uniq, bank: shuffle(uniq.map(b => b.w).concat(extra)) };
  }

  function fillGame(el, l, ctx) {
    const g = blanksFor(l);
    if (!g) { el.innerHTML = `<div class="small">This lesson's code is too short for a fill-the-blanks game. Try the Code walk.</div>`; return; }
    const filled = Array(g.blanks.length).fill(null);
    let sel = 0, t0 = null, tries = 0, tick = null;
    const best = (ctx.store.games || {})[l.id];
    el.innerHTML = `<div class="fg-top"><span>Put the missing words back. Tap a word, it fills the selected blank.</span><span class="fg-time">⏱ 0s</span>${best ? `<span class="tag">Best: ${"★".repeat(best)}</span>` : ""}</div>
      <pre class="fg-code"><code></code></pre><div class="chips fg-bank"></div>
      <div class="acts" style="padding:0"><button class="primary" data-f="check">✓ Check</button><button data-f="clear">Clear</button><button data-f="new">Shuffle words</button></div><div class="fg-res" aria-live="polite"></div>`;
    const q = s => el.querySelector(s);
    function paint(marks) {
      let h = "", pos = 0;
      g.blanks.forEach((b, i) => {
        h += esc(g.code.slice(pos, b.at));
        const cls = marks ? (marks[i] ? "ok" : "bad") : i === sel ? "sel" : "";
        h += `<button class="blank ${cls}" data-b="${i}" aria-label="Blank ${i + 1}${filled[i] ? ": " + esc(filled[i]) : ""}">${filled[i] ? esc(filled[i]) : "_".repeat(Math.max(4, b.w.length))}</button>`;
        pos = b.at + b.w.length;
      });
      q(".fg-code code").innerHTML = h + esc(g.code.slice(pos));
      const used = filled.filter(Boolean);
      q(".fg-bank").innerHTML = g.bank.map((w, i) => { const u = used.includes(w); return `<button class="chip" data-w="${i}" ${u ? "disabled" : ""}>${esc(w)}</button>`; }).join("");
    }
    function start() { if (!t0) { t0 = Date.now(); tick = setInterval(() => { const n = q(".fg-time"); if (!n) return clearInterval(tick); n.textContent = `⏱ ${Math.round((Date.now() - t0) / 1000)}s`; }, 1000); TIMERS.add(tick); } }
    el.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.b != null) { const i = +b.dataset.b; if (filled[i]) filled[i] = null; sel = i; paint(); }
      if (b.dataset.w != null) { start(); const w = g.bank[+b.dataset.w]; let i = filled[sel] ? filled.findIndex(x => !x) : sel; if (i < 0) return; filled[i] = w; const nx = filled.findIndex(x => !x); sel = nx < 0 ? i : nx; paint(); }
      if (b.dataset.f === "clear") { filled.fill(null); sel = 0; paint(); q(".fg-res").innerHTML = ""; }
      if (b.dataset.f === "new") { g.bank = shuffle(g.bank); paint(); }
      if (b.dataset.f === "check") {
        if (filled.some(x => !x)) { q(".fg-res").innerHTML = `<div class="tip">Fill every blank first (${filled.filter(x => !x).length} left).</div>`; return; }
        tries++;
        const marks = g.blanks.map((bl, i) => (langOf(l) === "sql" ? filled[i].toUpperCase() === bl.k : filled[i] === bl.w));
        paint(marks);
        if (marks.every(Boolean)) {
          clearInterval(tick); const secs = Math.round((Date.now() - (t0 || Date.now())) / 1000);
          const stars = tries === 1 && secs <= 40 ? 3 : tries <= 2 ? 2 : 1;
          ctx.store.games = ctx.store.games || {}; ctx.store.games[l.id] = Math.max(stars, ctx.store.games[l.id] || 0); ctx.save();
          q(".fg-res").innerHTML = `<span class="stamp ok">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span> All correct in ${secs}s${tries > 1 ? ` after ${tries} tries` : " on the first try"}!`;
        } else q(".fg-res").innerHTML = `<span class="stamp bad">${marks.filter(x => !x).length} wrong</span> Tap a red blank to take the word out, then try again.`;
      }
    });
    paint();
  }

  const EXPLAIN = [
    [/^\s*SELECT\b/i, "SELECT: choose which columns you want to see."], [/^\s*FROM\b/i, "FROM: which table (register) to read."], [/^\s*(LEFT |RIGHT |FULL |INNER |CROSS )?(OUTER )?JOIN\b/i, "JOIN: bring in a second table and pair up rows."], [/^\s*ON\b/i, "ON: the rule for pairing rows (matching numbers)."],
    [/^\s*WHERE\b/i, "WHERE: the sieve, keep only rows where this is TRUE."], [/^\s*GROUP BY\b/i, "GROUP BY: sort rows into piles."], [/^\s*HAVING\b/i, "HAVING: throw away piles that fail this test."], [/^\s*ORDER BY\b/i, "ORDER BY: line the rows up."], [/FETCH FIRST/i, "FETCH FIRST: keep only the top few rows."],
    [/^\s*INSERT\b/i, "INSERT: write a new line in the register."], [/^\s*UPDATE\b/i, "UPDATE: correct existing rows (watch the WHERE!)."], [/^\s*SET\b/i, "SET: the new values to write."], [/^\s*DELETE\b/i, "DELETE: strike out rows."], [/^\s*VALUES\b/i, "VALUES: the data for the new row."],
    [/^\s*COMMIT/i, "COMMIT: write it in ink. Permanent."], [/^\s*ROLLBACK/i, "ROLLBACK: rub out the pencil changes."], [/^\s*CREATE (OR REPLACE )?(TABLE|VIEW|INDEX|SEQUENCE)/i, "CREATE: make a new object in the database."], [/^\s*ALTER\b/i, "ALTER: change an object's design."],
    [/^\s*CREATE (OR REPLACE )?PROCEDURE/i, "Create a named, saved recipe (procedure)."], [/^\s*CREATE (OR REPLACE )?FUNCTION/i, "Create a function: it must RETURN one value."], [/^\s*CREATE (OR REPLACE )?PACKAGE BODY/i, "The package BODY: the real code behind the spec."], [/^\s*CREATE (OR REPLACE )?PACKAGE/i, "The package SPEC: the public notice board."], [/^\s*CREATE (OR REPLACE )?TRIGGER/i, "A trigger: runs by itself when rows change."],
    [/^\s*DECLARE/i, "DECLARE: make the variables (ingredients)."], [/^\s*BEGIN/i, "BEGIN: the steps start here."], [/^\s*EXCEPTION/i, "EXCEPTION: what to do if something goes wrong."], [/^\s*END\s*(LOOP|IF|CASE)?\s*;/i, "END: close the block, loop or IF."], [/^\s*WHEN .* THEN/i, "WHEN … THEN: one case or one error to handle."],
    [/^\s*(IF|ELSIF)\b/i, "IF: check a condition and choose a path."], [/^\s*ELSE\b/i, "ELSE: the path when nothing above matched."], [/^\s*FOR .* LOOP/i, "FOR loop: repeat for each value or row."], [/^\s*LOOP/i, "LOOP: repeat until EXIT."], [/EXIT WHEN/i, "EXIT WHEN: leave the loop when this is TRUE."], [/^\s*OPEN\b/i, "OPEN: run the cursor's query."], [/^\s*FETCH\b/i, "FETCH: copy the next row into variables."], [/^\s*CLOSE\b/i, "CLOSE: put the cursor away."],
    [/DBMS_OUTPUT\.PUT_LINE/i, "Print a line (shown when server output is on)."], [/RAISE_APPLICATION_ERROR/i, "Raise your own numbered error (-20000 to -20999)."], [/\bRAISE\b/i, "RAISE: set off an error on purpose."], [/^\s*RETURN\b/i, "RETURN: send the answer back."], [/BULK COLLECT/i, "BULK COLLECT: fetch many rows in one trip."], [/^\s*FORALL/i, "FORALL: send many DML statements in one trip."], [/EXECUTE IMMEDIATE/i, "EXECUTE IMMEDIATE: run SQL built at run time."],
    [/^\s*v_\w+\s+.*;/i, "A variable with its type (a labelled box)."], [/:=/, ":= puts a value into the box."],
    [/^\s*(import)\b/, "import: borrow code from another package or file."], [/^\s*package\b/, "package: which folder this class lives in."], [/^\s*@\w+/, "An annotation: a label that tells Java/Spring/Angular how to treat the next thing."],
    [/\b(public |private |protected )?(abstract |final )?(class|interface|record|enum)\s/, "Declare a class or interface (the blueprint)."], [/public static void main/, "main: where the program starts."], [/\bnew\s+[A-Z]/, "new: build an object from a class."],
    [/System\.out\.print/, "Print to the console."], [/console\.log/, "Print to the browser console."], [/^\s*(public|private|protected)\s+.*\(.*\)\s*(throws [\w, ]+)?\s*\{/, "A method: a named recipe inside the class."], [/^\s*(if|else if)\s*\(/, "if: choose a path by a condition."], [/^\s*else/, "else: the other path."],
    [/^\s*(for|while)\s*\(/, "A loop: repeat these lines."], [/^\s*try\b/, "try: run risky code."], [/^\s*\}?\s*catch\b/, "catch: handle the error here."], [/^\s*\}?\s*finally\b/, "finally: always runs."], [/^\s*throw\b/, "throw: raise an exception."], [/^\s*return\b/, "return: give back the answer."],
    [/\.stream\(\)/, "stream(): put the items on the conveyor belt."], [/\.filter\(/, "filter: keep only items that pass."], [/\.map\(/, "map: change each item."], [/\.collect\(|\.toList\(\)/, "collect: pack the results."], [/->|=>/, "An arrow function / lambda: a tiny recipe."],
    [/\bsignal\(|\bcomputed\(/, "A signal: a value that tells the page when it changes."], [/\binject\(/, "inject(): ask Angular for a service."], [/\.subscribe\(/, "subscribe: start listening for values."], [/selector:/, "selector: the HTML tag name for this component."], [/template(Url)?:/, "template: the HTML this component shows."],
    [/\{\{.*\}\}/, "{{ }}: show a value from the class on the page."], [/\(\w+\)=/, "( ): listen to an event like click."], [/\[\w+\]=/, "[ ]: bind a property to data."], [/@for|@if/, "Control flow: repeat or show/hide parts of the page."],
    [/^\s*[\w<>\[\], ]+\s+\w+\s*=.*;\s*$/, "Make a variable and put a value in it."], [/^\s*\}\s*;?\s*$/, "Close the block."],
  ];
  function explain(line) {
    const c = line.match(/(--|\/\/)\s?(.*)$/);
    const base = line.replace(/(--|\/\/).*$/, "");
    const hit = EXPLAIN.find(([re]) => re.test(base));
    if (c && c[2].trim()) return (hit ? hit[1] + " " : "") + "Note in the code: " + c[2].trim();
    return hit ? hit[1] : "This line continues the statement above.";
  }
  function walkGame(el, l) {
    const src = tidy(l);
    const lines = src.split("\n"), idx = lines.map((s, i) => [s, i]).filter(([s]) => s.trim() && !/^\s*(--|\/\/|\/\*|\*)/.test(s)).map(x => x[1]);
    if (idx.length < 2) { el.innerHTML = `<div class="small">No code to walk through in this lesson.</div>`; return; }
    el.innerHTML = `<div class="small">The robot reads the code one line at a time, like the computer does. Say each line out loud before you look at the note.</div><pre class="cw"><code></code></pre><div class="lab-msg" aria-live="polite"></div>${ctrlHtml()}`;
    function render(k) {
      const cur = idx[k];
      el.querySelector(".cw code").innerHTML = lines.map((s, i) => `<span class="ln ${i === cur ? "on" : cur != null && i < cur ? "past" : ""}">${esc(s) || " "}</span>`).join("\n");
      el.querySelector(".lab-msg").innerHTML = k < 0 ? "Press ▶ Play or →." : `<b>Line ${cur + 1}:</b> ${esc(explain(lines[cur]))}`;
      const on = el.querySelector(".cw .on"); if (on && k >= 0) { const pre = el.querySelector(".cw"); pre.scrollTop = on.offsetTop - pre.clientHeight / 2; }
    }
    const st = stepper(el.querySelector(".lab-ctrl"), idx.length, render, 2300);
    wire(el, () => st);
  }

  async function pickGame(el, l, ctx) {
    el.innerHTML = `<div class="small">Loading…</div>`;
    const S = await ctx.sql; if (!el.isConnected) return;
    if (!S) { el.innerHTML = `<div class="tip">The SQL engine couldn't load.</div>`; return; }
    const cands = [];
    if (l.viz && l.viz.type === "pipeline") cands.push(...l.viz.stages.slice(1).reverse().map(s => s[1]));
    if (l.task && l.task.check && l.task.check.sql) cands.push(l.task.check.sql);
    if (l.code && l.codeLang === "sql" && !PG.isPlsql(l.code)) cands.push(l.code);
    let chosen = null;
    for (const c of cands) {
      if (!/^\s*SELECT/i.test(c.split(";").filter(x => x.trim()).pop() || "")) continue;
      const d = PG.freshDb(S), r = PG.runSql(d, c); d.close();
      const last = r.results[r.results.length - 1];
      if (!r.error && last) { const ni = last.columns.findIndex(x => /^(name|kid)$/i.test(x)); if (ni >= 0 && last.values.length < 6 && last.values.length > 0) { chosen = { sql: c, names: new Set(last.values.map(v => v[ni])) }; break; } }
    }
    if (!chosen) { el.innerHTML = `<div class="small">No row-picking puzzle for this lesson. Try Fill the blanks.</div>`; return; }
    el.innerHTML = `<div class="small">Be the database! Read the query, then tick every kid who will appear in the answer.</div><pre class="jl-sql"><code>${esc(chosen.sql.trim())}</code></pre>
      <div class="pk">${KIDS.map((k, i) => `<label class="pk-k">${avatar(k.name, i)}<input type="checkbox" value="${esc(k.name)}"><b>${esc(k.name)}</b><small>class ${k.cls === null ? "NULL" : k.cls} · ${esc(k.city)} · ${k.marks}</small></label>`).join("")}</div>
      <div class="acts" style="padding:0"><button class="primary" data-k="check">✓ Check my rows</button></div><div class="pk-res" aria-live="polite"></div>`;
    el.addEventListener("click", e => {
      if (!e.target.closest("[data-k=check]")) return;
      let right = 0;
      el.querySelectorAll(".pk-k").forEach(lb => { const inp = lb.querySelector("input"), want = chosen.names.has(inp.value); lb.classList.remove("ok", "bad", "miss"); if (inp.checked === want) { right++; if (want) lb.classList.add("ok"); } else lb.classList.add(want ? "miss" : "bad"); });
      el.querySelector(".pk-res").innerHTML = right === KIDS.length ? `<span class="stamp ok">Perfect!</span> You thought exactly like the database.` : `<span class="stamp bad">${KIDS.length - right} to fix</span> Green = right, red = shouldn't be there, dashed = you missed this one. Read the WHERE again.`;
    });
  }

  function mountGames(el, l, ctx) {
    const games = [];
    if (blanksFor(l)) games.push(["fill", "🧩 Fill the blanks"]);
    if (tidy(l).split("\n").filter(x => x.trim() && !/^\s*(--|\/\/|\/\*|\*)/.test(x)).length >= 2) games.push(["walk", "👣 Code walk"]);
    if (l.id.startsWith("sql-")) games.push(["pick", "🎯 Be the database"]);
    if (!games.length) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<h3 style="font-size:26px">Play and remember</h3><div class="gtabs" role="tablist">${games.map(([k, n], i) => `<button role="tab" data-g="${k}" aria-selected="${i === 0}">${n}</button>`).join("")}</div><div class="gbody"></div>`;
    const body = el.querySelector(".gbody");
    const show = k => {
      el.querySelectorAll("[data-g]").forEach(b => b.setAttribute("aria-selected", b.dataset.g === k));
      const fresh = document.createElement("div"); body.replaceChildren(fresh);
      ({ fill: fillGame, walk: walkGame, pick: pickGame })[k](fresh, l, ctx);
    };
    el.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (b) show(b.dataset.g); });
    show(games[0][0]);
  }

  const trick = l => l.trick ? `<div class="note trick"><b class="t">🧠 Memory trick</b>${esc(l.trick)}</div>` : "";
  const docs = l => l.docs ? `<div class="note docs"><b class="t">📘 From the official docs</b><div class="small">${esc(l.docs.title)}</div><ul>${l.docs.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul><a href="${esc(l.docs.url)}" target="_blank" rel="noopener noreferrer">Open the official page ↗</a></div>` : "";

  root.LABS = { trick, docs, mountViz, mountGames, cleanup, _blanksFor: blanksFor, _joinSteps: joinSteps, _explain: explain };
})(window);
