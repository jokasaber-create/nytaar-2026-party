'use strict';

const GAME_META = {
  hottakes: {
    id: 'hottakes',
    title: 'Hot Takes',
    shortTitle: 'Hot Takes',
    mode: 'solo',
    icon: '⚖️',
    description: 'Skarpe påstande og moralske gråzoner! Vælg Enig eller Uenig – og gæt hvor mange i rummet der tør være enige.'
  },
  who: {
    id: 'who',
    title: 'Hvem i Rummet?',
    shortTitle: 'Hvem?',
    mode: 'solo',
    icon: '👀',
    description: 'Stem hemmeligt på den, udsagnet passer bedst på. Gæt med flertallet!'
  },
  truefalse: {
    id: 'truefalse',
    title: 'Sandt eller Opdigtet 2026?',
    shortTitle: 'Sandt/Falsk',
    mode: 'solo',
    icon: '📰',
    description: 'Skete det virkelig i 2026 – eller har vi fundet på det? Hurtigste rigtige svar får bonus!'
  },
  timeline: {
    id: 'timeline',
    title: 'Årets Tidslinje 2026',
    shortTitle: 'Tidslinje',
    mode: 'solo',
    icon: '📅',
    description: 'Tur-baseret overlevelse! Placér ét 2026-minde ad gangen på tidslinjen. Placér rigtigt for at blive inde – sidste overlevende vinder!'
  },
  closest: {
    id: 'closest',
    title: 'Tættest på!',
    shortTitle: 'Tættest på',
    mode: 'solo',
    icon: '📊',
    description: 'Skøre skøn og tal! Gæt på mavefornemmelsen – den der er tættest på det rigtige tal scorer højest!'
  },
  bluff: {
    id: 'bluff',
    title: 'Nytårs-Bluff',
    shortTitle: 'Bluff',
    mode: 'solo',
    icon: '🎭',
    description: 'Skriv det sjoveste anonyme svar og stem på favoritten i rummet.'
  }
};

const SHOW_ORDER = ['hottakes', 'who', 'truefalse', 'timeline', 'closest', 'bluff'];

const ROUND_CONFIG = {
  quick: { hottakes: 4, who: 4, truefalse: 5, timeline: 1, closest: 4, bluff: 3 },
  normal: { hottakes: 8, who: 8, truefalse: 9, timeline: 1, closest: 8, bluff: 5 },
  long: { hottakes: 10, who: 10, truefalse: 12, timeline: 1, closest: 10, bluff: 6 }
};

const DURATIONS_MS = {
  hottakes: 30000,
  who: 25000,
  truefalse: 25000,
  timelineTurn: 30000,
  timelineTurnReveal: 3500,
  closest: 30000,
  bluffInput: 60000,
  bluffVote: 30000
};

const BOT_ROSTER = [
  { id: 'bot_1', name: 'Bot-Mads', avatar: '🤖' },
  { id: 'bot_2', name: 'Bot-Sofie', avatar: '🦊' },
  { id: 'bot_3', name: 'Bot-Kasper', avatar: '🚀' },
  { id: 'bot_4', name: 'Bot-Freja', avatar: '🥂' },
  { id: 'bot_5', name: 'Bot-Emil', avatar: '🐼' },
  { id: 'bot_6', name: 'Bot-Ida', avatar: '⭐' }
];

const BOT_BLUFF_ANSWERS = [
  'En kransekage bygget af IKEA-reservedele',
  'At vågne den 1. januar med løbesko på',
  'En GPS der kun kender vejen til Rema 1000',
  'Konfetti i sokkerne helt indtil påske',
  'Et nytårsforsæt der holder helt til kl. 00:08',
  'En bordskåner af ren optimisme og gaffatape',
  'At klappe af brødristeren når den popper',
  'Champagneprop der rammer naboens altan',
  'En playliste med 4 timers julesang på repeat',
  'At sige "det må vi gøre snart" i 12 måneder',
  'En termoskande fyldt med ren selvtillid',
  'Et familiefoto hvor alle faktisk blinker samtidigt',
  'At glemme koden til sit eget Wi-Fi på nytårsaften',
  'En stol der knirker i takt til kongens tale',
  'Løfte om aldrig mere at spise den sidste skive rugbrød',
  'At tage solbriller på for at se klog ud'
];

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function uid(prefix = 'id') {
  const bytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function freshStats() {
  return {
    whoTargeted: 0,
    whoMatched: 0,
    hotTakeExact: 0,
    trueFalseCorrect: 0,
    closestWins: 0,
    bluffVotes: 0,
    timelineCorrect: 0,
    timelineWins: 0
  };
}

class GameEngine {
  constructor(defaultContent, customContent, onChange) {
    this.defaultContent = defaultContent;
    this.customContent = customContent;
    this.onChange = typeof onChange === 'function' ? onChange : () => {};

    this.players = new Map(); // playerId -> player object

    this.phase = 'lobby'; // lobby | intro | active | vote | turnReveal | reveal | scoreboard | podium
    this.length = 'normal'; // quick | normal | long
    this.showMode = false;
    this.showQueue = [];
    this.currentGame = null; // who | timeline | bluff
    this.roundIndex = 0;
    this.totalRounds = 0;

    this.timerHandle = null;
    this.timerEndsAt = null;
    this.timerDurationMs = 0;
    this.phaseStartedAt = null;

    this.botTimers = new Set();
    this.botDelayScale = 1;

    this.roundData = null;
    this.usedIds = {
      hottakes: new Set(),
      who: new Set(),
      truefalse: new Set(),
      timeline: new Set(),
      closest: new Set(),
      bluff: new Set()
    };
  }

  destroy() {
    this.clearTimer();
  }

  setCustomContent(customContent) {
    this.customContent = customContent;
    this.emit();
  }

  emit() {
    this.onChange();
  }

  clearBotTimers() {
    for (const h of this.botTimers) {
      clearTimeout(h);
    }
    this.botTimers.clear();
  }

  scheduleBotAction(delayMs, fn) {
    const scaled = Math.max(15, Math.round(delayMs * this.botDelayScale));
    const handle = setTimeout(() => {
      this.botTimers.delete(handle);
      fn();
    }, scaled);
    this.botTimers.add(handle);
  }

  clearTimer() {
    if (this.timerHandle) {
      clearTimeout(this.timerHandle);
      this.timerHandle = null;
    }
    this.timerEndsAt = null;
    this.timerDurationMs = 0;
    this.clearBotTimers();
  }

  startTimer(durationMs, onExpire) {
    this.clearTimer();
    this.phaseStartedAt = Date.now();
    this.timerDurationMs = durationMs;
    this.timerEndsAt = this.phaseStartedAt + durationMs;
    this.timerHandle = setTimeout(() => {
      this.timerHandle = null;
      this.timerEndsAt = null;
      onExpire();
    }, durationMs);
  }

  getPlayerList() {
    return Array.from(this.players.values());
  }

  getBotPlayers() {
    return this.getPlayerList().filter((p) => p.isBot);
  }

  hasHumanPlayers() {
    return this.getPlayerList().some((p) => !p.isBot && p.connected);
  }

  addBots(count = 6) {
    if (this.phase !== 'lobby') {
      return { error: 'Kan kun tilføje testspillere i lobbyen.' };
    }
    const targetCount = Math.max(1, Math.min(BOT_ROSTER.length, Number(count) || 6));
    let added = 0;
    for (const bot of BOT_ROSTER) {
      if (added >= targetCount) break;
      if (this.players.has(bot.id)) continue;
      this.players.set(bot.id, {
        id: bot.id,
        socketId: null,
        name: bot.name,
        avatar: bot.avatar,
        score: 0,
        connected: true,
        isBot: true,
        joinedAt: Date.now(),
        stats: freshStats()
      });
      added += 1;
    }
    if (added > 0) this.emit();
    return { ok: true, added, totalBots: this.getBotPlayers().length };
  }

  removeBots() {
    if (this.phase !== 'lobby') {
      return { error: 'Kan kun fjerne testspillere i lobbyen.' };
    }
    this.clearBotTimers();
    let removed = 0;
    for (const [id, p] of this.players.entries()) {
      if (p.isBot) {
        this.players.delete(id);
        removed += 1;
      }
    }
    if (removed > 0) this.emit();
    return { ok: true, removed };
  }

  joinPlayer({ playerId, socketId, name, avatar, isBot = false }) {
    const cleanName = String(name || '').trim().slice(0, 20);
    const cleanAvatar = String(avatar || '🎉').trim().slice(0, 8) || '🎉';
    if (!cleanName) {
      return { error: 'Indtast venligst et navn.' };
    }

    const existing = playerId ? this.players.get(playerId) : null;
    if (existing) {
      existing.socketId = socketId;
      existing.connected = true;
      if (cleanName) existing.name = cleanName;
      if (cleanAvatar) existing.avatar = cleanAvatar;
      this.emit();
      return { player: existing, reconnected: true };
    }

    const usedNames = new Set(this.getPlayerList().map((p) => p.name.toLowerCase()));
    let finalName = cleanName;
    if (usedNames.has(finalName.toLowerCase())) {
      let n = 2;
      while (usedNames.has(`${cleanName} ${n}`.toLowerCase())) n += 1;
      finalName = `${cleanName} ${n}`.slice(0, 20);
    }

    const newId = playerId && /^[a-zA-Z0-9_-]{4,64}$/.test(playerId) ? playerId : uid('p');
    const player = {
      id: newId,
      socketId,
      name: finalName,
      avatar: cleanAvatar,
      score: 0,
      connected: true,
      isBot: Boolean(isBot),
      joinedAt: Date.now(),
      stats: freshStats()
    };

    this.players.set(newId, player);
    this.emit();
    return { player, reconnected: false };
  }

  disconnectSocket(socketId) {
    let changed = false;
    for (const p of this.players.values()) {
      if (p.socketId === socketId) {
        p.connected = false;
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  kickPlayer(playerId) {
    if (!this.players.has(playerId)) return null;
    const removed = this.players.get(playerId);
    this.players.delete(playerId);
    this.emit();
    return removed;
  }

  setLength(length) {
    if (ROUND_CONFIG[length]) {
      this.length = length;
      this.emit();
    }
  }

  resetScores() {
    for (const p of this.players.values()) {
      p.score = 0;
      p.stats = freshStats();
    }
  }

  resetScoresAndHistory() {
    this.resetScores();
    this.usedIds = {
      hottakes: new Set(),
      who: new Set(),
      truefalse: new Set(),
      timeline: new Set(),
      closest: new Set(),
      bluff: new Set()
    };
  }

  returnToLobby(resetScores = false) {
    this.clearTimer();
    this.phase = 'lobby';
    this.showMode = false;
    this.showQueue = [];
    this.currentGame = null;
    this.roundIndex = 0;
    this.totalRounds = 0;
    this.roundData = null;
    if (resetScores) {
      this.resetScoresAndHistory();
    }
    this.emit();
  }

  startShow() {
    if (this.players.size < 2) {
      return { error: 'Mindst 2 spillere skal være tilsluttet for at starte showet.' };
    }
    this.resetScores();
    this.showMode = true;
    this.showQueue = SHOW_ORDER.slice();
    this.launchGame(this.showQueue.shift());
    return { ok: true };
  }

  startSingleGame(gameId) {
    if (!GAME_META[gameId]) {
      return { error: 'Ukendt spiltype.' };
    }
    if (this.players.size < 2) {
      return { error: 'Mindst 2 spillere skal være tilsluttet for at starte spillet.' };
    }
    this.showMode = false;
    this.showQueue = [];
    this.launchGame(gameId);
    return { ok: true };
  }

  launchGame(gameId) {
    this.clearTimer();
    this.currentGame = gameId;
    this.roundIndex = 0;
    this.totalRounds = ROUND_CONFIG[this.length][gameId] || 1;
    this.roundData = null;
    this.phase = 'intro';
    this.emit();
  }

  pickPrompt(type) {
    const customList = type === 'who'
      ? this.customContent.whoInRoomPrompts
      : type === 'hottakes'
        ? this.customContent.hotTakePrompts
        : this.customContent.bluffPrompts;

    const defaultList = type === 'who'
      ? this.defaultContent.whoInRoomPrompts
      : type === 'hottakes'
        ? this.defaultContent.hotTakePrompts
        : this.defaultContent.bluffPrompts;

    const makeEntries = (arr, prefix, isCustom) =>
      (arr || []).map((text, idx) => ({ id: `${prefix}_${idx}_${text.slice(0, 10)}`, text, isCustom }));

    const allCustom = makeEntries(customList, `c_${type}`, true);
    const allDefault = makeEntries(defaultList, `d_${type}`, false);
    const unusedCustom = allCustom.filter((e) => !this.usedIds[type].has(e.id));
    const unusedDefault = allDefault.filter((e) => !this.usedIds[type].has(e.id));

    let chosen = null;
    if (this.customContent.prioritizeCustom && unusedCustom.length > 0) {
      chosen = shuffle(unusedCustom)[0];
    } else if (unusedCustom.length + unusedDefault.length > 0) {
      chosen = shuffle([...unusedCustom, ...unusedDefault])[0];
    } else {
      this.usedIds[type].clear();
      chosen = shuffle([...allCustom, ...allDefault])[0];
    }
    this.usedIds[type].add(chosen.id);
    return chosen;
  }

  pickItemFromPool(type, pool) {
    const list = pool || [];
    const unused = list.filter((item) => !this.usedIds[type].has(item.id));
    let chosen;
    if (unused.length > 0) {
      chosen = shuffle(unused)[0];
    } else {
      this.usedIds[type].clear();
      chosen = shuffle(list)[0];
    }
    this.usedIds[type].add(chosen.id);
    return chosen;
  }

  buildTimelineDeck() {
    const custom = this.customContent.timelineEvents || [];
    const defaults = this.defaultContent.timelineEvents || [];

    let unusedCustom = shuffle(custom.filter((e) => !this.usedIds.timeline.has(e.id)));
    let unusedDefault = shuffle(defaults.filter((e) => !this.usedIds.timeline.has(e.id)));

    if (unusedCustom.length + unusedDefault.length < 6) {
      this.usedIds.timeline.clear();
      unusedCustom = shuffle(custom);
      unusedDefault = shuffle(defaults);
    }

    const midYearDefaults = unusedDefault.filter((e) => {
      const month = Number((e.date || '').split('-')[1]);
      return month >= 4 && month <= 9;
    });

    let anchor = null;
    if (midYearDefaults.length > 0) {
      anchor = midYearDefaults[0];
    } else if (unusedDefault.length > 0) {
      anchor = unusedDefault[0];
    } else if (unusedCustom.length > 0) {
      anchor = unusedCustom[0];
    }

    const restCustom = unusedCustom.filter((e) => e.id !== anchor.id);
    const restDefault = unusedDefault.filter((e) => e.id !== anchor.id);

    const deck = this.customContent.prioritizeCustom
      ? [...restCustom, ...restDefault]
      : shuffle([...restCustom, ...restDefault]);

    this.usedIds.timeline.add(anchor.id);

    return { anchor, deck };
  }

  scheduleBotActionsForPhase() {
    const bots = this.getBotPlayers();
    if (bots.length === 0) return;

    const expectedPhase = this.phase;
    const expectedGame = this.currentGame;
    const expectedRound = this.roundData;
    const expectedTurn = expectedRound ? expectedRound.turnNumber : null;
    const isStillValid = () =>
      this.phase === expectedPhase &&
      this.currentGame === expectedGame &&
      this.roundData === expectedRound &&
      (!expectedRound || expectedRound.turnNumber === expectedTurn);

    const hasHumans = this.hasHumanPlayers();
    const minDelay = hasHumans ? 1400 : 650;
    const maxDelay = hasHumans ? 4200 : 2400;

    if (expectedGame === 'hottakes' && expectedPhase === 'active') {
      const lean = 0.3 + Math.random() * 0.4;
      const totalPlayers = Math.max(1, this.players.size);
      for (const bot of bots) {
        const delay = randInt(minDelay, maxDelay);
        const agree = Math.random() < lean;
        const pred = Math.max(0, Math.min(totalPlayers, Math.round(totalPlayers * lean) + randInt(-1, 1)));
        this.scheduleBotAction(delay, () => {
          if (!isStillValid()) return;
          this.submitHotTake(bot.id, { agree, predictedAgreeCount: pred });
        });
      }
      return;
    }

    if (expectedGame === 'truefalse' && expectedPhase === 'active') {
      const truth = expectedRound.item.isTrue;
      for (const bot of bots) {
        const delay = randInt(minDelay, maxDelay);
        const choice = Math.random() < 0.62 ? truth : !truth;
        this.scheduleBotAction(delay, () => {
          if (!isStillValid()) return;
          this.submitTrueFalse(bot.id, choice);
        });
      }
      return;
    }

    if (expectedGame === 'closest' && expectedPhase === 'active') {
      const ans = expectedRound.question.answer;
      for (const bot of bots) {
        const delay = randInt(minDelay, maxDelay);
        const guess = Math.max(0, Math.round(ans * (0.65 + Math.random() * 0.7)));
        this.scheduleBotAction(delay, () => {
          if (!isStillValid()) return;
          this.submitClosest(bot.id, guess);
        });
      }
      return;
    }

    if (expectedGame === 'who' && expectedPhase === 'active') {
      const allPlayers = this.getPlayerList();
      if (allPlayers.length === 0) return;
      const primaryTarget = allPlayers[Math.floor(Math.random() * allPlayers.length)];
      for (const bot of bots) {
        const delay = randInt(minDelay, maxDelay);
        const target = Math.random() < 0.65
          ? primaryTarget
          : allPlayers[Math.floor(Math.random() * allPlayers.length)];
        this.scheduleBotAction(delay, () => {
          if (!isStillValid()) return;
          this.submitWho(bot.id, target.id);
        });
      }
      return;
    }

    if (expectedGame === 'timeline' && expectedPhase === 'active') {
      const activeId = expectedRound.activePlayerId;
      const active = activeId ? this.players.get(activeId) : null;
      if (!active || !active.isBot) return;

      const ev = expectedRound.currentEvent;
      const placed = expectedRound.placedEvents;
      const validSlots = [];
      const wrongSlots = [];
      for (let i = 0; i <= placed.length; i += 1) {
        const leftOk = i === 0 || ev.date >= placed[i - 1].date;
        const rightOk = i === placed.length || ev.date <= placed[i].date;
        if (leftOk && rightOk) validSlots.push(i);
        else wrongSlots.push(i);
      }

      let chosenSlot;
      if (validSlots.length > 0 && (wrongSlots.length === 0 || Math.random() < 0.68)) {
        chosenSlot = validSlots[Math.floor(Math.random() * validSlots.length)];
      } else {
        const adjacentWrong = wrongSlots.filter((w) => validSlots.some((v) => Math.abs(w - v) === 1));
        const pool = adjacentWrong.length > 0 ? adjacentWrong : wrongSlots;
        chosenSlot = pool[Math.floor(Math.random() * pool.length)];
      }

      const delay = hasHumans ? randInt(1300, 2500) : randInt(1000, 2100);
      this.scheduleBotAction(delay, () => {
        if (!isStillValid()) return;
        this.placeTimeline(active.id, chosenSlot);
      });
      return;
    }

    if (expectedGame === 'bluff' && expectedPhase === 'active') {
      const pool = shuffle(BOT_BLUFF_ANSWERS);
      bots.forEach((bot, idx) => {
        const text = pool[idx % pool.length];
        const delay = randInt(minDelay, maxDelay);
        this.scheduleBotAction(delay, () => {
          if (!isStillValid()) return;
          this.submitBluff(bot.id, text);
        });
      });
      return;
    }

    if (expectedGame === 'bluff' && expectedPhase === 'vote') {
      for (const bot of bots) {
        const mySub = expectedRound.submissions[bot.id];
        const valid = expectedRound.ballot.filter((item) => !mySub || item.id !== mySub.id);
        if (valid.length === 0) continue;
        const chosen = valid[Math.floor(Math.random() * valid.length)];
        const delay = randInt(minDelay, maxDelay);
        this.scheduleBotAction(delay, () => {
          if (!isStillValid()) return;
          this.voteBluff(bot.id, chosen.id);
        });
      }
    }
  }

  startNextRound() {
    this.clearTimer();
    this.roundIndex += 1;
    const game = this.currentGame;

    if (game === 'hottakes') {
      const prompt = this.pickPrompt('hottakes');
      this.roundData = {
        prompt: prompt.text,
        isCustom: prompt.isCustom,
        answers: {},
        reveal: null
      };
      this.phase = 'active';
      this.startTimer(DURATIONS_MS.hottakes, () => this.finishHotTakeRound());
      this.scheduleBotActionsForPhase();
      this.emit();
      return;
    }

    if (game === 'truefalse') {
      const item = this.pickItemFromPool('truefalse', this.defaultContent.trueFalseItems);
      this.roundData = {
        item,
        answers: {},
        reveal: null
      };
      this.phase = 'active';
      this.startTimer(DURATIONS_MS.truefalse, () => this.finishTrueFalseRound());
      this.scheduleBotActionsForPhase();
      this.emit();
      return;
    }

    if (game === 'closest') {
      const question = this.pickItemFromPool('closest', this.defaultContent.closestQuestions);
      this.roundData = {
        question,
        guesses: {},
        reveal: null
      };
      this.phase = 'active';
      this.startTimer(DURATIONS_MS.closest, () => this.finishClosestRound());
      this.scheduleBotActionsForPhase();
      this.emit();
      return;
    }

    if (game === 'who') {
      const prompt = this.pickPrompt('who');
      this.roundData = {
        prompt: prompt.text,
        isCustom: prompt.isCustom,
        votes: {}, // playerId -> targetPlayerId
        reveal: null
      };
      this.phase = 'active';
      this.startTimer(DURATIONS_MS.who, () => this.finishWhoRound());
      this.scheduleBotActionsForPhase();
      this.emit();
      return;
    }

    if (game === 'timeline') {
      const { anchor, deck } = this.buildTimelineDeck();
      const turnOrder = shuffle(this.getPlayerList().map((p) => p.id));
      const aliveIds = turnOrder.slice();
      this.roundData = {
        placedEvents: [anchor],
        deck,
        turnOrder,
        turnCursor: 0,
        aliveIds,
        eliminated: [], // { playerId, turnNumber, correctCount, failedEvent }
        correctCounts: Object.fromEntries(turnOrder.map((id) => [id, 0])),
        pointsEarned: Object.fromEntries(turnOrder.map((id) => [id, 0])),
        turnNumber: 0,
        activePlayerId: null,
        currentEvent: null,
        lastTurnResult: null,
        reveal: null
      };
      this.startNextTimelineTurn();
      return;
    }

    if (game === 'bluff') {
      const prompt = this.pickPrompt('bluff');
      this.roundData = {
        prompt: prompt.text,
        isCustom: prompt.isCustom,
        submissions: {}, // playerId -> { id, playerId, text }
        ballot: [],
        votes: {},
        reveal: null
      };
      this.phase = 'active';
      this.startTimer(DURATIONS_MS.bluffInput, () => this.startBluffVoting());
      this.scheduleBotActionsForPhase();
      this.emit();
    }
  }

  // --- HOST CONTROLS ---

  hostNext() {
    if (this.phase === 'intro') {
      this.startNextRound();
      return;
    }

    if (this.phase === 'turnReveal' && this.currentGame === 'timeline') {
      this.advanceTimelineAfterTurnReveal();
      return;
    }

    if (this.phase === 'active' || this.phase === 'vote') {
      this.hostSkipTimer();
      return;
    }

    if (this.phase === 'reveal') {
      if (this.roundIndex < this.totalRounds) {
        this.startNextRound();
      } else {
        this.phase = 'scoreboard';
        this.emit();
      }
      return;
    }

    if (this.phase === 'scoreboard') {
      if (this.showMode && this.showQueue.length > 0) {
        this.launchGame(this.showQueue.shift());
      } else {
        this.phase = 'podium';
        this.emit();
      }
      return;
    }

    if (this.phase === 'podium') {
      this.returnToLobby(false);
    }
  }

  hostSkipTimer() {
    if (this.phase === 'active') {
      this.clearTimer();
      if (this.currentGame === 'hottakes') this.finishHotTakeRound();
      else if (this.currentGame === 'who') this.finishWhoRound();
      else if (this.currentGame === 'truefalse') this.finishTrueFalseRound();
      else if (this.currentGame === 'timeline' && this.roundData) {
        this.placeTimeline(this.roundData.activePlayerId, -1, true);
      } else if (this.currentGame === 'closest') this.finishClosestRound();
      else if (this.currentGame === 'bluff') this.startBluffVoting();
      return;
    }
    if (this.phase === 'turnReveal' && this.currentGame === 'timeline') {
      this.advanceTimelineAfterTurnReveal();
      return;
    }
    if (this.phase === 'vote' && this.currentGame === 'bluff') {
      this.clearTimer();
      this.finishBluffRound();
    }
  }

  getConnectedPlayers() {
    const list = this.getPlayerList();
    const connected = list.filter((p) => p.connected);
    return connected.length > 0 ? connected : list;
  }

  allSubmitted(mapObj) {
    const target = this.getConnectedPlayers();
    return target.length > 0 && target.every((p) => Object.prototype.hasOwnProperty.call(mapObj, p.id));
  }

  // --- GAME: HOT TAKES ---

  submitHotTake(playerId, payload) {
    if (this.currentGame !== 'hottakes' || this.phase !== 'active' || !this.roundData) return { error: 'Ikke aktiv.' };
    if (!this.players.has(playerId)) return { error: 'Ukendt spiller.' };
    if (this.roundData.answers[playerId]) return { ok: true, already: true };

    const agree = payload && payload.agree;
    const pred = Number(payload && payload.predictedAgreeCount);
    if (typeof agree !== 'boolean') return { error: 'Vælg Enig eller Uenig.' };
    if (!Number.isInteger(pred) || pred < 0 || pred > this.players.size) {
      return { error: `Gæt et antal mellem 0 og ${this.players.size}.` };
    }

    this.roundData.answers[playerId] = { agree, predictedAgreeCount: pred };

    if (this.allSubmitted(this.roundData.answers)) {
      this.clearTimer();
      this.finishHotTakeRound();
    } else {
      this.emit();
    }
    return { ok: true };
  }

  finishHotTakeRound() {
    if (!this.roundData || this.phase === 'reveal') return;
    const { answers } = this.roundData;
    const agreePlayers = [];
    const disagreePlayers = [];

    for (const [playerId, ans] of Object.entries(answers)) {
      const p = this.players.get(playerId);
      const entry = {
        playerId,
        name: p ? p.name : 'Spiller',
        avatar: p ? p.avatar : '🎉'
      };
      if (ans.agree) agreePlayers.push(entry);
      else disagreePlayers.push(entry);
    }

    const agreeCount = agreePlayers.length;
    const disagreeCount = disagreePlayers.length;
    const totalAnswered = agreeCount + disagreeCount;
    const agreePct = totalAnswered > 0 ? Math.round((agreeCount / totalAnswered) * 100) : 0;
    const disagreePct = totalAnswered > 0 ? 100 - agreePct : 0;

    const results = Object.entries(answers)
      .map(([playerId, ans]) => {
        const diff = Math.abs(ans.predictedAgreeCount - agreeCount);
        let points = 0;
        if (diff === 0) points = 200;
        else if (diff === 1) points = 100;
        const p = this.players.get(playerId);
        if (p) {
          p.score += points;
          if (diff === 0) p.stats.hotTakeExact += 1;
        }
        return {
          playerId,
          name: p ? p.name : 'Spiller',
          avatar: p ? p.avatar : '🎉',
          agree: ans.agree,
          predictedAgreeCount: ans.predictedAgreeCount,
          diff,
          points
        };
      })
      .sort((a, b) => b.points - a.points || a.diff - b.diff);

    this.roundData.reveal = {
      agreeCount,
      disagreeCount,
      totalAnswered,
      agreePct,
      disagreePct,
      agreePlayers,
      disagreePlayers,
      results
    };
    this.phase = 'reveal';
    this.emit();
  }

  // --- GAME: TRUE OR FALSE 2026 ---

  submitTrueFalse(playerId, choice) {
    if (this.currentGame !== 'truefalse' || this.phase !== 'active' || !this.roundData) return { error: 'Ikke aktiv.' };
    if (!this.players.has(playerId)) return { error: 'Ukendt spiller.' };
    if (typeof choice !== 'boolean') return { error: 'Vælg Sandt eller Opdigtet.' };
    if (this.roundData.answers[playerId]) return { ok: true, already: true };

    this.roundData.answers[playerId] = {
      choice,
      submittedAt: Date.now(),
      correct: false,
      points: 0,
      isFastest: false
    };

    if (this.allSubmitted(this.roundData.answers)) {
      this.clearTimer();
      this.finishTrueFalseRound();
    } else {
      this.emit();
    }
    return { ok: true };
  }

  finishTrueFalseRound() {
    if (!this.roundData || this.phase === 'reveal') return;
    const { item, answers } = this.roundData;
    let trueCount = 0;
    let falseCount = 0;
    let fastestPlayerId = null;
    let fastestTime = Infinity;

    for (const [playerId, ans] of Object.entries(answers)) {
      if (ans.choice) trueCount += 1;
      else falseCount += 1;
      if (ans.choice === item.isTrue) {
        ans.correct = true;
        ans.points = 150;
        if (ans.submittedAt < fastestTime) {
          fastestTime = ans.submittedAt;
          fastestPlayerId = playerId;
        }
      }
    }

    if (fastestPlayerId && answers[fastestPlayerId]) {
      answers[fastestPlayerId].isFastest = true;
      answers[fastestPlayerId].points += 50;
    }

    const results = Object.entries(answers)
      .map(([playerId, ans]) => {
        const p = this.players.get(playerId);
        if (p && ans.correct) {
          p.score += ans.points;
          p.stats.trueFalseCorrect += 1;
        }
        return {
          playerId,
          name: p ? p.name : 'Spiller',
          avatar: p ? p.avatar : '🎉',
          choice: ans.choice,
          correct: ans.correct,
          points: ans.points,
          isFastest: ans.isFastest
        };
      })
      .sort((a, b) => b.points - a.points);

    this.roundData.reveal = {
      isTrue: item.isTrue,
      fact: item.fact,
      trueCount,
      falseCount,
      fastestPlayerId,
      results
    };
    this.phase = 'reveal';
    this.emit();
  }

  // --- GAME: CLOSEST NUMBER ---

  submitClosest(playerId, rawValue) {
    if (this.currentGame !== 'closest' || this.phase !== 'active' || !this.roundData) return { error: 'Ikke aktiv.' };
    if (!this.players.has(playerId)) return { error: 'Ukendt spiller.' };
    if (this.roundData.guesses[playerId]) return { ok: true, already: true };

    const compact = String(rawValue == null ? '' : rawValue).replace(/\s+/g, '');
    if (!compact) return { error: 'Indtast et tal først!' };
    const normalized = /^-?\d{1,3}(\.\d{3})+$/.test(compact)
      ? compact.replace(/\./g, '')
      : compact.replace(',', '.');
    const val = Number(normalized);
    if (!Number.isFinite(val) || Math.abs(val) > 1e12) {
      return { error: 'Indtast et gyldigt tal.' };
    }

    this.roundData.guesses[playerId] = { value: val };

    if (this.allSubmitted(this.roundData.guesses)) {
      this.clearTimer();
      this.finishClosestRound();
    } else {
      this.emit();
    }
    return { ok: true };
  }

  finishClosestRound() {
    if (!this.roundData || this.phase === 'reveal') return;
    const { question, guesses } = this.roundData;
    const sorted = Object.entries(guesses)
      .map(([playerId, g]) => ({
        playerId,
        value: g.value,
        diff: Math.round(Math.abs(g.value - question.answer) * 100) / 100
      }))
      .sort((a, b) => a.diff - b.diff);

    let lastDiff = null;
    let currentRank = 0;
    const results = sorted.map((item, idx) => {
      if (lastDiff === null || item.diff !== lastDiff) {
        currentRank = idx + 1;
        lastDiff = item.diff;
      }
      const isExact = item.diff === 0;
      let points = 0;
      if (currentRank === 1) points = 250 + (isExact ? 100 : 0);
      else if (currentRank === 2) points = 150;
      else if (currentRank === 3) points = 75;

      const p = this.players.get(item.playerId);
      if (p) {
        p.score += points;
        if (currentRank === 1) p.stats.closestWins += 1;
      }
      return {
        playerId: item.playerId,
        name: p ? p.name : 'Spiller',
        avatar: p ? p.avatar : '🎉',
        value: item.value,
        diff: item.diff,
        rank: currentRank,
        points,
        isExact
      };
    });

    this.roundData.reveal = {
      answer: question.answer,
      unit: question.unit,
      fact: question.fact,
      results
    };
    this.phase = 'reveal';
    this.emit();
  }

  // --- GAME: WHO IN ROOM ---

  submitWho(playerId, targetPlayerId) {
    if (this.currentGame !== 'who' || this.phase !== 'active' || !this.roundData) return { error: 'Ikke aktiv.' };
    if (!this.players.has(playerId) || !this.players.has(targetPlayerId)) return { error: 'Ugyldigt valg.' };
    if (this.roundData.votes[playerId]) return { ok: true, already: true };

    this.roundData.votes[playerId] = targetPlayerId;

    if (this.allSubmitted(this.roundData.votes)) {
      this.clearTimer();
      this.finishWhoRound();
    } else {
      this.emit();
    }
    return { ok: true };
  }

  finishWhoRound() {
    if (!this.roundData || this.phase === 'reveal') return;
    const { votes } = this.roundData;
    const counts = {};
    for (const p of this.getPlayerList()) {
      counts[p.id] = 0;
    }
    for (const targetId of Object.values(votes)) {
      counts[targetId] = (counts[targetId] || 0) + 1;
    }

    let maxVotes = 0;
    for (const c of Object.values(counts)) {
      if (c > maxVotes) maxVotes = c;
    }

    const winners = maxVotes > 0
      ? Object.entries(counts)
          .filter(([, c]) => c === maxVotes)
          .map(([id]) => id)
      : [];

    const matchedVoters = [];
    for (const [voterId, targetId] of Object.entries(votes)) {
      if (winners.includes(targetId)) {
        const p = this.players.get(voterId);
        if (p) {
          p.score += 150;
          p.stats.whoMatched += 1;
          matchedVoters.push(voterId);
        }
      }
    }

    for (const [targetId, c] of Object.entries(counts)) {
      if (c > 0) {
        const p = this.players.get(targetId);
        if (p) p.stats.whoTargeted += c;
      }
    }

    const ranking = this.getPlayerList()
      .map((p) => ({
        playerId: p.id,
        name: p.name,
        avatar: p.avatar,
        votes: counts[p.id] || 0,
        isWinner: winners.includes(p.id)
      }))
      .sort((a, b) => b.votes - a.votes);

    this.roundData.reveal = {
      ranking,
      winners,
      maxVotes,
      matchedVoters
    };

    this.phase = 'reveal';
    this.emit();
  }

  // --- GAME 2: TIMELINE (SOLO TURN-BASED SURVIVAL) ---

  startNextTimelineTurn() {
    if (!this.roundData) return;
    const { turnOrder, aliveIds, deck } = this.roundData;
    if (aliveIds.length <= 1 || deck.length === 0) {
      this.finishTimelineRound();
      return;
    }

    let nextId = null;
    for (let offset = 0; offset < turnOrder.length; offset += 1) {
      const idx = (this.roundData.turnCursor + offset) % turnOrder.length;
      const candidate = turnOrder[idx];
      if (aliveIds.includes(candidate)) {
        nextId = candidate;
        this.roundData.turnCursor = (idx + 1) % turnOrder.length;
        break;
      }
    }

    if (!nextId) {
      this.finishTimelineRound();
      return;
    }

    const nextEvent = deck.shift();
    if (!nextEvent) {
      this.finishTimelineRound();
      return;
    }

    this.usedIds.timeline.add(nextEvent.id);
    this.roundData.turnNumber += 1;
    this.roundData.activePlayerId = nextId;
    this.roundData.currentEvent = nextEvent;
    this.roundData.lastTurnResult = null;
    this.phase = 'active';
    this.startTimer(DURATIONS_MS.timelineTurn, () => this.placeTimeline(nextId, -1, true));
    this.scheduleBotActionsForPhase();
    this.emit();
  }

  placeTimeline(playerId, slotIndex, timedOut = false) {
    if (this.currentGame !== 'timeline' || this.phase !== 'active' || !this.roundData) {
      return { error: 'Ikke aktiv.' };
    }
    if (playerId !== this.roundData.activePlayerId) {
      return { error: 'Det er ikke din tur lige nu.' };
    }

    const placed = this.roundData.placedEvents;
    const ev = this.roundData.currentEvent;
    const player = this.players.get(playerId);
    if (!ev || !player) return { error: 'Ugyldig tilstand.' };

    let chosenSlot = null;
    let isCorrect = false;
    if (!timedOut) {
      const idx = Number(slotIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx > placed.length) {
        return { error: 'Ugyldig placering.' };
      }
      chosenSlot = idx;
      const leftOk = idx === 0 || ev.date >= placed[idx - 1].date;
      const rightOk = idx === placed.length || ev.date <= placed[idx].date;
      isCorrect = leftOk && rightOk;
    }

    let trueIndex = placed.findIndex((item) => ev.date < item.date);
    if (trueIndex === -1) trueIndex = placed.length;
    placed.splice(trueIndex, 0, ev);

    if (isCorrect) {
      this.roundData.correctCounts[playerId] = (this.roundData.correctCounts[playerId] || 0) + 1;
      this.roundData.pointsEarned[playerId] = (this.roundData.pointsEarned[playerId] || 0) + 100;
      player.score += 100;
      player.stats.timelineCorrect += 1;
    } else {
      this.roundData.aliveIds = this.roundData.aliveIds.filter((id) => id !== playerId);
      this.roundData.eliminated.push({
        playerId,
        turnNumber: this.roundData.turnNumber,
        correctCount: this.roundData.correctCounts[playerId] || 0,
        failedEvent: ev
      });
    }

    const matchOver = this.roundData.aliveIds.length <= 1 || this.roundData.deck.length === 0;
    this.roundData.lastTurnResult = {
      playerId,
      playerName: player.name,
      playerAvatar: player.avatar,
      event: ev,
      chosenSlot,
      insertedIndex: trueIndex,
      correct: isCorrect,
      timedOut: Boolean(timedOut),
      eliminated: !isCorrect,
      matchOver
    };

    this.clearTimer();
    this.phase = 'turnReveal';
    const revealMs = Math.max(25, Math.round(DURATIONS_MS.timelineTurnReveal * this.botDelayScale));
    this.startTimer(revealMs, () => this.advanceTimelineAfterTurnReveal());
    this.emit();
    return { ok: true, correct: isCorrect };
  }

  advanceTimelineAfterTurnReveal() {
    if (this.currentGame !== 'timeline' || this.phase !== 'turnReveal' || !this.roundData) return;
    this.clearTimer();
    if (this.roundData.aliveIds.length <= 1 || this.roundData.deck.length === 0) {
      this.finishTimelineRound();
    } else {
      this.startNextTimelineTurn();
    }
  }

  finishTimelineRound() {
    if (!this.roundData || this.phase === 'reveal') return;
    this.clearTimer();
    const { aliveIds, eliminated, correctCounts, pointsEarned, placedEvents, turnNumber } = this.roundData;

    const bonusMap = {};
    for (const id of aliveIds) {
      bonusMap[id] = (bonusMap[id] || 0) + 300;
      const p = this.players.get(id);
      if (p) {
        p.score += 300;
        p.stats.timelineWins += 1;
      }
    }

    if (eliminated.length >= 1) {
      const runnerUp = eliminated[eliminated.length - 1];
      bonusMap[runnerUp.playerId] = (bonusMap[runnerUp.playerId] || 0) + 150;
      const p = this.players.get(runnerUp.playerId);
      if (p) p.score += 150;
    }

    if (eliminated.length >= 2) {
      const third = eliminated[eliminated.length - 2];
      bonusMap[third.playerId] = (bonusMap[third.playerId] || 0) + 75;
      const p = this.players.get(third.playerId);
      if (p) p.score += 75;
    }

    const survivorEntries = aliveIds
      .map((id) => {
        const p = this.players.get(id);
        const bonus = bonusMap[id] || 0;
        const earned = (pointsEarned[id] || 0) + bonus;
        return {
          playerId: id,
          name: p ? p.name : 'Spiller',
          avatar: p ? p.avatar : '🎉',
          survived: true,
          correctCount: correctCounts[id] || 0,
          eliminatedOnTurn: null,
          bonus,
          totalEarned: earned
        };
      })
      .sort((a, b) => b.correctCount - a.correctCount);

    const elimEntries = eliminated
      .slice()
      .reverse()
      .map((entry) => {
        const p = this.players.get(entry.playerId);
        const bonus = bonusMap[entry.playerId] || 0;
        const earned = (pointsEarned[entry.playerId] || 0) + bonus;
        return {
          playerId: entry.playerId,
          name: p ? p.name : 'Spiller',
          avatar: p ? p.avatar : '🎉',
          survived: false,
          correctCount: entry.correctCount,
          eliminatedOnTurn: entry.turnNumber,
          bonus,
          totalEarned: earned
        };
      });

    const standings = [...survivorEntries, ...elimEntries].map((row, idx) => ({
      ...row,
      place: idx + 1
    }));

    this.roundData.reveal = {
      survivors: survivorEntries,
      standings,
      placedEvents: placedEvents.slice(),
      totalTurns: turnNumber
    };
    this.phase = 'reveal';
    this.emit();
  }

  // --- GAME 3: BLUFF ---

  submitBluff(playerId, text) {
    if (this.currentGame !== 'bluff' || this.phase !== 'active' || !this.roundData) return { error: 'Ikke aktiv.' };
    if (!this.players.has(playerId)) return { error: 'Ukendt spiller.' };
    const clean = String(text || '').trim().slice(0, 120);
    if (!clean) return { error: 'Skriv et svar først!' };
    if (this.roundData.submissions[playerId]) return { ok: true, already: true };

    this.roundData.submissions[playerId] = {
      id: uid('bluff'),
      playerId,
      text: clean
    };

    if (this.allSubmitted(this.roundData.submissions)) {
      this.clearTimer();
      this.startBluffVoting();
    } else {
      this.emit();
    }
    return { ok: true };
  }

  startBluffVoting() {
    if (!this.roundData || this.phase !== 'active') return;
    const subs = Object.values(this.roundData.submissions);
    if (subs.length < 2) {
      this.finishBluffRound();
      return;
    }
    this.roundData.ballot = shuffle(subs.map((s) => ({ id: s.id, text: s.text })));
    this.roundData.votes = {};
    this.phase = 'vote';
    this.startTimer(DURATIONS_MS.bluffVote, () => this.finishBluffRound());
    this.scheduleBotActionsForPhase();
    this.emit();
  }

  voteBluff(playerId, submissionId) {
    if (this.currentGame !== 'bluff' || this.phase !== 'vote' || !this.roundData) return { error: 'Ikke afstemning.' };
    if (!this.players.has(playerId)) return { error: 'Ukendt spiller.' };
    const target = Object.values(this.roundData.submissions).find((s) => s.id === submissionId);
    if (!target) return { error: 'Ugyldigt svar.' };
    if (target.playerId === playerId) return { error: 'Du kan ikke stemme på dit eget svar!' };
    if (this.roundData.votes[playerId]) return { ok: true, already: true };

    this.roundData.votes[playerId] = submissionId;

    if (this.allSubmitted(this.roundData.votes)) {
      this.clearTimer();
      this.finishBluffRound();
    } else {
      this.emit();
    }
    return { ok: true };
  }

  finishBluffRound() {
    if (!this.roundData || this.phase === 'reveal') return;
    const subs = Object.values(this.roundData.submissions);
    const voteCounts = {};
    for (const s of subs) voteCounts[s.id] = 0;
    for (const sid of Object.values(this.roundData.votes)) {
      if (Object.prototype.hasOwnProperty.call(voteCounts, sid)) {
        voteCounts[sid] += 1;
      }
    }

    let maxVotes = 0;
    for (const c of Object.values(voteCounts)) {
      if (c > maxVotes) maxVotes = c;
    }

    const entries = subs
      .map((s) => {
        const votes = voteCounts[s.id] || 0;
        const isWinner = maxVotes > 0 && votes === maxVotes;
        const points = votes * 150 + (isWinner ? 100 : 0);
        const author = this.players.get(s.playerId);
        if (author) {
          author.score += points;
          author.stats.bluffVotes += votes;
        }
        return {
          id: s.id,
          text: s.text,
          authorId: s.playerId,
          authorName: author ? author.name : 'Spiller',
          authorAvatar: author ? author.avatar : '🎉',
          votes,
          isWinner,
          points
        };
      })
      .sort((a, b) => b.votes - a.votes);

    this.roundData.reveal = {
      entries,
      maxVotes
    };
    this.phase = 'reveal';
    this.emit();
  }

  // --- AWARDS & LEADERBOARD ---

  getLeaderboard() {
    return this.getPlayerList()
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        score: p.score,
        connected: p.connected,
        isBot: Boolean(p.isBot),
        stats: p.stats
      }))
      .sort((a, b) => b.score - a.score);
  }

  getAwards() {
    const list = this.getPlayerList();
    if (list.length === 0) return [];
    const pickBest = (fn) => list.slice().sort((a, b) => fn(b) - fn(a))[0];

    const candidates = [];
    const roomReader = pickBest((p) => p.stats.hotTakeExact + p.stats.whoMatched);
    const rrScore = roomReader.stats.hotTakeExact + roomReader.stats.whoMatched;
    if (rrScore > 0) {
      candidates.push({
        weight: rrScore * 1.2,
        title: 'Rum-Læseren',
        icon: '⚖️',
        player: { name: roomReader.name, avatar: roomReader.avatar },
        detail: `${roomReader.stats.hotTakeExact} præcise Hot Takes · ${roomReader.stats.whoMatched} flertals-gæt`
      });
    }

    const factChecker = pickBest((p) => p.stats.trueFalseCorrect);
    if (factChecker.stats.trueFalseCorrect > 0) {
      candidates.push({
        weight: factChecker.stats.trueFalseCorrect,
        title: 'Fakttjekkeren',
        icon: '📰',
        player: { name: factChecker.name, avatar: factChecker.avatar },
        detail: `${factChecker.stats.trueFalseCorrect} rigtige i Sandt eller Opdigtet`
      });
    }

    const survivor = pickBest((p) => p.stats.timelineWins * 100 + p.stats.timelineCorrect);
    if (survivor.stats.timelineWins > 0 || survivor.stats.timelineCorrect > 0) {
      candidates.push({
        weight: survivor.stats.timelineWins * 3 + survivor.stats.timelineCorrect,
        title: 'Tidslinje-Overlever',
        icon: '📅',
        player: { name: survivor.name, avatar: survivor.avatar },
        detail: `${survivor.stats.timelineWins} sejr${survivor.stats.timelineWins === 1 ? '' : 'e'} · ${survivor.stats.timelineCorrect} rigtige placeringer`
      });
    }

    const estimator = pickBest((p) => p.stats.closestWins);
    if (estimator.stats.closestWins > 0) {
      candidates.push({
        weight: estimator.stats.closestWins * 2,
        title: 'Skarpeste Øjemål',
        icon: '📊',
        player: { name: estimator.name, avatar: estimator.avatar },
        detail: `Tættest på ${estimator.stats.closestWins} gange`
      });
    }

    const comedian = pickBest((p) => p.stats.bluffVotes);
    if (comedian.stats.bluffVotes > 0) {
      candidates.push({
        weight: comedian.stats.bluffVotes * 1.1,
        title: 'Årets Komiker',
        icon: '🎭',
        player: { name: comedian.name, avatar: comedian.avatar },
        detail: `${comedian.stats.bluffVotes} stemmer i Nytårs-Bluff`
      });
    }

    const target = pickBest((p) => p.stats.whoTargeted);
    if (target.stats.whoTargeted > 0) {
      candidates.push({
        weight: target.stats.whoTargeted * 0.5,
        title: 'Årets Målskive',
        icon: '👀',
        player: { name: target.name, avatar: target.avatar },
        detail: `${target.stats.whoTargeted} stemmer i Hvem i Rummet?`
      });
    }

    return candidates
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 4)
      .map(({ weight, ...rest }) => rest);
  }

  getCustomSummary() {
    return {
      prioritizeCustom: Boolean(this.customContent.prioritizeCustom),
      timelineEvents: (this.customContent.timelineEvents || []).length,
      whoInRoomPrompts: (this.customContent.whoInRoomPrompts || []).length,
      hotTakePrompts: (this.customContent.hotTakePrompts || []).length,
      bluffPrompts: (this.customContent.bluffPrompts || []).length
    };
  }

  getBaseSnapshot() {
    const connectedPlayers = this.getConnectedPlayers();
    return {
      phase: this.phase,
      length: this.length,
      showMode: this.showMode,
      showQueue: this.showQueue.slice(),
      currentGame: this.currentGame,
      gameMeta: this.currentGame ? GAME_META[this.currentGame] : null,
      gamesList: Object.values(GAME_META),
      roundIndex: this.roundIndex,
      totalRounds: this.totalRounds,
      timerEndsAt: this.timerEndsAt,
      timerDurationMs: this.timerDurationMs,
      serverNow: Date.now(),
      players: this.getLeaderboard(),
      connectedCount: connectedPlayers.length,
      botCount: this.getBotPlayers().length,
      customSummary: this.getCustomSummary(),
      awards: this.phase === 'podium' ? this.getAwards() : []
    };
  }

  formatPublicPlacedEvents(events) {
    return events.map((e) => ({
      id: e.id,
      displayDate: e.displayDate,
      title: e.title,
      category: e.category,
      isCustom: Boolean(e.isCustom),
      fact: e.fact
    }));
  }

  getHostState() {
    const base = this.getBaseSnapshot();
    let round = null;

    if (this.currentGame === 'hottakes' && this.roundData) {
      const answeredIds = Object.keys(this.roundData.answers);
      round = {
        prompt: this.roundData.prompt,
        isCustom: Boolean(this.roundData.isCustom),
        answeredIds,
        answeredCount: answeredIds.length,
        reveal: this.phase === 'reveal' ? this.roundData.reveal : null
      };
    } else if (this.currentGame === 'truefalse' && this.roundData) {
      const answeredIds = Object.keys(this.roundData.answers);
      round = {
        headline: this.roundData.item.headline,
        answeredIds,
        answeredCount: answeredIds.length,
        reveal: this.phase === 'reveal' ? this.roundData.reveal : null
      };
    } else if (this.currentGame === 'closest' && this.roundData) {
      const answeredIds = Object.keys(this.roundData.guesses);
      round = {
        question: this.roundData.question.question,
        unit: this.roundData.question.unit,
        hint: this.roundData.question.hint,
        answeredIds,
        answeredCount: answeredIds.length,
        reveal: this.phase === 'reveal' ? this.roundData.reveal : null
      };
    } else if (this.currentGame === 'who' && this.roundData) {
      const votedIds = Object.keys(this.roundData.votes);
      round = {
        prompt: this.roundData.prompt,
        isCustom: Boolean(this.roundData.isCustom),
        votedIds,
        answeredCount: votedIds.length,
        reveal: this.phase === 'reveal' ? this.roundData.reveal : null
      };
    } else if (this.currentGame === 'timeline' && this.roundData) {
      const active = this.roundData.activePlayerId ? this.players.get(this.roundData.activePlayerId) : null;
      const ev = this.roundData.currentEvent;
      round = {
        turnNumber: this.roundData.turnNumber,
        activePlayer: active ? { id: active.id, name: active.name, avatar: active.avatar } : null,
        currentEvent: ev
          ? { id: ev.id, title: ev.title, category: ev.category, isCustom: Boolean(ev.isCustom) }
          : null,
        placedEvents: this.formatPublicPlacedEvents(this.roundData.placedEvents),
        aliveIds: this.roundData.aliveIds.slice(),
        eliminatedIds: this.roundData.eliminated.map((e) => e.playerId),
        correctCounts: { ...this.roundData.correctCounts },
        remainingDeckCount: this.roundData.deck.length,
        lastTurnResult: this.roundData.lastTurnResult,
        reveal: this.phase === 'reveal' ? this.roundData.reveal : null
      };
    } else if (this.currentGame === 'bluff' && this.roundData) {
      const answeredIds = this.phase === 'vote'
        ? Object.keys(this.roundData.votes)
        : Object.keys(this.roundData.submissions);
      round = {
        prompt: this.roundData.prompt,
        isCustom: Boolean(this.roundData.isCustom),
        answeredIds,
        answeredCount: answeredIds.length,
        ballot: this.phase === 'vote' ? this.roundData.ballot : [],
        reveal: this.phase === 'reveal' ? this.roundData.reveal : null
      };
    }

    return { ...base, round };
  }

  getPlayerState(playerId) {
    const base = this.getBaseSnapshot();
    const me = this.players.get(playerId) || null;
    if (!me) {
      return { ...base, me: null, round: null };
    }

    const rank = base.players.findIndex((p) => p.id === playerId) + 1;
    let round = null;

    if (this.currentGame === 'hottakes' && this.roundData) {
      const myAns = this.roundData.answers[playerId] || null;
      const myRev = this.phase === 'reveal' && this.roundData.reveal
        ? this.roundData.reveal.results.find((r) => r.playerId === playerId) || null
        : null;
      round = {
        prompt: this.roundData.prompt,
        playerCount: this.players.size,
        hasSubmitted: Boolean(myAns),
        myAgree: myAns ? myAns.agree : null,
        myPrediction: myAns ? myAns.predictedAgreeCount : null,
        reveal: this.phase === 'reveal' && this.roundData.reveal
          ? {
              agreeCount: this.roundData.reveal.agreeCount,
              disagreeCount: this.roundData.reveal.disagreeCount,
              agreePct: this.roundData.reveal.agreePct,
              myResult: myRev
            }
          : null
      };
    } else if (this.currentGame === 'truefalse' && this.roundData) {
      const myAns = this.roundData.answers[playerId] || null;
      round = {
        headline: this.roundData.item.headline,
        hasSubmitted: Boolean(myAns),
        myChoice: myAns ? myAns.choice : null,
        reveal: this.phase === 'reveal' && this.roundData.reveal
          ? {
              isTrue: this.roundData.reveal.isTrue,
              fact: this.roundData.reveal.fact,
              myCorrect: myAns ? myAns.correct : false,
              myPoints: myAns ? myAns.points : 0,
              myFastest: myAns ? myAns.isFastest : false
            }
          : null
      };
    } else if (this.currentGame === 'closest' && this.roundData) {
      const myGuess = this.roundData.guesses[playerId] || null;
      const myRev = this.phase === 'reveal' && this.roundData.reveal
        ? this.roundData.reveal.results.find((r) => r.playerId === playerId) || null
        : null;
      round = {
        question: this.roundData.question.question,
        unit: this.roundData.question.unit,
        hint: this.roundData.question.hint,
        hasSubmitted: Boolean(myGuess),
        myValue: myGuess ? myGuess.value : null,
        reveal: this.phase === 'reveal' && this.roundData.reveal
          ? {
              answer: this.roundData.reveal.answer,
              unit: this.roundData.reveal.unit,
              fact: this.roundData.reveal.fact,
              myResult: myRev
            }
          : null
      };
    } else if (this.currentGame === 'who' && this.roundData) {
      const myVote = this.roundData.votes[playerId] || null;
      round = {
        prompt: this.roundData.prompt,
        hasSubmitted: Boolean(myVote),
        myVote,
        targets: this.getPlayerList().map((p) => ({
          id: p.id,
          name: p.name,
          avatar: p.avatar
        })),
        reveal: this.phase === 'reveal' && this.roundData.reveal
          ? {
              winners: this.roundData.reveal.winners,
              matched: this.roundData.reveal.matchedVoters.includes(playerId),
              pointsEarned: this.roundData.reveal.matchedVoters.includes(playerId) ? 150 : 0,
              ranking: this.roundData.reveal.ranking
            }
          : null
      };
    } else if (this.currentGame === 'timeline' && this.roundData) {
      const active = this.roundData.activePlayerId ? this.players.get(this.roundData.activePlayerId) : null;
      const ev = this.roundData.currentEvent;
      round = {
        turnNumber: this.roundData.turnNumber,
        activePlayer: active ? { id: active.id, name: active.name, avatar: active.avatar } : null,
        isMyTurn: this.roundData.activePlayerId === playerId,
        amAlive: this.roundData.aliveIds.includes(playerId),
        aliveCount: this.roundData.aliveIds.length,
        currentEvent: ev
          ? { id: ev.id, title: ev.title, category: ev.category, isCustom: Boolean(ev.isCustom) }
          : null,
        placedEvents: this.formatPublicPlacedEvents(this.roundData.placedEvents),
        lastTurnResult: this.roundData.lastTurnResult,
        reveal: this.phase === 'reveal' ? this.roundData.reveal : null
      };
    } else if (this.currentGame === 'bluff' && this.roundData) {
      const mySub = this.roundData.submissions[playerId] || null;
      const myVote = this.roundData.votes[playerId] || null;
      round = {
        prompt: this.roundData.prompt,
        hasSubmitted: Boolean(mySub),
        myText: mySub ? mySub.text : '',
        hasVoted: Boolean(myVote),
        myVote,
        ballot: this.phase === 'vote'
          ? this.roundData.ballot.map((b) => ({
              id: b.id,
              text: b.text,
              isMine: Boolean(mySub && mySub.id === b.id)
            }))
          : [],
        reveal: this.phase === 'reveal' && this.roundData.reveal
          ? {
              myEntry: this.roundData.reveal.entries.find((e) => e.authorId === playerId) || null,
              entries: this.roundData.reveal.entries
            }
          : null
      };
    }

    return {
      ...base,
      me: {
        id: me.id,
        name: me.name,
        avatar: me.avatar,
        score: me.score,
        rank,
        stats: me.stats
      },
      round
    };
  }
}

module.exports = { GameEngine, GAME_META, ROUND_CONFIG, DURATIONS_MS };
