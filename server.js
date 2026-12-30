'use strict';

const os = require('os');
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');

const { DEFAULT_CONTENT } = require('./data/default-content');
const { loadCustomContent, saveCustomContent } = require('./data/custom-store');
const { GameEngine } = require('./game/engine');

const VIRTUAL_NAME_RE = /vethernet|wsl|virtualbox|vmware|docker|hyper-v|loopback|tunnel|teredo|bluetooth|npcap/i;

function getLanAddresses() {
  const ifaces = os.networkInterfaces();
  const list = [];

  for (const [name, entries] of Object.entries(ifaces)) {
    if (!Array.isArray(entries)) continue;
    for (const info of entries) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const addr = info.address;
      if (addr.startsWith('169.254.')) continue; // link-local

      let priority = 50;
      const isVirtual = VIRTUAL_NAME_RE.test(name);
      if (/wi-?fi|wlan|wireless/i.test(name) && !isVirtual) priority = 100;
      else if (/ethernet|eth\d/i.test(name) && !isVirtual) priority = 90;
      if (addr.startsWith('192.168.')) priority += 20;
      else if (addr.startsWith('10.')) priority += 15;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(addr)) priority += 10;
      if (isVirtual) priority -= 80;

      list.push({ name, address: addr, priority, isVirtual });
    }
  }

  list.sort((a, b) => b.priority - a.priority);
  return list;
}

function createPartyServer({ port = Number(process.env.PORT) || 3000 } = {}) {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: '*' }
  });

  app.use(express.json({ limit: '1mb' }));

  const customContent = loadCustomContent();
  const hostSockets = new Set();
  const socketToPlayer = new Map(); // socketId -> playerId

  let engine;
  const broadcastState = () => {
    const hostState = engine.getHostState();
    for (const sid of hostSockets) {
      io.to(sid).emit('host:state', hostState);
    }
    for (const [sid, pid] of socketToPlayer.entries()) {
      io.to(sid).emit('player:state', engine.getPlayerState(pid));
    }
  };

  engine = new GameEngine(DEFAULT_CONTENT, customContent, broadcastState);

  const publicDir = path.join(__dirname, 'public');
  app.use('/static', express.static(publicDir));
  app.use(express.static(publicDir));

  app.get('/', (req, res) => {
    res.redirect('/host');
  });

  app.get('/host', (req, res) => {
    res.sendFile(path.join(publicDir, 'host.html'));
  });

  app.get('/play', (req, res) => {
    res.sendFile(path.join(publicDir, 'play.html'));
  });

  app.get('/editor', (req, res) => {
    res.sendFile(path.join(publicDir, 'editor.html'));
  });

  app.get('/api/network', (req, res) => {
    const actualPort = server.address() && server.address().port ? server.address().port : port;
    const addresses = getLanAddresses();
    const preferred = addresses.length > 0 ? addresses[0].address : 'localhost';
    res.json({
      port: actualPort,
      preferredIp: preferred,
      preferredUrl: `http://${preferred}:${actualPort}/play`,
      addresses: addresses.map((a) => ({
        name: a.name,
        address: a.address,
        isVirtual: a.isVirtual,
        url: `http://${a.address}:${actualPort}/play`
      }))
    });
  });

  app.get('/api/qr', async (req, res) => {
    try {
      const actualPort = server.address() && server.address().port ? server.address().port : port;
      const addresses = getLanAddresses();
      const preferred = addresses.length > 0 ? addresses[0].address : 'localhost';
      const rawUrl = typeof req.query.url === 'string' && req.query.url.trim()
        ? req.query.url.trim()
        : `http://${preferred}:${actualPort}/play`;

      // Only allow http/https URLs for QR generation
      if (!/^https?:\/\//i.test(rawUrl)) {
        return res.status(400).json({ error: 'Ugyldig URL' });
      }
      const dataUrl = await QRCode.toDataURL(rawUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: '#070b1a',
          light: '#ffffff'
        }
      });
      res.json({ url: rawUrl, dataUrl });
    } catch (err) {
      res.status(500).json({ error: 'Kunne ikke generere QR-kode' });
    }
  });

  app.get('/api/custom-content', (req, res) => {
    res.json(loadCustomContent());
  });

  app.post('/api/custom-content', (req, res) => {
    try {
      const saved = saveCustomContent(req.body);
      engine.setCustomContent(saved);
      res.json({ ok: true, data: saved });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  io.on('connection', (socket) => {
    socket.on('host:join', () => {
      hostSockets.add(socket.id);
      socket.emit('host:state', engine.getHostState());
    });

    socket.on('host:startShow', (cb) => {
      if (!hostSockets.has(socket.id)) return;
      const res = engine.startShow();
      if (typeof cb === 'function') cb(res);
    });

    socket.on('host:startGame', (payload, cb) => {
      if (!hostSockets.has(socket.id)) return;
      const gameId = typeof payload === 'string' ? payload : payload && payload.gameId;
      const res = engine.startSingleGame(gameId);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('host:next', () => {
      if (!hostSockets.has(socket.id)) return;
      engine.hostNext();
    });

    socket.on('host:skipTimer', () => {
      if (!hostSockets.has(socket.id)) return;
      engine.hostSkipTimer();
    });

    socket.on('host:kickPlayer', (playerId) => {
      if (!hostSockets.has(socket.id)) return;
      const removed = engine.kickPlayer(playerId);
      if (removed && removed.socketId) {
        io.to(removed.socketId).emit('player:kicked');
        socketToPlayer.delete(removed.socketId);
      }
    });

    socket.on('host:addBots', (countOrCb, maybeCb) => {
      if (!hostSockets.has(socket.id)) return;
      const count = typeof countOrCb === 'number' ? countOrCb : 6;
      const cb = typeof countOrCb === 'function' ? countOrCb : maybeCb;
      const res = engine.addBots(count);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('host:removeBots', (cb) => {
      if (!hostSockets.has(socket.id)) return;
      const res = engine.removeBots();
      if (typeof cb === 'function') cb(res);
    });

    socket.on('host:returnLobby', (payload) => {
      if (!hostSockets.has(socket.id)) return;
      const resetScores = Boolean(payload && payload.resetScores);
      engine.returnToLobby(resetScores);
    });

    socket.on('host:setLength', (length) => {
      if (!hostSockets.has(socket.id)) return;
      engine.setLength(length);
    });

    socket.on('host:reloadCustomContent', () => {
      if (!hostSockets.has(socket.id)) return;
      engine.setCustomContent(loadCustomContent());
    });

    // --- PLAYER EVENTS ---

    socket.on('player:join', (payload, cb) => {
      const { playerId, name, avatar } = payload || {};
      const res = engine.joinPlayer({ playerId, socketId: socket.id, name, avatar });
      if (res.error) {
        if (typeof cb === 'function') cb({ ok: false, error: res.error });
        return;
      }
      // If another socket held the same playerId, remove old mapping
      for (const [sid, pid] of socketToPlayer.entries()) {
        if (pid === res.player.id && sid !== socket.id) {
          socketToPlayer.delete(sid);
        }
      }
      socketToPlayer.set(socket.id, res.player.id);
      const state = engine.getPlayerState(res.player.id);
      socket.emit('player:state', state);
      if (typeof cb === 'function') {
        cb({ ok: true, playerId: res.player.id, reconnected: res.reconnected, me: state.me });
      }
    });

    socket.on('player:submitWho', (targetPlayerId, cb) => {
      const pid = socketToPlayer.get(socket.id);
      if (!pid) return;
      const res = engine.submitWho(pid, targetPlayerId);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('player:submitHotTake', (payload, cb) => {
      const pid = socketToPlayer.get(socket.id);
      if (!pid) return;
      const res = engine.submitHotTake(pid, payload);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('player:submitTrueFalse', (choice, cb) => {
      const pid = socketToPlayer.get(socket.id);
      if (!pid) return;
      const res = engine.submitTrueFalse(pid, choice);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('player:submitClosest', (value, cb) => {
      const pid = socketToPlayer.get(socket.id);
      if (!pid) return;
      const res = engine.submitClosest(pid, value);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('player:placeTimeline', (slotIndex, cb) => {
      const pid = socketToPlayer.get(socket.id);
      if (!pid) return;
      const res = engine.placeTimeline(pid, slotIndex);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('player:submitBluff', (text, cb) => {
      const pid = socketToPlayer.get(socket.id);
      if (!pid) return;
      const res = engine.submitBluff(pid, text);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('player:voteBluff', (submissionId, cb) => {
      const pid = socketToPlayer.get(socket.id);
      if (!pid) return;
      const res = engine.voteBluff(pid, submissionId);
      if (typeof cb === 'function') cb(res);
    });

    socket.on('disconnect', () => {
      hostSockets.delete(socket.id);
      const pid = socketToPlayer.get(socket.id);
      if (pid) {
        socketToPlayer.delete(socket.id);
        engine.disconnectSocket(socket.id);
      }
    });
  });

  const start = () =>
    new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '0.0.0.0', () => {
        const actualPort = server.address().port;
        const addrs = getLanAddresses();
        const preferred = addrs.length > 0 ? addrs[0].address : 'localhost';
        resolve({ port: actualPort, preferredIp: preferred, addresses: addrs });
      });
    });

  const close = () =>
    new Promise((resolve) => {
      engine.destroy();
      io.close(() => {
        server.close(() => resolve());
      });
    });

  return { app, server, io, engine, start, close };
}

if (require.main === module) {
  const instance = createPartyServer();
  instance
    .start()
    .then(({ port, preferredIp, addresses }) => {
      console.log('');
      console.log('===============================================');
      console.log('   MIDNAT 2026: NYTAARSSHOWET ER KLAR! 🎉');
      console.log('===============================================');
      console.log(`   Storskaerm (TV):  http://localhost:${port}/host`);
      console.log(`   Mobiler (QR):     http://${preferredIp}:${port}/play`);
      console.log(`   Egne minder:      http://localhost:${port}/editor`);
      if (addresses.length > 1) {
        console.log('   Andre netvaerksadresser:');
        addresses.forEach((a) => {
          console.log(`     - ${a.name}: http://${a.address}:${port}/play`);
        });
      }
      console.log('===============================================');
      console.log('   Tip: Behold dette vindue aabent under spillet.');
      console.log('');
    })
    .catch((err) => {
      console.error('Kunne ikke starte server:', err);
      process.exit(1);
    });
}

module.exports = { createPartyServer, getLanAddresses };
