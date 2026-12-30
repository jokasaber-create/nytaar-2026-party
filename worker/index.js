import { DurableObject } from 'cloudflare:workers';
import QRCore from 'qrcode/lib/core/qrcode.js';
import QRSvg from 'qrcode/lib/renderer/svg-tag.js';
import { DEFAULT_CONTENT } from '../data/default-content.js';
import { GameEngine } from '../game/engine.js';
import { ASSETS } from './assets-bundle.js';

const EMPTY_CUSTOM = {
  prioritizeCustom: true,
  timelineEvents: [],
  whoInRoomPrompts: [],
  hotTakePrompts: [],
  bluffPrompts: []
};

const DANISH_MONTHS = [
  'januar', 'februar', 'marts', 'april', 'maj', 'juni',
  'juli', 'august', 'september', 'oktober', 'november', 'december'
];

function sanitizeString(val, maxLen = 240) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function validateDate(dateStr) {
  const s = sanitizeString(dateStr, 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return s;
}

function formatDisplayDate(isoDate) {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const [, month, day] = parts;
  return `${day}. ${DANISH_MONTHS[month - 1] || ''}`;
}

function normalizeCustomContent(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const timelineEvents = Array.isArray(input.timelineEvents)
    ? input.timelineEvents
        .map((item, idx) => {
          const title = sanitizeString(item && item.title, 140);
          const date = validateDate(item && item.date);
          if (!title || !date) return null;
          const fact = sanitizeString(item && item.fact, 200);
          const id = sanitizeString(item && item.id, 60) || `custom_t_${Date.now()}_${idx}`;
          return {
            id,
            date,
            displayDate: formatDisplayDate(date),
            title,
            category: 'Eget minde',
            fact: fact || 'Et internt 2026-minde fra selskabet!',
            isCustom: true
          };
        })
        .filter(Boolean)
    : [];

  const cleanTextList = (arr, maxLen = 220) =>
    Array.isArray(arr)
      ? arr.map((v) => sanitizeString(v, maxLen)).filter(Boolean)
      : [];

  return {
    prioritizeCustom: input.prioritizeCustom !== false,
    timelineEvents,
    whoInRoomPrompts: cleanTextList(input.whoInRoomPrompts, 220),
    hotTakePrompts: cleanTextList(input.hotTakePrompts, 220),
    bluffPrompts: cleanTextList(input.bluffPrompts, 220)
  };
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function sanitizeRoomCode(raw) {
  const cleaned = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return cleaned || 'DEMO';
}

function makeSocketId() {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export class PartyRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.env = env;

    this.sockets = new Map(); // socketId -> WebSocket
    this.hostSockets = new Set(); // socketId
    this.socketToPlayer = new Map(); // socketId -> playerId
    this.customContent = normalizeCustomContent(EMPTY_CUSTOM);

    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS kv (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        )
      `);
      const rows = this.ctx.storage.sql
        .exec('SELECT v FROM kv WHERE k = ?', 'custom_content')
        .toArray();
      if (rows.length > 0) {
        try {
          this.customContent = normalizeCustomContent(JSON.parse(rows[0].v));
        } catch (_) {
          this.customContent = normalizeCustomContent(EMPTY_CUSTOM);
        }
      }
    });

    this.engine = new GameEngine(DEFAULT_CONTENT, this.customContent, () => this.broadcastState());
  }

  saveCustomContent(raw) {
    const normalized = normalizeCustomContent(raw);
    this.ctx.storage.sql.exec(
      'INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v',
      'custom_content',
      JSON.stringify(normalized)
    );
    this.customContent = normalized;
    this.engine.setCustomContent(normalized);
    return normalized;
  }

  sendTo(sid, obj) {
    const ws = this.sockets.get(sid);
    if (!ws) return;
    try {
      ws.send(JSON.stringify(obj));
    } catch (_) {
      this.cleanupSocket(sid);
    }
  }

  broadcastState() {
    const hostState = this.engine.getHostState();
    for (const sid of Array.from(this.hostSockets)) {
      this.sendTo(sid, { type: 'event', event: 'host:state', payload: hostState });
    }
    for (const [sid, pid] of Array.from(this.socketToPlayer.entries())) {
      this.sendTo(sid, {
        type: 'event',
        event: 'player:state',
        payload: this.engine.getPlayerState(pid)
      });
    }
  }

  cleanupSocket(sid) {
    if (!this.sockets.has(sid)) return;
    this.sockets.delete(sid);
    this.hostSockets.delete(sid);
    const pid = this.socketToPlayer.get(sid);
    if (pid) {
      this.socketToPlayer.delete(sid);
      this.engine.disconnectSocket(sid);
    }
  }

  handleEmit(sid, event, payload, sendAck) {
    const isHost = this.hostSockets.has(sid);

    if (event === 'host:join') {
      this.hostSockets.add(sid);
      this.sendTo(sid, {
        type: 'event',
        event: 'host:state',
        payload: this.engine.getHostState()
      });
      return;
    }

    if (event === 'host:startShow') {
      if (!isHost) return;
      sendAck(this.engine.startShow());
      return;
    }

    if (event === 'host:startGame') {
      if (!isHost) return;
      const gameId = typeof payload === 'string' ? payload : payload && payload.gameId;
      sendAck(this.engine.startSingleGame(gameId));
      return;
    }

    if (event === 'host:next') {
      if (!isHost) return;
      this.engine.hostNext();
      return;
    }

    if (event === 'host:skipTimer') {
      if (!isHost) return;
      this.engine.hostSkipTimer();
      return;
    }

    if (event === 'host:kickPlayer') {
      if (!isHost) return;
      const removed = this.engine.kickPlayer(payload);
      if (removed && removed.socketId) {
        this.sendTo(removed.socketId, { type: 'event', event: 'player:kicked' });
        this.socketToPlayer.delete(removed.socketId);
      }
      return;
    }

    if (event === 'host:addBots') {
      if (!isHost) return;
      const count = typeof payload === 'number' ? payload : 6;
      sendAck(this.engine.addBots(count));
      return;
    }

    if (event === 'host:removeBots') {
      if (!isHost) return;
      sendAck(this.engine.removeBots());
      return;
    }

    if (event === 'host:returnLobby') {
      if (!isHost) return;
      const resetScores = Boolean(payload && payload.resetScores);
      this.engine.returnToLobby(resetScores);
      return;
    }

    if (event === 'host:setLength') {
      if (!isHost) return;
      this.engine.setLength(payload);
      return;
    }

    if (event === 'host:reloadCustomContent') {
      if (!isHost) return;
      this.engine.setCustomContent(this.customContent);
      return;
    }

    // --- PLAYER EVENTS ---

    if (event === 'player:join') {
      const { playerId, name, avatar } = payload || {};
      const res = this.engine.joinPlayer({ playerId, socketId: sid, name, avatar });
      if (res.error) {
        sendAck({ ok: false, error: res.error });
        return;
      }
      for (const [otherSid, otherPid] of Array.from(this.socketToPlayer.entries())) {
        if (otherPid === res.player.id && otherSid !== sid) {
          this.socketToPlayer.delete(otherSid);
        }
      }
      this.socketToPlayer.set(sid, res.player.id);
      const state = this.engine.getPlayerState(res.player.id);
      this.sendTo(sid, { type: 'event', event: 'player:state', payload: state });
      sendAck({ ok: true, playerId: res.player.id, reconnected: res.reconnected, me: state.me });
      return;
    }

    const pid = this.socketToPlayer.get(sid);
    if (!pid) return;

    if (event === 'player:submitWho') {
      sendAck(this.engine.submitWho(pid, payload));
    } else if (event === 'player:submitHotTake') {
      sendAck(this.engine.submitHotTake(pid, payload));
    } else if (event === 'player:submitTrueFalse') {
      sendAck(this.engine.submitTrueFalse(pid, payload));
    } else if (event === 'player:submitClosest') {
      sendAck(this.engine.submitClosest(pid, payload));
    } else if (event === 'player:placeTimeline') {
      sendAck(this.engine.placeTimeline(pid, payload));
    } else if (event === 'player:submitBluff') {
      sendAck(this.engine.submitBluff(pid, payload));
    } else if (event === 'player:voteBluff') {
      sendAck(this.engine.voteBluff(pid, payload));
    }
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === '/api/custom-content') {
      if (request.method === 'GET') {
        return Response.json(this.customContent);
      }
      if (request.method === 'POST') {
        try {
          const body = await request.json();
          const saved = this.saveCustomContent(body);
          return Response.json({ ok: true, data: saved });
        } catch (err) {
          return Response.json({ ok: false, error: err.message }, { status: 400 });
        }
      }
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (url.pathname === '/ws') {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
        return new Response('Expected WebSocket', { status: 426 });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();

      const sid = makeSocketId();
      this.sockets.set(sid, server);

      server.addEventListener('message', (ev) => {
        let msg;
        try {
          msg = JSON.parse(typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data));
        } catch (_) {
          return;
        }
        if (msg.type === 'ping') {
          this.sendTo(sid, { type: 'pong' });
          return;
        }
        if (msg.type === 'emit' && typeof msg.event === 'string') {
          const ackId = msg.ackId;
          const sendAck = (data) => {
            if (ackId !== undefined && ackId !== null) {
              this.sendTo(sid, { type: 'ack', ackId, data });
            }
          };
          try {
            this.handleEmit(sid, msg.event, msg.payload, sendAck);
          } catch (err) {
            console.error('[PartyRoom emit error]', msg.event, err);
            sendAck({ ok: false, error: 'Intern fejl' });
          }
        }
      });

      server.addEventListener('close', () => this.cleanupSocket(sid));
      server.addEventListener('error', () => this.cleanupSocket(sid));

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not Found', { status: 404 });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/socket.io/socket.io.js') {
      return new Response('/* native websocket mode */\n', {
        status: 200,
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'public, max-age=3600'
        }
      });
    }

    if (pathname === '/api/qr') {
      try {
        const rawUrl = (url.searchParams.get('url') || '').trim();
        if (!/^https?:\/\//i.test(rawUrl)) {
          return Response.json({ error: 'Ugyldig URL' }, { status: 400 });
        }
        const qr = QRCore.create(rawUrl, { errorCorrectionLevel: 'M' });
        const svg = QRSvg.render(qr, {
          margin: 2,
          width: 320,
          color: { dark: '#070b1a', light: '#ffffff' }
        });
        const dataUrl = `data:image/svg+xml;base64,${toBase64Utf8(svg)}`;
        return Response.json({ url: rawUrl, dataUrl });
      } catch (err) {
        return Response.json({ error: 'Kunne ikke generere QR-kode' }, { status: 500 });
      }
    }

    if (pathname === '/ws' || pathname === '/api/custom-content') {
      const roomCode = sanitizeRoomCode(url.searchParams.get('room'));
      const stub = env.PARTY_ROOM.getByName(roomCode);
      return stub.fetch(request);
    }

    const routeMap = {
      '/': '/index.html',
      '/host': '/host.html',
      '/play': '/play.html',
      '/editor': '/editor.html'
    };
    const assetKey = routeMap[pathname] || pathname;
    const asset = ASSETS[assetKey];
    if (asset) {
      return new Response(asset.body, {
        status: 200,
        headers: {
          'Content-Type': asset.contentType,
          'Cache-Control': assetKey.endsWith('.html') ? 'no-cache' : 'public, max-age=300'
        }
      });
    }

    return new Response('Not Found', { status: 404 });
  }
};
