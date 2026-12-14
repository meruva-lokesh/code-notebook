/* Deep lessons: learn → see → try.
   DEEP.html(l, store)  -> HTML for all teaching sections
   DEEP.bind(root, l, store, save) -> wires the step-builder, guided blanks and tasks */
(function (root) {
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inl = t => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>");
  const para = t => String(t || "").split(/\n\n+/).map(p => `<p>${inl(p).replace(/\n/g, "<br>")}</p>`).join("");
  const norm = (s, c) => String(s || "").replace(c ? /(^|[^:"])\/\/[^\n]*/g : /--[^\n]*/g, c ? "$1 " : " ").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\s+/g, " ").trim();
  const LEVEL = ["Easy", "Medium", "Harder", "Challenge"];
  const LVL = { B: ["Basic", "lv-b"], I: ["Intermediate", "lv-i"], A: ["Advanced", "lv-a"], E: ["Expert", "lv-e"] };
  // one sentence per line: shorter, easier to scan
  const sentences = t => String(t || "").split(/\n\n+/).map(p => {
    if (/\n/.test(p)) return `<p>${inl(p).replace(/\n/g, "<br>")}</p>`;
    const raw = p.split(/(?<=[^.][.!?])\s+(?=[A-Z*`("'])/), parts = [];
    const odd = x => ((x.match(/\*\*/g) || []).length % 2) || ((x.match(/`/g) || []).length % 2);
    for (const x of raw) { if (parts.length && odd(parts[parts.length - 1])) parts[parts.length - 1] += " " + x; else parts.push(x); }
    return parts.length < 2 ? `<p>${inl(p)}</p>` : `<ul class="dp-sent">${parts.map(x => `<li>${inl(x)}</li>`).join("")}</ul>`;
  }).join("");
  const shortLine = t => t ? `<p class="dp-short"><b>In short:</b> ${inl(t)}</p>` : "";
  function autoShort(id, d) {
    if (d.shorts && d.shorts[id]) return d.shorts[id];
    const n = k => (d[k] || []).length;
    switch (id) {
      case "syntax": { const req = (d.parts || []).filter(p => p[1] === "required").map(p => "`" + p[0] + "`"); return req.length ? `you must always write ${req.join(", ")}; everything else is optional.` : "learn this shape once and reuse it."; }
      case "build": return `${n("build")} small steps; each one adds a single new idea (yellow lines).`;
      case "examples": { const dd = new Set((d.examples || []).map(e => e.data)); return `${n("examples")} complete example${n("examples") > 1 ? "s" : ""} on ${[...dd].map(x => x === "bank" ? "bank/payments" : "school").join(" and ")} data; read each line with its note.`; }
      case "mistakes": return `the ${n("mistakes")} errors beginners hit most, each with the real error and the fix.`;
      case "run": return "how to try this on your own laptop.";
      case "guided": return `fill the blanks to finish ${n("guided") > 1 ? "nearly-done programs" : "a nearly-done program"}.`;
      case "tasks": return `write ${n("tasks")} program${n("tasks") > 1 ? "s" : ""} yourself; hints unlock one at a time.`;
    }
    return "";
  }
  function glossHtml(d) {
    if (!d.gloss || !d.gloss.length) return "";
    return section("gloss", "📘", "New words in this lesson", `<dl class="dp-gl">${d.gloss.map(([w, m]) => `<div><dt>${inl(w)}</dt><dd>${inl(m)}</dd></div>`).join("")}</dl>`);
  }
  function flowHtml(d) {
    if (!d.flow || !d.flow.length) return "";
    return section("flow", "🗺️", "Picture it", `<ol class="dp-flow" aria-label="Diagram, step by step">${d.flow.map(([a, b], i) => `<li><span class="dp-fn">${i + 1}</span><b>${inl(a)}</b>${b ? `<small>${inl(b)}</small>` : ""}</li>`).join("")}</ol>`);
  }

  const RUN = {
    plsql: [
      "Open VS Code, click the **SQL Developer** icon on the left and connect to your **FreeSQL** connection.",
      "Open a new SQL worksheet for that connection.",
      "On the first line type `SET SERVEROUTPUT ON` so DBMS_OUTPUT lines are shown.",
      "Paste the code below it, then press **F5 (Run Script)** so the whole block runs, including the `/` line.",
      "Read the result in the **Script Output** panel at the bottom.",
    ],
    java: [
      "In VS Code, install the **Extension Pack for Java** (Microsoft) from the Extensions panel. It needs a JDK 17 or 21: if none is installed, press **Ctrl+Shift+P → Java: Install New JDK** (ask IT if installs are blocked).",
      "Create a folder, then a file whose name matches the public class, e.g. **Main.java**.",
      "Paste the code and click **Run** (the small link above `public static void main`), or press **F5**.",
      "The output appears in the **Terminal** panel at the bottom.",
    ],
    spring: [
      "Create the project at **start.spring.io** (Maven, Java 17, Spring Boot 3.x, add the dependencies named in the lesson), download and unzip it, then open the folder in VS Code with the **Extension Pack for Java** and **Spring Boot Extension Pack** installed.",
      "Put the class in `src/main/java/com/example/demo/` (same package as `DemoApplication`).",
      "Run the app from the **Spring Boot Dashboard** (or the Run link above `main` in DemoApplication). It starts on http://localhost:8080.",
      "Test endpoints with the **REST Client** or **Thunder Client** extension, or open GET URLs in the browser. Tests run with the **Testing** panel (flask icon).",
      "Your LTM project may use Spring Boot 2.7 + Java 8: then use `javax.*` instead of `jakarta.*` imports.",
    ],
    angular: [
      "You need Node.js and the Angular CLI (`npm install -g @angular/cli`). Create an app with `ng new school-app` (standalone components) and open it in VS Code with the **Angular Language Service** extension.",
      "Create pieces with `ng generate component student-card` (or `ng g c`), `ng g service student`.",
      "Run `ng serve` in the VS Code terminal and open http://localhost:4200. The page reloads when you save.",
      "Run tests with `ng test`. If Node can't be installed on the company laptop, practise on **stackblitz.com** (Angular template) in the browser.",
    ],
    way4: [
      "Install the **mini-Way4 lab** once (lesson 6): files are in the `way4lab/` folder of your GitHub repo **code-notebook** (download the repo as ZIP).",
      "In VS Code → **SQL Developer**, open your **MW4** connection (localhost:1521, service **FREEPDB1**) on your Oracle 23ai Free.",
      "Open a worksheet, type `SET SERVEROUTPUT ON` on the first line, paste the code and press **F5** (Run Script).",
      "Practice changes you don't want to keep: end with `ROLLBACK;`. To start fresh: `06_uninstall.sql` then `90_install_all.sql`.",
      "Test card numbers only. Never put company or real customer data into the lab.",
    ],
    concept: [],
    sql: [
      "Open VS Code → **SQL Developer** → connect to **FreeSQL** and open a worksheet.",
      "Paste the query. Press **Ctrl+Enter** to run the statement under the cursor (or **F5** to run everything).",
      "The rows appear in the **Query Result** panel.",
    ],
  };

  let CUR = null;
  function section(id, icon, title, inner, extra = "") {
    const sh = CUR && ["syntax", "build", "examples", "mistakes", "run", "guided", "tasks"].includes(id) ? shortLine(autoShort(id, CUR)) : "";
    return `<section class="dp dp-${id}" ${extra}><h3 class="dp-h"><span aria-hidden="true">${icon}</span> ${title}</h3>${sh}${inner}</section>`;
  }

  function syntaxHtml(d) {
    if (!d.syntax) return "";
    return section("syntax", "🧩", "The shape of the code",
      `<p class="dp-lead">Every ${esc(d.syntaxName || "piece")} follows this shape. Learn the shape first, then fill it in.</p>
      <pre class="dp-code"><code>${esc(d.syntax)}</code></pre>
      <div class="dp-parts" role="table" aria-label="Parts of the code">${(d.parts || []).map(([p, req, what]) => `
        <div class="dp-part" role="row"><code role="cell">${esc(p)}</code><span role="cell" class="badge ${req === "required" ? "req" : "opt"}">${req === "required" ? "Required" : "Optional"}</span><span role="cell">${inl(what)}</span></div>`).join("")}</div>`);
  }

  function buildHtml(d) {
    if (!d.build || !d.build.length) return "";
    return section("build", "🪜", "Build it up, one step at a time",
      `<p class="dp-lead">We start tiny and add one piece at a time. <b class="hl-key">Yellow lines</b> are new in each step.</p>
      <div class="dp-steps" role="tablist" aria-label="Build steps">${d.build.map((_, k) => `<button role="tab" data-bs="${k}" aria-selected="${k === 0}">Step ${k + 1}</button>`).join("")}</div>
      <div class="dp-bstage"></div>
      <div class="dp-bnav"><button data-bnav="-1">← Previous step</button><button class="primary" data-bnav="1">Next step →</button></div>`);
  }
  function buildStep(d, k) {
    const s = d.build[k], prev = k ? d.build[k - 1].code.split("\n").map(x => x.trim()) : [];
    const lines = s.code.split("\n");
    const used = {}; prev.forEach(x => (used[x] = (used[x] || 0) + 1));
    const code = lines.map(x => { const t = x.trim(); if (used[t]) { used[t]--; return `<span class="ln">${esc(x) || " "}</span>`; } return `<span class="ln ${k && t ? "new" : ""}">${esc(x) || " "}</span>`; }).join("\n");
    return `<div class="dp-say">${para(s.say)}</div><pre class="dp-code"><code>${code}</code></pre>
      ${s.out != null ? `<div class="dp-outl">What you see</div><pre class="dp-out"><code>${esc(s.out)}</code></pre>` : ""}`;
  }

  function exampleHtml(ex, k) {
    const rows = ex.lines.map(([c, n], i) => `<div class="dp-row"><span class="dp-no">${i + 1}</span><code class="dp-c">${esc(c) || " "}</code><span class="dp-n">${n ? inl(n) : ""}</span></div>`).join("");
    const src = ex.lines.map(x => x[0]).join("\n");
    return `<div class="dp-ex"><div class="dp-exh"><b>Example ${k + 1}: ${esc(ex.title)}</b><span class="badge ${ex.data === "bank" ? "bank" : "school"}">${ex.data === "bank" ? "🏦 Bank / payments" : "🏫 School"}</span></div>
      ${ex.intro ? `<div class="dp-say">${para(ex.intro)}</div>` : ""}
      <div class="dp-lines" aria-label="Code with line-by-line notes">${rows}</div>
      <div class="dp-exacts"><button data-copy="${esc(src)}">Copy code</button>${ex.run ? `<button class="primary" data-exrun="${esc(ex.run === true ? src : ex.run)}">▶ Run it here</button>` : ""}</div><div class="dp-exres"></div>
      ${ex.out != null ? `<div class="dp-outl">${ex.outLabel || "Output"}</div><pre class="dp-out"><code>${esc(ex.out)}</code></pre>` : ""}
      ${ex.after ? `<div class="dp-say">${para(ex.after)}</div>` : ""}</div>`;
  }
  const examplesHtml = d => !d.examples ? "" : section("examples", "🔍", "Worked examples, explained line by line",
    `<p class="dp-lead">Read each line of code together with its note. Then compare with the output.</p>${d.examples.map(exampleHtml).join("")}`);

  const mistakesHtml = d => !d.mistakes ? "" : section("mistakes", "⚠️", "Common mistakes (and how to fix them)",
    d.mistakes.map(([wrong, err, fix, why]) => `<div class="dp-mis"><div class="dp-wrong"><span class="badge bad">✗ Wrong</span><pre class="dp-code"><code>${esc(wrong)}</code></pre>${err ? `<div class="dp-err">${esc(err)}</div>` : ""}</div>
      <div class="dp-right"><span class="badge ok">✓ Right</span><pre class="dp-code"><code>${esc(fix)}</code></pre></div><div class="dp-why">${inl(why)}</div></div>`).join(""));

  function runHtml(d, t) {
    const steps = (d.runSteps || RUN[d.runKind || t] || RUN.sql).concat(d.runExtra || []);
    if (!steps.length) return "";
    const setup = (d.setup || []).map(([t, code]) => `<details class="dp-more"><summary>📋 ${esc(t)} (copy and run once)</summary><pre class="dp-code"><code>${esc(code)}</code></pre><button data-copy="${esc(code)}">Copy code</button></details>`).join("");
    return section("run", "💻", "Run it in your real setup", `<ol class="dp-run">${steps.map(s => `<li>${inl(s)}</li>`).join("")}</ol>${setup}`);
  }

  function guidedHtml(d) {
    if (!d.guided || !d.guided.length) return "";
    return section("guided", "✍️", "Guided practice: fill the missing pieces",
      `<p class="dp-lead">The program is almost finished. Type the missing word(s) in each box, then press Check.</p>` +
      d.guided.map((g, k) => {
        let i = 0;
        const code = esc(g.code).replace(/\[\[(.+?)\]\](?!\])/g, (_, a) => `<input class="gb" data-gi="${k}" data-bi="${i++}" data-ans="${esc(a)}" size="${Math.max(4, a.length + 1)}" aria-label="Blank ${i}" autocomplete="off" autocapitalize="off" spellcheck="false">`);
        return `<div class="dp-g" data-g="${k}"><div class="dp-gp"><b>${k + 1}.</b> ${inl(g.prompt)}</div><pre class="dp-code dp-gcode"><code>${code}</code></pre>
          <div class="acts"><button class="primary" data-gcheck="${k}">✓ Check</button><button data-gshow="${k}">Show answer</button></div><div class="dp-gres" aria-live="polite"></div>
          <div class="dp-gexp" hidden>${para(g.explain)}</div></div>`;
      }).join(""));
  }

  function tasksHtml(d, l, store) {
    if (!d.tasks || !d.tasks.length) return "";
    return section("tasks", "🎯", "Your turn: write it yourself",
      `<p class="dp-lead">Start with the easy one. Use the hints only when you're stuck: hint 1 points the way, hint 2 shows the shape, the last one shows the full answer with an explanation.</p>` +
      d.tasks.map((t, k) => {
        const key = l.id + "#" + k, draft = store.drafts[key] != null ? store.drafts[key] : t.starter || "";
        const solved = (store.solved || {})[key];
        return `<div class="dp-task" data-t="${k}"><div class="dp-th"><b>Task ${k + 1}</b><span class="badge lvl${k}">${LEVEL[Math.min(k, 3)]}</span>${solved ? `<span class="badge ok">✓ Solved</span>` : ""}</div>
          <div class="dp-tp">${inl(t.prompt)}</div>
          ${t.out ? `<div class="dp-outl">${t.sql ? "Expected result" : t.lang && !t.runSolution ? "Expected result" : "It should print"}</div><pre class="dp-out"><code>${esc(t.out)}</code></pre>` : ""}
          <textarea class="ed dp-ed" data-ed="${k}" spellcheck="false" autocapitalize="off" aria-label="Code editor for task ${k + 1}">${esc(draft)}</textarea>
          <div class="acts">${t.sql ? `<button data-trun="${k}">▶ Run</button>` : ""}<button class="primary" data-tcheck="${k}">✓ Check</button><button data-thint="${k}">💡 Hint</button><button data-treset="${k}">Reset</button></div>
          <div class="dp-tres" aria-live="polite"></div><div class="dp-trun"></div><div class="dp-hints"></div></div>`;
      }).join(""));
  }

  function html(l, store, t) {
    const d = l.deep; CUR = d;
    const lv = LVL[d.level];
    return {
      why: section("why", "❓", "Why do we need this?", `${lv ? `<span class="badge ${lv[1]}">Level: ${lv[0]}</span>` : ""}${shortLine(d.short)}${sentences(d.why)}`) + glossHtml(d) + flowHtml(d),
      body: syntaxHtml(d) + buildHtml(d) + examplesHtml(d),
      after: mistakesHtml(d) + runHtml(d, t) + guidedHtml(d) + tasksHtml(d, l, store),
    };
  }

  function check(t, code) {
    const n = norm(code, t.lang === "c");
    const res = (t.checks || []).map(([re, msg]) => ({ ok: new RegExp(re, "i").test(n), msg }));
    for (const [re, msg] of t.never || []) res.push({ ok: !new RegExp(re, "i").test(n), msg });
    return res;
  }

  function grid(r) {
    if (!r) return "";
    return `<div class="grid"><table><thead><tr>${r.columns.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${r.values.map(row => `<tr>${row.map(v => v === null ? `<td class="null">(null)</td>` : `<td class="${typeof v === "number" ? "n" : ""}">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  async function runHere(sqlP, src, target) {
    target.innerHTML = `<div class="small">Running…</div>`;
    const S = await sqlP;
    if (!S) { target.innerHTML = `<div class="tip">The SQL engine couldn't load. Try reloading the page.</div>`; return; }
    if (PG.isPlsql(src)) { target.innerHTML = `<div class="tip">This needs a real Oracle database: run it in FreeSQL.</div>`; return; }
    const db = PG.freshDb(S), out = PG.runSql(db, src); db.close();
    target.innerHTML = out.error ? `<span class="stamp bad">Error</span><div>${esc(out.error)}</div>`
      : !out.results.length ? `<div class="stamp ok">Done</div><div class="small">${out.changes} row(s) changed (in a practice copy).</div>`
      : out.results.map(grid).join("") + (out.notes && out.notes.length ? `<div class="small">Browser engine note: ${esc(out.notes.join(" · "))}</div>` : "");
  }
  function bind(el, l, store, save, sqlP) {
    const d = l.deep; if (!d) return;
    // build steps
    const bst = el.querySelector(".dp-bstage");
    if (bst) {
      let cur = 0;
      const show = k => { cur = Math.max(0, Math.min(d.build.length - 1, k)); bst.innerHTML = buildStep(d, cur); el.querySelectorAll("[data-bs]").forEach(b => b.setAttribute("aria-selected", +b.dataset.bs === cur)); el.querySelector("[data-bnav='-1']").disabled = cur === 0; el.querySelector("[data-bnav='1']").disabled = cur === d.build.length - 1; };
      el.addEventListener("click", e => { const b = e.target.closest("[data-bs]"); if (b) show(+b.dataset.bs); const n = e.target.closest("[data-bnav]"); if (n) show(cur + +n.dataset.bnav); });
      show(0);
    }
    const hintsShown = {};
    el.addEventListener("click", async e => {
      const xr = e.target.closest("[data-exrun]");
      if (xr) { runHere(sqlP, xr.dataset.exrun, xr.closest(".dp-ex").querySelector(".dp-exres")); return; }
      const trn = e.target.closest("[data-trun]");
      if (trn) { const box = trn.closest(".dp-task"); runHere(sqlP, box.querySelector("textarea").value, box.querySelector(".dp-trun")); return; }
      const cp = e.target.closest("[data-copy]");
      if (cp) { navigator.clipboard && navigator.clipboard.writeText(cp.dataset.copy).then(() => { cp.textContent = "✓ Copied"; setTimeout(() => (cp.textContent = "Copy code"), 1400); }, () => {}); return; }
      const gc = e.target.closest("[data-gcheck]"), gs = e.target.closest("[data-gshow]");
      if (gc || gs) {
        const k = +(gc || gs).dataset[gc ? "gcheck" : "gshow"], box = el.querySelector(`.dp-g[data-g="${k}"]`);
        let right = 0, total = 0;
        box.querySelectorAll(".gb").forEach(inp => {
          total++;
          if (gs) inp.value = inp.dataset.ans;
          const ok = inp.value.trim().replace(/\s+/g, " ").toLowerCase() === inp.dataset.ans.trim().toLowerCase();
          inp.classList.toggle("ok", ok); inp.classList.toggle("bad", !ok && inp.value.trim() !== ""); if (ok) right++;
        });
        box.querySelector(".dp-gres").innerHTML = gs ? `<span class="stamp">Answer shown</span> Read why below, then try the next one.` : right === total ? `<span class="stamp ok">All ${total} correct!</span>` : `<span class="stamp bad">${right} of ${total} correct</span> Red boxes need another look.`;
        if (gs || right === total) box.querySelector(".dp-gexp").hidden = false;
        return;
      }
      const tc = e.target.closest("[data-tcheck]"), th = e.target.closest("[data-thint]"), tr = e.target.closest("[data-treset]");
      if (tc || th || tr) {
        const k = +(tc || th || tr).dataset[tc ? "tcheck" : th ? "thint" : "treset"], t = d.tasks[k], box = el.querySelector(`.dp-task[data-t="${k}"]`), ed = box.querySelector("textarea"), key = l.id + "#" + k;
        if (tr) { ed.value = t.starter || ""; store.drafts[key] = ed.value; save(); box.querySelector(".dp-tres").innerHTML = ""; return; }
        if (th) {
          const n = hintsShown[k] = (hintsShown[k] || 0) + 1, hs = t.hints || [];
          const list = hs.slice(0, n).map((h, i) => `<div class="dp-hint"><b>Hint ${i + 1}</b> ${inl(h)}</div>`).join("");
          const full = n > hs.length ? `<div class="dp-hint full"><b>Full answer</b><pre class="dp-code"><code>${esc(t.solution)}</code></pre>${para(t.explain)}</div>` : "";
          box.querySelector(".dp-hints").innerHTML = list + full;
          th.textContent = n > hs.length ? "💡 All hints shown" : n === hs.length ? "💡 Show full answer" : "💡 Next hint"; th.disabled = n > hs.length;
          return;
        }
        const r = check(t, ed.value);
        if (t.sql && r.every(x => x.ok)) {
          const S = await sqlP;
          if (S) { const c = PG.checkSql(S, ed.value, { sql: t.sql, ordered: !!t.ordered }); r.push({ ok: c.ok, msg: c.ok ? "Your result matches the expected rows." : c.msg }); }
        }
        const ok = r.every(x => x.ok);
        box.querySelector(".dp-tres").innerHTML = ok
          ? `<span class="stamp ok">✓ Correct!</span> ${t.sql ? "Your query has the key parts and gives exactly the expected rows." : "Every key part is there." + (t.out ? " Now run it in FreeSQL and compare the output with the box above." : "")}`
          : `<span class="stamp bad">Not yet: ${r.filter(x => !x.ok).length} thing(s) to fix</span><ul class="dp-checks">${r.map(x => `<li class="${x.ok ? "ok" : "bad"}">${x.ok ? "✅" : "❌"} ${inl(x.msg)}</li>`).join("")}</ul>`;
        if (ok) { store.solved = store.solved || {}; store.solved[key] = 1; save(); const th2 = box.querySelector(".dp-th"); if (!th2.querySelector(".badge.ok")) th2.insertAdjacentHTML("beforeend", `<span class="badge ok">✓ Solved</span>`); }
      }
    });
    el.addEventListener("input", e => {
      const ed = e.target.closest("[data-ed]"); if (ed) { store.drafts[l.id + "#" + ed.dataset.ed] = ed.value; save(); }
      const gb = e.target.closest(".gb"); if (gb) gb.classList.remove("ok", "bad");
    });
    el.addEventListener("keydown", e => {
      const ed = e.target.closest("[data-ed]");
      if (ed && e.key === "Tab" && !e.shiftKey) { e.preventDefault(); const s = ed.selectionStart; ed.setRangeText("  ", s, ed.selectionEnd, "end"); }
    });
  }

  root.DEEP = { html, bind, LVL, _check: check, _norm: norm };
})(window);
