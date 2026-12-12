/**
 * Warriors Stats — Google Sheets sync
 *
 * Paste this whole file into Extensions → Apps Script of a Google Sheet you own,
 * then deploy it as a web app. Step-by-step: SYNC-SETUP.md in the app's repository.
 *
 * What it does:
 *  - Keeps the master copy of your games, roster and settings in a hidden tab of this Sheet.
 *  - Each device sends only what changed and gets back what the other device changed.
 *    When the same game was changed on both, the most recent change wins.
 *  - Writes readable "Games" and "Player Stats" tabs you can sort, chart or print.
 *    (Those two tabs are rewritten on every sync: put your own work in other tabs.)
 */

const STORE_SHEET = '_warriors_data';   // hidden tab holding the master copy — don't edit it
const CHUNK = 40000;                     // characters per cell (Sheets allows 50,000)

/* ---------- menu + sync key ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Warriors Stats').addItem('Show sync key', 'showSyncKey').addToUi();
}

function showSyncKey() {
  const key = syncKey_(true);
  const html = HtmlService.createHtmlOutput(
    '<div style="font:14px Arial,sans-serif">' +
    '<p>Paste this into <b>Sync key</b> in the app\'s Settings.</p>' +
    '<input readonly value="' + key + '" style="width:100%;font:16px monospace;padding:6px" onclick="this.select()">' +
    '<p style="color:#666">Keep it private: the key is what stops anyone else who finds the web app address from reading or changing your stats.</p>' +
    '</div>'
  ).setWidth(460).setHeight(200);
  SpreadsheetApp.getUi().showModalDialog(html, 'Warriors Stats sync key');
}

function syncKey_(create) {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('SYNC_KEY');
  if (!key && create) {
    key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 32);
    props.setProperty('SYNC_KEY', key);
  }
  return key;
}

/* ---------- web app ---------- */
function doGet() {
  return ContentService.createTextOutput('Warriors Stats sync is running. Use it from the app\'s Settings.');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad request' }); }
  const key = syncKey_(false);
  if (!key) return json_({ ok: false, error: 'no sync key yet: in the Sheet, use Warriors Stats → Show sync key' });
  if (req.key !== key) return json_({ ok: false, error: 'wrong sync key' });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return json_({ ok: false, error: 'busy, will try again' });
  try { return json_(sync_(req)); }
  catch (err) { return json_({ ok: false, error: 'Google error: ' + err.message }); }
  finally { lock.releaseLock(); }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- merge ---------- */
// Is the incoming record newer than the stored one? Ties keep the stored copy,
// except a game with more plays logged beats an equally-old copy with fewer.
function newer_(inc, cur, isGame) {
  if (!cur) return true;
  const a = Number(inc.mod) || 0, b = Number(cur.mod) || 0;
  if (a !== b) return a > b;
  return !!isGame && (inc.events || []).length > (cur.events || []).length;
}

function sync_(req) {
  const st = load_();
  const since = Number(req.since) || 0;
  // The master copy is older than this device remembers (the data tab was cleared):
  // ask the device to send everything again.
  if (since > st.rev) return { ok: true, reset: true, rev: st.rev };

  const rev = st.rev + 1;
  const mine = {}, lost = {};
  let changed = false, summChanged = false;

  const del = req.deleted || {};
  Object.keys(del).forEach(function (id) {
    const ts = Number(del[id]) || 0, cur = st.deleted[id];
    if (!cur || ts > cur.ts) { st.deleted[id] = { ts: ts, srev: rev }; mine['d:' + id] = 1; changed = true; }
  });
  (req.games || []).forEach(function (g) {
    if (!g || !g.id) return;
    const d = st.deleted[g.id];
    if (d && d.ts >= (Number(g.mod) || 0)) { lost['d:' + g.id] = 1; return; }
    if (newer_(g, st.games[g.id], true)) { g.srev = rev; st.games[g.id] = g; mine['g:' + g.id] = 1; changed = true; }
    else lost['g:' + g.id] = 1;
  });
  Object.keys(st.deleted).forEach(function (id) {
    const g = st.games[id];
    if (g && st.deleted[id].ts >= (Number(g.mod) || 0)) { delete st.games[id]; changed = true; }
  });
  (req.roster || []).forEach(function (p) {
    if (!p || !p.id) return;
    if (newer_(p, st.roster[p.id], false)) { p.srev = rev; st.roster[p.id] = p; mine['p:' + p.id] = 1; changed = true; }
    else lost['p:' + p.id] = 1;
  });
  if (req.settings) {
    if (newer_(req.settings, st.settings, false)) { st.settings = Object.assign({}, req.settings, { srev: rev }); mine.s = 1; changed = true; }
    else lost.s = 1;
  }

  const summ = req.summ || {};
  Object.keys(summ).forEach(function (id) { if (st.games[id]) { st.summ[id] = summ[id]; summChanged = true; } });
  Object.keys(st.summ).forEach(function (id) { if (!st.games[id]) { delete st.summ[id]; summChanged = true; } });

  if (changed) st.rev = rev;
  if (changed || summChanged) { save_(st); writeSheets_(st); }

  // Send back what this device hasn't seen yet, plus our copy of anything it sent that lost.
  const out = { ok: true, rev: st.rev, games: [], roster: [], deleted: {}, settings: null };
  const send = function (k, rec) { return (rec.srev > since && !mine[k]) || !!lost[k]; };
  Object.keys(st.games).forEach(function (id) { if (send('g:' + id, st.games[id])) out.games.push(st.games[id]); });
  Object.keys(st.roster).forEach(function (id) { if (send('p:' + id, st.roster[id])) out.roster.push(st.roster[id]); });
  Object.keys(st.deleted).forEach(function (id) { if (send('d:' + id, st.deleted[id])) out.deleted[id] = st.deleted[id].ts; });
  if (st.settings && send('s', st.settings)) out.settings = st.settings;
  return out;
}

/* ---------- storage (hidden tab, JSON split across cells) ---------- */
function load_() {
  const empty = { rev: 0, games: {}, roster: {}, deleted: {}, settings: null, summ: {} };
  const sh = SpreadsheetApp.getActive().getSheetByName(STORE_SHEET);
  if (!sh || sh.getLastRow() < 1) return empty;
  // every cell starts with "x" so Sheets never mistakes a piece for a number or a formula
  const text = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(function (r) { return String(r[0]).slice(1); }).join('');
  if (!text) return empty;
  return Object.assign(empty, JSON.parse(text));
}

function save_(st) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(STORE_SHEET);
  if (!sh) { sh = ss.insertSheet(STORE_SHEET); try { sh.hideSheet(); } catch (e) {} }
  const text = JSON.stringify(st), rows = [];
  for (let i = 0; i < text.length; i += CHUNK) rows.push(['x' + text.slice(i, i + CHUNK)]);
  sh.clearContents();
  const rng = sh.getRange(1, 1, rows.length, 1);
  rng.setNumberFormat('@');
  rng.setValues(rows);
}

/* ---------- readable tabs ---------- */
function writeSheets_(st) {
  const ss = SpreadsheetApp.getActive();
  const team = (st.settings && st.settings.teamName) || 'Warriors';
  const list = Object.keys(st.summ).filter(function (id) { return st.games[id]; })
    .map(function (id) { return st.summ[id]; })
    .sort(function (a, b) { return String(a.line[0]).localeCompare(String(b.line[0])); });
  table_(ss, 'Games', ['Date', 'Opponent', 'Where', team, 'Opp', 'Result', 'Status'],
    list.map(function (s) { return s.line; }));
  table_(ss, 'Player Stats', ['Date', 'Opponent', 'Player', 'PTS', 'FGM', 'FGA', '3PM', '3PA', 'FTM', 'FTA',
    'OREB', 'DREB', 'REB', 'AST', 'STL', 'BLK', 'TO', 'PF', '+/-'],
    [].concat.apply([], list.map(function (s) { return s.players; })));
}

function table_(ss, name, head, rows) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  const all = [head].concat(rows.filter(function (r) { return r && r.length === head.length; }));
  sh.getRange(1, 1, all.length, head.length).setValues(all);
  sh.getRange(1, 1, 1, head.length).setFontWeight('bold');
  sh.setFrozenRows(1);
}
