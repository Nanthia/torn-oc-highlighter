// ==UserScript==
// @name         Torn OC Role Highlighter
// @namespace    https://www.torn.com/
// @version      3.4.1
// @author       Nanthia, with help from UnicornKitty
// @description  OC helper: recommends the best open role by weight x CPR, checks your CPR against your faction's requirements (editable, remote-updatable), and lets you filter crimes by colour. Reads the page only - no Torn API key.
// @updateURL    https://raw.githubusercontent.com/Nanthia/torn-oc-highlighter/main/torn-oc-role-highlighter.user.js
// @downloadURL  https://raw.githubusercontent.com/Nanthia/torn-oc-highlighter/main/torn-oc-role-highlighter.user.js
// @match        https://www.torn.com/factions.php*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      *
// ==/UserScript==

(function () {
  'use strict';

  /* ==================================================================
   * SETTINGS YOU MAY WANT TO EDIT
   * ================================================================ */
  const SETTINGS = {
    dimUnqualified: true,      // fade open slots you do NOT qualify for
    includeFilledSlots: false, // true = also evaluate filled slots (testing only)
    debug: false,              // true = log decisions to the console
  };

  // Default remote config URL for everyone who installs this script.
  // Leave '' until you host the JSON file (see the Settings page for the format).
  // Users can also paste their own URL in Settings. The file can only change numbers - never code.
  const REMOTE_CONFIG_URL = 'https://docs.google.com/spreadsheets/d/1LNl6VmWSFhL0-UYseGwlx1d0tfyTbO6nGm-KCEmPvcc/export?format=csv&gid=1606687988';

  /* ==================================================================
   * BUILT-IN FACTION REQUIREMENTS (the "current setup")
   * key = lower-case crime name. Role keys are lower-case with "#" removed
   * ("Muscle #2" -> "muscle 2"). "rest" = every role not listed.
   * These are only the DEFAULTS - the Settings page and the remote file
   * both override them, and "Reset" always returns here.
   * ================================================================ */
  const BUILTIN = {
    // Catalogue of every OC 2.0 scenario. Empty roles = the faction has no rule yet: shown as "no rule", never guessed.
    'first aid and abet':       { name: 'First Aid and Abet', level: null, roles: {} },
    'mob mentality':            { name: 'Mob Mentality', level: 1, roles: {} },
    'pet project':              { name: 'Pet Project', level: null, roles: {} },
    'disorderly conduct':       { name: 'Disorderly Conduct', level: null, roles: {} },
    'thou shalt not steal':     { name: 'Thou Shalt Not Steal', level: null, roles: {} },
    'cash me if you can':       { name: 'Cash Me If You Can', level: null, roles: {} },
    'best of the lot':          { name: 'Best of the Lot', level: null, roles: {} },
    'stacking the deck':        { name: 'Stacking the Deck', level: null, roles: {} },
    'lock stock':               { name: 'Lock Stock', level: null, roles: {} },
    'manifest cruelty':         { name: 'Manifest Cruelty', level: null, roles: {} },
    'ace in the hole':          { name: 'Ace in the Hole', level: null, roles: {} },
    'gone fission':             { name: 'Gone Fission', level: null, roles: {} },
    'hostile takeover':         { name: 'Hostile Takeover', level: null, roles: {} },
    'crane reaction':           { name: 'Crane Reaction', level: null, roles: {} },
    'smoke and wing mirrors':   { name: 'Smoke and Wing Mirrors',   level: 3, roles: { 'car thief': 65, rest: 60 } },
    'market forces':            { name: 'Market Forces',            level: 3, roles: { enforcer: 63, negotiator: 63, muscle: 63, rest: 60 } },
    'gaslight the way':         { name: 'Gaslight the Way',         level: 3, roles: { rest: 60 } },

    'snow blind':               { name: 'Snow Blind',               level: 4, roles: { hustler: 68, imitator: 65, rest: 60 } },
    'stage fright':             { name: 'Stage Fright',             level: 4, roles: { sniper: 68, muscle: 65, rest: 60 } },
    'plucking the lotus petal': { name: 'Plucking the Lotus Petal', level: 4, roles: { muscle: 68, 'robber 2': 65, rest: 60 } },

    'guardian angels':          { name: 'Guardian Angels',          level: 5, roles: { rest: 65 } },
    'no reserve':               { name: 'No Reserve',               level: 5, roles: { techie: 65, rest: 60 } },
    'honey trap':               { name: 'Honey Trap',               level: 5, roles: { 'muscle 2': 67, 'muscle 1': 62, enforcer: 60, rest: 60 } },
    'counter offer':            { name: 'Counter Offer',            level: 5, roles: { robber: 65, rest: 60 } },

    'leave no trace':           { name: 'Leave No Trace',           level: 6, roles: { imitator: 68, rest: 60 } },
    'sneaky git grab':          { name: 'Sneaky Git Grab',          level: 6, roles: { pickpocket: 68, rest: 60 } },
    'bidding war':              { name: 'Bidding War',              level: 6, roles: { 'robber 3': 65, rest: 60 } },
    'dish it out':              { name: 'Dish It Out',              level: 6, roles: { assassin: 68, muscle: 65, rest: 60 } },

    'window of opportunity':    { name: 'Window of Opportunity',    level: 7, roles: { 'looter 2': 66, 'muscle 1': 65, rest: 60 } },
    'blast from the past':      { name: 'Blast from the Past',      level: 7, roles: { muscle: 65, engineer: 65, 'picklock 2': 40, rest: 55 } },
    'cleared for takeoff':      { name: 'Cleared for Takeoff',      level: 7, roles: {} },   // coming soon

    'ship happens':             { name: 'Ship Happens',             level: 8, roles: {} },   // coming soon
    'break the bank':           { name: 'Break the Bank',           level: 8, roles: { 'thief 2': 65, 'muscle 3': 65, robber: 58, 'muscle 1': 58, 'muscle 2': 58, 'thief 1': 55, rest: 55 } },
    'clinical precision':       { name: 'Clinical Precision',       level: 8, roles: { imitator: 67, cleaner: 60, rest: 55 } },
  };

  // Level 1 and 2 crimes use a CPR range instead of per-role rules.
  const BUILTIN_RANGES = { 1: { min: 20, max: 70 }, 2: { min: 55, max: 80 } };

  const ROLE_ALIASES = { engi: 'engineer' };

  /* ==================================================================
   * HELPERS
   * ================================================================ */
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const norm = (s) =>
    String(s || '').toLowerCase().replace(/#/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const normRole = (role) => { const r = norm(role); return ROLE_ALIASES[r] || r; };
  const pretty = (k) => String(k).replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const same = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
  function sortKeys(o) {
    if (Array.isArray(o)) return o.map(sortKeys);
    if (o && typeof o === 'object') return Object.keys(o).sort().reduce((r, k) => ((r[k] = sortKeys(o[k])), r), {});
    return o;
  }
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'hidden') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    });
    kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }

  /* ==================================================================
   * CONFIG LAYERS:  built-in defaults  <  remote file  <  your own edits
   * ================================================================ */
  const SCHEMA = 1;
  const mem = {};
  const store = {
    get(k) { try { if (typeof GM_getValue === 'function') return GM_getValue(k, null); } catch (e) { /* ignore */ } return mem[k] === undefined ? null : mem[k]; },
    set(k, v) { mem[k] = v; try { if (typeof GM_setValue === 'function') GM_setValue(k, v); } catch (e) { /* ignore */ } },
  };

  const cleanNum = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : undefined; };
  function cleanRoles(o) {
    const out = {};
    Object.keys(o && typeof o === 'object' ? o : {}).slice(0, 40).forEach((k) => {
      const key = k === 'rest' ? 'rest' : norm(k);
      const n = cleanNum(o[k]);
      if (key && n !== undefined) out[key] = n;
    });
    return out;
  }
  function cleanCrimes(o) {
    const out = {};
    Object.keys(o && typeof o === 'object' ? o : {}).slice(0, 80).forEach((k) => {
      const key = norm(k);
      const c = o[k];
      if (!key || !c || typeof c !== 'object') return;
      const lvl = parseInt(c.level, 10);
      out[key] = {
        name: typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0, 60) : pretty(key),
        level: lvl >= 1 && lvl <= 10 ? lvl : null,
        roles: cleanRoles(c.roles),
      };
    });
    return out;
  }
  function cleanRanges(o) {
    const out = {};
    [1, 2].forEach((l) => {
      const r = o && o[l];
      const min = r && cleanNum(r.min), max = r && cleanNum(r.max);
      if (min !== undefined && max !== undefined && min <= max) out[l] = { min, max };
    });
    return out;
  }
  const cleanLayer = (o) => ({ crimes: cleanCrimes(o && o.crimes), ranges: cleanRanges(o && o.ranges) });

  // Your own edits (saved by the userscript manager, never in browser cache).
  let local = { crimes: {}, ranges: {}, url: '' };
  (function loadLocal() {
    try {
      const raw = store.get('cfg');
      const o = raw ? JSON.parse(raw) : null;
      if (o && o.schema === SCHEMA) {
        local = { ...cleanLayer(o), url: typeof o.url === 'string' ? o.url : '' };
      }
    } catch (e) { /* corrupt data -> ignore, defaults are used */ }
  })();
  const persist = () => store.set('cfg', JSON.stringify({ schema: SCHEMA, crimes: local.crimes, ranges: local.ranges, url: local.url }));

  let remote = null; // { crimes, ranges, version, updated }
  const remoteStatus = { state: 'off', msg: '' };

  function buildConfig(withLocal) {
    const crimes = clone(BUILTIN);
    const ranges = clone(BUILTIN_RANGES);
    const apply = (layer) => {
      if (!layer) return;
      Object.keys(layer.crimes).forEach((k) => {
        const c = layer.crimes[k], prev = crimes[k] || {};
        crimes[k] = { name: c.name || prev.name || pretty(k), level: c.level != null ? c.level : (prev.level != null ? prev.level : null), roles: clone(c.roles) };
      });
      Object.keys(layer.ranges).forEach((l) => { ranges[l] = clone(layer.ranges[l]); });
    };
    apply(remote);
    if (withLocal !== false) apply(local);
    return { crimes, ranges };
  }
  let cfg = buildConfig();

  /* ------------------------------------------------------------------
   * REMOTE CONFIG LOADER (GET only, sends nothing about you)
   * ---------------------------------------------------------------- */
  const activeUrl = () => (local.url || REMOTE_CONFIG_URL || '').trim();

  function httpGet(url, cb) {
    let finished = false;
    const done = (err, text) => { if (!finished) { finished = true; cb(err, text); } };
    try {
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'GET', url, timeout: 8000, headers: { Accept: '*/*' },
          onload: (r) => (r.status >= 200 && r.status < 300 ? done(null, r.responseText) : done('HTTP ' + r.status)),
          onerror: () => done('network error'), ontimeout: () => done('timed out'),
        });
      } else {
        fetch(url, { cache: 'no-store' })
          .then((r) => (r.ok ? r.text() : Promise.reject('HTTP ' + r.status)))
          .then((t) => done(null, t), (e) => done(String(e)));
      }
    } catch (e) { done(String(e)); }
  }

  // Google Sheet (CSV) -> same shape as config.json. Columns: crime, level, role, min.
  // Rows with crime "_range" set the CPR range per level (level 1/2, role "min"/"max").
  function parseCsv(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function csvToConfig(text) {
    const out = { ranges: {}, crimes: {} };
    parseCsv(text).slice(1).forEach((r) => {
      const crime = (r[0] || '').trim(), level = (r[1] || '').trim(), role = (r[2] || '').trim(), min = (r[3] || '').trim();
      if (!crime) return;
      if (crime === '_range') {
        const f = role.toLowerCase();
        if ((f === 'min' || f === 'max') && min !== '') { out.ranges[level] = out.ranges[level] || {}; out.ranges[level][f] = Number(min); }
        return;
      }
      const k = norm(crime);
      const c = out.crimes[k] = out.crimes[k] || { name: crime, level: level || null, roles: {} };
      if (level && !c.level) c.level = level;
      if (role && min !== '') c.roles[role] = Number(min);
    });
    return out;
  }

  function loadRemote() {
    const url = activeUrl();
    if (!url) { remote = null; remoteStatus.state = 'off'; remoteStatus.msg = 'No remote URL set - using the built-in numbers.'; cfg = buildConfig(); scan(); renderSettings(); return; }
    if (!/^https:\/\//i.test(url)) { remote = null; remoteStatus.state = 'error'; remoteStatus.msg = 'The URL must start with https://'; cfg = buildConfig(); scan(); renderSettings(); return; }
    remoteStatus.state = 'loading'; remoteStatus.msg = 'Fetching...';
    renderSettings();
    httpGet(url, (err, text) => {
      if (err) { remote = null; remoteStatus.state = 'error'; remoteStatus.msg = 'Could not load (' + err + ') - using the built-in numbers.'; }
      else {
        try {
          const o = /^\s*[{[]/.test(text) ? JSON.parse(text) : csvToConfig(text);
          const layer = cleanLayer(o);
          if (!Object.keys(layer.crimes).length && !Object.keys(layer.ranges).length) throw new Error('no usable data');
          remote = { ...layer, version: o.version != null ? String(o.version).slice(0, 20) : '', updated: o.updated ? String(o.updated).slice(0, 20) : '' };
          remoteStatus.state = 'ok';
          remoteStatus.msg = `Loaded${remote.version ? ' version ' + remote.version : ''}${remote.updated ? ' (' + remote.updated + ')' : ''}: ${Object.keys(layer.crimes).length} crimes.`;
        } catch (e) { remote = null; remoteStatus.state = 'error'; remoteStatus.msg = 'The file is not valid (' + e.message + ') - using the built-in numbers.'; }
      }
      cfg = buildConfig();
      scan();
      renderSettings();
    });
  }

  /* ==================================================================
   * RULE CHECK + SCORE
   * ================================================================ */
  /** Faction requirement check -> { status: 'ok'|'no'|'unknown', min, max, key } */
  function evaluate(crimeName, level, role, cpr) {
    const key = norm(crimeName);
    const r = normRole(role);
    const crime = cfg.crimes[key];
    if (crime && Object.keys(crime.roles).length) {
      const rules = crime.roles;
      let min = rules[r];
      if (min === undefined) min = rules[r.replace(/ \d+$/, '')]; // "muscle 1" -> "muscle"
      const named = min !== undefined;
      if (!named) min = rules.rest;
      if (min === undefined) return { status: 'unknown' };
      const isKey = named && (rules.rest === undefined || min > rules.rest);
      return { status: cpr >= min ? 'ok' : 'no', min, key: isKey };
    }
    const range = !crime || !Object.keys(crime.roles).length ? cfg.ranges[level] : null;
    if (range) {
      return { status: cpr >= range.min && cpr <= range.max ? 'ok' : 'no', min: range.min, max: range.max, key: false };
    }
    return { status: 'unknown' };
  }

  /** Weight mode score: role weight (how much the role matters) x your CPR (how strong you are in it). Used only to rank roles against each other. */
  const fitScore = (weightPct, cpr) => (weightPct * cpr) / 100;

  /* ==================================================================
   * COLOURS - each one means exactly one thing
   * ================================================================ */
  const COL = { pick: '#ffc400', ok: '#34d058', key: '#22d3ee', no: '#ff5a5a', score: '#7aa7ff' };
  const FILTERS = [
    ['pick',  '★ pick',  'Show only crimes that have a recommended pick'],
    ['ok',    '✓ meets', 'Show only crimes with a role where you meet the faction minimum (includes KEY roles)'],
    ['key',   'KEY role',     'Show only crimes with a key role you qualify for'],
    ['no',    'below min',    'Show only crimes with a role where you are below the faction minimum'],
    ['score', 'score',        'Show only crimes with other scored roles (not the pick)'],
  ];

  const css = `
    /* ---- frames sit just OUTSIDE the slot so they never squeeze Torn's own content ---- */
    [data-ocr="ok"]  { outline: 2px solid ${COL.ok}  !important; outline-offset: 1px; background: rgba(52, 208, 88, 0.14) !important; }
    [data-ocr="key"] { outline: 2px solid ${COL.key} !important; outline-offset: 1px; background: rgba(34, 211, 238, 0.16) !important; }
    [data-ocr="no"]  { outline: 2px solid ${COL.no}  !important; outline-offset: 1px; background: rgba(255, 90, 90, 0.10) !important; opacity: 0.7; }
    [data-ocw="other"] { box-shadow: inset 3px 0 0 ${COL.score}; }
    [data-ocw="pick"]  {
      outline: 3px solid ${COL.pick} !important; outline-offset: 1px;
      background: rgba(255, 196, 0, 0.20) !important;
      box-shadow: 0 0 14px rgba(255, 196, 0, 0.55);
    }
    [data-ocf="dim"] { opacity: 0.28 !important; }
    [data-ocf-hide] { display: none !important; }

    /* ---- label strip under the slot ---- */
    .ocr-tag {
      display: flex; justify-content: space-between; align-items: center; gap: 6px;
      padding: 3px 6px; margin-top: 5px; font: bold 11px/14px Arial, sans-serif;
      background: rgba(0, 0, 0, 0.55); border-radius: 4px; white-space: nowrap; overflow: hidden;
    }
    .ocr-tag .ocr-f-ok  { color: ${COL.ok}; }
    .ocr-tag .ocr-f-key { color: ${COL.key}; }
    .ocr-tag .ocr-f-no  { color: ${COL.no}; }
    .ocr-tag .ocr-f-none { color: #8b93a3; font-style: italic; }
    .ocr-tag .ocr-w-pick  { color: ${COL.pick}; }
    .ocr-tag .ocr-w-other { color: ${COL.score}; }

    /* ---- toolbar ---- */
    #ocr-panel {
      margin: 10px 0; padding: 10px 14px; background: #2b2b2b; border: 1px solid #484848;
      border-radius: 8px; color: #ddd; font: 13px/1.5 Arial, sans-serif;
    }
    #ocr-panel.ocr-fixed { position: fixed; top: 110px; right: 12px; z-index: 99999; margin: 0; }
    #ocr-panel .ocr-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
    #ocr-panel .ocr-row + .ocr-row { margin-top: 8px; padding-top: 8px; border-top: 1px solid #3a3a3a; }
    #ocr-panel b.ocr-title { color: #fff; font-size: 14px; }
    #ocr-panel label { cursor: pointer; white-space: nowrap; }
    #ocr-panel input[type=checkbox] { vertical-align: middle; margin-right: 5px; }
    #ocr-panel .ocr-sp { flex: 1; }
    #ocr-panel .ocr-lbl { color: #999; }
    #ocr-panel .ocr-count { color: #999; margin-left: auto; font-size: 12px; }
    .ocr-chip {
      cursor: pointer; padding: 1px 10px; border: 2px solid var(--c); border-radius: 5px;
      background: rgba(0, 0, 0, 0.35); color: var(--c); font: bold 11px/16px Arial, sans-serif; white-space: nowrap;
    }
    .ocr-chip:hover { background: rgba(255, 255, 255, 0.08); }
    .ocr-chip.on { background: var(--c); color: #111; }
    .ocr-ico {
      width: 26px; height: 26px; padding: 0; border-radius: 50%; border: 1px solid #888; background: #444;
      color: #fff; font: bold 14px/24px Arial, sans-serif; cursor: pointer;
    }
    .ocr-ico:hover { background: #666; }
    .ocr-link { background: none; border: 0; color: #8fb4ff; cursor: pointer; font-size: 12px; padding: 0; text-decoration: underline; }

    /* ---- help ---- */
    #ocr-help { margin-top: 10px; padding-top: 8px; border-top: 1px solid #3a3a3a; }
    #ocr-help h4 { margin: 12px 0 3px; color: #fff; font-size: 13px; }
    #ocr-help p, #ocr-help ul { margin: 3px 0; }
    #ocr-help ul { padding-left: 20px; list-style: disc; }
    #ocr-help li { display: list-item; list-style: disc; margin: 3px 0; }
    #ocr-help code { background: #1a1a1a; padding: 0 5px; border-radius: 3px; color: #fff; }
    #ocr-help .ocr-chip { cursor: default; display: inline-block; }

    /* ---- settings page ---- */
    #ocr-modal {
      position: fixed; inset: 0; z-index: 100000; background: rgba(0, 0, 0, 0.65);
      display: flex; align-items: center; justify-content: center; font: 13px/1.5 Arial, sans-serif; color: #ddd;
    }
    #ocr-modal .ocr-dlg {
      width: min(820px, 94vw); max-height: 88vh; display: flex; flex-direction: column;
      background: #262626; border: 1px solid #555; border-radius: 10px; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.7);
    }
    #ocr-modal .ocr-dlg-head { display: flex; align-items: center; padding: 14px 18px; border-bottom: 1px solid #444; }
    #ocr-modal .ocr-dlg-head h3 { margin: 0; font-size: 16px; color: #fff; flex: 1; }
    #ocr-modal .ocr-dlg-body { overflow-y: auto; padding: 14px 18px 18px; }
    #ocr-modal h4 { margin: 18px 0 6px; color: #fff; font-size: 14px; }
    #ocr-modal h4:first-child { margin-top: 0; }
    #ocr-modal p { margin: 4px 0; color: #bbb; }
    #ocr-modal input[type=text], #ocr-modal input[type=number] {
      background: #1a1a1a; color: #eee; border: 1px solid #555; border-radius: 4px; padding: 4px 8px; font: 13px Arial, sans-serif;
    }
    #ocr-modal input[type=number] { width: 62px; }
    #ocr-modal input.ocr-url { width: 100%; box-sizing: border-box; }
    #ocr-modal button.ocr-btn {
      background: #3b3b3b; color: #eee; border: 1px solid #666; border-radius: 5px; padding: 5px 12px; cursor: pointer; font: 13px Arial, sans-serif;
    }
    #ocr-modal button.ocr-btn:hover { background: #505050; }
    #ocr-modal button.ocr-btn.pri { background: #2e7d32; border-color: #43a047; }
    #ocr-modal button.ocr-btn.danger { border-color: #b33; color: #ff9090; }
    #ocr-modal .ocr-status { margin: 6px 0; padding: 5px 9px; border-radius: 5px; background: #1d1d1d; }
    #ocr-modal .ocr-status.ok { color: #7dff9a; }
    #ocr-modal .ocr-status.error { color: #ff9090; }
    #ocr-modal .ocr-line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin: 6px 0; }
    #ocr-modal .ocr-crime { background: #303030; border: 1px solid #424242; border-radius: 8px; padding: 10px 12px; margin: 8px 0; }
    #ocr-modal .ocr-crime-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
    #ocr-modal .ocr-crime-head b { color: #fff; font-size: 14px; }
    #ocr-modal .ocr-lvl { background: #444; border-radius: 10px; padding: 0 8px; font-size: 11px; color: #ddd; }
    #ocr-modal .ocr-src { border-radius: 10px; padding: 0 8px; font-size: 11px; border: 1px solid #666; color: #aaa; }
    #ocr-modal .ocr-src.edited { border-color: ${COL.pick}; color: ${COL.pick}; }
    #ocr-modal .ocr-src.remote { border-color: ${COL.score}; color: ${COL.score}; }
    #ocr-modal .ocr-roles { display: flex; flex-wrap: wrap; gap: 8px 10px; }
    #ocr-modal .ocr-role { display: flex; align-items: center; gap: 6px; background: #3a3a3a; border-radius: 6px; padding: 3px 4px 3px 9px; }
    #ocr-modal .ocr-role .ocr-x { background: none; border: 0; color: #999; cursor: pointer; font-size: 15px; padding: 0 4px; }
    #ocr-modal .ocr-role .ocr-x:hover { color: #ff7777; }
    #ocr-modal textarea { width: 100%; box-sizing: border-box; height: 150px; background: #1a1a1a; color: #cfe; border: 1px solid #555; border-radius: 5px; font: 12px monospace; }
    #ocr-modal details { margin: 8px 0; }
    #ocr-modal summary { cursor: pointer; color: #8fb4ff; }
    #ocr-modal pre { background: #1a1a1a; padding: 8px 10px; border-radius: 5px; overflow-x: auto; color: #cfe; font: 12px monospace; }
  `;
  if (typeof GM_addStyle === 'function') GM_addStyle(css);
  else { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }

  /* ==================================================================
   * PAGE SCANNING
   * ================================================================ */
  const mode = { weight: true, faction: true };
  const filters = new Set();

  const cardOf = (btn) => {
    let el = btn.parentElement;
    while (el && !el.querySelector('[class*="panelTitle___"]')) el = el.parentElement;
    return el;
  };
  // The outer element of one crime (what we hide when a filter excludes the crime).
  const rootOf = (card) => {
    const r = card.closest('.tt-oc2-list > *') || card.closest('[class*="recruiting___"], [class*="planning___"], [class*="completed___"]') || card;
    return panel && r.contains(panel) ? card : r;
  };

  function setAttr(el, name, value) {
    const dsKey = name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (value == null) { if (el.dataset[dsKey] !== undefined) delete el.dataset[dsKey]; }
    else if (el.dataset[dsKey] !== value) el.dataset[dsKey] = value;
  }

  /** Show / update / remove the label strip under a slot. Only touches the DOM when something changed. */
  function setTag(slot, facPart, wtPart) {
    let tag = slot.querySelector(':scope > .ocr-tag');
    if (!facPart && !wtPart) { if (tag) tag.remove(); return; }
    const sig = JSON.stringify([facPart, wtPart]);
    if (tag && tag.dataset.sig === sig) return;
    if (!tag) { tag = document.createElement('div'); tag.className = 'ocr-tag'; slot.appendChild(tag); }
    tag.dataset.sig = sig;
    tag.textContent = '';
    const tips = [];
    [facPart, wtPart].forEach((p, i) => {
      const span = document.createElement('span');
      if (p) { span.className = p.cls; span.textContent = p.text; tips.push(p.tip); }
      if (!p && i === 0) span.style.flex = '1';
      tag.appendChild(span);
    });
    tag.title = tips.join('\n');
  }

  function clearSlot(slot) {
    setAttr(slot, 'ocr', null); setAttr(slot, 'ocw', null); setAttr(slot, 'ocf', null);
    setTag(slot, null, null);
  }

  function readSlot(btn) {
    const slot = btn.parentElement;
    if (!slot) return null;
    const filled = !!slot.querySelector('a[href*="profiles.php"]');
    const role = (btn.querySelector('[class*="title___"]') || {}).textContent;
    const cpr = parseInt((btn.querySelector('[class*="successChance___"]') || {}).textContent, 10);
    const wm = /Weight:?\s*(\d+(?:\.\d+)?)\s*%/i.exec(slot.textContent || '');
    return { slot, filled, role, cpr, weight: wm ? parseFloat(wm[1]) : NaN };
  }

  function scan() {
    mountPanel();
    document.querySelectorAll('[data-ocf-hide]').forEach((e) => e.removeAttribute('data-ocf-hide'));

    // Group open slots by crime card.
    const cards = new Map();
    document.querySelectorAll('button[class*="slotHeader___"]').forEach((btn) => {
      const info = readSlot(btn);
      if (!info) return;
      if (info.filled && !SETTINGS.includeFilledSlots) { clearSlot(info.slot); return; }
      if (!info.role || Number.isNaN(info.cpr)) return;

      const card = cardOf(btn);
      info.crimeName = card && (card.querySelector('[class*="panelTitle___"]') || {}).textContent;
      info.level = parseInt(card && (card.querySelector('[class*="levelValue___"], [class*="level___"]') || {}).textContent, 10);
      if (!cards.has(card)) cards.set(card, []);
      cards.get(card).push(info);
    });

    let shown = 0;
    cards.forEach((slots, card) => {
      slots.forEach((s) => {
        s.res = mode.faction ? evaluate(s.crimeName, s.level, s.role, s.cpr) : null;
        if (SETTINGS.debug) console.log('[OC Highlighter]', s.crimeName, 'L' + s.level, s.role, 'CPR', s.cpr, 'W', s.weight, s.res);
      });

      // PICK = top weight x CPR among roles you are allowed to take.
      let pick = null;
      if (mode.weight) {
        const scored = slots.filter((s) => !Number.isNaN(s.weight));
        scored.forEach((s) => (s.score = fitScore(s.weight, s.cpr)));
        pick = scored.filter((s) => !s.res || s.res.status !== 'no').sort((a, b) => b.score - a.score)[0] || null;
      }

      slots.forEach((s) => {
        s.states = new Set();

        let w = null;
        if (mode.weight && !Number.isNaN(s.weight)) {
          const isPick = s === pick;
          const sum = `Weight ${s.weight}% × your CPR ${s.cpr} = ${s.score.toFixed(1)}`;
          w = {
            cls: 'ocr-w-' + (isPick ? 'pick' : 'other'),
            text: (isPick ? '★ ' : '') + s.score.toFixed(1),
            tip: isPick
              ? `${sum}\nRECOMMENDED: highest score in this crime` + (mode.faction ? ' among roles you qualify for' : '')
              : sum,
          };
          s.states.add(isPick ? 'pick' : 'score');
        }
        setAttr(s.slot, 'ocw', w ? (s === pick ? 'pick' : 'other') : null);

        let f = null;
        let outline = null;
        const res = s.res;
        if (res && res.status === 'unknown') {
          f = { cls: 'ocr-f-none', text: 'no rule', tip: 'Your faction has no requirement set for this crime / role, so it is not marked.\nAdd one in Settings, or it will arrive with the next remote update.' };
        } else if (res) {
          const label = res.max ? `${res.min}-${res.max}` : `${res.min}+`;
          if (res.status === 'ok') {
            outline = res.key ? 'key' : 'ok';
            s.states.add('ok'); if (res.key) s.states.add('key');
            f = { cls: 'ocr-f-' + outline, text: (res.key ? 'KEY ' : '✓ ') + label,
                  tip: `Faction minimum ${label}${res.key ? ' (key role)' : ''} - your CPR ${s.cpr} qualifies` };
          } else {
            s.states.add('no');
            if (SETTINGS.dimUnqualified) {
              outline = 'no';
              f = { cls: 'ocr-f-no', text: 'need ' + label, tip: `Faction minimum ${label} - your CPR ${s.cpr} is below it` };
            }
          }
        }
        setAttr(s.slot, 'ocr', outline);
        setTag(s.slot, f, w);
      });

      // Filter chips: hide crimes with no matching slot, dim non-matching slots in the rest.
      if (filters.size) {
        const matches = (s) => [...filters].some((f) => s.states.has(f));
        const any = slots.some(matches);
        if (!any) rootOf(card).setAttribute('data-ocf-hide', '');
        else shown++;
        slots.forEach((s) => setAttr(s.slot, 'ocf', any && !matches(s) ? 'dim' : null));
      } else {
        shown++;
        slots.forEach((s) => setAttr(s.slot, 'ocf', null));
      }
    });

    updateToolbarState(cards.size, shown);
  }

  /* ==================================================================
   * TOOLBAR + HELP
   * ================================================================ */
  const chipHtml = (c, text, tip, extra) =>
    `<button type="button" class="ocr-chip${extra || ''}" data-f="${c}" style="--c:${COL[c]}" title="${tip}">${text}</button>`;

  const HELP_HTML = `
    <p><b>How this works.</b> Every role slot shows your <b>CPR</b> (checkpoint pass rate, the number in the top-right of the slot) and the role's <b>Weight</b> (how much influence that role has on the crime succeeding; it does not depend on you). The script only reads what the page already shows, and only for <b>open</b> slots. No Torn API key.</p>

    <h4>What the colours mean</h4>
    <ul>
      <li><span class="ocr-chip" style="--c:${COL.pick}">&#9733; gold</span> <b>Recommended pick.</b> The open role in that crime with the highest score that you are allowed to take. One per crime.</li>
      <li><span class="ocr-chip" style="--c:${COL.ok}">&#10003; green</span> Your CPR <b>meets the faction minimum</b> for that role.</li>
      <li><span class="ocr-chip" style="--c:${COL.key}">KEY cyan</span> A <b>key role</b>: the faction set a higher bar than "Rest" for it, and you meet it.</li>
      <li><span class="ocr-chip" style="--c:${COL.no}">need red</span> Your CPR is <b>below the faction minimum</b> (slot is also faded). Never picked.</li>
      <li><span class="ocr-chip" style="--c:${COL.score}">21.1 blue</span> The score of the <b>other</b> open roles, so you can compare them with the pick.</li>
    </ul>

    <h4>Filtering</h4>
    <p>Click one or more of the coloured chips in the <b>Filter</b> row. Crimes with no matching role are hidden, and the other roles in the remaining crimes are dimmed. Click a chip again (or "clear") to go back. Filters reset when you reload the page.</p>

    <h4>The score (Best by weight)</h4>
    <p><code>score = Weight % &times; your CPR &divide; 100</code></p>
    <p>Example: Robber #3 has 32% weight and your CPR is 66, so 32 &times; 66 &divide; 100 = <b>21.1</b>. Weight says how much the role matters; your CPR says how strong you are in it. The score puts the two together, so the top score is the open role where your strength counts for the most. It is a ranking number, not a percentage. In short: your best CPR should go in the heaviest role you qualify for. Hover a label to see the sum. Scores only compare roles <b>within one crime</b>, because weights differ between crimes.</p>

    <h4>The faction rules</h4>
    <p>Each crime has a minimum CPR per role (for example Bidding War: Robber 3 needs 65+, every other role 60+, "Rest"). Role names are matched ignoring the #, so "Robber #3" = "Robber 3". A role the faction doesn't list uses that crime's Rest number. <b>Level 1 and 2</b> use ranges instead (L1 20-70, L2 55-80): you are only green inside the range. A grey <i>no rule</i> label means your faction has not set a number for that crime or role yet: it is left unmarked (never guessed) and the gold pick there is just the best score.</p>
    <p>The numbers live on the <b>&#9881; settings page</b>. They start as the faction's current requirements, you can edit them, and they can be updated from a remote file.</p>

    <h4>How the two toggles combine</h4>
    <ul>
      <li><b>Both on (default):</b> the gold pick is the highest score among roles that meet the faction minimum. A heavier role marked red is skipped.</li>
      <li><b>Best by weight only:</b> the gold role is simply the highest score, ignoring faction rules.</li>
      <li><b>Faction requirements only:</b> just the green / cyan / red outlines, no scores.</li>
    </ul>
  `;

  let panel = null;
  function buildPanel() {
    const p = h('div', { id: 'ocr-panel' });
    p.innerHTML =
      '<div class="ocr-row">' +
      '<b class="ocr-title">OC Helper</b>' +
      '<label title="Scores each open role (weight x your CPR) and marks the recommended pick in gold."><input type="checkbox" id="ocr-w"> Best by weight</label>' +
      '<label title="Marks open roles where your CPR meets the faction minimum."><input type="checkbox" id="ocr-f"> Faction requirements</label>' +
      '<span class="ocr-sp"></span>' +
      '<button type="button" class="ocr-ico" id="ocr-s" title="Faction requirement numbers (settings)">&#9881;</button>' +
      '<button type="button" class="ocr-ico" id="ocr-q" title="How does this work?">?</button>' +
      '</div>' +
      '<div class="ocr-row">' +
      '<span class="ocr-lbl">Filter:</span>' +
      FILTERS.map(([c, text, tip]) => chipHtml(c, text, tip)).join('') +
      '<button type="button" class="ocr-link" id="ocr-clear" hidden>clear</button>' +
      '<span class="ocr-count" id="ocr-count"></span>' +
      '</div>' +
      '<div id="ocr-help" hidden>' + HELP_HTML + '</div>';

    const w = p.querySelector('#ocr-w'), f = p.querySelector('#ocr-f'), help = p.querySelector('#ocr-help');
    w.checked = mode.weight; f.checked = mode.faction;
    w.addEventListener('change', () => { mode.weight = w.checked; scan(); });
    f.addEventListener('change', () => { mode.faction = f.checked; scan(); });
    p.querySelector('#ocr-q').addEventListener('click', () => { help.hidden = !help.hidden; });
    p.querySelector('#ocr-s').addEventListener('click', openSettings);
    p.querySelector('#ocr-clear').addEventListener('click', () => { filters.clear(); scan(); });
    p.querySelectorAll('.ocr-row .ocr-chip').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.f;
      if (filters.has(k)) filters.delete(k); else filters.add(k);
      scan();
    }));
    return p;
  }

  function updateToolbarState(total, shown) {
    if (!panel) return;
    panel.querySelectorAll('.ocr-row .ocr-chip').forEach((b) => b.classList.toggle('on', filters.has(b.dataset.f)));
    const clr = panel.querySelector('#ocr-clear');
    if (clr.hidden === !!filters.size) clr.hidden = !filters.size;
    const txt = total ? (filters.size ? `Showing ${shown} of ${total} crimes with open roles` : `${total} crimes with open roles`) : '';
    const cnt = panel.querySelector('#ocr-count');
    if (cnt.textContent !== txt) cnt.textContent = txt;
  }

  function mountPanel() {
    if (!panel) panel = buildPanel();
    const hasSlots = !!document.querySelector('button[class*="slotHeader___"]');
    const anchor = document.querySelector('[class*="buttonsContainer___"]');
    if (anchor && anchor.parentElement) {
      panel.classList.remove('ocr-fixed');
      if (anchor.nextElementSibling !== panel) anchor.insertAdjacentElement('afterend', panel);
    } else if (!panel.isConnected || !panel.classList.contains('ocr-fixed')) {
      panel.classList.add('ocr-fixed');
      document.body.appendChild(panel);
    }
    const show = hasSlots ? '' : 'none';
    if (panel.style.display !== show) panel.style.display = show;
  }

  /* ==================================================================
   * SETTINGS PAGE
   * ================================================================ */
  let modal = null;

  function crimeSource(key) {
    if (local.crimes[key]) return BUILTIN[key] || (remote && remote.crimes[key]) ? 'edited' : 'yours';
    if (remote && remote.crimes[key]) return 'remote';
    return 'default';
  }

  function commitCrime(key, crime) {
    const base = buildConfig(false).crimes[key];
    if (base && same(base, crime)) delete local.crimes[key];
    else local.crimes[key] = crime;
    persist(); cfg = buildConfig(); scan(); renderSettings();
  }
  function setRole(key, role, val) {
    const cur = clone(cfg.crimes[key]);
    if (val == null) delete cur.roles[role]; else cur.roles[role] = val;
    commitCrime(key, cur);
  }
  function setRange(level, field, val) {
    const cur = clone(cfg.ranges[level] || { min: 0, max: 100 });
    cur[field] = val;
    if (cur.min > cur.max) { renderSettings(); return; }
    const base = buildConfig(false).ranges[level];
    if (base && same(base, cur)) delete local.ranges[level]; else local.ranges[level] = cur;
    persist(); cfg = buildConfig(); scan(); renderSettings();
  }

  const numInput = (value, onCommit, extra) =>
    h('input', Object.assign({ type: 'number', min: 0, max: 100, value: value == null ? '' : value }, extra || {}, {
      onchange: (e) => {
        const v = e.target.value.trim();
        const n = cleanNum(v);
        if (v === '') onCommit(null);          // empty = remove
        else if (n === undefined) renderSettings(); // not a valid 0-100 number: put the old value back
        else onCommit(n);
      },
    }));

  function exportJson() {
    const out = { version: 1, updated: new Date().toISOString().slice(0, 10), ranges: cfg.ranges, crimes: {} };
    Object.keys(cfg.crimes).forEach((k) => { out.crimes[k] = cfg.crimes[k]; });
    return JSON.stringify(out, null, 2);
  }

  let resetArmed = false;
  let exportOpen = false;

  function renderSettings() {
    if (!modal) return;
    const body = modal.querySelector('.ocr-dlg-body');
    const keepScroll = body.scrollTop;
    body.textContent = '';

    // --- intro
    body.append(
      h('p', { text: 'These numbers decide the green / cyan / red marks. They start as your faction\'s current OC requirements. Edit any number and press Enter or click away - it applies instantly. Your edits are saved by your userscript manager and win over everything else.' })
    );

    // --- remote
    const urlInput = h('input', { type: 'text', class: 'ocr-url', placeholder: 'https://.../oc-requirements.json', value: local.url || '' });
    body.append(
      h('h4', { text: 'Remote updates (optional)' }),
      h('p', { text: 'Paste the address of a JSON file with the faction numbers. It is fetched every time the page loads, so a change you publish reaches everyone automatically. Your own edits below still win. The file can only change numbers, never code.' }),
      urlInput,
      h('div', { class: 'ocr-line' },
        h('button', { class: 'ocr-btn pri', text: 'Save & fetch now', onclick: () => { local.url = urlInput.value.trim(); persist(); loadRemote(); } }),
        REMOTE_CONFIG_URL ? h('span', { text: 'Default for this script: ' + REMOTE_CONFIG_URL }) : null),
      h('div', { class: 'ocr-status ' + remoteStatus.state, text: remoteStatus.msg || 'No remote URL set - using the built-in numbers.' }),
      h('details', exportOpen ? { open: true, ontoggle: (e) => { exportOpen = e.target.open; } } : { ontoggle: (e) => { exportOpen = e.target.open; } },
        h('summary', { text: 'File format and export (for whoever publishes the file)' }),
        h('p', { text: 'Role names are lower-case without the #. "rest" covers every role not listed. Levels 1 and 2 use "ranges".' }),
        h('pre', { text: '{\n  "version": 3,\n  "updated": "2026-11-28",\n  "ranges": { "1": { "min": 20, "max": 70 }, "2": { "min": 55, "max": 80 } },\n  "crimes": {\n    "bidding war": { "name": "Bidding War", "level": 6,\n      "roles": { "robber 3": 65, "rest": 60 } }\n  }\n}' }),
        h('p', { text: 'The box below holds the numbers you are using right now (defaults + remote + your edits) in this format - copy it into your hosted file to publish them.' }),
        h('textarea', { readonly: true, value: exportJson(), onclick: (e) => e.target.select() }),
        h('div', { class: 'ocr-line' }, h('button', { class: 'ocr-btn', text: 'Copy', onclick: () => { try { navigator.clipboard.writeText(exportJson()); } catch (e) { /* ignore */ } } })))
    );

    // --- ranges
    body.append(h('h4', { text: 'Level 1 and 2 crimes (CPR range)' }),
      h('p', { text: 'You turn green only when your CPR is inside the range, so stronger members are pushed to higher levels.' }));
    [1, 2].forEach((l) => {
      const r = cfg.ranges[l] || { min: 0, max: 100 };
      const edited = !!local.ranges[l];
      body.append(h('div', { class: 'ocr-line' },
        h('b', { text: 'Level ' + l }),
        'min', numInput(r.min, (v) => { if (v != null) setRange(l, 'min', v); else renderSettings(); }),
        'max', numInput(r.max, (v) => { if (v != null) setRange(l, 'max', v); else renderSettings(); }),
        edited ? h('span', { class: 'ocr-src edited', text: 'edited' }) : null,
        edited ? h('button', { class: 'ocr-link', text: 'reset', onclick: () => { delete local.ranges[l]; persist(); cfg = buildConfig(); scan(); renderSettings(); } }) : null));
    });

    // --- crimes
    body.append(h('h4', { text: 'Role minimums by crime' }),
      h('p', { text: 'Minimum CPR per role. "Rest" applies to every role not listed. Add a role by typing its name (without the #, e.g. "muscle 1"). Leave "Rest" empty to mark every unlisted role as "no rule". A crime with no numbers is shown as "no rule" and left unmarked until you or the remote update fill it in.' }));

    Object.keys(cfg.crimes)
      .sort((a, b) => (cfg.crimes[a].level || 99) - (cfg.crimes[b].level || 99) || cfg.crimes[a].name.localeCompare(cfg.crimes[b].name))
      .forEach((key) => {
        const c = cfg.crimes[key];
        const src = crimeSource(key);
        const roleRow = (role, label) => h('div', { class: 'ocr-role' },
          h('span', { text: label }),
          numInput(c.roles[role], (v) => setRole(key, role, v)),
          role === 'rest' ? null : h('button', { class: 'ocr-x', title: 'Remove this role', text: '×', onclick: () => setRole(key, role, null) }));
        const roles = Object.keys(c.roles).filter((r) => r !== 'rest');
        const addName = h('input', { type: 'text', placeholder: 'add role...', style: 'width:110px' });
        const addVal = h('input', { type: 'number', min: 0, max: 100, placeholder: 'min', style: 'width:56px' });
        const doAdd = () => {
          const rn = norm(addName.value), n = cleanNum(addVal.value);
          if (rn && rn !== 'rest' && n !== undefined) setRole(key, rn, n);
        };
        body.append(h('div', { class: 'ocr-crime' },
          h('div', { class: 'ocr-crime-head' },
            h('b', { text: c.name }),
            c.level != null ? h('span', { class: 'ocr-lvl', text: 'Level ' + c.level }) : null,
            h('span', { class: 'ocr-src ' + src, text: src === 'default' ? 'built-in' : src }),
            h('span', { style: 'flex:1' }),
            src === 'edited' || src === 'yours'
              ? h('button', { class: 'ocr-link', text: src === 'yours' ? 'remove' : 'reset to ' + (remote && remote.crimes[key] ? 'remote' : 'built-in'), onclick: () => { delete local.crimes[key]; persist(); cfg = buildConfig(); scan(); renderSettings(); } })
              : null),
          h('div', { class: 'ocr-roles' },
            roleRow('rest', 'Rest'),
            roles.map((r) => roleRow(r, pretty(r))),
            h('div', { class: 'ocr-role' }, addName, addVal, h('button', { class: 'ocr-btn', text: 'Add', onclick: doAdd })))));
      });

    // --- add crime
    const nName = h('input', { type: 'text', placeholder: 'Crime name', style: 'width:200px' });
    const nLvl = h('input', { type: 'number', min: 1, max: 10, placeholder: 'level', style: 'width:64px' });
    body.append(h('h4', { text: 'Add a crime' }),
      h('p', { text: 'For a new OC the faction adds later (until it is published in the remote file). The name must match the crime name on the page.' }),
      h('div', { class: 'ocr-line' }, nName, nLvl, h('button', { class: 'ocr-btn', text: 'Add crime', onclick: () => {
        const key = norm(nName.value);
        if (!key || cfg.crimes[key]) return;
        const lvl = parseInt(nLvl.value, 10);
        commitCrime(key, { name: nName.value.trim().slice(0, 60), level: lvl >= 1 && lvl <= 10 ? lvl : null, roles: {} });
      } })));

    // --- reset all
    const anyEdits = Object.keys(local.crimes).length || Object.keys(local.ranges).length;
    body.append(h('h4', { text: 'Reset' }),
      h('div', { class: 'ocr-line' },
        h('button', { class: 'ocr-btn danger', text: resetArmed ? 'Click again to erase all my edits' : 'Reset all my edits', onclick: () => {
          if (!resetArmed) { resetArmed = true; renderSettings(); return; }
          resetArmed = false; local.crimes = {}; local.ranges = {}; persist(); cfg = buildConfig(); scan(); renderSettings();
        } }),
        h('span', { text: anyEdits ? 'Removes every number you changed and returns to the built-in / remote numbers.' : 'You have no edits yet.' })));

    body.scrollTop = keepScroll;
  }

  function closeSettings() {
    if (modal) { modal.remove(); modal = null; }
    resetArmed = false;
  }

  function openSettings() {
    if (modal) return;
    modal = h('div', { id: 'ocr-modal', onmousedown: (e) => { if (e.target === modal) closeSettings(); } },
      h('div', { class: 'ocr-dlg' },
        h('div', { class: 'ocr-dlg-head' },
          h('h3', { text: 'Faction OC requirements' }),
          h('button', { class: 'ocr-ico', title: 'Close', text: '×', onclick: closeSettings })),
        h('div', { class: 'ocr-dlg-body' })));
    document.body.appendChild(modal);
    renderSettings();
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal) closeSettings(); });

  /* ==================================================================
   * START
   * ================================================================ */
  let timer = null;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(scan, 250); };
  const ours = (n) => { const el = n.nodeType === 1 ? n : n.parentElement; return !!(el && el.closest && el.closest('#ocr-panel, #ocr-modal, .ocr-tag')); };

  // The OC page is a single-page app: slots appear after load and when you
  // switch tabs (Recruiting / Planning / Completed), so keep watching.
  new MutationObserver((muts) => { if (muts.some((m) => !ours(m.target))) schedule(); })
    .observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', schedule);

  scan();
  loadRemote();
})();
