/* Hitster Digital – lokale Musikeinstellungen (noch keine Spielzug-Wiedergabe) */
(() => {
  'use strict';
  const MODE_KEY = 'hitster_music_mode';
  const DEVICE_KEY = 'hitster_music_device';

  function read(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); } catch (_) {}
  }
  function selectedDevice() {
    try { return JSON.parse(read(DEVICE_KEY) || 'null'); }
    catch (_) { return null; }
  }
  function hasValidLogin() {
    const expires = Number(read('spotify_token_expires_at'));
    return Boolean(read('spotify_access_token') && expires > Date.now());
  }
  function mount(container) {
    if (!container) return;
    if (!document.getElementById('hitster-music-style')) {
      const style = document.createElement('style');
      style.id = 'hitster-music-style';
      style.textContent = `
        .hm-panel { margin: 20px 0; padding: 18px; border: 1px solid #405448; border-radius: 16px; background: #141d2a; text-align: left; color: #f7f7fb; }
        .hm-panel h2 { font-size: 19px; margin: 0 0 12px; }
        .hm-panel .hm-status { font-weight: 700; font-size: 14px; color: #cbd5e1; margin: 0 0 12px; }
        .hm-panel .hm-status.connected { color: #86efac; }
        .hm-panel .hm-label { font-size: 13px; font-weight: 700; color: #cbd5e1; margin: 18px 0 8px; }
        .hm-panel .hm-choice { display: flex; gap: 10px; align-items: flex-start; padding: 12px; border-radius: 10px; border: 1px solid #475569; margin: 8px 0; cursor: pointer; }
        .hm-panel .hm-choice:has(input:checked) { border-color: #4ade80; background: #16352c; }
        .hm-panel .hm-choice input { width: auto; margin: 3px 0 0; accent-color: #4ade80; flex-shrink: 0; }
        .hm-panel .hm-choice small { display: block; color: #aeb5c6; margin-top: 5px; line-height: 1.4; }
        .hm-panel .hm-device { padding: 11px; border-radius: 9px; background: #0e1624; border: 1px solid #475569; font-size: 14px; overflow-wrap: anywhere; }
        .hm-panel .hm-link { display: block; padding: 11px; border: 1px solid #4ade80; border-radius: 9px; text-decoration: none; text-align: center; color: #b8f36b; font-weight: 700; margin-top: 10px; }
        .hm-panel .hm-note { color: #aeb5c6; font-size: 12px; line-height: 1.5; margin: 12px 0 0; }
      `;
      document.head.appendChild(style);
    }
    container.innerHTML = `
      <section class="hm-panel" aria-label="Musikeinstellungen">
        <h2>♫ Musikeinstellungen</h2>
        <p class="hm-status" data-hm="status" role="status"></p>
        <a class="hm-link" href="spotify.html" target="_blank" rel="noopener" data-hm="login">Mit Spotify verbinden</a>
        <p class="hm-label">Wiedergabeart</p>
        <label class="hm-choice"><input type="radio" name="hitster-music-mode" value="app"><span><strong>Spotify-App</strong><small>Handy des Spielleiters / Bluetooth-Box</small></span></label>
        <label class="hm-choice"><input type="radio" name="hitster-music-mode" value="browser"><span><strong>Browser</strong><small>Wiedergabe auf dem Gerät mit geöffnetem Browserplayer</small></span></label>
        <p class="hm-label">Wiedergabegerät</p>
        <div class="hm-device" data-hm="device"></div>
        <a class="hm-link" data-hm="test" href="player-app.html" target="_blank" rel="noopener"></a>
        <p class="hm-note">Der Test öffnet einen separaten Tab. Kehre danach zur Lobby zurück. Die Einstellungen sind lokal gespeichert; die automatische Wiedergabe im Spiel ist noch nicht angebunden.</p>
      </section>`;
    const el = key => container.querySelector(`[data-hm="${key}"]`);
    const radios = [...container.querySelectorAll('input[name="hitster-music-mode"]')];
    function update() {
      if (!container.isConnected) return;
      const connected = hasValidLogin();
      const mode = read(MODE_KEY) === 'browser' ? 'browser' : 'app';
      const device = selectedDevice();
      el('status').textContent = connected ? '✓ Spotify-Anmeldung vorhanden' : 'Spotify-Anmeldung fehlt oder ist abgelaufen';
      el('status').classList.toggle('connected', connected);
      el('login').textContent = connected ? 'Spotify erneut verbinden' : 'Mit Spotify verbinden';
      radios.forEach(radio => { radio.checked = radio.value === mode; });
      el('device').textContent = mode === 'browser' ? 'Browser des geöffneten Testplayers' : (device && device.name ? 'Zuletzt ausgewählt: ' + device.name : 'Noch kein Gerät ausgewählt');
      el('test').href = mode === 'browser' ? 'player.html' : 'player-app.html';
      el('test').textContent = mode === 'browser' ? 'Browser-Wiedergabe testen' : 'Gerät auswählen / Musik testen';
    }
    radios.forEach(radio => radio.addEventListener('change', () => {
      if (radio.checked) { write(MODE_KEY, radio.value); update(); }
    }));
    // Alte Listener entfernen, wenn die Lobby erneut aufgebaut wird.
    if (mount.cleanup) mount.cleanup();
    function refresh() { if (container.isConnected) update(); else if (mount.cleanup === cleanup) cleanup(); }
    function cleanup() {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
      document.removeEventListener('visibilitychange', refresh);
      if (mount.cleanup === cleanup) mount.cleanup = null;
    }
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    document.addEventListener('visibilitychange', refresh);
    mount.cleanup = cleanup;
    update();
  }
  window.HitsterMusicSettings = { mount };
})();
