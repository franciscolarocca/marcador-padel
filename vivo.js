// Marcador en vivo: el teléfono que anota publica el estado del partido y quien tenga
// el enlace lo sigue desde el navegador. Usa dos servidores MQTT públicos y gratuitos
// (sin cuenta), por WebSocket seguro. Se publica a los dos a la vez: si uno falla, sigue el otro.
// El último estado queda "retenido" en el servidor, así quien abre el enlace lo ve al instante.
// Si no hay señal, el marcador sigue funcionando igual: al volver la conexión se manda el último estado.
(function () {
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const PREFIX = 'marcadorpadel/v1/';
  const te = new TextEncoder(), td = new TextDecoder();

  // ---- MQTT 3.1.1 mínimo (QoS 0) ----
  const str = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function pkt(type, body) {
    const h = [type]; let x = body.length;
    do { let d = x % 128; x = Math.floor(x / 128); if (x > 0) d |= 128; h.push(d); } while (x > 0);
    const out = new Uint8Array(h.length + body.length); out.set(h); out.set(body, h.length); return out;
  }

  // Una conexión que se reconecta sola. o: {subs:[topic], onMsg(topic,text), onState(ok)}
  function Conn(url, o) {
    let ws = null, ok = false, buf = new Uint8Array(0), ping = null, retry = 1500, timer = null, closed = false, lastRx = 0, pid = 1;
    const last = new Map(); // tema -> último texto a publicar (retenido)
    const send = b => { try { ws && ws.readyState === 1 && ws.send(b); } catch (e) {} };
    const pub = (t, text) => send(pkt(0x31, [...str(t), ...te.encode(text)]));
    function connect() {
      if (closed || ws) return; clearTimeout(timer);
      let s; try { s = new WebSocket(url, 'mqtt'); } catch (e) { return later(); }
      ws = s; s.binaryType = 'arraybuffer'; buf = new Uint8Array(0);
      s.onopen = () => send(pkt(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('mp' + Math.random().toString(36).slice(2, 12))]));
      s.onmessage = e => { if (ws === s) { lastRx = Date.now(); feed(new Uint8Array(e.data)); } };
      s.onclose = s.onerror = () => drop(s);
    }
    function drop(s) {
      if (ws !== s) return;
      try { s.close(); } catch (e) {}
      ws = null; clearInterval(ping);
      if (ok) { ok = false; o.onState && o.onState(false); }
      later();
    }
    function later() { if (closed) return; clearTimeout(timer); timer = setTimeout(connect, retry); retry = Math.min(retry * 2, 30000); }
    function feed(chunk) {
      const n = new Uint8Array(buf.length + chunk.length); n.set(buf); n.set(chunk, buf.length); buf = n;
      for (;;) {
        if (buf.length < 2) return;
        let len = 0, mul = 1, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while (b & 128);
        if (buf.length < i + len) return;
        const h = buf[0], body = buf.subarray(i, i + len); buf = buf.slice(i + len);
        handle(h, body);
      }
    }
    function handle(h, body) {
      const type = h >> 4;
      if (type === 2) { // CONNACK
        if (body[1] !== 0) { drop(ws); return; }
        ok = true; retry = 1500; lastRx = Date.now();
        (o.subs || []).forEach(t => { pid = pid % 65000 + 1; send(pkt(0x82, [pid >> 8, pid & 255, ...str(t), 0])); });
        last.forEach((text, t) => pub(t, text));
        clearInterval(ping);
        ping = setInterval(() => { send(new Uint8Array([0xC0, 0])); if (Date.now() - lastRx > 75000) drop(ws); }, 25000);
        o.onState && o.onState(true);
      } else if (type === 3) { // PUBLISH
        const qos = (h >> 1) & 3, tl = (body[0] << 8) | body[1];
        const topic = td.decode(body.subarray(2, 2 + tl)); let off = 2 + tl;
        if (qos) { send(new Uint8Array([qos === 1 ? 0x40 : 0x50, 2, body[off], body[off + 1]])); off += 2; }
        o.onMsg && o.onMsg(topic, td.decode(body.subarray(off)));
      }
    }
    connect();
    return {
      get ok() { return ok; },
      publish(t, text) { last.set(t, text); if (ok) pub(t, text); else if (!ws) { retry = 1500; connect(); } },
      nudge() { if (!ws && !closed) { retry = 1500; connect(); } },
      close() { closed = true; clearTimeout(timer); clearInterval(ping); const s = ws; ws = null; ok = false; try { s && s.close(); } catch (e) {} },
    };
  }

  function group(conns, onState) {
    const count = () => conns.filter(c => c.ok).length;
    const nudge = () => conns.forEach(c => c.nudge());
    addEventListener('online', nudge);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') nudge(); });
    return { count, nudge, close() { removeEventListener('online', nudge); conns.forEach(c => c.close()); } };
  }

  window.Vivo = {
    PREFIX,
    // Código del enlace: 10 letras y números sin los que se confunden (0/o, 1/l/i).
    newId() {
      const a = 'abcdefghjkmnpqrstuvwxyz23456789', r = new Uint8Array(10); crypto.getRandomValues(r);
      return Array.from(r, x => a[x % a.length]).join('');
    },
    validId: id => /^[a-z0-9]{6,24}$/.test(id || ''),
    // Quien anota: send(obj) publica el estado (retenido). onState(n) = servidores conectados.
    sender(id, onState) {
      let conns;
      const st = () => onState && onState(conns.filter(c => c.ok).length);
      conns = BROKERS.map(u => Conn(u, { onState: st }));
      const g = group(conns);
      return Object.assign(g, { send(obj) { const t = JSON.stringify(obj); conns.forEach(c => c.publish(PREFIX + id, t)); } });
    },
    // Quien mira: onMsg(obj) con cada estado nuevo (el más reciente de los dos servidores).
    watcher(id, onMsg, onState) {
      let conns, best = 0;
      const st = () => onState && onState(conns.filter(c => c.ok).length);
      const msg = (t, text) => {
        if (t !== PREFIX + id) return;
        let o; try { o = JSON.parse(text); } catch (e) { return; }
        if (!o || typeof o.ts !== 'number' || o.ts <= best) return;
        best = o.ts; onMsg(o);
      };
      conns = BROKERS.map(u => Conn(u, { subs: [PREFIX + id], onMsg: msg, onState: st }));
      return group(conns);
    },
  };
})();
