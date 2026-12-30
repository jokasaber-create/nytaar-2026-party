(function () {
  'use strict';

  const tabsRow = document.getElementById('tabs-row');
  const panel = document.getElementById('editor-panel');
  const chkPrioritize = document.getElementById('chk-prioritize');
  const btnSave = document.getElementById('btn-save-all');
  const toastEl = document.getElementById('toast');

  const TABS = [
    { id: 'timelineEvents', label: '📅 Tidslinje-minder' },
    { id: 'whoInRoomPrompts', label: '👀 Hvem i rummet?' },
    { id: 'hotTakePrompts', label: '⚖️ Hot Takes' },
    { id: 'bluffPrompts', label: '🎭 Nytårs-Bluff' }
  ];

  let activeTab = 'timelineEvents';
  let data = {
    prioritizeCustom: true,
    timelineEvents: [],
    whoInRoomPrompts: [],
    hotTakePrompts: [],
    bluffPrompts: []
  };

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

  const roomCode = (new URLSearchParams(window.location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const apiUrl = roomCode ? `/api/custom-content?room=${encodeURIComponent(roomCode)}` : '/api/custom-content';
  if (roomCode) {
    const backLink = document.querySelector('a[href="/host"]');
    if (backLink) backLink.href = `/host?room=${encodeURIComponent(roomCode)}`;
  }

  async function loadData() {
    try {
      const res = await fetch(apiUrl);
      data = await res.json();
      chkPrioritize.checked = data.prioritizeCustom !== false;
      renderTabs();
      renderPanel();
    } catch (err) {
      showToast('Kunne ikke hente egne minder.');
    }
  }

  async function saveData(quiet = false) {
    data.prioritizeCustom = chkPrioritize.checked;
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const json = await res.json();
      if (!json.ok) {
        showToast(json.error || 'Fejl ved lagring.');
        return;
      }
      data = json.data;
      renderTabs();
      renderPanel();
      if (!quiet) showToast('✅ Gemt og klar i spillet med det samme!');
    } catch (err) {
      showToast('Kunne ikke gemme ændringer.');
    }
  }

  btnSave.addEventListener('click', () => saveData(false));
  chkPrioritize.addEventListener('change', () => saveData(false));

  function renderTabs() {
    tabsRow.innerHTML = TABS.map((t) => {
      const count = Array.isArray(data[t.id]) ? data[t.id].length : 0;
      return `<button class="tab-btn ${t.id === activeTab ? 'active' : ''}" data-tab="${t.id}">${t.label} (${count})</button>`;
    }).join('');
    tabsRow.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        renderTabs();
        renderPanel();
      });
    });
  }

  function renderPanel() {
    if (activeTab === 'timelineEvents') {
      panel.innerHTML = `
        <div>
          <h2 style="font-size:1.35rem;font-weight:900;">Tilføj et internt 2026-minde til Tidslinjen</h2>
          <p style="color:var(--text-muted);font-size:0.9rem;">Fx en ferie, en flytning, en sjov aften eller en mærkedag fra 2026.</p>
        </div>
        <div class="form-grid">
          <div class="form-row">
            <label class="field-label">Begivenhed</label>
            <input id="tl-title" class="editor-input" type="text" maxlength="140" placeholder="Fx Sommerhustur til Skagen" />
          </div>
          <div class="form-row">
            <label class="field-label">Dato i 2026</label>
            <input id="tl-date" class="editor-input" type="date" min="2026-01-01" max="2026-12-31" value="2026-06-15" />
          </div>
        </div>
        <div class="form-row">
          <label class="field-label">Kort note / fun fact (valgfri)</label>
          <input id="tl-fact" class="editor-input" type="text" maxlength="200" placeholder="Fx Det regnede alle 4 dage, men grillen vandt!" />
        </div>
        <div>
          <button id="btn-add-tl" class="btn btn-cyan">+ Tilføj minde</button>
        </div>
        <hr style="border-color:rgba(255,255,255,0.1);" />
        <div class="item-list">
          ${data.timelineEvents.length === 0
            ? `<div style="color:var(--text-muted);font-size:0.92rem;">Ingen egne tidslinje-minder endnu.</div>`
            : data.timelineEvents
                .map(
                  (ev, idx) => `
                  <div class="item-row">
                    <div class="item-main">
                      <div class="item-title">⭐ ${escapeHtml(ev.title)}</div>
                      <div class="item-sub">${escapeHtml(ev.date)} — ${escapeHtml(ev.fact || '')}</div>
                    </div>
                    <button class="btn btn-ghost btn-sm" data-del-tl="${idx}">Slet</button>
                  </div>`
                )
                .join('')}
        </div>
      `;

      document.getElementById('btn-add-tl').addEventListener('click', () => {
        const title = document.getElementById('tl-title').value.trim();
        const date = document.getElementById('tl-date').value;
        const fact = document.getElementById('tl-fact').value.trim();
        if (!title || !date) {
          showToast('Udfyld både begivenhed og dato.');
          return;
        }
        data.timelineEvents.push({ id: `custom_t_${Date.now()}`, title, date, fact });
        saveData(false);
      });

      panel.querySelectorAll('[data-del-tl]').forEach((btn) => {
        btn.addEventListener('click', () => {
          data.timelineEvents.splice(Number(btn.dataset.delTl), 1);
          saveData(false);
        });
      });
      return;
    }

    // Simple text prompt lists: whoInRoomPrompts, hotTakePrompts, bluffPrompts
    const meta = {
      whoInRoomPrompts: {
        title: 'Tilføj eget "Hvem i rummet?" spørgsmål',
        placeholder: 'Fx Hvem her ville først tabe sin telefon i en sø på årets ferie?'
      },
      hotTakePrompts: {
        title: 'Tilføj egen "Hot Take" påstand',
        placeholder: 'Fx Det er helt okay at spise kage til morgenmad på en søndag.'
      },
      bluffPrompts: {
        title: 'Tilføj egen "Nytårs-Bluff" opgave',
        placeholder: 'Fx Den rigtige grund til, at vores sommerhustur endte på McDonald’s:'
      }
    }[activeTab];

    const list = data[activeTab] || [];
    panel.innerHTML = `
      <div>
        <h2 style="font-size:1.35rem;font-weight:900;">${escapeHtml(meta.title)}</h2>
      </div>
      <div class="form-row">
        <input id="simple-prompt" class="editor-input" type="text" maxlength="220" placeholder="${escapeHtml(meta.placeholder)}" />
      </div>
      <div>
        <button id="btn-add-simple" class="btn btn-cyan">+ Tilføj</button>
      </div>
      <hr style="border-color:rgba(255,255,255,0.1);" />
      <div class="item-list">
        ${list.length === 0
          ? `<div style="color:var(--text-muted);font-size:0.92rem;">Ingen egne tilføjet endnu.</div>`
          : list
              .map(
                (text, idx) => `
                <div class="item-row">
                  <div class="item-main"><div class="item-title">⭐ ${escapeHtml(text)}</div></div>
                  <button class="btn btn-ghost btn-sm" data-del-simple="${idx}">Slet</button>
                </div>`
              )
              .join('')}
      </div>
    `;

    document.getElementById('btn-add-simple').addEventListener('click', () => {
      const val = document.getElementById('simple-prompt').value.trim();
      if (!val) {
        showToast('Skriv en tekst først.');
        return;
      }
      data[activeTab].push(val);
      saveData(false);
    });

    panel.querySelectorAll('[data-del-simple]').forEach((btn) => {
      btn.addEventListener('click', () => {
        data[activeTab].splice(Number(btn.dataset.delSimple), 1);
        saveData(false);
      });
    });
  }

  loadData();
})();
