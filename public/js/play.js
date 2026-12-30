(function () {
  'use strict';

  const isOnlineMode = typeof window.io !== 'function';
  const params = new URLSearchParams(window.location.search);
  const roomCode = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

  const STORAGE_KEY_ID = `nytaar2026_playerId_${roomCode || 'local'}`;
  const STORAGE_KEY_NAME = 'nytaar2026_playerName';
  const STORAGE_KEY_AVATAR = 'nytaar2026_playerAvatar';

  const AVATARS = [
    '🥂', '🎉', '🎆', '🪩',
    '😎', '🤠', '🦊', '🐧',
    '🐼', '🦄', '🐙', '🐸',
    '🚀', '⭐', '🎩', '🍕'
  ];

  const stage = document.getElementById('play-stage');
  if (isOnlineMode && !roomCode) {
    stage.innerHTML = `
      <div class="glass-card glass-card-gold play-card fade-up" style="margin-top:24px;">
        <div style="text-align:center;">
          <div style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.18em;color:var(--gold);font-weight:800;">MIDNAT 2026</div>
          <h1 class="gradient-title" style="font-size:2rem;font-weight:900;margin-top:4px;">Indtast rumkode</h1>
          <p class="play-subtitle">Koden står på storskærmen under QR-koden.</p>
        </div>
        <input id="enter-room" class="text-input" type="text" maxlength="6" placeholder="Fx A7KP" autocomplete="off" style="text-transform:uppercase;letter-spacing:0.18em;font-weight:900;text-align:center;" />
        <button id="btn-enter-room" class="btn btn-gold btn-lg" style="width:100%;">Hop ind i spillet!</button>
      </div>
    `;
    const roomInput = document.getElementById('enter-room');
    const go = () => {
      const code = roomInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (code.length < 2) {
        roomInput.focus();
        return;
      }
      window.location.href = `/play?room=${encodeURIComponent(code)}`;
    };
    document.getElementById('btn-enter-room').addEventListener('click', go);
    roomInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    return;
  }

  const socket = window.createPartySocket(roomCode);
  const topbar = document.getElementById('play-topbar');
  const meAvatar = document.getElementById('me-avatar');
  const meName = document.getElementById('me-name');
  const meScore = document.getElementById('me-score');
  const btnLeave = document.getElementById('btn-leave');
  const timerBar = document.getElementById('play-timer-bar');
  const timerFill = document.getElementById('play-timer-fill');
  const toastEl = document.getElementById('toast');

  let state = null;
  let joined = false;
  let clockOffsetMs = 0;

  let draftName = localStorage.getItem(STORAGE_KEY_NAME) || '';
  let draftAvatar = localStorage.getItem(STORAGE_KEY_AVATAR) || AVATARS[0];
  let savedPlayerId = localStorage.getItem(STORAGE_KEY_ID) || '';

  let lastRenderSignature = '';
  let lastViewKey = '';
  let currentAnim = 'fade-up';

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
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
  }

  function joinServer(name, avatar, playerId) {
    socket.emit('player:join', { name, avatar, playerId }, (res) => {
      if (!res || !res.ok) {
        showToast((res && res.error) || 'Kunne ikke tilslutte.');
        joined = false;
        renderJoinScreen();
        return;
      }
      savedPlayerId = res.playerId;
      draftName = res.me.name;
      draftAvatar = res.me.avatar;
      localStorage.setItem(STORAGE_KEY_ID, savedPlayerId);
      localStorage.setItem(STORAGE_KEY_NAME, draftName);
      localStorage.setItem(STORAGE_KEY_AVATAR, draftAvatar);
      joined = true;
      if (res.reconnected) showToast('Velkommen tilbage! 🎉');
    });
  }

  btnLeave.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY_ID);
    savedPlayerId = '';
    joined = false;
    state = null;
    topbar.classList.add('hidden');
    timerBar.classList.add('hidden');
    lastRenderSignature = '';
    lastViewKey = '';
    renderJoinScreen();
  });

  socket.on('connect', () => {
    if (savedPlayerId && draftName) {
      joinServer(draftName, draftAvatar, savedPlayerId);
    } else if (!joined) {
      renderJoinScreen();
    }
  });

  socket.on('player:kicked', () => {
    localStorage.removeItem(STORAGE_KEY_ID);
    savedPlayerId = '';
    joined = false;
    state = null;
    topbar.classList.add('hidden');
    timerBar.classList.add('hidden');
    lastRenderSignature = '';
    lastViewKey = '';
    showToast('Du blev fjernet fra lobbyen.');
    renderJoinScreen();
  });

  socket.on('player:state', (next) => {
    if (!next || !next.me) {
      if (!joined) renderJoinScreen();
      return;
    }
    joined = true;
    state = next;
    clockOffsetMs = (next.serverNow || Date.now()) - Date.now();
    render();
  });

  setInterval(() => {
    if (!state || !state.timerEndsAt || !state.timerDurationMs) {
      timerBar.classList.add('hidden');
      return;
    }
    if (state.phase !== 'active' && state.phase !== 'vote') {
      timerBar.classList.add('hidden');
      return;
    }
    timerBar.classList.remove('hidden');
    const remaining = Math.max(0, state.timerEndsAt - (Date.now() + clockOffsetMs));
    const pct = Math.max(0, Math.min(100, (remaining / state.timerDurationMs) * 100));
    timerFill.style.width = `${pct}%`;
  }, 200);

  function renderJoinScreen() {
    topbar.classList.add('hidden');
    timerBar.classList.add('hidden');
    stage.innerHTML = `
      <div class="glass-card glass-card-gold play-card fade-up" style="margin-top:24px;">
        <div style="text-align:center;">
          <div style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.18em;color:var(--gold);font-weight:800;">Nytårsaften 2026</div>
          <h1 class="gradient-title" style="font-size:2.1rem;font-weight:900;margin-top:4px;">MIDNAT 2026</h1>
          <p class="play-subtitle">Indtast dit navn og vælg en avatar</p>
        </div>

        <div>
          <label class="field-label" for="join-name">Dit navn</label>
          <input id="join-name" class="text-input" type="text" maxlength="20" placeholder="Fx Mikkel" value="${escapeHtml(draftName)}" autocomplete="off" />
        </div>

        <div>
          <label class="field-label">Vælg din figur</label>
          <div class="avatar-grid">
            ${AVATARS.map((av) => `<button type="button" class="avatar-btn ${av === draftAvatar ? 'selected' : ''}" data-av="${av}">${av}</button>`).join('')}
          </div>
        </div>

        <button id="btn-join" class="btn btn-gold btn-lg" style="width:100%;">🎉 Deltag i spillet!</button>
      </div>
    `;

    const nameInput = document.getElementById('join-name');
    nameInput.addEventListener('input', (e) => { draftName = e.target.value; });
    stage.querySelectorAll('[data-av]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftAvatar = btn.dataset.av;
        stage.querySelectorAll('[data-av]').forEach((b) => b.classList.toggle('selected', b === btn));
      });
    });

    const submitJoin = () => {
      const clean = nameInput.value.trim();
      if (!clean) {
        showToast('Skriv lige dit navn først!');
        nameInput.focus();
        return;
      }
      joinServer(clean, draftAvatar, savedPlayerId || undefined);
    };

    document.getElementById('btn-join').addEventListener('click', submitJoin);
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitJoin();
    });
  }

  function renderLobby() {
    const me = state.me;
    stage.innerHTML = `
      <div class="glass-card glass-card-gold play-card ${currentAnim}" style="text-align:center;align-items:center;">
        <div class="big-emoji waiting-pulse">${escapeHtml(me.avatar)}</div>
        <h2 class="play-title">Du er inde, ${escapeHtml(me.name)}!</h2>
        <p class="play-subtitle">Kig op på storskærmen. Værten starter spillet om et øjeblik! (${state.players.length} spillere klar)</p>
      </div>
    `;
  }

  function renderIntro() {
    const g = state.gameMeta;
    const label = g.id === 'timeline' ? 'OVERLEVELSE' : 'SOLO';
    stage.innerHTML = `
      <div class="glass-card play-card ${currentAnim}" style="text-align:center;align-items:center;">
        <span class="badge ${g.id === 'timeline' ? 'badge-cyan' : 'badge-magenta'}">${label}</span>
        <div class="big-emoji">${g.icon}</div>
        <h2 class="play-title gradient-title">${escapeHtml(g.title)}</h2>
        <p class="play-subtitle">${escapeHtml(g.description)}</p>
        <p style="font-weight:700;color:var(--gold-bright);">Gør dig klar! Kig op på TV’et.</p>
      </div>
    `;
  }

  function renderHotTakes() {
    const r = state.round;
    if (state.phase === 'reveal' && r.reveal) {
      const rev = r.reveal;
      const mine = rev.myResult;
      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}">
          <div class="feedback-box ${mine && mine.points > 0 ? 'win' : 'neutral'}">
            <div class="big-emoji">${mine && mine.points === 200 ? '🎯' : mine && mine.points === 100 ? '🔥' : '⚖️'}</div>
            <div style="font-size:1.3rem;font-weight:900;">${rev.agreeCount} var enige (${rev.agreePct}%)</div>
            ${mine ? `<div class="badge badge-gold">Dit gæt: ${mine.predictedAgreeCount} · +${mine.points} pt</div>` : ''}
            <div style="font-size:0.88rem;color:var(--text-muted);">Se hele fordelingen på storskærmen!</div>
          </div>
        </div>
      `;
      return;
    }

    if (r.hasSubmitted) {
      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}" style="text-align:center;align-items:center;">
          <div class="big-emoji waiting-pulse">⚖️</div>
          <h2 class="play-title">${r.myAgree ? '✅ Enig' : '❌ Uenig'} · Gæt: ${r.myPrediction}</h2>
          <p class="play-subtitle">Venter på de andre…</p>
        </div>
      `;
      return;
    }

    const total = Math.max(1, r.playerCount || state.players.length || 2);
    const nums = [];
    for (let i = 0; i <= total; i += 1) nums.push(i);

    stage.innerHTML = `
      <div class="glass-card play-card ${currentAnim}">
        <span class="badge badge-gold" style="align-self:flex-start;">⚖️ Hot Take</span>
        <div class="play-title" style="font-size:1.14rem;">“${escapeHtml(r.prompt)}”</div>

        <div>
          <label class="field-label">1. Hvad mener DU?</label>
          <div class="ht-stance-row">
            <button type="button" class="ht-stance-btn agree" data-ht-agree="true">✅ Enig</button>
            <button type="button" class="ht-stance-btn disagree" data-ht-agree="false">❌ Uenig</button>
          </div>
        </div>

        <div>
          <label class="field-label">2. Hvor mange i rummet (0–${total}) svarer ENIG?</label>
          <div class="ht-count-grid">
            ${nums.map((n) => `<button type="button" class="ht-count-btn" data-ht-count="${n}">${n}</button>`).join('')}
          </div>
        </div>

        <button id="btn-ht-send" class="btn btn-gold btn-lg" style="width:100%;" disabled>Send svar</button>
      </div>
    `;

    let chosenAgree = null;
    let chosenCount = null;
    const sendBtn = document.getElementById('btn-ht-send');
    const syncSend = () => {
      sendBtn.disabled = !(chosenAgree !== null && chosenCount !== null);
    };

    stage.querySelectorAll('[data-ht-agree]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenAgree = btn.dataset.htAgree === 'true';
        stage.querySelectorAll('[data-ht-agree]').forEach((b) => b.classList.toggle('selected', b === btn));
        syncSend();
      });
    });

    stage.querySelectorAll('[data-ht-count]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenCount = Number(btn.dataset.htCount);
        stage.querySelectorAll('[data-ht-count]').forEach((b) => b.classList.toggle('selected', b === btn));
        syncSend();
      });
    });

    sendBtn.addEventListener('click', () => {
      if (chosenAgree === null || chosenCount === null) return;
      sendBtn.disabled = true;
      socket.emit('player:submitHotTake', { agree: chosenAgree, predictedAgreeCount: chosenCount }, (res) => {
        if (res && res.error) {
          showToast(res.error);
          sendBtn.disabled = false;
        }
      });
    });
  }

  function renderTrueFalse() {
    const r = state.round;
    if (state.phase === 'reveal' && r.reveal) {
      const rev = r.reveal;
      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}">
          <div class="feedback-box ${rev.myCorrect ? 'win' : 'lose'}">
            <div class="big-emoji">${rev.myCorrect ? (rev.myFastest ? '⚡' : '✅') : '😅'}</div>
            <div style="font-size:1.3rem;font-weight:900;">
              ${rev.myCorrect ? `Rigtigt! +${rev.myPoints} pt` : 'Ikke denne gang!'}
            </div>
            ${rev.myFastest ? '<div class="badge badge-gold">Hurtigste rigtige!</div>' : ''}
            <div class="badge ${rev.isTrue ? 'badge-green' : 'badge-magenta'}">${rev.isTrue ? 'SANDT' : 'OPDIGTET'}</div>
            <div style="font-size:0.9rem;color:var(--text-muted);">${escapeHtml(rev.fact)}</div>
          </div>
        </div>
      `;
      return;
    }

    if (r.hasSubmitted) {
      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}" style="text-align:center;align-items:center;">
          <div class="big-emoji waiting-pulse">🔒</div>
          <h2 class="play-title">Du gættede: ${r.myChoice ? '✅ SANDT' : '🤥 OPDIGTET'}</h2>
          <p class="play-subtitle">Venter på de andre…</p>
        </div>
      `;
      return;
    }

    stage.innerHTML = `
      <div class="glass-card play-card ${currentAnim}">
        <span class="badge badge-gold" style="align-self:flex-start;">📰 Sandt eller Opdigtet 2026?</span>
        <div class="play-title" style="font-size:1.12rem;">${escapeHtml(r.headline)}</div>
        <div class="tf-btn-grid">
          <button class="tf-btn tf-true" data-tf="true">✅ SANDT</button>
          <button class="tf-btn tf-false" data-tf="false">🤥 OPDIGTET</button>
        </div>
      </div>
    `;

    stage.querySelectorAll('[data-tf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stage.querySelectorAll('[data-tf]').forEach((b) => { b.disabled = true; });
        socket.emit('player:submitTrueFalse', btn.dataset.tf === 'true', (res) => {
          if (res && res.error) {
            showToast(res.error);
            stage.querySelectorAll('[data-tf]').forEach((b) => { b.disabled = false; });
          }
        });
      });
    });
  }

  function renderClosest() {
    const r = state.round;
    if (state.phase === 'reveal' && r.reveal) {
      const rev = r.reveal;
      const mine = rev.myResult;
      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}">
          <div class="feedback-box ${mine && mine.rank === 1 ? 'win' : 'neutral'}">
            <div class="big-emoji">${mine && mine.isExact ? '🎯' : mine && mine.rank === 1 ? '🥇' : '📊'}</div>
            <div style="font-size:1.35rem;font-weight:900;">Facit: ${rev.answer.toLocaleString('da-DK')} ${escapeHtml(rev.unit)}</div>
            ${mine ? `<div class="badge badge-gold">Dit gæt: ${mine.value.toLocaleString('da-DK')} · #${mine.rank} · +${mine.points} pt</div>` : ''}
            <div style="font-size:0.88rem;color:var(--text-muted);">${escapeHtml(rev.fact)}</div>
          </div>
        </div>
      `;
      return;
    }

    if (r.hasSubmitted) {
      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}" style="text-align:center;align-items:center;">
          <div class="big-emoji waiting-pulse">🔒</div>
          <h2 class="play-title">Dit gæt: ${Number(r.myValue).toLocaleString('da-DK')} ${escapeHtml(r.unit)}</h2>
          <p class="play-subtitle">Venter på de andre…</p>
        </div>
      `;
      return;
    }

    stage.innerHTML = `
      <div class="glass-card play-card ${currentAnim}">
        <span class="badge badge-cyan" style="align-self:flex-start;">📊 Tættest på! · ${escapeHtml(r.unit)}</span>
        <div class="play-title" style="font-size:1.14rem;">${escapeHtml(r.question)}</div>
        <p class="play-subtitle" style="font-size:0.88rem;">💡 ${escapeHtml(r.hint || '')}</p>
        <input id="closest-input" class="text-input" type="text" inputmode="numeric" pattern="[0-9\s.,-]*" placeholder="Dit gæt (${escapeHtml(r.unit)})" autocomplete="off" />
        <button id="btn-closest-send" class="btn btn-cyan btn-lg" style="width:100%;">🔒 Lås gæt</button>
      </div>
    `;

    const input = document.getElementById('closest-input');
    const send = () => {
      const val = input.value.trim();
      if (!val) {
        showToast('Indtast et tal først!');
        return;
      }
      socket.emit('player:submitClosest', val, (res) => {
        if (res && res.error) showToast(res.error);
      });
    };
    document.getElementById('btn-closest-send').addEventListener('click', send);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') send();
    });
  }

  function renderWho() {
    const r = state.round;
    if (state.phase === 'reveal' && r.reveal) {
      const rev = r.reveal;
      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}">
          <div class="feedback-box ${rev.matched ? 'win' : 'neutral'}">
            <div class="big-emoji">${rev.matched ? '🎯' : '👀'}</div>
            <div style="font-size:1.3rem;font-weight:900;">${rev.matched ? 'Du ramte flertallet! +150 pt' : 'Flertallet valgte anderledes!'}</div>
            <div style="font-size:0.9rem;color:var(--text-muted);">Kig på resultatet på storskærmen.</div>
          </div>
        </div>
      `;
      return;
    }

    if (r.hasSubmitted) {
      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}" style="text-align:center;align-items:center;">
          <div class="big-emoji waiting-pulse">🤫</div>
          <h2 class="play-title">Din stemme er hemmelig!</h2>
          <p class="play-subtitle">Venter på de andre…</p>
        </div>
      `;
      return;
    }

    stage.innerHTML = `
      <div class="glass-card play-card ${currentAnim}">
        <span class="badge badge-magenta" style="align-self:flex-start;">👀 Hvem passer bedst?</span>
        <div class="play-title" style="font-size:1.18rem;">${escapeHtml(r.prompt)}</div>
        <div class="target-grid">
          ${r.targets
            .map(
              (t) => `
              <button class="target-btn" data-target="${escapeHtml(t.id)}">
                <span class="t-av">${escapeHtml(t.avatar)}</span>
                <span>${escapeHtml(t.name)}</span>
              </button>`
            )
            .join('')}
        </div>
      </div>
    `;

    stage.querySelectorAll('[data-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        socket.emit('player:submitWho', btn.dataset.target);
      });
    });
  }

  function renderTimeline() {
    const r = state.round;
    if (state.phase === 'reveal' && r.reveal) {
      const myRow = (r.reveal.standings || []).find((s) => s.playerId === state.me.id);
      const won = myRow && myRow.survived;
      const survivors = r.reveal.survivors || [];
      const winText = survivors.length === 1
        ? `${survivors[0].avatar} ${survivors[0].name} overlevede længst!`
        : survivors.length > 1
          ? `${survivors.map((s) => s.name).join(' & ')} delte sejren!`
          : 'Runden er slut!';

      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}">
          <div class="feedback-box ${won ? 'win' : 'neutral'}">
            <div class="big-emoji">${won ? '🏆' : '📅'}</div>
            <div style="font-size:1.25rem;font-weight:900;">${escapeHtml(winText)}</div>
            ${myRow ? `<div class="badge badge-gold">Din plads: #${myRow.place} · +${myRow.totalEarned} pt</div>` : ''}
            <div style="font-size:0.88rem;color:var(--text-muted);">Se hele tidslinjen på storskærmen.</div>
          </div>
        </div>
      `;
      return;
    }

    if (state.phase === 'turnReveal' && r.lastTurnResult) {
      const tr = r.lastTurnResult;
      const isMe = tr.playerId === state.me.id;
      const cls = tr.correct ? 'win' : 'lose';
      const title = tr.correct
        ? (isMe ? 'Rigtigt! Du overlever! (+100 pt)' : `${tr.playerName} overlever!`)
        : (isMe ? (tr.timedOut ? 'Tiden løb ud – du er ude!' : 'Forkert – du er ude!') : `${tr.playerName} er ude!`);

      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}">
          <div class="feedback-box ${cls}">
            <div class="big-emoji">${tr.correct ? '✅' : tr.timedOut ? '⏰' : '💥'}</div>
            <div style="font-size:1.28rem;font-weight:900;">${escapeHtml(title)}</div>
            <div class="badge badge-gold">📅 ${escapeHtml(tr.event.displayDate)} 2026</div>
            <div style="font-size:0.95rem;font-weight:700;">${escapeHtml(tr.event.title)}</div>
            ${tr.event.fact ? `<div style="font-size:0.85rem;color:var(--text-muted);">${escapeHtml(tr.event.fact)}</div>` : ''}
          </div>
          <p class="play-subtitle" style="text-align:center;">${r.amAlive ? `Du er stadig med! (${r.aliveCount} tilbage)` : 'Du er ude – hep med på resten!'}</p>
        </div>
      `;
      return;
    }

    // Active turn: my turn!
    if (r.isMyTurn && r.currentEvent) {
      const placed = r.placedEvents || [];
      const slots = [];
      for (let i = 0; i <= placed.length; i += 1) {
        let label = '➕ Placer HER';
        if (i === 0) label = `➕ Placer FØR ${placed[0].displayDate}`;
        else if (i === placed.length) label = `➕ Placer EFTER ${placed[placed.length - 1].displayDate}`;
        else label = `➕ Placer mellem ${placed[i - 1].displayDate} & ${placed[i].displayDate}`;
        slots.push(`<button class="tl-insert-btn" data-slot="${i}">${escapeHtml(label)}</button>`);
        if (i < placed.length) {
          const ev = placed[i];
          slots.push(`
            <div class="tl-placed-card">
              <div class="tl-placed-date">${escapeHtml(ev.displayDate)} ${ev.isCustom ? '⭐' : ''}</div>
              <div class="tl-placed-title">${escapeHtml(ev.title)}</div>
            </div>
          `);
        }
      }

      stage.innerHTML = `
        <div class="glass-card glass-card-gold play-card ${currentAnim}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="badge badge-gold">🎯 DET ER DIN TUR!</span>
            <span class="badge badge-cyan">${r.aliveCount} tilbage</span>
          </div>

          <div class="tl-event-prompt">
            <div style="font-size:0.78rem;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--gold-bright);">Hvor passer dette 2026-minde?</div>
            <div style="font-size:1.15rem;font-weight:900;line-height:1.28;">${r.currentEvent.isCustom ? '⭐ ' : ''}${escapeHtml(r.currentEvent.title)}</div>
          </div>

          <div class="tl-vertical-list">${slots.join('')}</div>
        </div>
      `;

      stage.querySelectorAll('[data-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slotIdx = Number(btn.dataset.slot);
          stage.querySelectorAll('[data-slot]').forEach((b) => { b.disabled = true; });
          socket.emit('player:placeTimeline', slotIdx, (res) => {
            if (res && res.error) {
              showToast(res.error);
              stage.querySelectorAll('[data-slot]').forEach((b) => { b.disabled = false; });
            }
          });
        });
      });
      return;
    }

    // Active turn: waiting for someone else
    const activeName = r.activePlayer ? `${r.activePlayer.avatar} ${r.activePlayer.name}` : 'en anden spiller';
    stage.innerHTML = `
      <div class="glass-card play-card ${currentAnim}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge ${r.amAlive ? 'badge-cyan' : 'badge-magenta'}">${r.amAlive ? '✓ Du er stadig med' : '💀 Du er ude'}</span>
          <span class="badge badge-gold">${r.aliveCount} tilbage</span>
        </div>

        <div style="text-align:center;">
          <div class="play-title" style="font-size:1.22rem;">⏳ Venter på ${escapeHtml(activeName)}…</div>
          ${r.currentEvent ? `<div class="tl-event-prompt" style="margin-top:10px;text-align:left;"><div style="font-size:0.74rem;color:var(--text-muted);font-weight:800;text-transform:uppercase;">Skal placeres nu</div><div style="font-weight:800;">${r.currentEvent.isCustom ? '⭐ ' : ''}${escapeHtml(r.currentEvent.title)}</div></div>` : ''}
        </div>

        <div class="tl-vertical-list">
          ${(r.placedEvents || [])
            .map(
              (ev) => `
              <div class="tl-placed-card">
                <div class="tl-placed-date">${escapeHtml(ev.displayDate)} ${ev.isCustom ? '⭐' : ''}</div>
                <div class="tl-placed-title">${escapeHtml(ev.title)}</div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderBluff() {
    const r = state.round;
    if (state.phase === 'active') {
      if (r.hasSubmitted) {
        stage.innerHTML = `
          <div class="glass-card play-card ${currentAnim}" style="text-align:center;align-items:center;">
            <div class="big-emoji waiting-pulse">🎭</div>
            <h2 class="play-title">Dit svar er sendt!</h2>
            <p class="play-subtitle">“${escapeHtml(r.myText)}”</p>
            <p class="play-subtitle">Venter på de andre…</p>
          </div>
        `;
        return;
      }

      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}">
          <span class="badge badge-magenta" style="align-self:flex-start;">🎭 Nytårs-Bluff</span>
          <div class="play-title" style="font-size:1.18rem;">${escapeHtml(r.prompt)}</div>
          <textarea id="bluff-input" class="text-area" maxlength="120" placeholder="Skriv noget sjovt, skarpt eller lettere grænsesøgende…"></textarea>
          <div id="bluff-counter" style="text-align:right;font-size:0.8rem;color:var(--text-muted);margin-top:-8px;">0/120</div>
          <button id="btn-bluff-send" class="btn btn-gold btn-lg" style="width:100%;">Send svar</button>
        </div>
      `;

      const input = document.getElementById('bluff-input');
      const counter = document.getElementById('bluff-counter');
      input.addEventListener('input', () => {
        counter.textContent = `${input.value.length}/120`;
      });
      document.getElementById('btn-bluff-send').addEventListener('click', () => {
        const txt = input.value.trim();
        if (!txt) {
          showToast('Skriv et svar først!');
          return;
        }
        socket.emit('player:submitBluff', txt, (res) => {
          if (res && res.error) showToast(res.error);
        });
      });
      return;
    }

    if (state.phase === 'vote') {
      if (r.hasVoted) {
        stage.innerHTML = `
          <div class="glass-card play-card ${currentAnim}" style="text-align:center;align-items:center;">
            <div class="big-emoji waiting-pulse">🗳️</div>
            <h2 class="play-title">Stemme afgivet!</h2>
            <p class="play-subtitle">Kig op på TV’et til afsløringen.</p>
          </div>
        `;
        return;
      }

      stage.innerHTML = `
        <div class="glass-card play-card ${currentAnim}">
          <span class="badge badge-cyan" style="align-self:flex-start;">🗳️ Stem på det sjoveste svar</span>
          <div class="play-title" style="font-size:1.1rem;">${escapeHtml(r.prompt)}</div>
          <div class="ballot-list">
            ${r.ballot
              .map(
                (b) => `
                <button class="ballot-btn" data-bluff-vote="${escapeHtml(b.id)}" ${b.isMine ? 'disabled' : ''}>
                  “${escapeHtml(b.text)}” ${b.isMine ? '<span style="display:block;font-size:0.78rem;color:var(--gold);margin-top:4px;">(Dit eget svar)</span>' : ''}
                </button>`
              )
              .join('')}
          </div>
        </div>
      `;

      stage.querySelectorAll('[data-bluff-vote]').forEach((btn) => {
        btn.addEventListener('click', () => {
          socket.emit('player:voteBluff', btn.dataset.bluffVote, (res) => {
            if (res && res.error) showToast(res.error);
          });
        });
      });
      return;
    }

    const mine = r.reveal && r.reveal.myEntry;
    stage.innerHTML = `
      <div class="glass-card play-card ${currentAnim}">
        <div class="feedback-box ${mine && mine.isWinner ? 'win' : 'neutral'}">
          <div class="big-emoji">${mine && mine.isWinner ? '👑' : '🎭'}</div>
          <div style="font-size:1.28rem;font-weight:900;">
            ${mine ? `${mine.votes} stemmer · +${mine.points} pt` : 'Runden er slut!'}
          </div>
          ${mine ? `<div style="font-size:0.92rem;color:var(--text-muted);">“${escapeHtml(mine.text)}”</div>` : ''}
        </div>
      </div>
    `;
  }

  function renderScoreboardOrPodium() {
    const me = state.me;
    const isPodium = state.phase === 'podium';
    stage.innerHTML = `
      <div class="glass-card glass-card-gold play-card ${currentAnim}" style="text-align:center;align-items:center;">
        <div class="big-emoji">${isPodium && me.rank === 1 ? '👑' : '🏆'}</div>
        <h2 class="play-title gradient-title">${isPodium ? 'Godt nytår 2027!' : 'Mellemstilling'}</h2>
        <div class="badge badge-gold" style="font-size:1.1rem;padding:8px 16px;">Din placering: #${me.rank} · ${me.score} pt</div>
        <p class="play-subtitle">Kig op på storskærmen${isPodium ? ' for at se podiet og årets priser!' : ' for næste runde.'}</p>
      </div>
    `;
  }

  function buildRenderSignature() {
    if (!state || !state.me) return 'none';
    const r = state.round || {};
    if ((state.currentGame === 'bluff' || state.currentGame === 'hottakes' || state.currentGame === 'closest') && state.phase === 'active' && !r.hasSubmitted) {
      return `${state.phase}|${state.currentGame}|${state.roundIndex}|input`;
    }
    if (state.currentGame === 'timeline') {
      const actId = r.activePlayer ? r.activePlayer.id : '';
      return `${state.phase}|timeline|${state.roundIndex}|t${r.turnNumber}|${actId}|${r.amAlive}|${(r.placedEvents || []).length}`;
    }
    return `${state.phase}|${state.currentGame}|${state.roundIndex}|${r.hasSubmitted}|${r.hasVoted}|${state.me.score}|${state.players.length}|${r.reveal ? 'rev' : ''}`;
  }

  function render() {
    if (!state || !state.me) return;
    topbar.classList.remove('hidden');
    meAvatar.textContent = state.me.avatar;
    meName.textContent = state.me.name;
    meScore.textContent = `${state.me.score} pt`;

    const sig = buildRenderSignature();
    if (sig === lastRenderSignature) return;
    lastRenderSignature = sig;

    const r = state.round || {};
    const turnPart = state.currentGame === 'timeline' ? `|t${r.turnNumber}` : '';
    const viewKey = `${state.phase}|${state.currentGame}|${state.roundIndex}${turnPart}|${Boolean(r.hasSubmitted)}|${Boolean(r.hasVoted)}`;
    currentAnim = viewKey !== lastViewKey ? 'fade-up' : '';
    lastViewKey = viewKey;

    if (state.phase === 'lobby') renderLobby();
    else if (state.phase === 'intro') renderIntro();
    else if (state.phase === 'scoreboard' || state.phase === 'podium') renderScoreboardOrPodium();
    else if (state.currentGame === 'hottakes') renderHotTakes();
    else if (state.currentGame === 'who') renderWho();
    else if (state.currentGame === 'truefalse') renderTrueFalse();
    else if (state.currentGame === 'timeline') renderTimeline();
    else if (state.currentGame === 'closest') renderClosest();
    else if (state.currentGame === 'bluff') renderBluff();
  }
})();
