'use strict';

const assert = require('assert');
const http = require('http');
const { io: Client } = require('socket.io-client');
const { createPartyServer } = require('../server');
const { DEFAULT_CONTENT } = require('../data/default-content');
const { EMPTY_CUSTOM, saveCustomContent } = require('../data/custom-store');
const { GameEngine, ROUND_CONFIG } = require('../game/engine');

function httpRequest(baseUrl, path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: data
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(data)
            }
          : {}
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          resolve({ status: res.statusCode, body: raw, headers: res.headers });
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function connectSocket(baseUrl) {
  return new Promise((resolve, reject) => {
    const s = Client(baseUrl, { transports: ['websocket'], forceNew: true });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function waitFor(fn, label, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      try {
        const val = fn();
        if (val) return resolve(val);
      } catch (err) {
        return reject(err);
      }
      if (Date.now() - start > timeoutMs) {
        return reject(new Error(`Timeout waiting for: ${label}`));
      }
      setTimeout(tick, 20);
    };
    tick();
  });
}

function emitAck(socket, event, payload) {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res) => resolve(res));
    } else {
      socket.emit(event, payload, (res) => resolve(res));
    }
  });
}

function findValidSlot(placedEvents, evDate) {
  for (let i = 0; i <= placedEvents.length; i += 1) {
    const leftOk = i === 0 || evDate >= placedEvents[i - 1].date;
    const rightOk = i === placedEvents.length || evDate <= placedEvents[i].date;
    if (leftOk && rightOk) return i;
  }
  return 0;
}

function findWrongSlot(placedEvents, evDate) {
  for (let i = 0; i <= placedEvents.length; i += 1) {
    const leftOk = i === 0 || evDate >= placedEvents[i - 1].date;
    const rightOk = i === placedEvents.length || evDate <= placedEvents[i].date;
    if (!leftOk || !rightOk) return i;
  }
  return -1;
}

async function advanceToNextGame(host, getHostState, expectedGame) {
  while (getHostState().phase !== 'scoreboard') {
    host.emit('host:next');
    await waitFor(() => getHostState().phase === 'active' || getHostState().phase === 'scoreboard', `advance ${getHostState().currentGame}`);
    if (getHostState().phase === 'active') {
      host.emit('host:skipTimer');
      await waitFor(() => getHostState().phase === 'reveal' || getHostState().phase === 'vote', `skip ${getHostState().currentGame}`);
      if (getHostState().phase === 'vote') {
        host.emit('host:skipTimer');
        await waitFor(() => getHostState().phase === 'reveal', 'skip vote');
      }
    }
  }
  host.emit('host:next');
  await waitFor(() => getHostState().phase === 'intro' && getHostState().currentGame === expectedGame, `intro ${expectedGame}`);
}

async function run() {
  const srv = createPartyServer({ port: 0 });
  srv.engine.botDelayScale = 0.03;
  const socketsToClose = [];

  try {
    const { port } = await srv.start();
    const baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Server startet til test på ${baseUrl}`);

    // 1. HTTP route checks
    for (const route of ['/host', '/play', '/editor']) {
      const r = await httpRequest(baseUrl, route);
      assert.strictEqual(r.status, 200, `${route} skal returnere 200`);
    }
    const netRes = await httpRequest(baseUrl, '/api/network');
    assert.strictEqual(netRes.status, 200);
    const qrRes = await httpRequest(baseUrl, '/api/qr');
    assert.strictEqual(qrRes.status, 200);
    assert.ok(JSON.parse(qrRes.body).dataUrl.startsWith('data:image/png;base64,'));
    console.log('✓ HTTP-ruter, /api/network og QR-kode verificeret');

    // 2. Custom content POST/GET persistence
    const testCustom = {
      prioritizeCustom: true,
      timelineEvents: [
        {
          id: 'test_mem_1',
          date: '2026-06-20',
          title: 'Vores legendariske Sankthans-test',
          fact: 'Automatisk test-minde'
        }
      ],
      whoInRoomPrompts: [],
      hotTakePrompts: ['Kage til morgenmad er altid en god idé.'],
      bluffPrompts: []
    };
    const postRes = await httpRequest(baseUrl, '/api/custom-content', 'POST', testCustom);
    assert.strictEqual(postRes.status, 200);
    const savedCustom = JSON.parse((await httpRequest(baseUrl, '/api/custom-content')).body);
    assert.strictEqual(savedCustom.timelineEvents.length, 1);
    assert.strictEqual(savedCustom.hotTakePrompts.length, 1);
    console.log('✓ Egne minder (POST/GET inkl. Hot Takes) verificeret');

    // 3. Connect Host + 7 Players
    const host = await connectSocket(baseUrl);
    socketsToClose.push(host);
    let hostState = null;
    host.on('host:state', (s) => { hostState = s; });
    host.emit('host:join');
    await waitFor(() => hostState && hostState.phase === 'lobby', 'host lobby state');
    assert.deepStrictEqual(
      hostState.gamesList.map((g) => g.id),
      ['hottakes', 'who', 'truefalse', 'timeline', 'closest', 'bluff']
    );

    const names = ['Anna', 'Bo', 'Clara', 'Dennis', 'Emma', 'Frederik', 'Gitte'];
    const avatars = ['🥂', '🎉', '😎', '🦊', '🐼', '🚀', '⭐'];
    const players = [];

    for (let i = 0; i < 7; i += 1) {
      const sock = await connectSocket(baseUrl);
      socketsToClose.push(sock);
      const pObj = { sock, state: null, id: `test_p_${i + 1}`, name: names[i], avatar: avatars[i] };
      sock.on('player:state', (s) => { pObj.state = s; });
      const ack = await emitAck(sock, 'player:join', {
        playerId: pObj.id,
        name: pObj.name,
        avatar: pObj.avatar
      });
      assert.strictEqual(ack.ok, true);
      pObj.id = ack.playerId;
      players.push(pObj);
    }
    await waitFor(() => hostState.players.length === 7, '7 players joined');
    console.log('✓ 1 vært + 7 spillere forbundet (6-spils solo-format)');

    // 4. Reconnect check
    const p0NewSock = await connectSocket(baseUrl);
    socketsToClose.push(p0NewSock);
    p0NewSock.on('player:state', (s) => { players[0].state = s; });
    const recAck = await emitAck(p0NewSock, 'player:join', {
      playerId: players[0].id,
      name: players[0].name,
      avatar: players[0].avatar
    });
    assert.strictEqual(recAck.ok, true);
    assert.strictEqual(recAck.reconnected, true);
    players[0].sock.disconnect();
    players[0].sock = p0NewSock;
    await waitFor(() => hostState.players.length === 7, 'still 7 players after reconnect');
    console.log('✓ Genforbindelse (reconnect) uden dubletter verificeret');

    host.emit('host:setLength', 'quick');
    await waitFor(() => hostState.length === 'quick', 'length set quick');

    // 5. Start full 6-game show
    const startAck = await emitAck(host, 'host:startShow');
    assert.strictEqual(startAck.ok, true);
    await waitFor(() => hostState.phase === 'intro' && hostState.currentGame === 'hottakes', 'hottakes intro');

    // --- GAME 1: HOT TAKES ---
    host.emit('host:next');
    await waitFor(() => hostState.phase === 'active' && hostState.currentGame === 'hottakes', 'hottakes active');
    assert.strictEqual(hostState.round.prompt, 'Kage til morgenmad er altid en god idé.', 'Egen Hot Take skal prioriteres');
    // 5 agree, 2 disagree; player 0 predicts exact (5 -> +200), player 1 predicts 4 (±1 -> +100), rest predict 0 (-> 0)
    for (let i = 0; i < players.length; i += 1) {
      const agree = i < 5;
      const pred = i === 0 ? 5 : i === 1 ? 4 : 0;
      const res = await emitAck(players[i].sock, 'player:submitHotTake', { agree, predictedAgreeCount: pred });
      assert.strictEqual(res.ok, true);
    }
    await waitFor(() => hostState.phase === 'reveal' && hostState.currentGame === 'hottakes', 'hottakes reveal');
    assert.strictEqual(hostState.round.reveal.agreeCount, 5);
    assert.strictEqual(hostState.round.reveal.disagreeCount, 2);
    const htP0 = hostState.round.reveal.results.find((r) => r.playerId === players[0].id);
    const htP1 = hostState.round.reveal.results.find((r) => r.playerId === players[1].id);
    assert.strictEqual(htP0.points, 200);
    assert.strictEqual(htP1.points, 100);
    console.log('✓ Hot Takes verificeret (eget spørgsmål, Enig/Uenig split, +200/+100 scoring)');

    await advanceToNextGame(host, () => hostState, 'who');

    // --- GAME 2: WHO IN ROOM ---
    host.emit('host:next');
    await waitFor(() => hostState.phase === 'active' && hostState.currentGame === 'who', 'who active');
    for (const p of players) {
      await emitAck(p.sock, 'player:submitWho', players[2].id);
    }
    await waitFor(() => hostState.phase === 'reveal' && hostState.currentGame === 'who', 'who reveal');
    assert.strictEqual(hostState.round.reveal.matchedVoters.length, 7);
    console.log('✓ Hvem i Rummet? verificeret');

    await advanceToNextGame(host, () => hostState, 'truefalse');

    // --- GAME 3: TRUE OR FALSE 2026 ---
    host.emit('host:next');
    await waitFor(() => hostState.phase === 'active' && hostState.currentGame === 'truefalse', 'truefalse active');
    assert.strictEqual(hostState.round.isTrue, undefined, 'isTrue må ikke sendes under aktiv tur');
    const truth = srv.engine.roundData.item.isTrue;
    await emitAck(players[0].sock, 'player:submitTrueFalse', truth);
    for (let i = 1; i < players.length; i += 1) {
      await emitAck(players[i].sock, 'player:submitTrueFalse', i < 4 ? truth : !truth);
    }
    await waitFor(() => hostState.phase === 'reveal' && hostState.currentGame === 'truefalse', 'truefalse reveal');
    assert.strictEqual(hostState.round.reveal.isTrue, truth);
    assert.ok(hostState.round.reveal.fastestPlayerId, 'Hurtigste rigtige skal have bonus');
    const fastRes = hostState.round.reveal.results.find((r) => r.isFastest);
    assert.strictEqual(fastRes.points, 200);
    console.log('✓ Sandt eller Opdigtet 2026? verificeret (ingen læk, hurtigst bonus)');

    await advanceToNextGame(host, () => hostState, 'timeline');

    // --- GAME 4: TIMELINE SURVIVAL ---
    host.emit('host:next');
    await waitFor(() => hostState.phase === 'active' && hostState.currentGame === 'timeline', 'timeline active');
    assert.strictEqual(hostState.round.currentEvent.id, 'test_mem_1', 'Eget tidslinje-minde først');
    assert.strictEqual(hostState.round.currentEvent.date, undefined);

    const activeTurn1 = players.find((p) => p.id === hostState.round.activePlayer.id);
    const nonActive = players.find((p) => p.id !== activeTurn1.id);
    assert.ok((await emitAck(nonActive.sock, 'player:placeTimeline', 0)).error);

    const validSlot1 = findValidSlot(srv.engine.roundData.placedEvents, srv.engine.roundData.currentEvent.date);
    assert.strictEqual((await emitAck(activeTurn1.sock, 'player:placeTimeline', validSlot1)).correct, true);
    await waitFor(() => hostState.phase === 'turnReveal', 'tl turn 1 reveal');

    let safety = 0;
    while (hostState.phase !== 'reveal') {
      safety += 1;
      assert.ok(safety < 30);
      if (hostState.phase === 'turnReveal') {
        const curTurn = hostState.round.turnNumber;
        host.emit('host:next');
        await waitFor(() => hostState.phase === 'reveal' || (hostState.phase === 'active' && hostState.round.turnNumber > curTurn), 'next tl turn');
        continue;
      }
      const curPlayer = players.find((p) => p.id === hostState.round.activePlayer.id);
      const wrongSlot = findWrongSlot(srv.engine.roundData.placedEvents, srv.engine.roundData.currentEvent.date);
      await emitAck(curPlayer.sock, 'player:placeTimeline', wrongSlot);
      await waitFor(() => hostState.phase === 'turnReveal', 'elim turnReveal');
    }
    assert.strictEqual(hostState.round.reveal.survivors.length, 1);
    console.log('✓ Årets Tidslinje 2026 (tur-baseret overlevelse) verificeret');

    await advanceToNextGame(host, () => hostState, 'closest');

    // --- GAME 5: CLOSEST ---
    host.emit('host:next');
    await waitFor(() => hostState.phase === 'active' && hostState.currentGame === 'closest', 'closest active');
    assert.strictEqual(hostState.round.answer, undefined, 'Facit må ikke sendes under aktiv tur');
    const ans = srv.engine.roundData.question.answer;
    await emitAck(players[0].sock, 'player:submitClosest', ans); // exact -> +350
    await emitAck(players[1].sock, 'player:submitClosest', ans + 5); // rank 2 -> +150
    await emitAck(players[2].sock, 'player:submitClosest', ans + 12); // rank 3 -> +75
    for (let i = 3; i < players.length; i += 1) {
      await emitAck(players[i].sock, 'player:submitClosest', ans + 100 + i * 10);
    }
    await waitFor(() => hostState.phase === 'reveal' && hostState.currentGame === 'closest', 'closest reveal');
    assert.strictEqual(hostState.round.reveal.results[0].points, 350, 'Præcist gæt skal give 250 + 100 bonus');
    assert.strictEqual(hostState.round.reveal.results[1].points, 150);
    assert.strictEqual(hostState.round.reveal.results[2].points, 75);
    console.log('✓ Tættest på! verificeret (ingen læk, præcis bonus + podie-point)');

    await advanceToNextGame(host, () => hostState, 'bluff');

    // --- GAME 6: BLUFF ---
    host.emit('host:next');
    await waitFor(() => hostState.phase === 'active' && hostState.currentGame === 'bluff', 'bluff active');
    for (const p of players) {
      await emitAck(p.sock, 'player:submitBluff', `Sjovt svar fra ${p.name}`);
    }
    await waitFor(
      () => hostState.phase === 'vote' && players.every((p) => p.state && p.state.phase === 'vote' && p.state.round && p.state.round.ballot.length === 7),
      'bluff vote'
    );
    const mine = players[0].state.round.ballot.find((b) => b.isMine);
    assert.ok((await emitAck(players[0].sock, 'player:voteBluff', mine.id)).error);
    for (const p of players) {
      const other = p.state.round.ballot.find((b) => !b.isMine);
      await emitAck(p.sock, 'player:voteBluff', other.id);
    }
    await waitFor(() => hostState.phase === 'reveal' && hostState.currentGame === 'bluff', 'bluff reveal');
    console.log('✓ Nytårs-Bluff verificeret');

    while (hostState.phase !== 'podium') {
      const prevPhase = hostState.phase;
      host.emit('host:next');
      await waitFor(() => hostState.phase !== prevPhase, 'advance to podium');
      if (hostState.phase === 'active') {
        host.emit('host:skipTimer');
        await waitFor(() => hostState.phase === 'reveal' || hostState.phase === 'vote', 'bluff skip');
        if (hostState.phase === 'vote') {
          host.emit('host:skipTimer');
          await waitFor(() => hostState.phase === 'reveal', 'bluff skip vote');
        }
      }
    }

    assert.strictEqual(hostState.phase, 'podium');
    assert.strictEqual(hostState.awards.length, 4);
    console.log(`✓ Nytårspodiet nået! Vinder: ${hostState.players[0].avatar} ${hostState.players[0].name} (${hostState.players[0].score} pt) · ${hostState.awards.length} priser`);

    await verifyContentAndReplayability();
    await verifyBotSoloMode();
    console.log('\nALLE TESTS BESTÅET! 🎉');
  } finally {
    saveCustomContent(EMPTY_CUSTOM);
    for (const s of socketsToClose) {
      try { s.disconnect(); } catch (_) {}
    }
    await srv.close();
    process.exit(0);
  }
}

async function verifyContentAndReplayability() {
  // Pool volumes
  assert.ok(DEFAULT_CONTENT.hotTakePrompts.length >= 40, 'hotTakePrompts >= 40');
  assert.ok(DEFAULT_CONTENT.whoInRoomPrompts.length >= 40, 'whoInRoomPrompts >= 40');
  assert.ok(DEFAULT_CONTENT.trueFalseItems.length >= 36, 'trueFalseItems >= 36');
  assert.ok(DEFAULT_CONTENT.timelineEvents.length >= 34, 'timelineEvents >= 34');
  assert.ok(DEFAULT_CONTENT.closestQuestions.length >= 32, 'closestQuestions >= 32');
  assert.ok(DEFAULT_CONTENT.bluffPrompts.length >= 34, 'bluffPrompts >= 34');

  // Balanced true/false pool
  const trueCount = DEFAULT_CONTENT.trueFalseItems.filter((i) => i.isTrue === true).length;
  const falseCount = DEFAULT_CONTENT.trueFalseItems.filter((i) => i.isTrue === false).length;
  assert.strictEqual(trueCount, falseCount, 'trueFalseItems skal have lige mange sande og opdigtede');

  // Unique IDs & valid dates/answers
  for (const [name, list] of [
    ['timelineEvents', DEFAULT_CONTENT.timelineEvents],
    ['trueFalseItems', DEFAULT_CONTENT.trueFalseItems],
    ['closestQuestions', DEFAULT_CONTENT.closestQuestions]
  ]) {
    const ids = new Set();
    for (const item of list) {
      assert.ok(item.id && !ids.has(item.id), `Duplikeret eller manglende id i ${name}: ${item.id}`);
      ids.add(item.id);
    }
  }
  for (const ev of DEFAULT_CONTENT.timelineEvents) {
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(ev.date), `Ugyldig dato for ${ev.id}: ${ev.date}`);
  }
  for (const q of DEFAULT_CONTENT.closestQuestions) {
    assert.ok(Number.isFinite(q.answer), `Ugyldigt facit for ${q.id}`);
  }

  // Timeline is configured to 1 round across all lengths
  assert.strictEqual(ROUND_CONFIG.quick.timeline, 1, 'quick timeline skal være 1 runde');
  assert.strictEqual(ROUND_CONFIG.normal.timeline, 1, 'normal timeline skal være 1 runde');
  assert.strictEqual(ROUND_CONFIG.long.timeline, 1, 'long timeline skal være 1 runde');

  // Timeline replayability: 2 consecutive rounds should not repeat played events
  const eng = new GameEngine(DEFAULT_CONTENT, EMPTY_CUSTOM, () => {});
  eng.botDelayScale = 0.01;
  try {
    eng.joinPlayer({ playerId: 'rep_1', socketId: 's1', name: 'A', avatar: '😀' });
    eng.joinPlayer({ playerId: 'rep_2', socketId: 's2', name: 'B', avatar: '😎' });
    eng.startSingleGame('timeline');
    eng.startNextRound();
    const r1Played = new Set([eng.roundData.placedEvents[0].id, eng.roundData.currentEvent.id]);
    // Force 1 wrong move to finish round 1 quickly
    eng.placeTimeline(eng.roundData.activePlayerId, -1, true);
    eng.finishTimelineRound();

    eng.startNextRound();
    const r2Anchor = eng.roundData.placedEvents[0].id;
    const r2First = eng.roundData.currentEvent.id;
    assert.strictEqual(r1Played.has(r2Anchor), false, 'Runde 2 anker må ikke gentage runde 1');
    assert.strictEqual(r1Played.has(r2First), false, 'Runde 2 første kort må ikke gentage runde 1');

    // startShow resets scores but preserves usedIds
    const usedBefore = eng.usedIds.timeline.size;
    assert.ok(usedBefore >= 4, 'usedIds skal have registreret spillede tidslinjekort');
    eng.players.get('rep_1').score = 500;
    eng.startShow();
    assert.strictEqual(eng.players.get('rep_1').score, 0, 'startShow skal nulstille point');
    assert.strictEqual(eng.usedIds.timeline.size, usedBefore, 'startShow skal bevare usedIds ved genspil');

    // Danish number parsing in submitClosest
    eng.startSingleGame('closest');
    eng.startNextRound();
    assert.strictEqual(eng.submitClosest('rep_1', '525.600').ok, true);
    assert.strictEqual(eng.roundData.guesses.rep_1.value, 525600, '525.600 skal parses som 525600');
    assert.strictEqual(eng.submitClosest('rep_2', '7 314').ok, true);
    assert.strictEqual(eng.roundData.guesses.rep_2.value, 7314, '7 314 skal parses som 7314');

    eng.startNextRound();
    assert.strictEqual(eng.submitClosest('rep_1', '12,5').ok, true);
    assert.strictEqual(eng.roundData.guesses.rep_1.value, 12.5, '12,5 skal parses som 12.5');
  } finally {
    eng.destroy();
  }

  console.log(
    `✓ Indhold & genspilbarhed verificeret (HT:${DEFAULT_CONTENT.hotTakePrompts.length} WHO:${DEFAULT_CONTENT.whoInRoomPrompts.length} TF:${DEFAULT_CONTENT.trueFalseItems.length}[${trueCount}/${falseCount}] TL:${DEFAULT_CONTENT.timelineEvents.length} CL:${DEFAULT_CONTENT.closestQuestions.length} BL:${DEFAULT_CONTENT.bluffPrompts.length})`
  );
}

async function verifyBotSoloMode() {
  const srv = createPartyServer({ port: 0 });
  srv.engine.botDelayScale = 0.03;
  let host = null;

  try {
    const { port } = await srv.start();
    const baseUrl = `http://127.0.0.1:${port}`;
    host = await connectSocket(baseUrl);
    let hostState = null;
    host.on('host:state', (s) => { hostState = s; });
    host.emit('host:join');
    await waitFor(() => hostState && hostState.phase === 'lobby', 'bot host lobby');

    assert.strictEqual((await emitAck(host, 'host:addBots', 6)).ok, true);
    await waitFor(() => hostState.players.length === 6 && hostState.botCount === 6, '6 bots added');

    host.emit('host:setLength', 'quick');
    await waitFor(() => hostState.length === 'quick', 'bot length quick');

    assert.strictEqual((await emitAck(host, 'host:startShow')).ok, true);
    await waitFor(() => hostState.phase === 'intro' && hostState.currentGame === 'hottakes', 'bot hottakes intro');

    const visitedGames = new Set();
    let safety = 0;
    while (hostState.phase !== 'podium') {
      safety += 1;
      assert.ok(safety < 200, 'bot 6-game show skal nå podiet uden at sidde fast');
      if (hostState.currentGame) visitedGames.add(hostState.currentGame);

      if (hostState.phase === 'active' || hostState.phase === 'vote' || hostState.phase === 'turnReveal') {
        const startedKey = `${hostState.phase}|${hostState.currentGame}|${hostState.roundIndex}|${hostState.round ? hostState.round.turnNumber : ''}`;
        await waitFor(
          () => `${hostState.phase}|${hostState.currentGame}|${hostState.roundIndex}|${hostState.round ? hostState.round.turnNumber : ''}` !== startedKey,
          `bots auto-advance ${startedKey}`,
          5000
        );
        continue;
      }

      const prevKey = `${hostState.phase}|${hostState.currentGame}|${hostState.roundIndex}`;
      host.emit('host:next');
      await waitFor(
        () => `${hostState.phase}|${hostState.currentGame}|${hostState.roundIndex}` !== prevKey,
        `bot advance from ${prevKey}`
      );
    }

    assert.deepStrictEqual(
      Array.from(visitedGames).sort(),
      ['bluff', 'closest', 'hottakes', 'timeline', 'truefalse', 'who']
    );
    assert.ok(hostState.players.some((p) => p.score > 0));

    host.emit('host:returnLobby', { resetScores: false });
    await waitFor(() => hostState.phase === 'lobby', 'bot return lobby');
    assert.strictEqual((await emitAck(host, 'host:removeBots')).ok, true);
    await waitFor(() => hostState.players.length === 0 && hostState.botCount === 0, 'bots removed');
    console.log('✓ Solo-test med 6 bots verificeret (alle 6 spil spillet automatisk + fjernet igen)');
  } finally {
    if (host) {
      try { host.disconnect(); } catch (_) {}
    }
    await srv.close();
  }
}

run().catch((err) => {
  console.error('TEST FEJLEDE:', err);
  process.exit(1);
});
