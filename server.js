// Servidor del bingo musical. Sin dependencias: node server.js
// Guarda las partidas en memoria, así que debe correr en una sola instancia.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const PUERTO = process.env.PORT || 3000;
const HTML = path.join(__dirname, 'public', 'index.html');
const salas = new Map(); // sala -> {clave, e, jug, con, org, visto}
const MAX_SALAS = 200, MAX_JUG = 500, VIDA = 12 * 3600e3;

const ip = () => { const l = Object.values(os.networkInterfaces()).flat().filter(x => x.family === 'IPv4' && !x.internal).map(x => x.address);
  return l.find(x => /^192\.168\./.test(x)) || l.find(x => /^10\./.test(x)) || l[0] || null; };
const igual = (a, b) => { const h = x => crypto.createHash('sha256').update(String(x)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };
const pidDe = tok => crypto.createHash('sha256').update(tok).digest('hex').slice(0, 12);
const ent = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
const lista = (x, max, val) => Array.isArray(x) && x.length <= max && x.every(i => ent(i, val)) && new Set(x).size === x.length;
const nombre = x => String(x || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18);
const limpia = e => {
  if (!e || !lista(e.a, 500, 499) || e.a.length < 25 || !lista(e.sal, 500, 499) || !ent(e.modo, 65535) || !ent(e.r, 1e9) || !/^[A-Z0-9]{5}$/.test(e.sem) || !Array.isArray(e.gan) || e.gan.length > MAX_JUG) return null;
  return { a: e.a, sem: e.sem, sal: e.sal, modo: e.modo, r: e.r, oc: !!e.oc, ver: !!e.ver, gan: e.gan.map(g => ({ pid: String(g.pid).slice(0, 12), nombre: nombre(g.nombre) })) };
};
const manda = (res, ev, d) => res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`);
const publico = s => ({ a: s.e.a, modo: s.e.modo, r: s.e.r, gan: s.e.gan });
const jugadores = s => [...s.jug.values()].map(({ pid, nombre, s: sem, m, con }) => ({ pid, nombre, s: sem, m, on: con > 0 }));
const avisaJug = s => { if (s.t) return; s.t = setTimeout(() => { s.t = null; const j = jugadores(s); for (const c of s.org) manda(c.res, 'jugadores', j); }, 120); };

const cuerpo = req => new Promise((ok, mal) => { let t = ''; req.setEncoding('utf8');
  req.on('data', d => { t += d; if (t.length > 60000) { mal(new Error('grande')); req.destroy(); } });
  req.on('end', () => { try { ok(JSON.parse(t)); } catch (e) { mal(e); } }); req.on('error', mal); });
const json = (res, st, d) => { res.writeHead(st, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(d)); };

const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/api/ping') return json(res, 200, { bingo: true, ip: ip() });
    if (u.pathname === '/api/estado' && req.method === 'POST') {
      const d = await cuerpo(req), e = limpia(d.e);
      if (!/^[A-Z0-9]{4}$/.test(d.sala) || !/^[A-Z0-9]{12}$/.test(d.clave) || !e) return json(res, 400, {});
      let s = salas.get(d.sala);
      if (!s) {
        if (!d.crear) return json(res, 404, {});
        if (salas.size >= MAX_SALAS) return json(res, 503, {});
        s = { clave: d.clave, e, jug: new Map(), con: new Set(), org: new Set() }; salas.set(d.sala, s);
      } else {
        if (!igual(s.clave, d.clave)) return json(res, 403, {});
        if (!d.siFalta) {
          s.e = e;
          for (const c of s.org) if (c.cid !== d.cid) manda(c.res, 'estado', e);
          for (const c of s.con) manda(c, 'publico', publico(s));
        }
      }
      s.visto = Date.now();
      return json(res, 200, { e: s.e });
    }
    if (u.pathname === '/api/jugador' && req.method === 'POST') {
      const d = await cuerpo(req), s = salas.get(d.sala), n = nombre(d.nombre);
      if (!s) return json(res, 404, {});
      if (!/^[A-Z0-9]{16}$/.test(d.tok) || !n || !/^[A-Z0-9]{5}$/.test(d.s) || !lista(d.m, 16, 15)) return json(res, 400, {});
      const pid = pidDe(d.tok), v = s.jug.get(pid);
      if (!v && s.jug.size >= MAX_JUG) return json(res, 503, {});
      s.jug.set(pid, { pid, nombre: n, s: d.s, m: d.m, con: v ? v.con : 0 });
      s.visto = Date.now(); avisaJug(s);
      return json(res, 200, { pid });
    }
    if (u.pathname === '/api/eventos') {
      const q = u.searchParams, s = salas.get(q.get('sala'));
      if (!s) return json(res, 404, {});
      const cl = q.get('clave'), tok = q.get('tok'), pid = tok && pidDe(tok);
      if (cl ? !igual(s.clave, cl) : !s.jug.has(pid)) return json(res, 403, {});
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
      res.write('retry: 2000\n\n');
      const late = setInterval(() => res.write(': \n\n'), 20000);
      if (cl) {
        const c = { res, cid: q.get('cid') }; s.org.add(c);
        manda(res, 'estado', s.e); manda(res, 'jugadores', jugadores(s));
        res.on('close', () => { clearInterval(late); s.org.delete(c); });
      } else {
        s.con.add(res); s.jug.get(pid).con++; avisaJug(s); manda(res, 'publico', publico(s));
        res.on('close', () => { clearInterval(late); s.con.delete(res); const j = s.jug.get(pid); if (j) j.con--; avisaJug(s); });
      }
      return;
    }
    if (u.pathname === '/' && (req.method === 'GET' || req.method === 'HEAD')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(HTML));
    }
    json(res, 404, {});
  } catch { if (!res.headersSent) json(res, 400, {}); }
});
setInterval(() => { for (const [k, s] of salas) if (Date.now() - s.visto > VIDA && !s.org.size && !s.con.size) salas.delete(k); }, 600e3).unref();
servidor.listen(PUERTO, () => {
  console.log(`\nBingo listo.\n  En este computador:  http://localhost:${PUERTO}`);
  if (ip()) console.log(`  En la misma red Wi-Fi: http://${ip()}:${PUERTO}`);
});
