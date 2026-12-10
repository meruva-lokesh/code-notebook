/* Cartoon people engine for the Code Notebook.
   One fixed cast of storybook characters, posed (never redrawn) in everyday scenes.
   TOON.mount(el, scene, opts) renders: animated mini-cartoon, comic panels, tap-to-ask.
   Scene spec: { bg, cast: {id: "role tag"}, panels: ["caption :: token | token | ..."] }
   Tokens: actor  -> "ravi 120 walk happy book < \"Hello!\""   (~"..." = thought)
           prop   -> "+door 520 \"6\""   "+laptop 300/250"  ("!" before id = glow)
           bg     -> "@library"            leave -> "-ravi" */
(function (root) {
  const NS = "http://www.w3.org/2000/svg", W = 640, H = 400, G = 352;
  const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const OUT = "#2b2b3a";

  /* ---------------- the cast (one source of truth) ---------------- */
  const CAST = {
    ravi: { name: "Ravi", kid: 1, skin: "#c68a5a", hair: "short", hc: "#1d1a1a", shirt: "#4a90e2", pants: "#2f3e5c", shorts: 1 },
    asha: { name: "Asha", kid: 1, skin: "#d9a273", hair: "braids", hc: "#2a1d17", dress: "#f5c542", shirt: "#f5c542" },
    kiran: { name: "Kiran", kid: 1, skin: "#a8714a", hair: "curly", hc: "#231a15", shirt: "#4caf7a", pants: "#3b3b3b", shorts: 1 },
    meena: { name: "Meena", kid: 1, skin: "#e0b088", hair: "ponytail", hc: "#3b2416", dress: "#ef7fa8", shirt: "#ef7fa8" },
    arjun: { name: "Arjun", kid: 1, skin: "#b97c52", hair: "spiky", hc: "#15110f", shirt: "#f08a3c", pants: "#3d405b", shorts: 1 },
    divya: { name: "Divya", kid: 1, skin: "#cf9466", hair: "bob", hc: "#2c1c14", dress: "#9b6fd6", shirt: "#9b6fd6", glasses: 1 },
    rao: { name: "Mrs. Rao", skin: "#c9905f", hair: "bun", hc: "#262020", dress: "#2e9e7a", shirt: "#2e9e7a", sash: "#f2c14e" },
    khan: { name: "Mr. Khan", skin: "#b47a4f", hair: "short", hc: "#3a3a3a", shirt: "#8d99ae", pants: "#3d405b", beard: 1, glasses: 1 },
    iyer: { name: "Ms. Iyer", skin: "#d8a77b", hair: "long", hc: "#1a1414", dress: "#d1495b", shirt: "#d1495b" },
    lata: { name: "Lata", skin: "#c58c5c", hair: "bun", hc: "#8a8a8a", dress: "#6c8ebf", shirt: "#6c8ebf", glasses: 1, sash: "#c9d6ea" },
    raju: { name: "Raju", skin: "#a96f44", hair: "bald", hc: "#2a2420", shirt: "#ffffff", pants: "#5c4033", apron: "#e9c46a", mustache: 1 },
    chef: { name: "Chef Babu", skin: "#d29b6c", hair: "short", hc: "#222", shirt: "#ffffff", pants: "#444b55", chefhat: 1, mustache: 1 },
    waiter: { name: "Vinod", skin: "#b88257", hair: "short", hc: "#1b1b1b", shirt: "#ffffff", vest: "#1f2a44", pants: "#1f2a44", bow: 1 },
    clerk: { name: "Mr. Das", skin: "#c08a5e", hair: "short", hc: "#2b2b2b", shirt: "#dfe9f5", pants: "#2f3e5c", tie: "#c0392b", glasses: 1 },
    guard: { name: "Gopal", skin: "#9c6a44", hair: "short", hc: "#1b1b1b", shirt: "#4a5a7a", pants: "#2f3e5c", cap: "#2f3e5c", mustache: 1, badge: 1 },
    postman: { name: "Postman", skin: "#b5794e", hair: "short", hc: "#1b1b1b", shirt: "#d9a441", pants: "#7a5230", cap: "#c0392b", bag: "#8b5a2b" },
    amma: { name: "Amma", skin: "#c98f60", hair: "long", hc: "#1d1512", dress: "#e76f51", shirt: "#e76f51", sash: "#2a9d8f" },
    appa: { name: "Appa", skin: "#a7744b", hair: "short", hc: "#1c1c1c", shirt: "#e9f1f7", pants: "#6b705c", mustache: 1 },
    dev: { name: "Dev", skin: "#b98258", hair: "spiky", hc: "#1a1a1a", shirt: "#3d5a80", pants: "#2b2d42", glasses: 1 },
    priya: { name: "Priya", skin: "#d6a070", hair: "ponytail", hc: "#2a1a12", dress: "#43aa8b", shirt: "#43aa8b" },
    sam: { name: "Sam", skin: "#9e6b45", hair: "curly", hc: "#161210", shirt: "#f4a261", pants: "#264653" },
    bot: { name: "Bit", robot: 1, body: "#7fb8e6" },
    bot2: { name: "Byte", robot: 1, body: "#f2a6c0" },
  };

  /* ---------------- drawing the people ---------------- */
  const ARM = { down: [10, -10], walk: [10, -10], wave: [10, -150], point: [10, -88], up: [165, -165], hold: [-38, 38], give: [10, -62], hip: [-28, 28], stop: [10, -120], shrug: [60, -60], carry: [-38, 38], sit: [10, -10] };
  function face(c, expr) {
    let m = "";
    if (expr === "talk") m = `<ellipse class="mouth talkm" cx="0" cy="-167" rx="6" ry="4.5" fill="#7a2e2e" stroke="${OUT}" stroke-width="1.6"/>`;
    else if (expr === "sad") m = `<path d="M-7,-164 Q0,-170 7,-164" fill="none" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>`;
    else if (expr === "wow") m = `<ellipse cx="0" cy="-166" rx="4.5" ry="6" fill="#7a2e2e" stroke="${OUT}" stroke-width="1.6"/>`;
    else if (expr === "think") m = `<path d="M-5,-166 L6,-168" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>`;
    else if (expr === "angry") m = `<path d="M-7,-164 Q0,-169 7,-164" fill="none" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>`;
    else m = `<path d="M-8,-170 Q0,-161 8,-170" fill="#fff" stroke="${OUT}" stroke-width="2.2" stroke-linecap="round"/>`;
    const brow = expr === "angry" ? `<path d="M-14,-195 L-5,-191 M14,-195 L5,-191" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/>`
      : expr === "sad" ? `<path d="M-14,-191 L-5,-194 M14,-191 L5,-194" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>`
      : expr === "wow" ? `<path d="M-14,-197 Q-9,-201 -4,-197 M14,-197 Q9,-201 4,-197" fill="none" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>`
      : `<path d="M-14,-194 Q-9,-197 -4,-194 M14,-194 Q9,-197 4,-194" fill="none" stroke="${OUT}" stroke-width="2.2" stroke-linecap="round"/>`;
    const eyes = `<g class="eyes"><ellipse cx="-9" cy="-184" rx="3.2" ry="${expr === "wow" ? 4.8 : 4}" fill="${OUT}"/><ellipse cx="9" cy="-184" rx="3.2" ry="${expr === "wow" ? 4.8 : 4}" fill="${OUT}"/><circle cx="-8" cy="-185.5" r="1.1" fill="#fff"/><circle cx="10" cy="-185.5" r="1.1" fill="#fff"/></g>`;
    const gl = c.glasses ? `<g fill="rgba(255,255,255,.25)" stroke="${OUT}" stroke-width="2"><circle cx="-9" cy="-184" r="7"/><circle cx="9" cy="-184" r="7"/><path d="M-2,-185 L2,-185"/></g>` : "";
    const must = c.mustache ? `<path d="M-10,-172 Q-5,-176 0,-173 Q5,-176 10,-172 Q5,-170 0,-172 Q-5,-170 -10,-172Z" fill="${c.hc}" stroke="${OUT}" stroke-width="1"/>` : "";
    return `${brow}${eyes}${gl}<path d="M-2,-178 Q0,-174 3,-177" fill="none" stroke="${OUT}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="-15" cy="-172" r="4.5" fill="#ff8f8f" opacity=".45"/><circle cx="15" cy="-172" r="4.5" fill="#ff8f8f" opacity=".45"/>${must}${m}`;
  }
  function hairBack(c) {
    const h = c.hc;
    if (c.hair === "long") return `<path d="M-27,-188 Q-32,-150 -30,-128 L30,-128 Q32,-150 27,-188 Z" fill="${h}" stroke="${OUT}" stroke-width="2.4"/>`;
    if (c.hair === "ponytail") return `<path d="M20,-200 Q44,-196 40,-160 Q38,-146 30,-140 Q34,-160 22,-182 Z" fill="${h}" stroke="${OUT}" stroke-width="2.4"/>`;
    if (c.hair === "braids") return `<g fill="${h}" stroke="${OUT}" stroke-width="2"><path d="M-26,-180 Q-34,-160 -28,-136 L-22,-138 Q-26,-160 -20,-178Z"/><path d="M26,-180 Q34,-160 28,-136 L22,-138 Q26,-160 20,-178Z"/><circle cx="-26" cy="-133" r="4" fill="#e63946"/><circle cx="26" cy="-133" r="4" fill="#e63946"/></g>`;
    if (c.hair === "bob") return `<path d="M-29,-182 Q-31,-160 -24,-158 L24,-158 Q31,-160 29,-182 Z" fill="${h}" stroke="${OUT}" stroke-width="2.4"/>`;
    return "";
  }
  function hairFront(c) {
    const h = c.hc, s = `fill="${h}" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"`;
    switch (c.hair) {
      case "spiky": return `<path d="M-26,-184 L-28,-200 L-18,-198 L-16,-212 L-6,-203 L0,-216 L7,-203 L17,-211 L18,-198 L28,-199 L26,-184 Q14,-196 0,-196 Q-14,-196 -26,-184Z" ${s}/>`;
      case "curly": return `<g ${s}>${[[-22, -192], [-12, -203], [0, -207], [12, -203], [22, -192], [-26, -180], [26, -180]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join("")}</g>`;
      case "bun": return `<circle cx="0" cy="-212" r="10" ${s}/><path d="M-26,-182 Q-28,-210 0,-209 Q28,-210 26,-182 Q16,-197 0,-198 Q-16,-197 -26,-182Z" ${s}/>`;
      case "bald": return `<path d="M-25,-188 Q-27,-178 -24,-172 M25,-188 Q27,-178 24,-172" stroke="${h}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      case "long": case "ponytail": case "braids": case "bob":
        return `<path d="M-27,-180 Q-30,-211 0,-210 Q30,-211 27,-180 Q22,-194 8,-196 Q-2,-190 -12,-196 Q-22,-193 -27,-180Z" ${s}/>`;
      default: return `<path d="M-26,-184 Q-29,-210 0,-210 Q29,-210 26,-184 Q20,-197 4,-199 Q-14,-198 -26,-184Z" ${s}/>`;
    }
  }
  function hat(c) {
    let h = "";
    if (c.cap) h += `<path d="M-26,-196 Q-26,-218 0,-218 Q26,-218 26,-196 Z" fill="${c.cap}" stroke="${OUT}" stroke-width="2.4"/><path d="M14,-198 Q40,-198 42,-192 L10,-193Z" fill="${c.cap}" stroke="${OUT}" stroke-width="2.2"/>`;
    if (c.chefhat) h += `<path d="M-20,-204 Q-34,-226 -16,-232 Q-8,-250 6,-240 Q26,-246 26,-226 Q34,-214 20,-204 Z" fill="#fff" stroke="${OUT}" stroke-width="2.4"/><rect x="-20" y="-208" width="40" height="10" rx="3" fill="#fff" stroke="${OUT}" stroke-width="2.2"/>`;
    return h;
  }
  function arm(c, side, ang, item) {
    const sx = side * 27, sleeve = c.dress && !c.sash ? c.dress : c.shirt;
    return `<g class="armp" style="transform:translate(${sx}px,-146px) rotate(${ang}deg)"><g class="arm ${side < 0 ? "l" : "r"}">
      <path d="M-6.5,0 L6.5,0 L5.5,58 L-5.5,58Z" fill="${c.skin}" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M-8,-2 L8,-2 L7,24 L-7,24Z" fill="${sleeve}" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="0" cy="62" r="7.5" fill="${c.skin}" stroke="${OUT}" stroke-width="2.2"/>
      ${item ? `<g style="transform:translate(0px,66px) rotate(${-ang}deg)">${ITEMS[item] ? ITEMS[item]() : ""}</g>` : ""}</g></g>`;
  }
  function leg(c, side) {
    const x = side * 10, low = c.dress && !c.pants ? c.skin : c.shorts ? c.skin : c.pants;
    return `<g style="transform:translate(${x}px,-92px)"><g class="leg ${side < 0 ? "l" : "r"}">
      <path d="M-7.5,0 L7.5,0 L6.5,84 L-6.5,84Z" fill="${low}" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
      ${c.shorts ? `<path d="M-9,-2 L9,-2 L8.5,34 L-8.5,34Z" fill="${c.pants}" stroke="${OUT}" stroke-width="2.2"/>` : ""}
      <path d="M-9,80 Q-10,92 2,92 L14,92 Q18,86 8,80Z" fill="#3a2a22" stroke="${OUT}" stroke-width="2"/></g></g>`;
  }
  function person(c, pose, expr, item) {
    if (c.robot) return robot(c, pose, expr, item);
    const [la, ra] = ARM[pose] || ARM.down;
    const both = pose === "hold" || pose === "carry";
    const torso = c.dress ? c.dress : c.shirt;
    let body = `<ellipse cx="0" cy="2" rx="${c.kid ? 30 : 34}" ry="6" fill="rgba(0,0,0,.14)"/>`;
    body += `<g class="legs">${leg(c, -1)}${leg(c, 1)}</g>`;
    body += `<g class="upper">`;
    body += arm(c, -1, la, null);
    if (c.dress && !c.pants) body += `<path d="M-23,-112 L-40,-38 Q0,-30 40,-38 L23,-112Z" fill="${c.dress}" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>`;
    body += `<path d="M-25,-150 Q-30,-120 -24,-88 L24,-88 Q30,-120 25,-150 Q0,-158 -25,-150Z" fill="${torso}" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>`;
    if (c.vest) body += `<path d="M-24,-148 L-6,-148 L0,-120 L6,-148 L24,-148 Q29,-120 24,-90 L-24,-90 Q-29,-120 -24,-148Z" fill="${c.vest}" stroke="${OUT}" stroke-width="2"/>`;
    if (c.apron) body += `<path d="M-17,-132 L17,-132 L20,-50 L-20,-50Z" fill="${c.apron}" stroke="${OUT}" stroke-width="2.2"/><path d="M-17,-132 Q0,-150 17,-132" fill="none" stroke="${OUT}" stroke-width="2"/>`;
    if (c.sash) body += `<path d="M-25,-150 L-14,-152 L24,-96 L24,-88 L14,-88Z" fill="${c.sash}" stroke="${OUT}" stroke-width="2"/>`;
    if (c.tie) body += `<path d="M0,-150 L-5,-142 L0,-108 L5,-142Z" fill="${c.tie}" stroke="${OUT}" stroke-width="1.8"/>`;
    if (c.bow) body += `<path d="M-9,-153 L-9,-143 L0,-148 L9,-143 L9,-153 L0,-148Z" fill="#c0392b" stroke="${OUT}" stroke-width="1.6"/>`;
    if (c.badge) body += `<path d="M-15,-136 l3,6 6,1 -4.5,4 1,6 -5.5,-3 -5.5,3 1,-6 -4.5,-4 6,-1z" fill="#f2c14e" stroke="${OUT}" stroke-width="1.2"/>`;
    if (c.bag) body += `<path d="M-22,-150 L22,-96" stroke="${c.bag}" stroke-width="5"/><rect x="14" y="-104" width="26" height="22" rx="4" fill="${c.bag}" stroke="${OUT}" stroke-width="2.2"/>`;
    body += `<rect x="-6" y="-163" width="12" height="16" fill="${c.skin}" stroke="${OUT}" stroke-width="2"/>`;
    body += `<g class="head">${hairBack(c)}<circle cx="-25" cy="-180" r="5.5" fill="${c.skin}" stroke="${OUT}" stroke-width="2.2"/><circle cx="25" cy="-180" r="5.5" fill="${c.skin}" stroke="${OUT}" stroke-width="2.2"/>
      <circle cx="0" cy="-182" r="25" fill="${c.skin}" stroke="${OUT}" stroke-width="2.4"/>
      ${c.beard ? `<path d="M-24,-180 Q-24,-150 0,-148 Q24,-150 24,-180 Q20,-164 0,-162 Q-20,-164 -24,-180Z" fill="${c.hc}" stroke="${OUT}" stroke-width="2"/>` : ""}
      <g class="face">${face(c, expr)}</g>${hairFront(c)}${hat(c)}</g>`;
    body += arm(c, 1, ra, both ? null : item);
    if (both && item) body += `<g style="transform:translate(0px,-104px)">${ITEMS[item] ? ITEMS[item]() : ""}</g>`;
    body += `</g>`;
    return body;
  }
  function robot(c, pose, expr, item) {
    const [la, ra] = ARM[pose] || ARM.down, b = c.body;
    const a = (side, ang, it) => `<g class="armp" style="transform:translate(${side * 30}px,-140px) rotate(${ang}deg)"><g class="arm ${side < 0 ? "l" : "r"}"><rect x="-5" y="0" width="10" height="54" rx="5" fill="#b8c4d4" stroke="${OUT}" stroke-width="2.2"/><circle cx="0" cy="60" r="8" fill="${b}" stroke="${OUT}" stroke-width="2.2"/>${it ? `<g style="transform:translate(0px,66px) rotate(${-ang}deg)">${ITEMS[it] ? ITEMS[it]() : ""}</g>` : ""}</g></g>`;
    const both = pose === "hold" || pose === "carry";
    const mouth = expr === "talk" ? `<rect class="talkm" x="-8" y="-176" width="16" height="6" rx="3" fill="#7ff0c0"/>` : expr === "sad" ? `<path d="M-8,-170 Q0,-178 8,-170" stroke="#7ff0c0" stroke-width="3" fill="none"/>` : expr === "wow" ? `<circle cx="0" cy="-173" r="4" fill="#7ff0c0"/>` : `<path d="M-8,-176 Q0,-168 8,-176" stroke="#7ff0c0" stroke-width="3" fill="none"/>`;
    return `<ellipse cx="0" cy="2" rx="32" ry="6" fill="rgba(0,0,0,.14)"/>
      <g class="legs"><g style="transform:translate(-12px,-80px)"><g class="leg l"><rect x="-6" y="0" width="12" height="74" rx="5" fill="#b8c4d4" stroke="${OUT}" stroke-width="2.2"/><rect x="-11" y="70" width="22" height="12" rx="5" fill="#4a5568" stroke="${OUT}" stroke-width="2"/></g></g>
      <g style="transform:translate(12px,-80px)"><g class="leg r"><rect x="-6" y="0" width="12" height="74" rx="5" fill="#b8c4d4" stroke="${OUT}" stroke-width="2.2"/><rect x="-11" y="70" width="22" height="12" rx="5" fill="#4a5568" stroke="${OUT}" stroke-width="2"/></g></g></g>
      <g class="upper">${a(-1, la, null)}<rect x="-30" y="-150" width="60" height="74" rx="14" fill="${b}" stroke="${OUT}" stroke-width="2.4"/>
      <rect x="-16" y="-136" width="32" height="20" rx="4" fill="#fff" stroke="${OUT}" stroke-width="1.8"/><circle cx="-8" cy="-126" r="3" fill="#e63946"/><circle cx="0" cy="-126" r="3" fill="#f2c14e"/><circle cx="8" cy="-126" r="3" fill="#2a9d8f"/>
      <g class="head"><line x1="0" y1="-222" x2="0" y2="-206" stroke="${OUT}" stroke-width="2.4"/><circle class="ant" cx="0" cy="-225" r="5" fill="#e63946" stroke="${OUT}" stroke-width="2"/>
      <rect x="-30" y="-207" width="60" height="50" rx="14" fill="${b}" stroke="${OUT}" stroke-width="2.4"/><rect x="-22" y="-199" width="44" height="34" rx="9" fill="#1f2a44"/>
      <g class="eyes"><circle cx="-9" cy="-186" r="4.5" fill="#7ff0c0"/><circle cx="9" cy="-186" r="4.5" fill="#7ff0c0"/></g>${mouth}</g>
      ${a(1, ra, both ? null : item)}${both && item ? `<g style="transform:translate(0px,-100px)">${ITEMS[item] ? ITEMS[item]() : ""}</g>` : ""}</g>`;
  }

  /* ---------------- things people hold (drawn at 0,0) ---------------- */
  const s2 = `stroke="${OUT}" stroke-width="2" stroke-linejoin="round"`;
  const ITEMS = {
    book: () => `<rect x="-14" y="-10" width="28" height="22" rx="2" fill="#e63946" ${s2}/><rect x="-11" y="-7" width="22" height="16" fill="#fff4e0" ${s2}/>`,
    register: () => `<rect x="-18" y="-12" width="36" height="26" rx="2" fill="#2a5d9f" ${s2}/><path d="M-12,-5 H12 M-12,1 H12 M-12,7 H8" stroke="#fff" stroke-width="2"/>`,
    paper: () => `<path d="M-11,-14 H8 L12,-10 V14 H-11Z" fill="#fff" ${s2}/><path d="M-7,-6 H7 M-7,0 H7 M-7,6 H3" stroke="#9aa5b8" stroke-width="1.6"/>`,
    card: () => `<rect x="-13" y="-9" width="26" height="18" rx="3" fill="#fffdf6" ${s2}/><path d="M-8,-3 H8 M-8,3 H4" stroke="#e57373" stroke-width="2"/>`,
    ticket: () => `<path d="M-14,-8 H14 V-3 A3,3 0 0 0 14,3 V8 H-14 V3 A3,3 0 0 0 -14,-3Z" fill="#ffd84a" ${s2}/><text x="0" y="4" font-size="9" text-anchor="middle" font-weight="800" fill="${OUT}">#</text>`,
    plate: () => `<ellipse cx="0" cy="4" rx="17" ry="6" fill="#fff" ${s2}/><path d="M-10,2 Q0,-12 10,2Z" fill="#f4a261" ${s2}/>`,
    tray: () => `<rect x="-22" y="0" width="44" height="6" rx="2" fill="#b0b8c4" ${s2}/><path d="M-12,0 Q-6,-14 0,0 M2,0 Q8,-14 14,0" fill="#f4a261" ${s2}/>`,
    box: () => `<rect x="-15" y="-13" width="30" height="26" rx="2" fill="#d4a373" ${s2}/><path d="M-15,-4 H15 M0,-13 V-4" stroke="${OUT}" stroke-width="1.6"/>`,
    key: () => `<circle cx="-7" cy="0" r="6" fill="#f2c14e" ${s2}/><path d="M-1,0 H14 V5 M9,0 V4" fill="none" stroke="${OUT}" stroke-width="3"/>`,
    phone: () => `<rect x="-8" y="-13" width="16" height="26" rx="3" fill="#1f2a44" ${s2}/><rect x="-5" y="-9" width="10" height="16" fill="#8fd3ff"/>`,
    letter: () => `<rect x="-15" y="-10" width="30" height="20" rx="2" fill="#fff" ${s2}/><path d="M-15,-10 L0,2 L15,-10" fill="none" ${s2}/>`,
    cash: () => `<rect x="-16" y="-8" width="32" height="16" rx="2" fill="#8fd694" ${s2}/><circle cx="0" cy="0" r="4" fill="none" stroke="${OUT}" stroke-width="1.6"/>`,
    coin: () => `<circle cx="0" cy="0" r="9" fill="#f2c14e" ${s2}/><text x="0" y="4" font-size="10" text-anchor="middle" font-weight="800" fill="${OUT}">₹</text>`,
    laptop: () => `<rect x="-17" y="-14" width="34" height="22" rx="2" fill="#c9d3e0" ${s2}/><rect x="-14" y="-11" width="28" height="16" fill="#1f2a44"/><path d="M-21,8 H21 L18,13 H-18Z" fill="#9aa5b8" ${s2}/>`,
    pencil: () => `<path d="M-14,6 L10,-10 L14,-6 L-10,10Z" fill="#ffd84a" ${s2}/><path d="M-14,6 L-10,10 L-16,12Z" fill="${OUT}"/>`,
    eraser: () => `<rect x="-12" y="-6" width="24" height="12" rx="3" fill="#ff8fab" ${s2}/>`,
    stamp: () => `<rect x="-6" y="-16" width="12" height="14" rx="4" fill="#8d6e63" ${s2}/><rect x="-12" y="-2" width="24" height="8" rx="2" fill="#c0392b" ${s2}/>`,
    magnifier: () => `<circle cx="-3" cy="-3" r="9" fill="rgba(143,211,255,.5)" ${s2}/><path d="M4,4 L13,13" stroke="${OUT}" stroke-width="4" stroke-linecap="round"/>`,
    flag: () => `<path d="M-2,14 V-16" stroke="${OUT}" stroke-width="2.4"/><path d="M-2,-16 L16,-10 L-2,-4Z" fill="#e63946" ${s2}/>`,
    bell: () => `<path d="M-11,6 Q-11,-12 0,-12 Q11,-12 11,6Z" fill="#f2c14e" ${s2}/><circle cx="0" cy="9" r="3" fill="${OUT}"/>`,
    cup: () => `<path d="M-9,-8 H9 L7,10 H-7Z" fill="#fff" ${s2}/><path d="M9,-4 Q16,-2 8,5" fill="none" stroke="${OUT}" stroke-width="2"/>`,
    bulb: () => `<circle cx="0" cy="-4" r="10" fill="#fff3a0" ${s2}/><rect x="-5" y="5" width="10" height="8" fill="#9aa5b8" ${s2}/>`,
    sign: () => `<rect x="-16" y="-12" width="32" height="20" rx="3" fill="#fff" ${s2}/><path d="M-10,-4 H10 M-10,2 H6" stroke="#e57373" stroke-width="2"/>`,
    lock: () => `<rect x="-10" y="-4" width="20" height="16" rx="3" fill="#f2c14e" ${s2}/><path d="M-6,-4 V-9 Q0,-17 6,-9 V-4" fill="none" stroke="${OUT}" stroke-width="2.4"/>`,
    gift: () => `<rect x="-13" y="-10" width="26" height="22" fill="#e76f51" ${s2}/><path d="M0,-10 V12 M-13,0 H13" stroke="#ffd84a" stroke-width="3"/>`,
    list: () => `<rect x="-12" y="-15" width="24" height="30" rx="2" fill="#fff" ${s2}/><path d="M-7,-8 H7 M-7,-2 H7 M-7,4 H7 M-7,10 H3" stroke="#4a90e2" stroke-width="1.8"/>`,
    jar: () => `<rect x="-9" y="-12" width="18" height="24" rx="5" fill="rgba(143,211,255,.6)" ${s2}/><rect x="-10" y="-15" width="20" height="5" rx="2" fill="#e63946" ${s2}/>`,
  };

  /* ---------------- props (bottom-centred at x, y) ---------------- */
  function label(t, y) { if (!t) return ""; const w = Math.max(40, t.length * 8.6 + 18); return `<g class="plabel"><rect x="${-w / 2}" y="${y - 15}" width="${w}" height="24" rx="12" fill="#ffd84a" ${s2}/><text x="0" y="${y + 2}" text-anchor="middle" font-size="14" font-weight="800" fill="${OUT}">${esc(t)}</text></g>`; }
  function wrapText(t, n) { const out = []; let line = ""; for (const w of String(t).split(/\s+/)) { if ((line + " " + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + " " + w).trim(); } if (line) out.push(line); return out; }
  const BOOKC = ["#e63946", "#4a90e2", "#f2c14e", "#2a9d8f", "#9b6fd6", "#f08a3c"];
  const PROPS = {
    shelf: t => `<rect x="-60" y="-170" width="120" height="170" rx="4" fill="#a0673a" ${s2}/>${[0, 1, 2].map(r => `<rect x="-52" y="${-160 + r * 54}" width="104" height="46" fill="#7a4b26"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${-50 + i * 14.5}" y="${-156 + r * 54 + (i % 3) * 3}" width="12" height="${42 - (i % 3) * 3}" fill="${BOOKC[(i + r) % 6]}" stroke="${OUT}" stroke-width="1.2"/>`).join("")}`).join("")}${label(t, -186)}`,
    register: t => `<rect x="-46" y="-34" width="92" height="34" rx="4" fill="#2a5d9f" ${s2}/><rect x="-40" y="-30" width="80" height="24" fill="#fff4e0" ${s2}/><path d="M-34,-24 H34 M-34,-18 H34 M-34,-12 H20" stroke="#9aa5b8" stroke-width="1.6"/>${label(t, -50)}`,
    table: t => `<rect x="-70" y="-78" width="140" height="12" rx="3" fill="#c58b55" ${s2}/><rect x="-60" y="-66" width="10" height="66" fill="#a0673a" ${s2}/><rect x="50" y="-66" width="10" height="66" fill="#a0673a" ${s2}/>${label(t, -96)}`,
    desk: t => `<rect x="-60" y="-80" width="120" height="80" rx="4" fill="#c58b55" ${s2}/><rect x="-50" y="-66" width="44" height="22" rx="3" fill="#a0673a" ${s2}/><circle cx="-28" cy="-55" r="2.5" fill="${OUT}"/>${label(t, -98)}`,
    counter: t => `<rect x="-90" y="-100" width="180" height="100" rx="4" fill="#d9a066" ${s2}/><rect x="-96" y="-108" width="192" height="12" rx="3" fill="#a0673a" ${s2}/><path d="M-80,-80 H80 M-80,-50 H80" stroke="#b5814a" stroke-width="2"/>${label(t, -126)}`,
    door: t => `<rect x="-42" y="-200" width="84" height="200" rx="4" fill="#c88c58" ${s2}/><rect x="-32" y="-188" width="64" height="80" rx="3" fill="#b07642" ${s2}/><rect x="-32" y="-98" width="64" height="86" rx="3" fill="#b07642" ${s2}/><circle cx="28" cy="-100" r="4.5" fill="#f2c14e" ${s2}/>${t ? `<rect x="-22" y="-232" width="44" height="28" rx="5" fill="#fff" ${s2}/><text x="0" y="-212" text-anchor="middle" font-size="18" font-weight="800" fill="${OUT}">${esc(t)}</text>` : ""}`,
    board: t => { const L = wrapText(t || "", 27).slice(0, 4); return `<rect x="-170" y="-156" width="340" height="150" rx="6" fill="#2f5d50" stroke="#8b5a2b" stroke-width="8"/>${L.map((l, i) => `<text x="-150" y="${-120 + i * 30}" font-size="21" fill="#f4f1e8" font-family="Kalam, cursive">${esc(l)}</text>`).join("")}`; },
    cupboard: t => `<rect x="-55" y="-180" width="110" height="180" rx="4" fill="#8d6e63" ${s2}/><path d="M0,-176 V-4" stroke="${OUT}" stroke-width="2"/><circle cx="-8" cy="-90" r="4" fill="#f2c14e"/><circle cx="8" cy="-90" r="4" fill="#f2c14e"/>${label(t, -196)}`,
    box: t => `<rect x="-36" y="-56" width="72" height="56" rx="3" fill="#d4a373" ${s2}/><path d="M-36,-40 H36 M0,-56 V-40" stroke="${OUT}" stroke-width="1.8"/>${label(t, -72)}`,
    boxes: t => `${[[-40, 0], [0, 0], [40, 0], [-20, -46], [20, -46]].map(([x, y]) => `<rect x="${x - 19}" y="${y - 44}" width="38" height="44" rx="3" fill="#d4a373" ${s2}/>`).join("")}${label(t, -108)}`,
    cards: t => `${[0, 1, 2, 3].map(i => `<rect x="${-34 + i * 3}" y="${-46 - i * 6}" width="68" height="44" rx="4" fill="#fffdf6" ${s2}/>`).join("")}<path d="M-18,-60 H30 M-18,-50 H20" stroke="#e57373" stroke-width="2"/>${label(t, -82)}`,
    laptop: t => `<rect x="-36" y="-50" width="72" height="44" rx="3" fill="#c9d3e0" ${s2}/><rect x="-31" y="-45" width="62" height="34" fill="#1f2a44"/><path d="M-24,-36 H8 M-24,-28 H18 M-24,-20 H0" stroke="#7ff0c0" stroke-width="2.4"/><path d="M-44,-6 H44 L40,0 H-40Z" fill="#9aa5b8" ${s2}/>${label(t, -66)}`,
    server: t => `<rect x="-38" y="-190" width="76" height="190" rx="6" fill="#3d4a5c" ${s2}/>${[0, 1, 2, 3, 4].map(i => `<rect x="-30" y="${-180 + i * 36}" width="60" height="28" rx="3" fill="#56657a" ${s2}/><circle class="blink" cx="18" cy="${-166 + i * 36}" r="3.5" fill="${["#7ff0c0", "#f2c14e", "#7ff0c0", "#e63946", "#7ff0c0"][i]}"/>`).join("")}${label(t, -206)}`,
    sign: t => { const L = wrapText(t || "", 14).slice(0, 3), w = Math.max(90, Math.max(...L.map(l => l.length)) * 10 + 24); return `<rect x="-4" y="-110" width="8" height="110" fill="#8b5a2b" ${s2}/><rect x="${-w / 2}" y="${-150}" width="${w}" height="${16 + L.length * 22}" rx="6" fill="#fffdf6" ${s2}/>${L.map((l, i) => `<text x="0" y="${-128 + i * 22}" text-anchor="middle" font-size="17" font-weight="800" fill="${OUT}">${esc(l)}</text>`).join("")}`; },
    bin: t => `<path d="M-24,-60 H24 L19,0 H-19Z" fill="#6c8ebf" ${s2}/><rect x="-28" y="-66" width="56" height="8" rx="3" fill="#56657a" ${s2}/>${label(t, -82)}`,
    plant: () => `<path d="M-16,-34 H16 L12,0 H-12Z" fill="#d17a4a" ${s2}/><path d="M0,-34 Q-24,-70 -6,-90 Q2,-60 0,-34 Q14,-74 30,-80 Q24,-50 0,-34" fill="#4caf7a" ${s2}/>`,
    chair: () => `<rect x="-24" y="-100" width="10" height="100" fill="#a0673a" ${s2}/><rect x="-24" y="-50" width="50" height="10" fill="#c58b55" ${s2}/><rect x="16" y="-40" width="8" height="40" fill="#a0673a" ${s2}/>`,
    token: t => `<rect x="-30" y="-150" width="60" height="150" rx="10" fill="#e63946" ${s2}/><rect x="-20" y="-136" width="40" height="28" rx="4" fill="#1f2a44"/><text x="0" y="-115" text-anchor="middle" font-size="18" font-weight="800" fill="#7ff0c0">${esc(t || "042")}</text><rect x="-14" y="-90" width="28" height="6" rx="2" fill="#1f2a44"/>`,
    stove: t => `<rect x="-60" y="-80" width="120" height="80" rx="4" fill="#d0d6de" ${s2}/><rect x="-60" y="-90" width="120" height="12" rx="3" fill="#56657a" ${s2}/><path d="M-30,-96 Q-30,-112 -22,-120 M22,-96 Q30,-112 22,-122" stroke="#f4a261" stroke-width="3" fill="none" class="steam"/><ellipse cx="-26" cy="-94" rx="22" ry="6" fill="#3d4a5c" ${s2}/><ellipse cx="26" cy="-94" rx="22" ry="6" fill="#3d4a5c" ${s2}/>${label(t, -136)}`,
    belt: t => `<rect x="-140" y="-56" width="280" height="22" rx="11" fill="#3d4a5c" ${s2}/>${[-120, -80, -40, 0, 40, 80, 120].map(x => `<circle cx="${x}" cy="-45" r="7" fill="#9aa5b8" ${s2}/>`).join("")}<rect x="-130" y="-34" width="10" height="34" fill="#56657a"/><rect x="120" y="-34" width="10" height="34" fill="#56657a"/>${label(t, -72)}`,
    gate: t => `<rect x="-110" y="-180" width="14" height="180" fill="#56657a" ${s2}/><rect x="96" y="-180" width="14" height="180" fill="#56657a" ${s2}/>${[-80, -50, -20, 10, 40, 70].map(x => `<rect x="${x}" y="-150" width="6" height="150" fill="#9aa5b8"/>`).join("")}<rect x="-96" y="-156" width="192" height="10" fill="#9aa5b8" ${s2}/>${label(t, -196)}`,
    postbox: t => `<rect x="-24" y="-110" width="48" height="110" rx="20" fill="#e63946" ${s2}/><rect x="-14" y="-84" width="28" height="6" rx="2" fill="${OUT}"/>${label(t, -126)}`,
    safe: t => `<rect x="-50" y="-110" width="100" height="110" rx="6" fill="#56657a" ${s2}/><circle cx="0" cy="-55" r="18" fill="#9aa5b8" ${s2}/><path d="M0,-55 L10,-62" stroke="${OUT}" stroke-width="3"/>${label(t, -126)}`,
    pigeon: t => `<rect x="-80" y="-170" width="160" height="150" rx="4" fill="#a0673a" ${s2}/>${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => `<rect x="${-72 + c * 38}" y="${-162 + r * 46}" width="32" height="38" fill="#7a4b26" stroke="${OUT}" stroke-width="1.2"/><text x="${-56 + c * 38}" y="${-128 + r * 46}" text-anchor="middle" font-size="11" fill="#f4e3c3">${r * 4 + c}</text>`).join("")).join("")}${label(t, -186)}`,
    bulb: t => `<path d="M0,-200 V-150" stroke="${OUT}" stroke-width="2"/><circle cx="0" cy="-136" r="16" fill="#fff3a0" ${s2}/>${label(t, -100)}`,
    clock: () => `<circle cx="0" cy="-40" r="22" fill="#fff" ${s2}/><path d="M0,-40 V-54 M0,-40 H10" stroke="${OUT}" stroke-width="2.4"/>`,
    window: () => `<rect x="-60" y="-110" width="120" height="100" rx="4" fill="#bfe3ff" ${s2}/><path d="M0,-110 V-10 M-60,-60 H60" stroke="${OUT}" stroke-width="3"/>`,
    stage: t => `<rect x="-150" y="-26" width="300" height="26" fill="#a0673a" ${s2}/>${label(t, -44)}`,
    mirror: t => `<rect x="-40" y="-190" width="80" height="150" rx="40" fill="#cfe8ff" stroke="#c58b55" stroke-width="8"/><path d="M-18,-160 L-8,-170 M-22,-140 L-2,-160" stroke="#fff" stroke-width="4"/>${label(t, -206)}`,
    trolley: t => `<path d="M-40,-60 H40 L34,-20 H-34Z" fill="#9aa5b8" ${s2}/><circle cx="-24" cy="-10" r="9" fill="${OUT}"/><circle cx="24" cy="-10" r="9" fill="${OUT}"/>${[-24, -8, 8, 24].map(x => `<rect x="${x - 6}" y="-84" width="12" height="26" fill="${BOOKC[(x + 40) % 6]}" ${s2}/>`).join("")}${label(t, -100)}`,
    screen: t => { const L = wrapText(t || "", 18).slice(0, 4); return `<rect x="-110" y="-200" width="220" height="140" rx="8" fill="#1f2a44" ${s2}/><rect x="-6" y="-60" width="12" height="60" fill="#56657a"/>${L.map((l, i) => `<text x="-96" y="${-168 + i * 26}" font-size="18" fill="#7ff0c0" font-family="JetBrains Mono, monospace">${esc(l)}</text>`).join("")}`; },
    fence: t => `${[-90, -60, -30, 0, 30, 60, 90].map(x => `<path d="M${x - 8},0 V-70 L${x},-82 L${x + 8},-70 V0Z" fill="#fffdf6" ${s2}/>`).join("")}<rect x="-100" y="-56" width="200" height="8" fill="#e8dcc4" ${s2}/>${label(t, -98)}`,
    cake: t => `<rect x="-36" y="-50" width="72" height="50" rx="6" fill="#f9c6d3" ${s2}/><path d="M-36,-36 Q-24,-28 -12,-36 Q0,-28 12,-36 Q24,-28 36,-36" fill="none" stroke="#fff" stroke-width="4"/><rect x="-3" y="-70" width="6" height="20" fill="#8fd3ff" ${s2}/><path d="M0,-78 Q4,-72 0,-70 Q-4,-72 0,-78" fill="#ffb703"/>${label(t, -92)}`,
    car: t => `<path d="M-70,-20 V-44 Q-60,-50 -40,-52 L-24,-74 H30 L48,-52 Q66,-50 70,-40 V-20Z" fill="#4a90e2" ${s2}/><circle cx="-40" cy="-16" r="14" fill="${OUT}"/><circle cx="40" cy="-16" r="14" fill="${OUT}"/><path d="M-18,-70 H6 V-52 H-30Z M12,-70 H26 L40,-52 H12Z" fill="#cfe8ff" ${s2}/>${label(t, -90)}`,
    tv: t => `<rect x="-70" y="-150" width="140" height="96" rx="8" fill="#1f2a44" ${s2}/><rect x="-60" y="-140" width="120" height="76" fill="#8fd3ff"/><text x="0" y="-96" text-anchor="middle" font-size="16" font-weight="800" fill="${OUT}">${esc(t || "NEWS")}</text><rect x="-30" y="-54" width="60" height="54" fill="#a0673a" ${s2}/>`,
    speaker: t => `<rect x="-24" y="-90" width="48" height="90" rx="6" fill="#3d4a5c" ${s2}/><circle cx="0" cy="-60" r="13" fill="#9aa5b8" ${s2}/><circle cx="0" cy="-24" r="8" fill="#9aa5b8" ${s2}/>${label(t, -106)}`,
    tree: () => `<rect x="-10" y="-90" width="20" height="90" fill="#8b5a2b" ${s2}/><circle cx="0" cy="-130" r="50" fill="#57b26a" ${s2}/><circle cx="-26" cy="-108" r="28" fill="#4caf7a" ${s2}/><circle cx="26" cy="-110" r="28" fill="#4caf7a" ${s2}/>`,
  };

  /* ---------------- backgrounds ---------------- */
  const wall = (c, f) => `<rect width="${W}" height="${H}" fill="${c}"/><rect y="330" width="${W}" height="70" fill="${f}"/><path d="M0,330 H${W}" stroke="${OUT}" stroke-width="2.5" opacity=".7"/>`;
  const BG = {
    classroom: () => wall("#f6e7c8", "#c89f6c") + `<rect x="150" y="40" width="340" height="150" rx="6" fill="#2f5d50" stroke="#8b5a2b" stroke-width="8"/><path d="M180,80 q20,-10 40,0 M240,74 h60 M180,110 h90" stroke="#f4f1e8" stroke-width="2.4" opacity=".55" fill="none"/><g transform="translate(560,120)">${PROPS.clock()}</g><g transform="translate(70,190)">${PROPS.window()}</g>`,
    library: () => wall("#eadcc0", "#b07d4f") + [70, 210, 430, 570].map(x => `<g transform="translate(${x},330)" opacity=".9">${PROPS.shelf()}</g>`).join("") + `<rect x="250" y="40" width="140" height="34" rx="6" fill="#fffdf6" ${s2}/><text x="320" y="63" text-anchor="middle" font-size="18" font-weight="800" fill="${OUT}">LIBRARY</text>`,
    shop: () => wall("#fde9c9", "#c9a27a") + `<path d="M0,0 H${W} V50 ${Array.from({ length: 16 }, (_, i) => `Q${i * 40 + 20},70 ${i * 40 + 40},50`).join(" ")} V0Z" fill="#e63946" ${s2}/>${Array.from({ length: 8 }, (_, i) => `<path d="M${i * 80 + 20},0 V50" stroke="#fff" stroke-width="16" opacity=".55"/>`).join("")}` + [0, 1].map(r => `<rect x="30" y="${110 + r * 70}" width="580" height="10" fill="#a0673a" ${s2}/>${Array.from({ length: 12 }, (_, i) => `<g transform="translate(${60 + i * 48},${100 + r * 70})">${ITEMS.jar()}</g>`).join("")}`).join(""),
    restaurant: () => wall("#fbe3d0", "#a9744f") + `<rect x="230" y="40" width="180" height="110" rx="6" fill="#2f3e46" stroke="#8b5a2b" stroke-width="6"/><text x="320" y="70" text-anchor="middle" font-size="18" fill="#ffd84a" font-family="Kalam, cursive">MENU</text><text x="320" y="96" text-anchor="middle" font-size="14" fill="#fff" font-family="Kalam, cursive">Dosa ₹40 · Idli ₹30</text><text x="320" y="120" text-anchor="middle" font-size="14" fill="#fff" font-family="Kalam, cursive">Pongal ₹45 · Tea ₹10</text>` + [0, 1, 2, 3, 4].map(i => `<circle cx="${80 + i * 120}" cy="20" r="10" fill="#ffd84a" opacity=".8"/>`).join(""),
    bank: () => wall("#e3ecf5", "#9aa5b8") + `<rect x="0" y="40" width="${W}" height="30" fill="#2a5d9f"/><text x="320" y="62" text-anchor="middle" font-size="18" font-weight="800" fill="#fff">CITY BANK</text>` + [120, 320, 520].map(x => `<rect x="${x - 70}" y="110" width="140" height="120" rx="4" fill="rgba(191,227,255,.6)" ${s2}/><text x="${x}" y="100" text-anchor="middle" font-size="13" font-weight="800" fill="${OUT}">COUNTER</text>`).join(""),
    office: () => wall("#e6eef2", "#8e9aaf") + `<g transform="translate(110,200)">${PROPS.window()}</g><g transform="translate(530,200)">${PROPS.window()}</g><g transform="translate(320,120)">${PROPS.clock()}</g><g transform="translate(600,330)">${PROPS.plant()}</g>`,
    home: () => wall("#fde2e4", "#c9a27a") + `<g transform="translate(160,210)">${PROPS.window()}</g><path d="M90,90 Q100,150 90,200 M230,90 Q220,150 230,200" stroke="#e76f51" stroke-width="16" fill="none" opacity=".7"/><rect x="400" y="250" width="200" height="60" rx="16" fill="#6c8ebf" ${s2}/><rect x="390" y="230" width="220" height="40" rx="16" fill="#7fa1d6" ${s2}/><ellipse cx="320" cy="370" rx="200" ry="16" fill="#f4a261" opacity=".5"/>`,
    kitchen: () => wall("#fff3d6", "#b5a48a") + Array.from({ length: 8 }, (_, i) => `<rect x="${i * 80 + 10}" y="40" width="70" height="80" rx="4" fill="#9cc5a1" ${s2}/>`).join("") + `<path d="M0,180 H${W}" stroke="#e0cfa8" stroke-width="40" opacity=".5"/>`,
    post: () => wall("#fff0d0", "#b48b5a") + `<rect x="0" y="40" width="${W}" height="30" fill="#e63946"/><text x="320" y="62" text-anchor="middle" font-size="18" font-weight="800" fill="#fff">POST OFFICE</text><g transform="translate(560,320)">${PROPS.pigeon()}</g>`,
    street: () => `<rect width="${W}" height="${H}" fill="#bfe3ff"/><circle cx="560" cy="70" r="34" fill="#ffd84a"/>` + [[40, 150, "#f4a261"], [180, 110, "#e76f51"], [420, 130, "#2a9d8f"], [530, 160, "#e9c46a"]].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="110" height="${330 - y}" fill="${c}" ${s2}/><rect x="${x + 20}" y="${y + 30}" width="26" height="26" fill="#fffdf6" ${s2}/><rect x="${x + 64}" y="${y + 30}" width="26" height="26" fill="#fffdf6" ${s2}/>`).join("") + `<rect y="330" width="${W}" height="70" fill="#8d99ae"/><path d="M0,365 H${W}" stroke="#fff" stroke-width="5" stroke-dasharray="30 22"/>`,
    station: () => `<rect width="${W}" height="${H}" fill="#cfe8ff"/><rect y="60" width="${W}" height="20" fill="#56657a"/>${[60, 220, 380, 540].map(x => `<rect x="${x}" y="80" width="12" height="250" fill="#56657a"/>`).join("")}<rect x="220" y="110" width="200" height="40" rx="5" fill="#1f2a44"/><text x="320" y="137" text-anchor="middle" font-size="17" fill="#ffd84a" font-family="JetBrains Mono, monospace">PLATFORM 1</text><rect y="330" width="${W}" height="70" fill="#c9b79c"/><path d="M0,336 H${W}" stroke="#ffd84a" stroke-width="6"/>`,
    playground: () => `<rect width="${W}" height="${H}" fill="#cdeeff"/><circle cx="80" cy="70" r="30" fill="#ffd84a"/><ellipse cx="460" cy="70" rx="60" ry="20" fill="#fff"/><rect y="300" width="${W}" height="100" fill="#8fd694"/><path d="M0,300 H${W}" stroke="${OUT}" stroke-width="2" opacity=".5"/><g transform="translate(570,300)">${PROPS.tree()}</g>`,
    lab: () => wall("#e4e8f0", "#7d8597") + [60, 150].map(x => `<g transform="translate(${x},330)">${PROPS.server()}</g>`).join("") + `<g transform="translate(560,330)">${PROPS.server()}</g><rect x="250" y="60" width="160" height="90" rx="6" fill="#1f2a44" ${s2}/><path d="M270,90 h60 M270,110 h100 M270,130 h40" stroke="#7ff0c0" stroke-width="4"/>`,
    stage: () => `<rect width="${W}" height="${H}" fill="#3d1f2e"/><path d="M0,0 H${W} V40 H0Z" fill="#9d2235"/><path d="M0,0 Q40,200 20,330 H0Z M${W},0 Q${W - 40},200 ${W - 20},330 H${W}Z" fill="#c1121f" ${s2}/><ellipse cx="320" cy="340" rx="260" ry="40" fill="#ffd84a" opacity=".18"/><rect y="330" width="${W}" height="70" fill="#7a4b26"/>`,
    hospital: () => wall("#eaf6f3", "#a8c5bf") + `<rect x="270" y="40" width="100" height="60" rx="6" fill="#fff" ${s2}/><path d="M320,52 V88 M302,70 H338" stroke="#e63946" stroke-width="10"/>`,
    cinema: () => `<rect width="${W}" height="${H}" fill="#1b1b2f"/><rect x="120" y="30" width="400" height="160" rx="6" fill="#e9f1f7" opacity=".9"/><rect y="330" width="${W}" height="70" fill="#5a2a3a"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${40 + i * 75}" y="280" width="50" height="50" rx="10" fill="#c1121f" ${s2}/>`).join("")}`,
  };

  const bgOf = b => (BG[b] || BG.classroom)() + `<rect width="${W}" height="330" fill="#fffdf6" opacity=".3"/>`;
  /* ---------------- parse the tiny scene language ---------------- */
  const POSES = new Set(Object.keys(ARM)), EXPRS = new Set(["happy", "talk", "sad", "wow", "think", "angry"]);
  function parsePanel(str, prev) {
    const [capRaw, rest = ""] = str.split("::");
    const p = { cap: capRaw.trim(), actors: {}, props: prev ? prev.props.map(x => ({ ...x, glow: false })) : [], bg: prev ? prev.bg : null };
    if (prev) for (const [id, a] of Object.entries(prev.actors)) p.actors[id] = { ...a, say: null, think: false, glow: false, pose: a.pose === "walk" ? "down" : a.pose };
    const toks = []; let cur = "", q = false;
    for (const ch of rest) { if (ch === '"') q = !q; if (ch === "|" && !q) { toks.push(cur); cur = ""; } else cur += ch; }
    toks.push(cur);
    for (let tok of toks.map(t => t.trim()).filter(Boolean)) {
      if (tok.startsWith("@")) { p.bg = tok.slice(1).trim(); p.props = []; continue; }
      if (tok.startsWith("-+")) { const pid = tok.slice(2).trim(); p.props = p.props.filter(x => x.id !== pid); continue; }
      if (tok.startsWith("-")) { delete p.actors[tok.slice(1).trim()]; continue; }
      const sm = tok.match(/(~?)"([^"]*)"/), say = sm ? sm[2] : null, think = sm ? sm[1] === "~" : false;
      tok = tok.replace(/~?"[^"]*"/, "").trim();
      const parts = tok.split(/\s+/);
      if (parts[0].startsWith("+")) {
        let id = parts[0].slice(1), glow = id.startsWith("!"); if (glow) id = id.slice(1);
        const [x, y] = (parts[1] || "320").split("/").map(Number);
        p.props = p.props.filter(q => !(q.id === id && q.x === x));
        p.props.push({ id, x, y: isNaN(y) ? (id === "board" ? 196 : G) : y, t: say, glow });
        continue;
      }
      let id = parts[0], glow = id.startsWith("!"); if (glow) id = id.slice(1);
      const a = p.actors[id] || { id, x: 320, pose: "down", expr: "happy", item: null, face: 1 };
      a.glow = glow; a.say = say; a.think = think;
      for (const w of parts.slice(1)) {
        if (/^\d+$/.test(w)) a.x = +w;
        else if (POSES.has(w)) a.pose = w;
        else if (EXPRS.has(w)) a.expr = w;
        else if (w === "<") a.face = -1; else if (w === ">") a.face = 1;
        else if (w === "noitem") a.item = null;
        else if (w === "behind") a.behind = true; else if (w === "front") a.behind = false;
        else if (ITEMS[w]) a.item = w;
      }
      p.actors[id] = a;
    }
    return p;
  }
  function parseScene(sc) { const out = []; let prev = null; for (const s of sc.panels) { const p = parsePanel(s, prev); if (!p.bg) p.bg = sc.bg; out.push(p); prev = p; } return out; }

  /* ---------------- bubbles ---------------- */
  function bubGeom(text, ax, headY) {
    const L = wrapText(text, 19), fs = 23, lh = 27;
    const w = Math.min(340, Math.max(70, Math.max(...L.map(l => l.length)) * fs * 0.52 + 26)), h = L.length * lh + 18;
    const bx = Math.max(6 - ax, Math.min(W - 6 - ax - w, -w / 2)), by = headY - h - 22;
    return { L, fs, lh, w, h, bx, by };
  }
  const headOf = a => { const c = CAST[a.id] || {}; return (c.robot ? -230 : c.chefhat ? -250 : -214) * (c.kid ? 0.84 : 1.02); };
  function layout(actors) {
    const placed = [], bub = {}, tag = {}, tags = [];
    for (const a of Object.values(actors).filter(a => a.say).sort((x, y) => x.x - y.x)) {
      const g = bubGeom(a.say, a.x, headOf(a));
      let x0 = a.x + g.bx, x1 = x0 + g.w, top = G + g.by, lift = 0, moved = true;
      while (moved) { moved = false; for (const r of placed) if (x0 < r.x1 + 4 && x1 > r.x0 - 4 && top - lift < r.bot + 4 && top - lift + g.h > r.top - 4) { lift = top + g.h - r.top + 8; moved = true; } }
      lift = Math.min(lift, top - 4);
      placed.push({ x0, x1, top: top - lift, bot: top - lift + g.h }); bub[a.id] = lift;
    }
    for (const a of Object.values(actors).sort((x, y) => x.x - y.x)) {
      if (!CAST[a.id]) continue; const w = 110;
      const row = tags.some(t => t.row === 0 && Math.abs(t.x - a.x) < w) ? 1 : 0;
      tags.push({ x: a.x, row }); tag[a.id] = row;
    }
    return { bub, tag };
  }
  function bubble(text, think, ax, headY, lift = 0) {
    const g = bubGeom(text, ax, headY), { L, fs, lh, w, h, bx } = g; let by = g.by - lift;
    if (by + 0 < -G + 4) by = -G + 4;
    const tx = Math.max(bx + 16, Math.min(bx + w - 16, 0));
    const tail = think ? `<circle cx="${tx * 0.4}" cy="${headY - 12}" r="4" fill="#fff" ${s2}/><circle cx="${tx * 0.7}" cy="${headY - 20}" r="6" fill="#fff" ${s2}/>`
      : `<path d="M${tx - 9},${by + h - 2} L${tx * 0.3},${headY - 6} L${tx + 9},${by + h - 2}" fill="#fff" ${s2}/>`;
    return `<g class="bub">${think ? "" : tail}<rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="${think ? h / 2 : 14}" fill="#fff" stroke="${OUT}" stroke-width="2.4" ${think ? 'stroke-dasharray="6 4"' : ""}/>${think ? tail : `<path d="M${tx - 8},${by + h - 2.4} H${tx + 8}" stroke="#fff" stroke-width="4"/>`}
      ${L.map((l, i) => `<text x="${bx + w / 2}" y="${by + 16 + (i + 0.72) * lh - 4}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${OUT}">${esc(l)}</text>`).join("")}</g>`;
  }
  const tagOf = (sc, id) => sc.cast && sc.cast[id];
  function tagSvg(t, row = 0) { if (!t) return ""; const w = Math.min(230, t.length * 7.4 + 16), y = row ? 29 : 9; return `<g class="tag"><rect x="${-w / 2}" y="${y}" width="${w}" height="19" rx="9.5" fill="#1f2a44" opacity=".9"/><text x="0" y="${y + 13.5}" text-anchor="middle" font-size="13.5" font-weight="800" fill="#fff">${esc(t)}</text></g>`; }
  function actorSvg(a, sc, withBubble, lay) {
    const c = CAST[a.id]; if (!c) return "";
    const s = c.kid ? 0.84 : 1.02, headY = (c.robot ? -230 : c.chefhat ? -250 : -214) * s;
    return `<g class="actor ${a.glow ? "glow" : ""}" data-id="${a.id}" style="transform:translate(${a.x}px,${G}px)">
      ${a.glow ? `<ellipse class="ring" cx="0" cy="2" rx="46" ry="10" fill="none" stroke="#ffd84a" stroke-width="5"/>` : ""}
      <g class="hopper"><g class="flip" style="transform:scale(${a.face},1)"><g class="sc${a.expr === "talk" || (a.say && !a.think) ? " talking" : ""}" transform="scale(${s})">${person(c, a.pose, a.say && !a.think && a.expr === "happy" ? "talk" : a.expr, a.item)}</g></g></g>
      ${tagSvg(tagOf(sc, a.id), lay ? lay.tag[a.id] : 0)}${withBubble && a.say ? bubble(a.say, a.think, a.x, headY, lay ? lay.bub[a.id] || 0 : 0) : ""}</g>`;
  }
  function propSvg(p) { const f = PROPS[p.id]; return f ? `<g class="prop ${p.glow ? "glow" : ""}" data-prop="${p.id}" transform="translate(${p.x},${p.y})"><g class="pin-in">${f(p.t)}</g></g>` : ""; }
  function panelSvg(p, sc, cls) {
    const lay = layout(p.actors);
    return `<svg viewBox="0 0 ${W} ${H}" class="${cls}" role="img" aria-label="${esc(p.cap)}"><g class="bg">${bgOf(p.bg)}</g>
      <g class="actors back">${Object.values(p.actors).filter(a => a.behind).map(a => actorSvg(a, sc, true, lay)).join("")}</g><g class="props">${p.props.map(propSvg).join("")}</g><g class="actors front">${Object.values(p.actors).filter(a => !a.behind).sort((a, b) => (a.say ? 1 : 0) - (b.say ? 1 : 0)).map(a => actorSvg(a, sc, true, lay)).join("")}</g></svg>`;
  }

  /* ---------------- the player ---------------- */
  const TIMERS = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { TIMERS.delete(t); fn(); }, ms); TIMERS.add(t); return t; };
  function cleanup() { TIMERS.forEach(clearTimeout); TIMERS.clear(); }

  function mount(el, sc, opts = {}) {
    if (!sc || !sc.panels || !sc.panels.length) { el.hidden = true; return; }
    el.hidden = false;
    const panels = parseScene(sc);
    let mode = "watch", i = 0, playing = false;
    el.innerHTML = `<div class="tn-hd"><b>${esc(sc.title || "Story time")}</b><div class="tn-modes" role="tablist" aria-label="How to see the story">
        <button role="tab" data-v="watch" aria-selected="true">▶ Watch</button><button role="tab" data-v="comic" aria-selected="false">▦ Comic</button></div></div>
      <div class="tn-body"></div>`;
    const body = el.querySelector(".tn-body");
    function watch() {
      body.innerHTML = `<div class="tn-stage">${panelSvg({ ...panels[0], actors: {} , props: []}, sc, "tn-svg")}<div class="tn-tip" aria-live="polite"></div></div>
        <div class="tn-cap" aria-live="polite"></div>
        <div class="tn-ctrl"><button class="primary" data-t="play">▶ Play</button><button data-t="back" aria-label="Previous picture">←</button><button data-t="next" aria-label="Next picture">→</button>
        <span class="tn-dots">${panels.map((_, k) => `<button class="dot" data-k="${k}" aria-label="Picture ${k + 1}"></button>`).join("")}</span></div>
        <div class="small tn-hint">Tip: tap any person or thing in the picture to ask what it means in code.</div>`;
      i = -1; show(0, true);
    }
    function show(k, instant) {
      const svg = body.querySelector(".tn-svg"); if (!svg) return;
      const p = panels[k], prev = panels[i] || null;
      body.querySelector(".tn-tip").innerHTML = "";
      if (!prev || prev.bg !== p.bg || instant) svg.querySelector(".bg").innerHTML = bgOf(p.bg);
      const pg = svg.querySelector(".props"); pg.innerHTML = p.props.map(propSvg).join("");
      pg.querySelectorAll(".prop").forEach(n => n.classList.add("pin"));
      const lay = layout(p.actors);
      const front = svg.querySelector(".actors.front"), backL = svg.querySelector(".actors.back"); let maxMove = 0;
      const layerOf = a => (a.behind ? backL : front), findA = id => svg.querySelector(`.actor[data-id="${id}"]:not(.leave)`);
      // remove actors who left
      svg.querySelectorAll(".actor").forEach(n => { if (!p.actors[n.dataset.id]) { n.classList.add("leave"); later(() => n.remove(), 450); } });
      for (const a of Object.values(p.actors)) {
        const old = findA(a.id), fromX = old ? (prev && prev.actors[a.id] ? prev.actors[a.id].x : a.x) : a.x;
        const dist = Math.abs(fromX - a.x), dur = instant || RM() ? 0 : Math.min(2200, dist * 6.5);
        maxMove = Math.max(maxMove, dur);
        const tmp = document.createElementNS(NS, "g");
        tmp.innerHTML = actorSvg(dist > 4 && dur ? { ...a, x: fromX, pose: "walk", say: null, face: a.x > fromX ? 1 : -1 } : { ...a, say: null }, sc, false, lay);
        const n = tmp.firstElementChild;
        if (old) old.remove(); else n.classList.add("enter");
        layerOf(a).appendChild(n);
        if (dist > 4 && dur) {
          n.classList.add("walking");
          void n.getBoundingClientRect();
          n.style.transition = `transform ${dur}ms linear`; n.style.transform = `translate(${a.x}px,${G}px)`;
        }
      }
      i = k;
      const stamp = k;
      later(() => {
        if (i !== stamp) return;
        for (const a of Object.values(p.actors)) {
          const old = findA(a.id); if (!old) continue;
          const tmp = document.createElementNS(NS, "g"); tmp.innerHTML = actorSvg(a, sc, true, lay);
          const n = tmp.firstElementChild; if (a.say) n.classList.add("speaking"); old.replaceWith(n);
        }
        const said = Object.values(p.actors).filter(a => a.say);
        said.forEach(a => { const n = findA(a.id); if (n) layerOf(a).appendChild(n); });
      }, maxMove + 30);
      body.querySelector(".tn-cap").innerHTML = `<b>${k + 1}/${panels.length}</b> ${esc(p.cap)}`;
      body.querySelectorAll(".dot").forEach((d, j) => d.setAttribute("aria-current", j === k));
      body.querySelector("[data-t=back]").disabled = k === 0;
      body.querySelector("[data-t=next]").disabled = k === panels.length - 1;
      if (playing) {
        const words = (p.cap + " " + Object.values(p.actors).map(a => a.say || "").join(" ")).split(/\s+/).length;
        later(() => { if (!playing || i !== stamp) return; if (k < panels.length - 1) show(k + 1); else { playing = false; ctl(); } }, maxMove + Math.max(3200, words * 330));
      }
      ctl();
    }
    function ctl() { const b = body.querySelector("[data-t=play]"); if (b) b.textContent = playing ? "⏸ Pause" : i >= panels.length - 1 ? "↺ Watch again" : i <= 0 ? "▶ Play" : "▶ Continue"; }
    function comic() {
      playing = false; cleanup();
      body.innerHTML = `<div class="tn-comic">${panels.map((p, k) => `<figure class="tn-panel">${panelSvg(p, sc, "tn-psvg")}<figcaption><b>${k + 1}</b> ${esc(p.cap)}</figcaption></figure>`).join("")}</div>`;
    }
    el.addEventListener("click", e => {
      const v = e.target.closest("[data-v]");
      if (v) { mode = v.dataset.v; el.querySelectorAll("[data-v]").forEach(b => b.setAttribute("aria-selected", b === v)); cleanup(); playing = false; mode === "watch" ? watch() : comic(); return; }
      const t = e.target.closest("[data-t]");
      if (t) {
        if (t.dataset.t === "play") { if (playing) { playing = false; cleanup(); ctl(); return; } playing = true; cleanup(); if (i >= panels.length - 1) { i = -1; body.querySelectorAll(".actors").forEach(x => (x.innerHTML = "")); show(0); } else { const k = Math.max(0, i); i = -1; show(k, true); } }
        if (t.dataset.t === "next" && i < panels.length - 1) { playing = false; cleanup(); show(i + 1); }
        if (t.dataset.t === "back" && i > 0) { playing = false; cleanup(); show(i - 1, true); }
        return;
      }
      const d = e.target.closest(".dot"); if (d) { playing = false; cleanup(); show(+d.dataset.k, true); return; }
      if (mode !== "watch") return;
      const a = e.target.closest(".actor"), pr = e.target.closest(".prop"), tip = body.querySelector(".tn-tip");
      if (a && tip) {
        const c = CAST[a.dataset.id], role = tagOf(sc, a.dataset.id);
        tip.innerHTML = `<b>${esc(c.name)}</b>${role ? ` plays <b>${esc(role)}</b>` : " is just helping in this story"}.${sc.say && sc.say[a.dataset.id] ? " " + esc(sc.say[a.dataset.id]) : ""}`;
        a.classList.remove("hop"); void a.getBoundingClientRect(); a.classList.add("hop");
      } else if (pr && tip) {
        const p = panels[i].props.find(x => x.id === pr.dataset.prop);
        const what = (sc.things && sc.things[pr.dataset.prop]) || (p && p.t ? `This is "${p.t}".` : "");
        if (what) { tip.innerHTML = esc(what); pr.classList.remove("hopp"); void pr.getBoundingClientRect(); pr.classList.add("hopp"); }
      }
    });
    watch();
  }

  root.TOON = { mount, cleanup, CAST, PROPS, BG, ITEMS, _parse: parseScene };
})(window);
