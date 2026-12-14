/* Proof of skill: Debug Lab case studies, the PL/SQL mini project, and a progress report.
   Uses the page's store (localStorage) through ctx; nothing leaves the browser unless the user copies/downloads it. */
(function (root) {
  let C = null, CASES = null;
  const LV = { B: "Basic", I: "Intermediate", A: "Advanced", E: "Expert" };
  const REPO = "https://github.com/meruva-lokesh/code-notebook/tree/main/project";
  const FILES = ["README.md", "01_schema.sql", "02_log_pkg.sql", "03_pay_pkg_spec.sql", "04_pay_pkg_body_TODO.sql", "05_tests.sql", "06_cleanup.sql"];
  const MILESTONES = [
    "balance_of + lock_account (tests 01-02 pass)",
    "deposit (tests 03-05 pass)",
    "withdraw with logging (tests 06-07 pass)",
    "transfer, atomic and deadlock-safe (tests 08-10 pass)",
    "statement with SYS_REFCURSOR (test 11 passes)",
    "charge_monthly_fee with BULK COLLECT + FORALL (test 12 passes)",
    "NOTES.md with at least three real bugs you fixed, pushed to your GitHub",
  ];

  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TNAME = { sql: "SQL", plsql: "PL/SQL", way4: "Way4 lab" };
  const inl = t => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  const st = () => { const s = C.store; s.cases = s.cases || {}; s.project = s.project || { m: {}, notes: "" }; s.profile = s.profile || {}; return s; };
  async function cases() { if (!CASES) CASES = await fetch("cases.json").then(r => r.json()); return CASES; }
  const caseState = id => (st().cases[id] = st().cases[id] || { code: null, clues: 0, helped: false, checked: false, cause: "", fix: "", verify: "", solvedAt: null });
  const writeupDone = s => s.cause.trim().length >= 15 && s.fix.trim().length >= 15 && s.verify.trim().length >= 15;
  const isSolved = s => s.checked && writeupDone(s);

  function shell(title, inner) {
    C.side(false);
    return `<section class="page proof"><h1>${title}</h1>${inner}</section>`;
  }

  /* ---------- Debug Lab list ---------- */
  async function labView() {
    const list = await cases();
    const solved = list.filter(c => isSolved(caseState(c.id))).length;
    C.main(shell("Debug Lab", `
      <p class="lead">Real-looking bug tickets with broken SQL and PL/SQL. For each one: reproduce it, find the root cause, fix the code, then write a short report (cause, fix, how you verified). Solved cases with your write-ups appear in <a href="#report">My report</a>, which you can share with your manager.</p>
      <p class="dp-short"><b>In short:</b> ${solved} of ${list.length} cases solved. Use clues one at a time; revealing the model fix marks a case as "solved with help", so your report stays honest.</p>
      <div class="cards">${list.map(c => {
        const s = caseState(c.id);
        const tag = isSolved(s) ? (s.helped ? "✓ Solved with help" : "✓ Solved independently") : s.checked ? "Fixed: write-up missing" : "Open";
        return `<a class="card" href="#debug/${c.id}"><span class="tag">${c.track === "sql" ? "SQL · runs here" : c.track === "way4" ? "Way4 lab · your Oracle" : "PL/SQL · run in FreeSQL"}</span>
          <h3>${esc(c.title)}</h3><span class="sub">${esc(c.ticket)}</span>
          <span class="small"><span class="badge lv-${c.level.toLowerCase()}">${LV[c.level]}</span> ${tag}</span></a>`;
      }).join("")}</div>`));
  }

  /* ---------- one case ---------- */
  async function caseView(id) {
    const list = await cases();
    const c = list.find(x => x.id === id);
    if (!c) return labView();
    const s = caseState(id);
    const code = s.code != null ? s.code : c.code;
    const i = list.indexOf(c), next = list[i + 1];
    C.main(shell(`Case: ${esc(c.title)}`, `
      <div class="meta"><a href="#debug">← All cases</a> · ${TNAME[c.track]} · <span class="badge lv-${c.level.toLowerCase()}">${LV[c.level]}</span></div>
      <div class="dp dp-ticket"><h3 class="dp-h">🎫 The ticket</h3><p class="ticket">${esc(c.ticket)}</p></div>
      <div class="dp"><h3 class="dp-h">🔎 Investigate</h3>
        <p class="dp-lead">The code below has the bug. ${c.track === "sql" ? "Press ▶ Run to reproduce it here." : c.track === "way4" ? "Reproduce it on your mini-Way4 lab (VS Code → SQL Developer → MW4 connection)." : "Copy it into a FreeSQL worksheet (VS Code → SQL Developer) to reproduce it."} Change it in the box until it's fixed, then press ✓ Check.</p>
        <textarea class="ed dp-ed" id="cased" spellcheck="false" autocapitalize="off" aria-label="Code to fix">${esc(code)}</textarea>
        <div class="acts">${c.track === "sql" ? `<button id="crun">▶ Run</button>` : ""}<button class="primary" id="ccheck">✓ Check my fix</button><button id="cclue">💡 Next clue (${s.clues}/${c.clues.length})</button><button id="creset">Reset code</button><button data-copy="${esc(c.code)}">Copy original</button></div>
        <div id="cres" aria-live="polite"></div><div id="crunout"></div>
        <ol class="clues" id="clues">${c.clues.slice(0, s.clues).map(x => `<li>${inl(x)}</li>`).join("")}</ol>
      </div>
      <div class="dp"><h3 class="dp-h">📝 Your incident report</h3>
        <p class="dp-lead">Write it like you would for your team lead: short, specific, with evidence. Each box needs at least one full sentence.</p>
        <label class="fl" for="w-cause">Root cause (what exactly was wrong, and why it produced the symptom)</label>
        <textarea class="wr" id="w-cause">${esc(s.cause)}</textarea>
        <label class="fl" for="w-fix">Fix (what you changed)</label>
        <textarea class="wr" id="w-fix">${esc(s.fix)}</textarea>
        <label class="fl" for="w-verify">How you verified it (query, numbers, test output)</label>
        <textarea class="wr" id="w-verify">${esc(s.verify)}</textarea>
        <div class="acts"><button class="primary" id="wsave">Save report</button><span id="wres" class="small" aria-live="polite"></span></div>
      </div>
      <details class="dp-more" id="model"><summary>Show the model fix (marks this case as "solved with help")</summary>
        <pre class="dp-code"><code>${esc(c.fix)}</code></pre><p>${inl(c.answer)}</p></details>
      <div class="nav"><a href="#debug"><button>← All cases</button></a>${next ? `<a href="#debug/${next.id}"><button class="primary">${esc(next.title.slice(0, 30))} →</button></a>` : "<span></span>"}</div>`));
    const ed = document.getElementById("cased"), res = document.getElementById("cres");
    document.querySelector("[data-copy]").onclick = e => copy(c.code, e.target);
    ed.addEventListener("input", () => { s.code = ed.value; C.save(); });
    ed.addEventListener("keydown", e => { if (e.key === "Tab") { e.preventDefault(); const p = ed.selectionStart; ed.setRangeText("  ", p, ed.selectionEnd, "end"); } });
    document.getElementById("creset").onclick = () => { s.code = null; ed.value = c.code; C.save(); };
    document.getElementById("cclue").onclick = e => {
      if (s.clues < c.clues.length) { s.clues++; C.save(); document.getElementById("clues").insertAdjacentHTML("beforeend", `<li>${inl(c.clues[s.clues - 1])}</li>`); }
      e.target.textContent = `💡 Next clue (${s.clues}/${c.clues.length})`;
    };
    const run = document.getElementById("crun");
    if (run) run.onclick = () => C.runSql(ed.value, document.getElementById("crunout"));
    document.getElementById("ccheck").onclick = async () => {
      const r = C.check({ checks: c.checks, never: c.never, lang: "" }, ed.value);
      let ok = r.every(x => x.ok), extra = "";
      if (c.sql) {
        const lib = await C.sqlLib();
        if (lib) { const k = C.PG.checkSql(lib, ed.value, { sql: c.sql, ordered: !!c.ordered }); if (!k.ok) ok = false; extra = `<li class="${k.ok ? "" : "bad"}">${esc(k.msg)}</li>`; }
      }
      if (ok) { s.checked = true; s.solvedAt = s.solvedAt || new Date().toISOString().slice(0, 10); C.save(); }
      res.innerHTML = ok
        ? `<div class="stamp ok">Fixed</div><p>${c.track !== "sql" ? "Your code has the key parts of the fix. Run it " + (c.track === "way4" ? "on your mini-Way4 lab" : "in FreeSQL") + " to see it work, then" : "The result now matches the correct rows. Now"} write your incident report below.</p>`
        : `<div class="stamp bad">Not fixed yet</div><ul class="dp-checks">${r.map(x => `<li class="${x.ok ? "" : "bad"}">${x.ok ? "✓" : "✗"} ${inl(x.msg)}</li>`).join("")}${extra}</ul>`;
    };
    document.getElementById("wsave").onclick = () => {
      s.cause = document.getElementById("w-cause").value; s.fix = document.getElementById("w-fix").value; s.verify = document.getElementById("w-verify").value; C.save();
      document.getElementById("wres").textContent = writeupDone(s)
        ? (s.checked ? "Saved. This case now appears as solved in My report." : "Saved. Press ✓ Check my fix to confirm the code fix.")
        : "Saved, but each box needs at least one full sentence (15+ characters) to count.";
    };
    document.getElementById("model").addEventListener("toggle", e => { if (e.target.open && !s.helped) { s.helped = true; C.save(); } });
  }

  /* ---------- project ---------- */
  async function projectView() {
    const p = st().project;
    const done = MILESTONES.filter((_, i) => p.m[i]).length;
    C.main(shell("Project: Payments PL/SQL package", `
      <p class="lead">A realistic mini project you build yourself in FreeSQL: accounts, deposits, withdrawals, an atomic transfer, a statement cursor for Java, a bulk monthly-fee job, error logging, and automated tests. The schema, logger, package spec and tests are given; <b>you write the package body</b>, so the result is your own work.</p>
      <p class="dp-short"><b>In short:</b> run the given scripts, implement the TODOs until every test says PASS, and record the bugs you hit in NOTES.md. Progress: ${done} of ${MILESTONES.length} milestones.</p>
      <div class="dp"><h3 class="dp-h">✅ Milestones</h3><ol class="ms">${MILESTONES.map((m, i) => `<li><label><input type="checkbox" data-m="${i}" ${p.m[i] ? "checked" : ""}> ${esc(m)}</label></li>`).join("")}</ol></div>
      <div class="dp"><h3 class="dp-h">📂 Files</h3><p class="dp-lead">Open each file, copy it into a FreeSQL worksheet and run it with F5 (in this order). They're also in the GitHub repo: <a href="${REPO}" target="_blank" rel="noopener">project</a>.</p>
        <div id="pfiles">${FILES.map(f => `<details class="dp-more"><summary>📄 ${esc(f)}</summary><pre class="dp-code"><code data-file="${esc(f)}">Loading…</code></pre><div class="acts"><button data-dl="${esc(f)}">Download</button><button data-cp="${esc(f)}">Copy</button></div></details>`).join("")}</div></div>
      <div class="dp"><h3 class="dp-h">🗒️ My notes (bugs I hit and fixed)</h3><p class="dp-lead">Saved in this browser and included in My report. Copy them into NOTES.md in your repo.</p>
        <textarea class="wr" id="pnotes" style="min-height:180px" placeholder="Bug 1: transfer to 999 left Priya debited. Found by test 09b failing (expected 25000 got 24900). Cause: ... Fix: ... Verified: all tests PASS.">${esc(p.notes)}</textarea>
        <div class="acts"><button class="primary" id="psave">Save notes</button><span id="pres" class="small" aria-live="polite"></span></div></div>`));
    const texts = {};
    for (const f of FILES) fetch("project/" + f).then(r => r.text()).then(t => { texts[f] = t; const el = document.querySelector(`[data-file="${f}"]`); if (el) el.textContent = t; }).catch(() => {});
    document.querySelectorAll("[data-m]").forEach(cb => cb.onchange = () => { p.m[cb.dataset.m] = cb.checked; C.save(); });
    document.getElementById("pfiles").onclick = e => {
      const dl = e.target.closest("[data-dl]"), cp = e.target.closest("[data-cp]");
      if (dl && texts[dl.dataset.dl]) download(dl.dataset.dl, texts[dl.dataset.dl], "text/plain");
      if (cp && texts[cp.dataset.cp]) copy(texts[cp.dataset.cp], cp);
    };
    document.getElementById("psave").onclick = () => { p.notes = document.getElementById("pnotes").value; C.save(); document.getElementById("pres").textContent = "Saved."; };
  }

  /* ---------- report ---------- */
  async function reportData() {
    const s = st(), list = await cases();
    const tracks = C.tracks().map(t => {
      const L = C.data(t.id) || [];
      const by = { B: [0, 0], I: [0, 0], A: [0, 0], E: [0, 0] };
      for (const l of L) { const lv = (l.deep && l.deep.level) || "B"; by[lv][1]++; if (s.done[l.id]) by[lv][0]++; }
      const tasks = L.reduce((n, l) => n + ((l.deep && l.deep.tasks) || []).filter((_, k) => (s.solved || {})[l.id + "#" + k]).length, 0);
      return { name: t.name, done: L.filter(l => s.done[l.id]).length, total: L.length, by, tasks };
    });
    const cs = list.map(c => ({ c, s: caseState(c.id) })).filter(x => isSolved(x.s));
    return { s, tracks, cs, list, ms: MILESTONES.map((m, i) => [m, !!s.project.m[i]]) };
  }
  function toMarkdown(d, name) {
    const today = new Date().toISOString().slice(0, 10);
    let md = `# SQL & PL/SQL skills report${name ? ` — ${name}` : ""}\n\nGenerated ${today} from my Code Notebook progress (https://github.com/meruva-lokesh/code-notebook).\n\n## Lessons completed\n\n| Track | Done | Basic | Intermediate | Advanced | Expert | Coding tasks solved |\n|---|---|---|---|---|---|---|\n`;
    for (const t of d.tracks) md += `| ${t.name} | ${t.done}/${t.total} | ${t.by.B[0]}/${t.by.B[1]} | ${t.by.I[0]}/${t.by.I[1]} | ${t.by.A[0]}/${t.by.A[1]} | ${t.by.E[0]}/${t.by.E[1]} | ${t.tasks} |\n`;
    md += `\n## Debugging case studies (${d.cs.length} of ${d.list.length} solved)\n\n`;
    if (!d.cs.length) md += "_None solved yet._\n";
    for (const { c, s } of d.cs) md += `### ${c.title} (${TNAME[c.track]}, ${LV[c.level]})\n\n- **Ticket:** ${c.ticket}\n- **Root cause:** ${s.cause.trim()}\n- **Fix:** ${s.fix.trim()}\n- **Verified:** ${s.verify.trim()}\n- **Solved:** ${s.solvedAt || ""}${s.helped ? " (with help: model fix viewed)" : " (independently)"}\n\n`;
    md += `## Project: Payments PL/SQL package\n\n${d.ms.map(([m, ok]) => `- [${ok ? "x" : " "}] ${m}`).join("\n")}\n`;
    if (d.s.project.notes.trim()) md += `\n### Bugs I hit and fixed\n\n${d.s.project.notes.trim()}\n`;
    return md;
  }
  async function reportView() {
    const d = await reportData(), s = d.s;
    C.main(shell("My report", `
      <p class="lead">A summary of what you've completed, built from this browser's saved progress, with your own debugging write-ups. Copy it, download it as Markdown for your GitHub, or print it to PDF for your manager.</p>
      <div class="acts noprint"><label class="fl" for="rname" style="margin:0 8px 0 0">Your name on the report</label><input id="rname" class="inp" value="${esc(s.profile.name || "")}" placeholder="Meruva Lokesh">
        <button class="primary" id="rcopy">Copy as Markdown</button><button id="rdl">Download .md</button><button id="rprint">Print / Save as PDF</button></div>
      <div class="dp"><h3 class="dp-h">📚 Lessons completed</h3><div class="grid"><table><thead><tr><th>Track</th><th>Done</th><th>Basic</th><th>Intermediate</th><th>Advanced</th><th>Expert</th><th>Tasks solved</th></tr></thead><tbody>
        ${d.tracks.map(t => `<tr><td>${esc(t.name)}</td><td class="n">${t.done}/${t.total}</td>${["B", "I", "A", "E"].map(k => `<td class="n">${t.by[k][0]}/${t.by[k][1]}</td>`).join("")}<td class="n">${t.tasks}</td></tr>`).join("")}</tbody></table></div></div>
      <div class="dp"><h3 class="dp-h">🐞 Debugging case studies: ${d.cs.length} of ${d.list.length}</h3>
        ${d.cs.length ? d.cs.map(({ c, s }) => `<div class="rep"><b>${esc(c.title)}</b> <span class="badge lv-${c.level.toLowerCase()}">${LV[c.level]}</span> <span class="badge ${s.helped ? "" : "ok"}">${s.helped ? "with help" : "independent"}</span>
          <dl><dt>Ticket</dt><dd>${esc(c.ticket)}</dd><dt>Root cause</dt><dd>${esc(s.cause)}</dd><dt>Fix</dt><dd>${esc(s.fix)}</dd><dt>Verified</dt><dd>${esc(s.verify)}</dd></dl></div>`).join("")
        : `<p>No cases solved yet. Start in the <a href="#debug">Debug Lab</a>.</p>`}</div>
      <div class="dp"><h3 class="dp-h">🏗️ Project milestones</h3><ul class="ms">${d.ms.map(([m, ok]) => `<li>${ok ? "✅" : "⬜"} ${esc(m)}</li>`).join("")}</ul>
        ${s.project.notes.trim() ? `<h4>Bugs I hit and fixed</h4><pre class="notes">${esc(s.project.notes)}</pre>` : ""}</div>
      <p class="small">Honest by design: cases where you opened the model fix are labelled "with help", and the report only counts what you completed in this browser.</p>`));
    const nameEl = document.getElementById("rname");
    nameEl.oninput = () => { s.profile.name = nameEl.value; C.save(); };
    document.getElementById("rcopy").onclick = e => copy(toMarkdown(d, nameEl.value.trim()), e.target);
    document.getElementById("rdl").onclick = () => download("skills-report.md", toMarkdown(d, nameEl.value.trim()), "text/markdown");
    document.getElementById("rprint").onclick = () => window.print();
  }

  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function copy(text, btn) {
    const done = () => { const o = btn.textContent; btn.textContent = "Copied ✓"; setTimeout(() => (btn.textContent = o), 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(() => {}); else done();
  }

  root.PROOF = {
    init(ctx) { C = ctx; },
    async route(h) {
      if (h === "debug") return labView();
      if (h.startsWith("debug/")) return caseView(h.slice(6));
      if (h === "project") return projectView();
      if (h === "report") return reportView();
    },
    _cases: cases, _toMarkdown: toMarkdown,
  };
})(typeof window !== "undefined" ? window : globalThis);
