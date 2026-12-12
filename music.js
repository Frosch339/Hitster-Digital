/* Hitster Digital – Musikeinstellungen und optionaler automatischer Wiedergabetest */
(() => {
  'use strict';
  const CLIENT_ID = 'fc0ca59e363f454ca125c7dcdf6b723c';
  const TOKEN_MARGIN_MS = 60_000;
  const MODE_KEY = 'hitster_music_mode';
  const DEVICE_KEY = 'hitster_music_device';
  const LIMIT_KEY = 'hitster_music_rate_limit';
  function read(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (_) {} }
  function remove(key) { try { localStorage.removeItem(key); } catch (_) {} }
  function selectedDevice() { try { return JSON.parse(read(DEVICE_KEY) || 'null'); } catch (_) { return null; } }
  function validAccessToken(margin = 0) {
    const token = read('spotify_access_token');
    return token && Number(read('spotify_token_expires_at')) > Date.now() + margin ? token : null;
  }
  function hasValidLogin() { return Boolean(validAccessToken() || read('spotify_refresh_token')); }
  function mode() { const saved = read(MODE_KEY); return ['app', 'browser', 'window'].includes(saved) ? saved : 'app'; }
  let blockedUntil = 0;
  function limitUntil() {
    const stored = read(LIMIT_KEY);
    return Math.max(blockedUntil, stored === 'manual' ? Infinity : Number(stored) || 0);
  }
  function checkRateLimit() {
    const limit = limitUntil();
    if (Date.now() < limit) throw new Error(Number.isFinite(limit) ? 'Spotify-Abruflimit. Bitte noch mindestens ' + Math.ceil((limit - Date.now()) / 1000) + ' Sekunden warten.' : 'Spotify-Abruflimit ohne Wartezeit. Bitte Kontingent im Developer Dashboard prüfen. Keine weiteren Anfragen aus dieser Lobby.');
  }
  async function handleRateLimit(response) {
    if (response.status === 429) {
      const retry = response.headers.get('Retry-After');
      const data = await response.json().catch(() => ({}));
      const seconds = Number(retry);
      const quota = (data.error?.reason || data.reason) === 'QUOTA_EXCEEDED';
      blockedUntil = !quota && retry !== null && retry.trim() !== '' && Number.isFinite(seconds) && seconds >= 0 ? Date.now() + Math.max(1, seconds) * 1000 : Infinity;
      write(LIMIT_KEY, Number.isFinite(blockedUntil) ? String(blockedUntil) : 'manual');
      throw new Error(Number.isFinite(blockedUntil) ? '429: Spotify-Abruflimit. Mindestens ' + Math.max(1, seconds) + ' Sekunden warten.' : '429: Kontingent überschritten oder keine Wartezeit verfügbar. Bitte Developer Dashboard prüfen.');
    }
  }

  // Nur eine Token-Erneuerung gleichzeitig in diesem Browser-Tab.
  let refreshInFlight = null;
  async function refreshAccessToken() {
    if (refreshInFlight) return refreshInFlight;
    checkRateLimit();
    const refreshToken = read('spotify_refresh_token');
    const previousAccessToken = read('spotify_access_token');
    if (!refreshToken) throw new Error('Bitte Spotify erneut verbinden.');

    refreshInFlight = (async () => {
      const response = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          client_id: CLIENT_ID
        })
      });
      await handleRateLimit(response);
      const data = await response.json().catch(() => ({}));
      // Eine zwischenzeitliche Neuanmeldung nicht mit alten Tokens überschreiben.
      if (read('spotify_refresh_token') !== refreshToken ||
          read('spotify_access_token') !== previousAccessToken) {
        const current = validAccessToken();
        if (current) return current;
        throw new Error('Spotify-Anmeldung wurde geändert. Bitte erneut versuchen.');
      }
      if (!response.ok) {
        if (data.error === 'invalid_grant') {
          remove('spotify_refresh_token');
          remove('spotify_access_token');
          remove('spotify_token_expires_at');
          throw new Error('Spotify-Anmeldung nicht mehr gültig. Bitte Spotify erneut verbinden.');
        }
        throw new Error('Spotify-Token konnte nicht erneuert werden (' + response.status + '). ' + (data.error_description || data.error || 'Bitte später erneut versuchen.'));
      }
      const expiresIn = Number(data.expires_in);
      if (!data.access_token || !Number.isFinite(expiresIn) || expiresIn <= 0) {
        throw new Error('Spotify hat keinen gültigen neuen Token geliefert.');
      }
      write('spotify_access_token', data.access_token);
      write('spotify_token_expires_at', String(Date.now() + expiresIn * 1000));
      if (data.refresh_token) write('spotify_refresh_token', data.refresh_token);
      return data.access_token;
    })();
    try { return await refreshInFlight; }
    finally { refreshInFlight = null; }
  }

  async function getAccessToken() {
    if (refreshInFlight) return refreshInFlight;
    const token = validAccessToken(TOKEN_MARGIN_MS);
    if (token) return token;
    if (read('spotify_refresh_token')) return refreshAccessToken();
    const stillValid = validAccessToken();
    if (stillValid) return stillValid;
    throw new Error('Bitte Spotify erneut verbinden.');
  }

  async function request(path, method = 'GET', body) {
    checkRateLimit();
    const send = async token => {
      checkRateLimit();
      const headers = { Authorization: 'Bearer ' + token };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      return fetch('https://api.spotify.com/v1/me/player' + path, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    };
    let token = await getAccessToken();
    let response = await send(token);
    if (response.status === 401) {
      // Höchstens ein erneuter API-Aufruf, niemals eine Endlosschleife.
      const current = validAccessToken();
      token = current && current !== token ? current : await refreshAccessToken();
      response = await send(token);
      if (response.status === 401) {
        if (read('spotify_access_token') === token) {
          remove('spotify_access_token');
          remove('spotify_token_expires_at');
          remove('spotify_refresh_token');
        }
        throw new Error('401: Bitte Spotify erneut verbinden.');
      }
    }
    await handleRateLimit(response);
    if (response.status === 403) throw new Error('403: Spotify Premium, Berechtigungen und Gerätezugriff prüfen. Gegebenenfalls erneut verbinden.');
    if (response.status === 404) throw new Error('404: Gerät nicht erreichbar. Spotify-App öffnen, Musik starten und Geräte erneut suchen.');
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(response.status + ': ' + (data.error?.message || response.statusText));
    }
    return response.status === 204 ? null : response.json();
  }
  function trackUri(value) {
    let id = value.trim();
    if (id.startsWith('spotify:track:')) id = id.slice(14);
    else if (/^https?:\/\//i.test(id)) {
      const url = new URL(id);
      if (url.hostname !== 'open.spotify.com') throw new Error('Bitte einen Spotify-Tracklink eingeben.');
      id = url.pathname.match(/\/track\/([A-Za-z0-9]{22})\/?$/)?.[1] || '';
    }
    if (!/^[A-Za-z0-9]{22}$/.test(id)) throw new Error('Bitte einen vollständigen Spotify-Songlink oder eine Track-ID eingeben.');
    return 'spotify:track:' + id;
  }
  function ensureStyles() {
    if (!document.getElementById('hitster-music-style')) {
      const style = document.createElement('style');
      style.id = 'hitster-music-style';
      style.textContent = `
        .hm-panel { margin:20px 0;padding:16px;border:1px solid #405448;border-radius:16px;background:#141d2a;text-align:left;color:#f7f7fb; }
        .hm-panel * { box-sizing:border-box; }
        .hm-panel h2 { font-size:19px;margin:0 0 12px;color:#f7f7fb; }
        .hm-panel .hm-status { font-weight:700;font-size:14px;color:#cbd5e1;margin:0 0 12px; }
        .hm-panel .hm-status.connected { color:#86efac; }
        .hm-panel .hm-label { display:block;font-size:13px;font-weight:700;color:#cbd5e1;margin:16px 0 8px; }
        .hm-panel .hm-choice { display:flex;gap:10px;align-items:flex-start;padding:12px;border-radius:10px;border:1px solid #475569;margin:8px 0;cursor:pointer;color:#f7f7fb; }
        .hm-panel .hm-choice:has(input:checked) { border-color:#4ade80;background:#16352c; }
        .hm-panel .hm-choice input { width:20px;height:20px;margin:2px 0 0;accent-color:#4ade80;flex-shrink:0; }
        .hm-panel .hm-choice small { display:block;color:#aeb5c6;margin-top:4px;line-height:1.4; }
        .hm-panel .hm-field { display:block;width:100%;padding:11px;border-radius:9px;background:#0e1624;border:1px solid #475569;font:inherit;font-size:16px;color:#f7f7fb;margin:0; }
        .hm-panel .hm-link { display:block;width:100%;padding:11px;border:1px solid #4ade80;border-radius:9px;background:transparent;text-decoration:none;text-align:center;color:#b8f36b;font:inherit;font-size:15px;font-weight:700;margin:10px 0 0;cursor:pointer; }
        .hm-panel .hm-link:disabled { opacity:.45;cursor:default; }
        .hm-panel .hm-note { color:#aeb5c6;font-size:12px;line-height:1.5;margin:12px 0 0;overflow-wrap:anywhere; }
        .hm-panel .hm-feedback { color:#cbd5e1;font-size:13px;line-height:1.5;margin:12px 0 0;overflow-wrap:anywhere; }
        .hm-panel .hm-feedback.hm-error { color:#fca5a5; }
        .hm-panel .hm-actions { display:grid;grid-template-columns:1fr 1fr;gap:8px; }
        .hm-panel [hidden] { display:none !important; }
      `;
      document.head.appendChild(style);
    }
  }
  function mount(container, lobbyCode) {
    if (!container) return;
    if (mount.cleanup) mount.cleanup();
    ensureStyles();
    container.innerHTML = `
      <section class="hm-panel" aria-label="Musikeinstellungen">
        <h2>♫ Musikeinstellungen</h2>
        <p class="hm-status" data-hm="status" role="status"></p>
        <a class="hm-link" href="spotify.html" target="_blank" rel="noopener" data-hm="login">Mit Spotify verbinden</a>
        <p class="hm-label">Wiedergabeart</p>
        <label class="hm-choice"><input type="radio" name="hitster-music-mode" value="app"><span><strong>Spotify-App</strong><small>Handy des Spielleiters / Bluetooth-Box</small></span></label>
        <label class="hm-choice"><input type="radio" name="hitster-music-mode" value="browser"><span><strong>Browser</strong><small>Wiedergabe auf dem Gerät mit geöffnetem Browserplayer</small></span></label>
        <label class="hm-choice"><input type="radio" name="hitster-music-mode" value="window"><span><strong>Spotify Web Player am PC (Fenster)</strong><small>Normale Spotify-Links im separaten Browserfenster; keine eigenen Spotify-Web-API-Aufrufe.</small></span></label>
        <div data-hm="window" hidden>
          <p class="hm-note">Öffne das Spotify-Fenster in der Lobby auf der Spielzentrale (PC), melde dich dort an, starte bei Bedarf einen Song und kehre zum Spielbrett zurück. Der Linkwechsel wird am PC gesteuert. Autoplay ist nicht garantiert; die Spotify-Nutzungsbedingungen gelten weiterhin.</p>
        </div>
        <div data-hm="app">
          <label class="hm-label" for="hm-device-select">Wiedergabegerät</label>
          <select class="hm-field" id="hm-device-select" data-hm="device"></select>
          <button type="button" class="hm-link" data-hm="search">Wiedergabegeräte suchen</button>
          <p class="hm-note">Spotify-App öffnen und anschließend zur Lobby zurückkehren. Falls das Gerät nicht gefunden wird, kurz einen Song starten.</p>
          <label class="hm-label" for="hm-track-input">Manueller Wiedergabetest</label>
          <input class="hm-field" id="hm-track-input" data-hm="track" type="text" placeholder="Spotify-Songlink oder Track-ID" autocomplete="off" autocapitalize="off" spellcheck="false">
          <div class="hm-actions">
            <button type="button" class="hm-link" data-hm="play">♫ Test abspielen</button>
            <button type="button" class="hm-link" data-hm="pause">Pause</button>
          </div>
          <p class="hm-feedback" data-hm="feedback" role="status" aria-live="polite"></p>
        </div>
        <div data-hm="browser" hidden>
          <p class="hm-note">Der Browserplayer bleibt separat verfügbar.</p>
          <a class="hm-link" href="player.html" target="_blank" rel="noopener">Browser-Wiedergabe testen</a>
        </div>
        <div data-hm="auto-panel">
          <label class="hm-label" for="hm-auto-test">Automatische Musikwiedergabe – Test</label>
          <select class="hm-field" id="hm-auto-test" data-hm="auto">
            <option value="off">Aus</option>
            <option value="simulation">Simulation ohne Spotify-Abfragen</option>
            <option value="spotify">Spotify-App (nur mit Spotify-Genehmigung)</option>
          </select>
          <p class="hm-note">Gilt nur für diese Lobby. Spotify untersagt Quiz-Integrationen ohne entsprechende Erlaubnis.</p>
        </div>
        <p class="hm-note">Die Geräteauswahl wird lokal gespeichert.</p>
      </section>`;
    const el = key => container.querySelector(`[data-hm="${key}"]`);
    const radios = [...container.querySelectorAll('input[name="hitster-music-mode"]')];
    const code = String(lobbyCode || '');
    el('auto').value = armedCode === code ? testMode : 'off';
    let devices = [];
    let searched = false;
    let busy = false;
    let disposed = false;
    const alive = () => !disposed && container.isConnected;
    function feedback(message, error = false) {
      if (!alive()) return;
      el('feedback').textContent = message;
      el('feedback').classList.toggle('hm-error', error);
    }
    function update() {
      if (!alive()) return;
      const connected = hasValidLogin();
      const windowMode = mode() === 'window';
      el('status').hidden = windowMode;
      el('login').hidden = windowMode;
      el('window').hidden = !windowMode;
      el('status').textContent = validAccessToken() ? '✓ Spotify-Anmeldung vorhanden' : connected ? '✓ Spotify-Anmeldung vorhanden – Token wird bei Bedarf erneuert' : 'Spotify-Anmeldung fehlt oder ist abgelaufen';
      el('status').classList.toggle('connected', connected);
      el('login').textContent = connected ? 'Spotify erneut verbinden' : 'Mit Spotify verbinden';
      radios.forEach(radio => { radio.checked = radio.value === mode(); radio.disabled = busy; });
      el('app').hidden = mode() !== 'app';
      el('browser').hidden = mode() !== 'browser';
      el('auto-panel').hidden = mode() !== 'app';
      el('auto').disabled = busy;
      el('search').disabled = busy || !connected;
      el('search').textContent = busy ? 'Bitte kurz warten …' : 'Wiedergabegeräte suchen';
      el('device').disabled = busy || !connected || !searched || !devices.length;
      el('play').disabled = busy || !connected || !selectedDevice()?.id || !el('track').value.trim();
      el('pause').disabled = busy || !connected || !selectedDevice()?.id;
    }
    function renderDevices() {
      if (!alive()) return;
      const select = el('device');
      const saved = selectedDevice();
      select.replaceChildren(new Option(searched ? 'Gerät auswählen' : 'Bitte Geräte suchen', ''));
      if (!searched && saved?.id) select.add(new Option('Zuletzt ausgewählt: ' + saved.name, saved.id));
      devices.forEach(device => select.add(new Option(device.name + (device.is_active ? ' – aktiv' : ''), device.id)));
      if (saved?.id && [...select.options].some(option => option.value === saved.id)) select.value = saved.id;
      update();
    }
    async function run(action) {
      if (busy || !alive()) return;
      busy = true; update();
      try { await action(); } catch (error) { feedback(error.message || String(error), true); }
      finally { busy = false; update(); }
    }
    el('search').onclick = () => run(async () => {
      feedback('Suche verfügbare Wiedergabegeräte …');
      const data = await request('/devices');
      if (!alive()) return;
      devices = (data?.devices || []).filter(device => device.id && !device.is_restricted);
      searched = true;
      const saved = selectedDevice();
      const match = devices.find(device => device.id === saved?.id) || (devices.length === 1 ? devices[0] : devices.find(device => device.is_active));
      if (match) write(DEVICE_KEY, JSON.stringify({ id:match.id, name:match.name }));
      else remove(DEVICE_KEY);
      renderDevices();
      feedback(match ? '✓ Wiedergabegerät ausgewählt: ' + match.name : devices.length ? devices.length + ' steuerbare Geräte gefunden. Bitte dein Smartphone auswählen.' : 'Kein steuerbares Gerät gefunden. Öffne Spotify und suche erneut. Falls nötig, starte kurz einen Song.');
    });
    el('device').onchange = () => {
      const device = devices.find(item => item.id === el('device').value);
      if (device) {
        write(DEVICE_KEY, JSON.stringify({ id:device.id, name:device.name }));
        feedback('✓ Wiedergabegerät ausgewählt: ' + device.name);
      } else {
        remove(DEVICE_KEY); feedback('Bitte ein Wiedergabegerät auswählen.');
      }
      update();
    };
    el('track').oninput = update;
    el('play').onclick = () => run(async () => {
      const device = selectedDevice();
      if (!device?.id) throw new Error('Bitte ein Wiedergabegerät auswählen.');
      const uri = trackUri(el('track').value);
      await request('/play?device_id=' + encodeURIComponent(device.id), 'PUT', { uris:[uri] });
      feedback('Wiedergabebefehl akzeptiert. Bitte prüfe, ob die Musik auf dem ausgewählten Gerät läuft.');
    });
    el('pause').onclick = () => run(async () => {
      const device = selectedDevice();
      if (!device?.id) throw new Error('Bitte ein Wiedergabegerät auswählen.');
      await request('/pause?device_id=' + encodeURIComponent(device.id), 'PUT');
      feedback('Pausenbefehl akzeptiert.');
    });
    el('auto').onchange = () => {
      if (armedCode !== code) {
        if (timer !== null) clearTimeout(timer);
        timer = null; lastTurnKey = null; latest = null; finishScheduled = false; playingDevice = null;
        gameMessage = ''; gameError = false;
      }
      armedCode = code;
      testMode = el('auto').value;
      if (testMode === 'spotify' && (!hasValidLogin() || !selectedDevice()?.id)) {
        testMode = 'off'; el('auto').value = 'off';
        feedback('Bitte zuerst Spotify verbinden und ein Gerät auswählen.', true);
      }
    };
    radios.forEach(radio => radio.addEventListener('change', () => { if (radio.checked) { write(MODE_KEY, radio.value); if (radio.value === 'window') { testMode = 'off'; el('auto').value = 'off'; if (timer !== null) clearTimeout(timer); timer = null; } update(); } }));
    function refresh() { if (alive()) renderDevices(); else cleanup(); }
    function cleanup() {
      disposed = true;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
      document.removeEventListener('visibilitychange', refresh);
      if (mount.cleanup === cleanup) mount.cleanup = null;
    }
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    document.addEventListener('visibilitychange', refresh);
    mount.cleanup = cleanup;
    renderDevices();
  }
  // Testmodus nur für die ausdrücklich gewählte Lobby und diesen Browser-Tab.
  let armedCode = '';
  let testMode = 'off';
  let lastTurnKey = null;
  let latest = null;
  let timer = null;
  let queue = Promise.resolve();
  let playingDevice = null;
  let finishScheduled = false;
  let gameMessage = '';
  let gameError = false;

  function paintGameStatus() {
    const panel = document.querySelector('.phone-game');
    if (!panel) return;
    let status = panel.querySelector('#hm-game-status');
    if (!status) {
      status = document.createElement('p');
      status.id = 'hm-game-status';
      status.setAttribute('role', 'status');
      status.style.cssText = 'font-size:13px;line-height:1.4;margin:12px 0;overflow-wrap:anywhere;';
      const target = panel.querySelector('.phone-turn-status');
      if (target) target.after(status); else panel.appendChild(status);
    }
    status.textContent = gameMessage;
    status.style.color = gameError ? '#fca5a5' : '#86efac';
  }
  function report(message, error = false) {
    gameMessage = message; gameError = error; paintGameStatus();
  }
  function enqueue(action) {
    queue = queue.then(action).catch(error => report('♫ ' + (error.message || String(error)), true));
  }
  function syncGame(lobby, player) {
    if (!lobby || !player || !lobby.players?.some(p => p.id === player.id && p.isHost)) return;
    if (lobby.game_state?.music_playback === 'window') return;
    if (!armedCode || String(lobby.code) !== armedCode || testMode === 'off' || mode() !== 'app') return;
    const card = lobby.current_card;
    const song = card?.song;
    const key = JSON.stringify([lobby.id || lobby.code, lobby.round_number || 1,
      lobby.current_player_index || 0, song?.id ?? song?.spotifyId ?? null]);
    latest = { key, status: lobby.status, revealed: Boolean(card?.revealed) };
    if (gameMessage) paintGameStatus();

    if (lobby.status === 'finished') {
      if (timer !== null) { clearTimeout(timer); timer = null; }
      if (finishScheduled) return;
      finishScheduled = true;
      const finishedCode = armedCode;
      setTimeout(() => enqueue(async () => {
        if (armedCode !== finishedCode || latest?.status !== 'finished') return;
        if (testMode === 'spotify' && playingDevice) {
          await request('/pause?device_id=' + encodeURIComponent(playingDevice), 'PUT');
          playingDevice = null;
        }
        report(testMode === 'simulation' ? '♫ Simulation: Spielende.' : '♫ Musiktest beendet.');
      }), card?.revealed ? 4250 : 0);
      return;
    }
    if (lobby.status !== 'started' || !song) return;
    if (card.revealed) {
      if (timer !== null) { clearTimeout(timer); timer = null; }
      return; // Musik während der Auflösung weiterlaufen lassen.
    }
    if (key === lastTurnKey) return; // Lückenauswahl und doppelte Realtime-Ereignisse ignorieren.
    const first = lastTurnKey === null;
    lastTurnKey = key;
    if (timer !== null) clearTimeout(timer);
    report('♫ Neuer Song wird vorbereitet …');
    const expectedCode = armedCode;
    const spotifyId = song.spotifyId;
    timer = setTimeout(() => {
      timer = null;
      enqueue(async () => {
        if (armedCode !== expectedCode || latest?.key !== key || latest?.status !== 'started' || latest.revealed) return;
        const uri = trackUri(String(spotifyId || '')); // Keine Suche und kein Fallback auf die Spotify-Such-API.
        if (testMode === 'simulation') { report('♫ Simulation: neuer Song erkannt. Keine Spotify-Abfrage.'); return; }
        if (testMode !== 'spotify') return;
        const device = selectedDevice();
        if (!device?.id) throw new Error('Kein Wiedergabegerät ausgewählt.');
        await request('/play?device_id=' + encodeURIComponent(device.id), 'PUT', { uris: [uri] });
        playingDevice = device.id;
        if (latest?.key === key && latest.status === 'started') report('♫ Wiedergabebefehl angenommen.');
      });
    }, first ? 1500 : 750);
  }
  // Separates Spotify-Fenster ausschließlich auf der Spielzentrale.
  // Kein SDK, kein Zugriff auf den Spotify-Seiteninhalt und keine Web-API.
  let webWindow = null;
  let webCode = '';
  let webTurnKey = null;
  let webTimer = null;
  let webLatest = null;
  let webFinished = false;

  function webAvailable() {
    try { return Boolean(webWindow && !webWindow.closed); }
    catch (_) { return false; }
  }
  function webNotice(message) {
    let notice = document.getElementById('hm-window-notice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'hm-window-notice';
      notice.setAttribute('role', 'status');
      notice.style.cssText = 'position:fixed;top:80px;right:20px;max-width:min(420px,90vw);z-index:10000;padding:12px;border:1px solid #f59e0b;border-radius:10px;background:#141d2a;color:#fde68a;font:14px Arial,sans-serif;cursor:pointer;';
      notice.title = 'Hinweis schließen';
      notice.onclick = () => notice.remove();
      document.body.appendChild(notice);
    }
    notice.textContent = message;
  }
  function resetWebTurn() {
    clearTimeout(webTimer);
    webTimer = null; webTurnKey = null; webLatest = null; webFinished = false;
  }
  function mountWindowLobby(container, lobbyCode) {
    if (!container) return;
    ensureStyles();
    const code = String(lobbyCode || '');
    if (webCode !== code) {
      resetWebTurn();
      if (webAvailable()) { try { webWindow.close(); } catch (_) {} }
      webWindow = null; webCode = code;
    }
    container.innerHTML = `
      <section class="hm-panel" aria-label="Spotify Web Player">
        <h2>♫ Spotify Web Player am PC</h2>
        <p class="hm-note">Optional: Wähle auf dem Handy des Spielleiters „Spotify Web Player am PC (Fenster)“. Öffne hier einmal das Spotify-Fenster, melde dich dort an und kehre anschließend zum Spielbrett zurück. Bei Bedarf vorher kurz einen Song starten. Fenster offen lassen.</p>
        <button type="button" class="hm-link" data-web-open>Spotify-Fenster öffnen</button>
        <button type="button" class="hm-link" data-web-close>Spotify-Fenster schließen</button>
        <p class="hm-feedback" data-web-status role="status">Noch kein Spotify-Fenster geöffnet.</p>
        <p class="hm-note">Keine eigenen Spotify-Web-API-Aufrufe. Ob Spotify tatsächlich abspielt, kann das Spiel nicht auslesen. Autoplay und Vollbild hängen vom Browser ab.</p>
      </section>`;
    const status = container.querySelector('[data-web-status]');
    if (webAvailable()) status.textContent = 'Spotify-Fenster ist geöffnet. Bitte offen lassen.';
    container.querySelector('[data-web-open]').onclick = () => {
      if (webCode !== code) return;
      try {
        if (webAvailable()) { webWindow.focus(); status.textContent = 'Spotify-Fenster bereits geöffnet.'; return; }
        webWindow = window.open('https://open.spotify.com/', 'hitsterSpotifyWindow', 'popup,width=980,height=720');
        if (!webAvailable()) throw new Error('Fenster blockiert oder Verbindung getrennt. Bitte Pop-ups erlauben.');
        status.textContent = 'Fenster geöffnet. Bitte nach der Anmeldung zum Spielbrett zurückkehren.';
      } catch (error) { status.textContent = error.message || String(error); }
    };
    container.querySelector('[data-web-close]').onclick = () => {
      if (webCode !== code) return;
      if (webAvailable()) { try { webWindow.close(); } catch (_) {} }
      webWindow = null;
      status.textContent = 'Fenster geschlossen.';
    };
  }
  function syncWindowGame(lobby) {
    if (!lobby || lobby.game_state?.music_playback !== 'window') return;
    const code = String(lobby.code || '');
    if (webCode !== code) {
      resetWebTurn();
      if (webAvailable()) { try { webWindow.close(); } catch (_) {} }
      webCode = code; webWindow = null;
    }
    if (lobby.status === 'finished') {
      clearTimeout(webTimer); webTimer = null;
      if (webFinished) return;
      webFinished = true;
      const close = () => {
        if (webCode !== code || !webFinished) return;
        if (webAvailable()) { try { webWindow.close(); } catch (_) {} }
        webWindow = null;
        webNotice('Spiel beendet. Falls Spotify noch Musik abspielt, bitte im Spotify-Fenster pausieren.');
      };
      webTimer = setTimeout(close, lobby.current_card?.revealed ? 4250 : 0);
      return;
    }
    const card = lobby.current_card;
    if (lobby.status !== 'started' || !card?.song) return;
    const key = JSON.stringify([lobby.id || code, lobby.round_number || 1, lobby.current_player_index || 0, card.song.id ?? card.song.spotifyId ?? null]);
    webLatest = { key, revealed: Boolean(card.revealed) };
    if (card.revealed) { clearTimeout(webTimer); webTimer = null; return; }
    if (key === webTurnKey) return;
    const first = webTurnKey === null;
    webTurnKey = key;
    clearTimeout(webTimer);
    webTimer = setTimeout(() => {
      webTimer = null;
      if (webCode !== code || webLatest?.key !== key || webLatest.revealed || webFinished) return;
      try {
        if (!webAvailable()) throw new Error('Spotify-Fenster nicht erreichbar. Bitte das Fenster in der PC-Lobby vor dem Spielstart öffnen.');
        const uri = trackUri(String(card.song.spotifyId || ''));
        webWindow.location.href = 'https://open.spotify.com/track/' + uri.slice(14);
        document.getElementById('hm-window-notice')?.remove();
      } catch (error) { webNotice(error.message || String(error)); }
    }, first ? 1500 : 750);
  }
  window.HitsterMusicSettings = { mount, syncGame, getPlaybackMode: mode, mountWindowLobby, syncWindowGame };
})();
