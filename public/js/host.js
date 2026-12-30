(function () {
  'use strict';

  const isOnlineMode = typeof window.io !== 'function';
  const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function genRoomCode() {
    let code = '';
    for (let i = 0; i < 4; i += 1) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    return code;
  }

  let roomCode = '';
  if (isOnlineMode) {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    roomCode = fromUrl || sessionStorage.getItem('nytaar2026_hostRoom') || genRoomCode();
    sessionStorage.setItem('nytaar2026_hostRoom', roomCode);
    if (fromUrl !== roomCode) {
      window.history.replaceState(null, '', `/host?room=${encodeURIComponent(roomCode)}`);
    }
  }

  const socket = window.createPartySocket(roomCode);
  const stage = document.getElementById('host-stage');
  const hud = document.getElementById('host-hud');
  const hudTitle = document.getElementById('hud-game-title');
  const hudRound = document.getElementById('hud-round-badge');
  const hudMode = document.getElementById('hud-mode-badge');
  const hudTimerWrap = document.getElementById('hud-timer-wrap');
  const hudTimerFill = document.getElementById('hud-timer-fill');
  const hudTimerNum = document.getElementById('hud-timer-num');
  const hudAnswered = document.getElementById('hud-answered');
  const btnMute = document.getElementById('btn-mute');
  const btnSkipNext = document.getElementById('btn-skip-next');
  const btnHome = document.getElementById('btn-home');
  const toastEl = document.getElementById('toast');

  let state = null;
  let lastPhaseKey = '';
  let renderedViewKey = '';
  let lastAnsweredCount = 0;
  let lastTickSec = -1;
  let clockOffsetMs = 0;

  let networkData = null;
  let selectedUrl = '';
  let qrDataUrl = '';

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2600);
  }

  async function fetchNetworkAndQr(overrideUrl) {
    try {
      if (isOnlineMode) {
        selectedUrl = `${window.location.origin}/play?room=${encodeURIComponent(roomCode)}`;
      } else {
        if (!networkData) {
          const res = await fetch('/api/network');
          networkData = await res.json();
        }
        selectedUrl = overrideUrl || selectedUrl || networkData.preferredUrl;
      }
      const qrRes = await fetch(`/api/qr?url=${encodeURIComponent(selectedUrl)}`);
      const qrJson = await qrRes.json();
      qrDataUrl = qrJson.dataUrl || '';
      if (state && state.phase === 'lobby') {
        render();
      }
    } catch (err) {
      console.error('QR/Network error:', err);
    }
  }

  document.addEventListener('pointerdown', () => window.PartySFX.unlock(), { once: true });

  btnSkipNext.title = 'Genvej: Mellemrum / → (på resultatskærme)';

  btnMute.addEventListener('click', () => {
    const muted = window.PartySFX.toggleMute();
    btnMute.textContent = muted ? '🔇' : '🔊';
  });

  document.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'm' || e.key === 'M') {
      const muted = window.PartySFX.toggleMute();
      btnMute.textContent = muted ? '🔇' : '🔊';
      return;
    }
    if (!state) return;
    if (
      (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') &&
      (state.phase === 'intro' || state.phase === 'turnReveal' || state.phase === 'reveal' || state.phase === 'scoreboard' || state.phase === 'podium')
    ) {
      e.preventDefault();
      window.PartySFX.click();
      socket.emit('host:next');
    }
  });

  btnSkipNext.addEventListener('click', () => {
    window.PartySFX.click();
    if (!state) return;
    if (state.phase === 'active' || state.phase === 'vote') {
      socket.emit('host:skipTimer');
    } else {
      socket.emit('host:next');
    }
  });

  btnHome.addEventListener('click', () => {
    window.PartySFX.click();
    if (state && state.phase !== 'lobby') {
      const reset = state.phase === 'podium' ? false : window.confirm('Vil du vende tilbage til lobbyen? (Point gemmes, medmindre du starter et nyt fuldt show.)');
      if (state.phase !== 'podium' && !reset) return;
      socket.emit('host:returnLobby', { resetScores: false });
    }
  });

  socket.on('connect', () => {
    socket.emit('host:join');
    fetchNetworkAndQr();
  });

  function buildViewKey(s) {
    const turnPart = s.currentGame === 'timeline' && s.round ? `|t${s.round.turnNumber}` : '';
    return `${s.phase}|${s.currentGame}|${s.roundIndex}${turnPart}`;
  }

  socket.on('host:state', (next) => {
    const prevKey = lastPhaseKey;
    const nextKey = buildViewKey(next);
    state = next;
    clockOffsetMs = (next.serverNow || Date.now()) - Date.now();

    if (nextKey !== prevKey) {
      lastAnsweredCount = 0;
      lastTickSec = -1;
      if (next.phase === 'turnReveal' && next.round && next.round.lastTurnResult) {
        if (next.round.lastTurnResult.correct) {
          window.PartySFX.correct();
        } else {
          window.PartySFX.wrong();
        }
        if (window.PartyFireworks) window.PartyFireworks.setIntensity('off');
      } else if (next.phase === 'reveal') {
        window.PartySFX.reveal();
        if (window.PartyFireworks) window.PartyFireworks.burst(window.innerWidth * 0.5, window.innerHeight * 0.25, 36);
      } else if (next.phase === 'podium') {
        window.PartySFX.fanfare();
        if (window.PartyFireworks) window.PartyFireworks.setIntensity('celebrate');
      } else if (next.phase === 'lobby') {
        if (window.PartyFireworks) window.PartyFireworks.setIntensity('calm');
      } else if (next.phase === 'active' || next.phase === 'vote') {
        if (window.PartyFireworks) window.PartyFireworks.setIntensity('off');
      } else {
        if (window.PartyFireworks) window.PartyFireworks.setIntensity('calm');
      }
      lastPhaseKey = nextKey;
    } else if (next.round && typeof next.round.answeredCount === 'number' && next.round.answeredCount > lastAnsweredCount) {
      window.PartySFX.pop();
      lastAnsweredCount = next.round.answeredCount;
    }

    render();
  });

  // Live timer loop
  setInterval(() => {
    if (!state || !state.timerEndsAt || !state.timerDurationMs) return;
    if (state.phase !== 'active' && state.phase !== 'vote') return;
    const remaining = Math.max(0, state.timerEndsAt - (Date.now() + clockOffsetMs));
    const pct = Math.max(0, Math.min(100, (remaining / state.timerDurationMs) * 100));
    const sec = Math.ceil(remaining / 1000);

    hudTimerFill.style.width = `${pct}%`;
    hudTimerFill.classList.toggle('urgent', sec <= 5);
    hudTimerNum.textContent = `${sec}s`;

    if (sec <= 5 && sec > 0 && sec !== lastTickSec) {
      lastTickSec = sec;
      window.PartySFX.tick(true);
    }
  }, 150);

  function renderHud() {
    if (!state || state.phase === 'lobby') {
      hud.classList.add('hidden');
      return;
    }
    hud.classList.remove('hidden');

    if (state.phase === 'podium') {
      hudTitle.textContent = '🏆 Nytårspodiet 2026';
      hudRound.textContent = 'Finale';
      hudMode.classList.add('hidden');
      hudTimerWrap.classList.add('hidden');
      hudAnswered.classList.add('hidden');
      btnSkipNext.textContent = 'Til lobby';
      return;
    }

    const meta = state.gameMeta || { icon: '🎉', title: 'MIDNAT 2026' };
    hudTitle.textContent = `${meta.icon} ${meta.title}`;
    if (state.roundIndex > 0) {
      hudRound.textContent = `Runde ${state.roundIndex}/${state.totalRounds}`;
      hudRound.classList.remove('hidden');
    } else {
      hudRound.textContent = 'Introduktion';
      hudRound.classList.remove('hidden');
    }

    if (state.currentGame === 'timeline') {
      hudMode.textContent = 'SOLO · OVERLEVELSE';
      hudMode.className = 'badge badge-cyan';
    } else {
      hudMode.textContent = 'SOLO';
      hudMode.className = 'badge badge-magenta';
    }

    const showTimer = (state.phase === 'active' || state.phase === 'vote') && state.timerEndsAt;
    hudTimerWrap.classList.toggle('hidden', !showTimer);

    if (state.currentGame === 'timeline' && (state.phase === 'active' || state.phase === 'turnReveal') && state.round) {
      hudAnswered.textContent = `${state.round.aliveIds.length}/${state.players.length} tilbage`;
      hudAnswered.classList.remove('hidden');
    } else if ((state.phase === 'active' || state.phase === 'vote') && state.round && typeof state.round.answeredCount === 'number') {
      hudAnswered.textContent = `${state.round.answeredCount}/${state.connectedCount} svaret`;
      hudAnswered.classList.remove('hidden');
    } else {
      hudAnswered.classList.add('hidden');
    }

    if (state.phase === 'intro') btnSkipNext.textContent = 'Start runde ▶';
    else if (state.phase === 'turnReveal') btnSkipNext.textContent = 'Næste tur ▶';
    else if (state.currentGame === 'timeline' && state.phase === 'active') btnSkipNext.textContent = 'Spring tur over ⏭';
    else if (state.phase === 'active' || state.phase === 'vote') btnSkipNext.textContent = 'Afslut runde ⏭';
    else if (state.phase === 'reveal') btnSkipNext.textContent = state.roundIndex < state.totalRounds ? 'Næste runde ▶' : 'Se stillingen 🏆';
    else if (state.phase === 'scoreboard') {
      if (state.showMode && state.showQueue.length > 0) btnSkipNext.textContent = 'Næste spil ▶';
      else btnSkipNext.textContent = 'Finalepodiet 🏆';
    } else btnSkipNext.textContent = 'Næste';
  }

  function renderStatusPillsInner(doneIds) {
    const set = new Set(doneIds || []);
    return state.players
      .map((p) => {
        const done = set.has(p.id);
        return `<div class="status-pill ${done ? 'done' : ''}">${escapeHtml(p.avatar)} ${escapeHtml(p.name)} ${done ? '✓' : '…'}</div>`;
      })
      .join('');
  }

  function renderStatusRow(doneIds) {
    return `<div class="status-row">${renderStatusPillsInner(doneIds)}</div>`;
  }

  function patchStatusRow(doneIds) {
    const el = stage.querySelector('.status-row');
    if (!el) return false;
    el.innerHTML = renderStatusPillsInner(doneIds);
    return true;
  }

  function renderLobby(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const players = state.players;
    const canStart = players.length >= 2;
    const botCount = state.botCount || 0;
    const cs = state.customSummary || {};
    const customTotal = (cs.timelineEvents || 0) + (cs.whoInRoomPrompts || 0) + (cs.hotTakePrompts || 0) + (cs.bluffPrompts || 0);
    const estLabel = state.length === 'quick' ? 'ca. 30 min.' : state.length === 'long' ? 'ca. 75 min.' : 'ca. 1 time';

    const ipOptions = networkData && Array.isArray(networkData.addresses)
      ? networkData.addresses
          .map((a) => {
            const label = `${a.name} — ${a.address}${a.isVirtual ? ' (virtuel)' : ''}`;
            const sel = a.url === selectedUrl ? 'selected' : '';
            return `<option value="${escapeHtml(a.url)}" ${sel}>${escapeHtml(label)}</option>`;
          })
          .join('')
      : '';

    stage.innerHTML = `
      <div class="lobby-grid ${anim}">
        <section class="glass-card glass-card-gold lobby-qr-card">
          <div>
            <div class="brand-eyebrow">Nytårsaften Special</div>
            <h1 class="brand-logo gradient-title">MIDNAT 2026</h1>
            <div style="color:var(--text-muted);font-weight:700;margin-top:4px;">${isOnlineMode ? 'Scan med mobilen (Wi-Fi eller 4G/5G)' : 'Scan med mobilen på samme Wi-Fi'}</div>
            ${isOnlineMode ? `<div style="margin-top:8px;"><span class="badge badge-gold" style="font-size:1.15rem;padding:6px 16px;letter-spacing:0.14em;">RUM: ${escapeHtml(roomCode)}</span></div>` : ''}
          </div>

          <div class="qr-frame">
            ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR-kode til spillet" />` : `<div style="width:210px;height:210px;display:flex;align-items:center;justify-content:center;color:#111;">Indlæser QR…</div>`}
          </div>

          <div style="width:100%;">
            <div class="join-url">${escapeHtml(selectedUrl || 'Indlæser adresse…')}</div>
            ${isOnlineMode ? `<div style="margin-top:6px;display:flex;justify-content:center;"><button id="btn-copy-link" class="btn btn-cyan btn-sm">📋 Kopiér link</button></div>` : ''}
            ${!isOnlineMode && networkData && networkData.addresses.length > 1 ? `<select id="ip-select" class="ip-select">${ipOptions}</select>` : ''}
            <div style="margin-top:10px;display:flex;justify-content:center;">
              <a href="${isOnlineMode ? `/editor?room=${encodeURIComponent(roomCode)}` : '/editor'}" target="_blank" class="btn btn-ghost btn-sm">✏️ Rediger egne minder (${customTotal})</a>
            </div>
          </div>
        </section>

        <div class="lobby-right">
          <section class="glass-card lobby-players-card">
            <div class="section-row">
              <div>
                <h2 style="font-size:1.45rem;font-weight:900;">Deltagere (${players.length})</h2>
                <div style="color:var(--text-muted);font-size:0.9rem;">Alle mod alle — scan QR-koden for at hoppe med!</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button id="btn-bots" class="btn btn-ghost btn-sm ${botCount > 0 ? 'btn-bots-active' : ''}" title="${botCount > 0 ? 'Fjern alle testspillere' : 'Tilføj 6 automatiske testspillere så du kan teste alene'}">${botCount > 0 ? `🤖 Fjern testspillere (${botCount})` : '🤖 Tilføj testspillere'}</button>
                <div class="length-toggle" title="Vælg spillængde">
                  <button class="length-btn ${state.length === 'quick' ? 'active' : ''}" data-len="quick">Hurtig (~30m)</button>
                  <button class="length-btn ${state.length === 'normal' ? 'active' : ''}" data-len="normal">Normal (~1t)</button>
                  <button class="length-btn ${state.length === 'long' ? 'active' : ''}" data-len="long">Lang (~75m)</button>
                </div>
              </div>
            </div>

            <div class="solo-players-box">
              ${players.length === 0
                ? `<div class="empty-hint" style="margin:auto;">Venter på spillere… Scan QR-koden eller klik "🤖 Tilføj testspillere" for at prøve spillet alene.</div>`
                : `<div class="player-chip-grid solo-chip-grid">
                    ${players
                      .map(
                        (p) => `
                        <div class="player-chip ${p.connected ? '' : 'offline'}">
                          <div class="player-chip-main">
                            <span class="player-avatar">${escapeHtml(p.avatar)}</span>
                            <span class="player-name">${escapeHtml(p.name)}</span>
                            ${p.isBot ? '<span class="bot-tag">BOT</span>' : ''}
                          </div>
                          <button class="kick-btn" data-kick="${escapeHtml(p.id)}" title="Fjern spiller">✕</button>
                        </div>`
                      )
                      .join('')}
                  </div>`}
            </div>
          </section>

          <section class="glass-card lobby-controls-card">
            <div class="section-row">
              <div>
                <div style="font-weight:800;font-size:1.05rem;">Klar til showtime?</div>
                <div style="font-size:0.86rem;color:var(--text-muted);">
                  ${canStart ? `Start hele nytårsshowet (${state.gamesList.length} lege · ${estLabel}) eller vælg et enkelt spil herunder.` : 'Tilslut mindst 2 mobiler – eller klik "🤖 Tilføj testspillere" for at teste alene.'}
                </div>
              </div>
              <button id="btn-start-show" class="btn btn-gold btn-lg" ${canStart ? '' : 'disabled'}>🎉 Start Nytårsshowet!</button>
            </div>

            <div class="games-mini-grid">
              ${state.gamesList
                .map(
                  (g) => `
                  <button class="game-quick-card" data-start-game="${g.id}" ${canStart ? '' : 'disabled'}>
                    <div class="gq-icon">${g.icon}</div>
                    <div class="gq-title">${escapeHtml(g.shortTitle)}</div>
                    <div class="gq-mode">${g.id === 'timeline' ? 'Overlevelse' : 'Solo'}</div>
                  </button>`
                )
                .join('')}
            </div>
          </section>
        </div>
      </div>
    `;

    const ipSelect = document.getElementById('ip-select');
    if (ipSelect) {
      ipSelect.addEventListener('change', (e) => fetchNetworkAndQr(e.target.value));
    }

    const btnCopyLink = document.getElementById('btn-copy-link');
    if (btnCopyLink) {
      btnCopyLink.addEventListener('click', () => {
        if (navigator.clipboard && selectedUrl) {
          navigator.clipboard.writeText(selectedUrl).then(
            () => showToast('Link kopieret! Send det til dine venner.'),
            () => showToast('Kunne ikke kopiere linket automatisk.')
          );
        }
      });
    }

    document.getElementById('btn-bots').addEventListener('click', () => {
      if (botCount === 0) {
        socket.emit('host:addBots', 6, (res) => {
          if (res && res.error) showToast(res.error);
          else {
            window.PartySFX.pop();
            showToast('6 testspillere tilføjet – klar til test!');
          }
        });
      } else {
        socket.emit('host:removeBots', (res) => {
          if (res && res.error) showToast(res.error);
          else {
            window.PartySFX.click();
            showToast('Testspillere fjernet');
          }
        });
      }
    });

    stage.querySelectorAll('[data-len]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.PartySFX.click();
        socket.emit('host:setLength', btn.dataset.len);
      });
    });

    stage.querySelectorAll('[data-kick]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        socket.emit('host:kickPlayer', el.dataset.kick);
      });
    });

    document.getElementById('btn-start-show').addEventListener('click', () => {
      window.PartySFX.fanfare();
      socket.emit('host:startShow', (res) => {
        if (res && res.error) showToast(res.error);
      });
    });

    stage.querySelectorAll('[data-start-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.PartySFX.click();
        socket.emit('host:startGame', btn.dataset.startGame, (res) => {
          if (res && res.error) showToast(res.error);
        });
      });
    });
  }

  function renderIntro(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const g = state.gameMeta;
    const modeLabel = g.id === 'timeline' ? 'TUR-BASERET OVERLEVELSE' : 'ALLE MOD ALLE';
    stage.innerHTML = `
      <div class="glass-card glass-card-gold stage-card ${anim}">
        <span class="badge ${g.id === 'timeline' ? 'badge-cyan' : 'badge-magenta'}">${modeLabel}</span>
        <div class="intro-icon">${g.icon}</div>
        <h1 class="intro-title gradient-title">${escapeHtml(g.title)}</h1>
        <p class="intro-desc">${escapeHtml(g.description)}</p>
        <div style="color:var(--gold-bright);font-weight:800;font-size:1.1rem;">${state.totalRounds} ${state.totalRounds === 1 ? 'runde' : 'runder'}</div>
        <button id="btn-intro-go" class="btn btn-gold btn-lg">Start runde 1 ▶</button>
      </div>
    `;
    document.getElementById('btn-intro-go').addEventListener('click', () => {
      window.PartySFX.click();
      socket.emit('host:next');
    });
  }

  function renderHotTakes(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const r = state.round;
    const isReveal = state.phase === 'reveal' && r.reveal;
    if (!isReveal) {
      if (!isNewView && patchStatusRow(r.answeredIds)) return;
      stage.innerHTML = `
        <div class="glass-card stage-card ${anim}">
          <span class="badge ${r.isCustom ? 'badge-magenta' : 'badge-gold'}">⚖️ Hot Take — Gæt rummet!</span>
          <h2 class="prompt-headline">“${escapeHtml(r.prompt)}”</h2>
          <div class="tf-preview-row">
            <span class="badge badge-green" style="font-size:1rem;padding:8px 16px;">✅ Enig</span>
            <span class="badge badge-magenta" style="font-size:1rem;padding:8px 16px;">❌ Uenig</span>
          </div>
          <p class="prompt-sub">Vælg din holdning – og gæt hvor mange i rummet der svarer <strong>ENIG</strong>! (+200 præcis · +100 ±1)</p>
          ${renderStatusRow(r.answeredIds)}
        </div>
      `;
      return;
    }

    const rev = r.reveal;
    const agreeWidth = rev.totalAnswered > 0 ? rev.agreePct : 50;
    const disagreeWidth = rev.totalAnswered > 0 ? rev.disagreePct : 50;
    const agreeLabel = agreeWidth >= 22 ? `ENIG ${rev.agreePct}% (${rev.agreeCount})` : agreeWidth >= 10 ? `${rev.agreePct}%` : '';
    const disagreeLabel = disagreeWidth >= 22 ? `UENIG ${rev.disagreePct}% (${rev.disagreeCount})` : disagreeWidth >= 10 ? `${rev.disagreePct}%` : '';
    stage.innerHTML = `
      <div class="glass-card stage-card ${anim}">
        <span class="badge badge-gold">⚖️ Sådan svarede rummet!</span>
        <h2 class="prompt-headline" style="font-size:clamp(1.35rem,2.2vw,1.95rem);">“${escapeHtml(r.prompt)}”</h2>
        <div class="ht-split-bar">
          ${agreeWidth > 0 ? `<div class="ht-bar-agree" style="width:${agreeWidth}%">${agreeLabel}</div>` : ''}
          ${disagreeWidth > 0 ? `<div class="ht-bar-disagree" style="width:${disagreeWidth}%">${disagreeLabel}</div>` : ''}
        </div>
        <div class="ht-cols">
          <div class="ht-col agree">
            <div class="ht-col-head"><span>✅ Enig</span><span class="badge badge-green">${rev.agreeCount}</span></div>
            <div class="ht-chips">${rev.agreePlayers.length ? rev.agreePlayers.map((p) => `<span class="status-pill done">${escapeHtml(p.avatar)} ${escapeHtml(p.name)}</span>`).join('') : '<span style="color:var(--text-muted);font-size:0.9rem;">Ingen</span>'}</div>
          </div>
          <div class="ht-col disagree">
            <div class="ht-col-head"><span>❌ Uenig</span><span class="badge badge-magenta">${rev.disagreeCount}</span></div>
            <div class="ht-chips">${rev.disagreePlayers.length ? rev.disagreePlayers.map((p) => `<span class="status-pill">${escapeHtml(p.avatar)} ${escapeHtml(p.name)}</span>`).join('') : '<span style="color:var(--text-muted);font-size:0.9rem;">Ingen</span>'}</div>
          </div>
        </div>
        <div class="status-row">
          ${rev.results.map((res) => `<div class="status-pill ${res.points > 0 ? 'done' : ''}">${escapeHtml(res.avatar)} ${escapeHtml(res.name)}: gæt ${res.predictedAgreeCount} ${res.points === 200 ? '🎯 +200' : res.points === 100 ? '🔥 +100' : '· 0'}</div>`).join('')}
        </div>
      </div>
    `;
  }

  function renderTrueFalse(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const r = state.round;
    const isReveal = state.phase === 'reveal' && r.reveal;
    if (!isReveal) {
      if (!isNewView && patchStatusRow(r.answeredIds)) return;
      stage.innerHTML = `
        <div class="glass-card stage-card ${anim}">
          <span class="badge badge-gold">📰 Sandt eller Opdigtet 2026?</span>
          <div class="tf-headline-card">${escapeHtml(r.headline)}</div>
          <div class="tf-preview-row">
            <span class="badge badge-green" style="font-size:1.05rem;padding:9px 20px;">✅ SANDT</span>
            <span class="badge badge-magenta" style="font-size:1.05rem;padding:9px 20px;">🤥 OPDIGTET</span>
          </div>
          ${renderStatusRow(r.answeredIds)}
        </div>
      `;
      return;
    }

    const rev = r.reveal;
    stage.innerHTML = `
      <div class="glass-card stage-card ${anim}">
        <div class="tf-verdict ${rev.isTrue ? 'is-true' : 'is-false'}">
          ${rev.isTrue ? '✅ SANDT! Det er helt rigtigt!' : '🤥 OPDIGTET! Ren løgn!'}
        </div>
        <div class="tf-headline-card" style="font-size:clamp(1.3rem,2.1vw,1.85rem);padding:20px 26px;">${escapeHtml(r.headline)}</div>
        <div class="fact-banner">💡 ${escapeHtml(rev.fact)}</div>
        <div style="color:var(--text-muted);font-weight:800;">Stemmer: ✅ ${rev.trueCount} sandt · 🤥 ${rev.falseCount} opdigtet</div>
        <div class="status-row">
          ${rev.results.map((res) => `<div class="status-pill ${res.correct ? 'done' : ''}">${escapeHtml(res.avatar)} ${escapeHtml(res.name)}: ${res.correct ? `+${res.points}` : '0'}${res.isFastest ? ' ⚡' : ''}</div>`).join('')}
        </div>
      </div>
    `;
  }

  function renderClosest(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const r = state.round;
    const isReveal = state.phase === 'reveal' && r.reveal;
    if (!isReveal) {
      if (!isNewView && patchStatusRow(r.answeredIds)) return;
      stage.innerHTML = `
        <div class="glass-card stage-card ${anim}">
          <span class="badge badge-cyan">📊 Tættest på! · ${escapeHtml(r.unit)}</span>
          <h2 class="prompt-headline">${escapeHtml(r.question)}</h2>
          <p class="prompt-sub">💡 Hint: ${escapeHtml(r.hint || 'Brug mavefornemmelsen!')}</p>
          ${renderStatusRow(r.answeredIds)}
        </div>
      `;
      return;
    }

    const rev = r.reveal;
    stage.innerHTML = `
      <div class="glass-card stage-card ${anim}">
        <span class="badge badge-gold">📊 Det rigtige tal var…</span>
        <div class="cl-answer-big gradient-title">${rev.answer.toLocaleString('da-DK')} ${escapeHtml(rev.unit)}</div>
        <div class="fact-banner">💡 ${escapeHtml(rev.fact)}</div>
        <div class="cl-rank-list">
          ${rev.results.map((res) => `
            <div class="board-row ${res.rank === 1 ? 'top1' : ''}" style="padding:9px 16px;font-size:1.05rem;">
              <div>${res.rank === 1 ? '🥇' : res.rank === 2 ? '🥈' : res.rank === 3 ? '🥉' : `#${res.rank}`}</div>
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <span>${escapeHtml(res.avatar)} <strong>${escapeHtml(res.name)}</strong></span>
                <span style="color:var(--cyan);">${res.value.toLocaleString('da-DK')} ${escapeHtml(rev.unit)}</span>
                <span style="color:var(--text-muted);font-size:0.88rem;">(${res.isExact ? 'PRÆCIS! 🎯' : `±${res.diff.toLocaleString('da-DK')}`})</span>
              </div>
              <div style="color:var(--gold-bright);">${res.points > 0 ? `+${res.points} pt` : '0 pt'}</div>
            </div>`).join('')}
        </div>
      </div>
    `;
  }

  function renderWho(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const r = state.round;
    const isReveal = state.phase === 'reveal' && r.reveal;
    if (!isReveal) {
      if (!isNewView && patchStatusRow(r.votedIds)) return;
      stage.innerHTML = `
        <div class="glass-card stage-card ${anim}">
          <span class="badge badge-magenta">👀 Stem hemmeligt på mobilen</span>
          <h2 class="prompt-headline">${escapeHtml(r.prompt)}</h2>
          <p class="prompt-sub">Alle, der gætter med flertallet, scorer <strong>+150 point</strong>!</p>
          ${renderStatusRow(r.votedIds)}
        </div>
      `;
      return;
    }

    const maxV = Math.max(1, r.reveal.maxVotes || 1);
    stage.innerHTML = `
      <div class="glass-card stage-card ${anim}">
        <span class="badge badge-gold">✨ Resultat</span>
        <h2 class="prompt-headline">${escapeHtml(r.prompt)}</h2>
        <div class="who-bars">
          ${r.reveal.ranking
            .filter((x) => x.votes > 0 || x.isWinner)
            .map((row) => {
              const pct = Math.round((row.votes / maxV) * 100);
              return `
                <div class="who-bar-row ${row.isWinner ? 'winner' : ''}">
                  <div style="font-weight:800;font-size:1.15rem;display:flex;align-items:center;gap:8px;">
                    <span>${escapeHtml(row.avatar)}</span>
                    <span>${escapeHtml(row.name)}</span>
                    ${row.isWinner ? '👑' : ''}
                  </div>
                  <div class="who-bar-track"><div class="who-bar-fill" style="width:${pct}%"></div></div>
                  <div style="font-weight:900;font-size:1.25rem;text-align:right;">${row.votes} st.</div>
                </div>`;
            })
            .join('')}
        </div>
        <div class="fact-banner">🎯 ${r.reveal.matchedVoters.length} spillere ramte flertallet og fik +150 point!</div>
      </div>
    `;
  }

  function renderTimeline(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const r = state.round;

    if (state.phase === 'reveal' && r.reveal) {
      const survivors = r.reveal.survivors || [];
      const headline = survivors.length === 1
        ? `🏆 ${survivors[0].avatar} ${survivors[0].name} overlevede længst!`
        : survivors.length > 1
          ? `🏆 ${survivors.map((s) => s.name).join(' & ')} delte sejren!`
          : '📅 Tidslinje-runden er slut!';

      stage.innerHTML = `
        <div class="glass-card glass-card-gold stage-card align-top ${anim}">
          <span class="badge badge-gold">📅 Overlevelses-resultat · ${r.reveal.totalTurns} ture</span>
          <h2 class="intro-title gradient-title" style="font-size:2.2rem;">${escapeHtml(headline)}</h2>
          <div class="tl-reveal-split">
            <div class="tl-col">
              <h3><span>🏅 Placering</span><span class="badge badge-gold">Bonus +300/+150/+75</span></h3>
              <div class="tl-standings-list">
                ${r.reveal.standings
                  .map(
                    (row) => `
                    <div class="board-row ${row.place === 1 ? 'top1' : ''}" style="padding:8px 14px;font-size:1rem;">
                      <div>${row.place === 1 ? '👑' : row.place === 2 ? '🥈' : row.place === 3 ? '🥉' : `#${row.place}`}</div>
                      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                        <span>${escapeHtml(row.avatar)}</span>
                        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(row.name)}</span>
                        <span style="font-size:0.78rem;color:var(--text-muted);">(${row.survived ? 'Overlevede' : `Ude tur ${row.eliminatedOnTurn}`} · ${row.correctCount} rigt.)</span>
                      </div>
                      <div style="color:var(--gold-bright);">+${row.totalEarned} pt</div>
                    </div>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="tl-col">
              <h3><span>✅ Den færdige tidslinje 2026</span></h3>
              ${r.reveal.placedEvents
                .map(
                  (ev, idx) => `
                  <div class="tl-item exact">
                    <div class="tl-date">${idx + 1}. ${escapeHtml(ev.displayDate)} ${ev.isCustom ? '⭐' : ''}</div>
                    <div style="font-weight:700;">${escapeHtml(ev.title)}</div>
                  </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
      return;
    }

    const aliveSet = new Set(r.aliveIds || []);
    const activeId = r.activePlayer ? r.activePlayer.id : null;
    const tr = state.phase === 'turnReveal' ? r.lastTurnResult : null;

    const survivorsRow = `
      <div class="tl-survivors-row">
        ${state.players
          .map((p) => {
            const isAlive = aliveSet.has(p.id);
            const isActive = state.phase === 'active' && p.id === activeId;
            const cls = isActive ? 'active-turn' : isAlive ? 'alive' : 'eliminated';
            const icon = isActive ? '🎯' : isAlive ? '✓' : '💀';
            const count = (r.correctCounts && r.correctCounts[p.id]) || 0;
            return `<div class="tl-player-pill ${cls}">${escapeHtml(p.avatar)} ${escapeHtml(p.name)} <span class="tl-pill-meta">${icon}${count > 0 ? ` ${count}` : ''}</span></div>`;
          })
          .join('')}
      </div>
    `;

    let spotlightHtml = '';
    if (tr) {
      const bannerTitle = tr.correct
        ? `✅ RIGTIGT! ${tr.playerAvatar} ${tr.playerName} overlever! (+100 pt)`
        : tr.timedOut
          ? `⏰ TIDEN LØB UD! ${tr.playerAvatar} ${tr.playerName} er ude!`
          : `💥 UDE! ${tr.playerAvatar} ${tr.playerName} lagde den forkert!`;
      spotlightHtml = `
        <div class="tl-spotlight-card ${tr.correct ? 'tl-turn-correct' : 'tl-turn-wrong'}">
          <div class="tl-turn-banner ${tr.correct ? 'correct' : 'wrong'}">${escapeHtml(bannerTitle)}</div>
          <div class="tl-spotlight-title">${tr.event.isCustom ? '⭐ ' : ''}${escapeHtml(tr.event.title)}</div>
          <div style="display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;">
            <span class="badge badge-gold">📅 ${escapeHtml(tr.event.displayDate)} 2026</span>
            <span style="color:var(--text-muted);font-size:0.95rem;">${escapeHtml(tr.event.fact || '')}</span>
          </div>
        </div>
      `;
    } else if (r.activePlayer && r.currentEvent) {
      spotlightHtml = `
        <div class="tl-spotlight-card">
          <div class="badge badge-cyan" style="font-size:0.95rem;padding:6px 14px;">🎯 Tur ${r.turnNumber}: Det er ${escapeHtml(r.activePlayer.avatar)} ${escapeHtml(r.activePlayer.name)}s tur!</div>
          <div class="tl-spotlight-title">${r.currentEvent.isCustom ? '⭐ ' : ''}${escapeHtml(r.currentEvent.title)}</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <span class="badge ${r.currentEvent.isCustom ? 'badge-magenta' : 'badge-gold'}">${escapeHtml(r.currentEvent.category)}</span>
            <span class="badge badge-gold">📅 ??? 2026</span>
          </div>
        </div>
      `;
    }

    const insertedId = tr && tr.event ? tr.event.id : null;
    const trackHtml = `
      <div class="tl-track-wrap">
        <div class="tl-track-axis">
          <span>⬅️ Tidligere (Januar)</span>
          <span>Tidslinjen 2026 (${r.placedEvents.length} minder)</span>
          <span>Senere (December) ➡️</span>
        </div>
        <div class="tl-track">
          ${r.placedEvents
            .map((ev) => {
              const isJust = insertedId === ev.id;
              const cls = isJust ? (tr.correct ? 'just-correct' : 'just-wrong') : '';
              return `
                <div class="tl-card ${cls}">
                  <div class="tl-card-date">${escapeHtml(ev.displayDate)} ${ev.isCustom ? '⭐' : ''}</div>
                  <div class="tl-card-title">${escapeHtml(ev.title)}</div>
                </div>`;
            })
            .join('')}
        </div>
      </div>
    `;

    stage.innerHTML = `
      <div class="glass-card stage-card align-top tl-stage ${anim}">
        ${survivorsRow}
        ${spotlightHtml}
        ${trackHtml}
      </div>
    `;

    if (tr) {
      const targetCard = stage.querySelector('.tl-card.just-correct, .tl-card.just-wrong');
      if (targetCard && typeof targetCard.scrollIntoView === 'function') {
        targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  function renderBluff(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const r = state.round;
    if (state.phase === 'active') {
      if (!isNewView && patchStatusRow(r.answeredIds)) return;
      stage.innerHTML = `
        <div class="glass-card stage-card ${anim}">
          <span class="badge badge-magenta">🎭 Skriv dit sjoveste svar på mobilen</span>
          <h2 class="prompt-headline">${escapeHtml(r.prompt)}</h2>
          <p class="prompt-sub">Alle svar er anonyme indtil afsløringen!</p>
          ${renderStatusRow(r.answeredIds)}
        </div>
      `;
      return;
    }

    if (state.phase === 'vote') {
      if (!isNewView && patchStatusRow(r.answeredIds)) return;
      stage.innerHTML = `
        <div class="glass-card stage-card ${anim}">
          <span class="badge badge-cyan">🗳️ Stem på din favorit (ikke dit eget!)</span>
          <h2 class="prompt-headline">${escapeHtml(r.prompt)}</h2>
          <div class="bluff-grid">
            ${r.ballot
              .map((item) => `<div class="bluff-card"><div class="bluff-text">“${escapeHtml(item.text)}”</div></div>`)
              .join('')}
          </div>
          ${renderStatusRow(r.answeredIds)}
        </div>
      `;
      return;
    }

    const entries = r.reveal ? r.reveal.entries : [];
    stage.innerHTML = `
      <div class="glass-card stage-card ${anim}">
        <span class="badge badge-gold">🎭 Afsløring!</span>
        <h2 class="prompt-headline">${escapeHtml(r.prompt)}</h2>
        <div class="bluff-grid">
          ${entries.length === 0
            ? `<div class="empty-hint">Ingen svar modtaget denne runde.</div>`
            : entries
                .map(
                  (e) => `
                  <div class="bluff-card ${e.isWinner ? 'winner' : ''}">
                    <div class="bluff-text">“${escapeHtml(e.text)}”</div>
                    <div class="bluff-meta">
                      <span>${escapeHtml(e.authorAvatar)} <strong>${escapeHtml(e.authorName)}</strong> ${e.isWinner ? '👑' : ''}</span>
                      <span class="badge ${e.isWinner ? 'badge-gold' : 'badge-cyan'}">${e.votes} st. · +${e.points} pt</span>
                    </div>
                  </div>`
                )
                .join('')}
        </div>
      </div>
    `;
  }

  function renderScoreboard(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    stage.innerHTML = `
      <div class="glass-card glass-card-gold stage-card ${anim}">
        <span class="badge badge-gold">🏆 Samlet stilling</span>
        <h2 class="intro-title" style="font-size:2.4rem;">Stillingen lige nu</h2>
        <div class="board-list">
          ${state.players
            .map(
              (p, idx) => `
              <div class="board-row ${idx === 0 ? 'top1' : ''}">
                <div>${idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}</div>
                <div style="display:flex;align-items:center;gap:10px;">
                  <span style="font-size:1.5rem;">${escapeHtml(p.avatar)}</span>
                  <span>${escapeHtml(p.name)}</span>
                </div>
                <div style="color:var(--gold-bright);min-width:90px;text-align:right;">${p.score} pt</div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderPodium(isNewView) {
    const anim = isNewView ? 'fade-up' : '';
    const p1 = state.players[0] || null;
    const p2 = state.players[1] || null;
    const p3 = state.players[2] || null;
    const isTie = p1 && p2 && p1.score === p2.score;
    const headline = !p1
      ? 'Godt nytår 2027!'
      : isTie
        ? `Uafgjort mellem ${p1.name} & ${p2.name}! 🤝`
        : `👑 ${p1.avatar} ${p1.name} vinder Nytårsshowet 2026!`;

    const spot = (p, place, medal) => {
      if (!p) return '';
      return `
        <div class="podium-spot place-${place}">
          <div style="font-size:2.2rem;">${medal}</div>
          <div style="font-size:2.8rem;">${escapeHtml(p.avatar)}</div>
          <div style="font-size:1.3rem;font-weight:900;">${escapeHtml(p.name)}</div>
          <div class="badge badge-gold">${p.score} pt</div>
        </div>`;
    };

    stage.innerHTML = `
      <div class="glass-card glass-card-gold stage-card ${anim}">
        <span class="badge badge-gold">🎆 Godt nytår 2027!</span>
        <h1 class="intro-title gradient-title" style="font-size:2.5rem;">${escapeHtml(headline)}</h1>
        <div class="podium-wrap">
          ${spot(p2, 2, '🥈')}
          ${spot(p1, 1, '👑')}
          ${spot(p3, 3, '🥉')}
        </div>
        ${state.awards && state.awards.length > 0
          ? `<div class="awards-grid">
              ${state.awards
                .map(
                  (aw) => `
                  <div class="award-card">
                    <div class="award-title">${aw.icon} ${escapeHtml(aw.title)}</div>
                    <div class="award-player">${escapeHtml(aw.player.avatar)} ${escapeHtml(aw.player.name)}</div>
                    <div class="award-detail">${escapeHtml(aw.detail)}</div>
                  </div>`
                )
                .join('')}
            </div>`
          : ''}
        <div style="display:flex;gap:12px;margin-top:6px;">
          <button id="btn-back-lobby" class="btn btn-gold btn-lg">🔄 Tilbage til lobby</button>
          <button id="btn-more-fireworks" class="btn btn-magenta btn-lg">🎆 Fyrværkeri!</button>
        </div>
      </div>
    `;

    document.getElementById('btn-back-lobby').addEventListener('click', () => {
      window.PartySFX.click();
      socket.emit('host:returnLobby', { resetScores: false });
    });

    document.getElementById('btn-more-fireworks').addEventListener('click', () => {
      window.PartySFX.fanfare();
      if (window.PartyFireworks) window.PartyFireworks.setIntensity('celebrate');
    });
  }

  function render() {
    if (!state) return;
    renderHud();

    const viewKey = buildViewKey(state);
    const isNewView = viewKey !== renderedViewKey;
    renderedViewKey = viewKey;

    if (state.phase === 'lobby') renderLobby(isNewView);
    else if (state.phase === 'intro') renderIntro(isNewView);
    else if (state.phase === 'scoreboard') renderScoreboard(isNewView);
    else if (state.phase === 'podium') renderPodium(isNewView);
    else if (state.currentGame === 'hottakes') renderHotTakes(isNewView);
    else if (state.currentGame === 'who') renderWho(isNewView);
    else if (state.currentGame === 'truefalse') renderTrueFalse(isNewView);
    else if (state.currentGame === 'timeline') renderTimeline(isNewView);
    else if (state.currentGame === 'closest') renderClosest(isNewView);
    else if (state.currentGame === 'bluff') renderBluff(isNewView);
  }
})();
