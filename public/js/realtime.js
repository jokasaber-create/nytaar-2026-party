(function () {
  'use strict';

  function createWsAdapter(roomCode) {
    const handlers = new Map(); // event -> Set<fn>
    const pendingAcks = new Map(); // ackId -> fn
    const queue = [];
    let ackSeq = 1;
    let ws = null;
    let closedByUser = false;
    let reconnectDelay = 500;
    let reconnectTimer = null;
    let pingTimer = null;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws?room=${encodeURIComponent(roomCode || 'DEMO')}`;

    function dispatch(event, payload) {
      const set = handlers.get(event);
      if (!set) return;
      for (const fn of set) {
        try {
          fn(payload);
        } catch (err) {
          console.error('[ws handler error]', event, err);
        }
      }
    }

    function sendRaw(obj) {
      const text = JSON.stringify(obj);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(text);
      } else {
        queue.push(text);
      }
    }

    function startPing() {
      stopPing();
      pingTimer = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25000);
    }

    function stopPing() {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    }

    function connect() {
      if (closedByUser) return;
      ws = new WebSocket(wsUrl);

      ws.addEventListener('open', () => {
        reconnectDelay = 500;
        startPing();
        while (queue.length > 0 && ws.readyState === WebSocket.OPEN) {
          ws.send(queue.shift());
        }
        dispatch('connect');
      });

      ws.addEventListener('message', (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch (_) {
          return;
        }
        if (msg.type === 'pong') return;
        if (msg.type === 'ack') {
          const cb = pendingAcks.get(msg.ackId);
          if (cb) {
            pendingAcks.delete(msg.ackId);
            cb(msg.data);
          }
          return;
        }
        if (msg.type === 'event') {
          dispatch(msg.event, msg.payload);
        }
      });

      ws.addEventListener('close', () => {
        stopPing();
        dispatch('disconnect');
        if (!closedByUser) {
          clearTimeout(reconnectTimer);
          const delay = reconnectDelay;
          reconnectDelay = Math.min(3000, Math.round(reconnectDelay * 1.5));
          reconnectTimer = setTimeout(connect, delay);
        }
      });

      ws.addEventListener('error', () => {
        // close event handles reconnection
      });
    }

    connect();

    return {
      on(event, fn) {
        if (!handlers.has(event)) handlers.set(event, new Set());
        handlers.get(event).add(fn);
        return this;
      },
      off(event, fn) {
        const set = handlers.get(event);
        if (set) set.delete(fn);
        return this;
      },
      emit(event, payload, maybeCb) {
        let data = payload;
        let cb = maybeCb;
        if (typeof payload === 'function') {
          cb = payload;
          data = undefined;
        }
        const msg = { type: 'emit', event };
        if (data !== undefined) msg.payload = data;
        if (typeof cb === 'function') {
          const id = ackSeq++;
          msg.ackId = id;
          pendingAcks.set(id, cb);
        }
        sendRaw(msg);
        return this;
      },
      close() {
        closedByUser = true;
        stopPing();
        clearTimeout(reconnectTimer);
        if (ws) ws.close();
      }
    };
  }

  window.createPartySocket = function createPartySocket(roomCode) {
    if (typeof window.io === 'function') {
      return window.io();
    }
    return createWsAdapter(roomCode);
  };
})();
