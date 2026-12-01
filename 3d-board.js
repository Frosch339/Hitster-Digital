<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hitster Stage (Weg B)</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      min-height: 100vh;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      color: #f5efe6;
      background:
        radial-gradient(circle at 50% 18%, rgba(255, 178, 92, 0.14), transparent 45%),
        radial-gradient(circle at 80% 75%, rgba(236, 72, 153, 0.08), transparent 40%),
        linear-gradient(180deg, #11141d 0%, #0b0d13 100%);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 28px 36px;
      overflow: hidden;
    }

    /* Oben: Spielerleiste */
    .player-bar {
      display: flex;
      justify-content: center;
      gap: 18px;
      flex-wrap: wrap;
    }

    .player-pill {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 20px;
      border-radius: 16px;
      background: rgba(24, 28, 40, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.08);
      opacity: 0.55;
      transition: transform 0.25s ease, opacity 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
    }

    .player-pill.active {
      opacity: 1;
      transform: translateY(-2px) scale(1.03);
      border-color: #fbbf24;
      box-shadow: 0 0 28px rgba(251, 191, 36, 0.22);
    }

    .player-name { font-weight: 700; font-size: 1.05rem; }
    .player-meta { font-size: 0.85rem; color: #cbd5e1; }
    .chips { display: flex; gap: 6px; margin-left: 6px; }
    .chip {
      width: 14px; height: 14px; border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #fde047, #d97706);
      box-shadow: 0 0 8px rgba(251, 191, 36, 0.5);
    }

    /* Mitte: Timeline */
    .timeline-stage {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 14px;
      padding: 20px 0;
    }

    .slot-btn {
      width: 58px;
      height: 156px;
      border-radius: 14px;
      border: 2px dashed rgba(251, 191, 36, 0.35);
      background: rgba(255, 255, 255, 0.02);
      color: #fde68a;
      font-size: 1.8rem;
      font-weight: 300;
      cursor: pointer;
      transition: all 0.22s ease;
    }

    .slot-btn.selected {
      width: 74px;
      height: 176px;
      border-style: solid;
      border-color: #fbbf24;
      background: rgba(251, 191, 36, 0.16);
      box-shadow: 0 0 24px rgba(251, 191, 36, 0.28);
      font-size: 2.2rem;
    }

    .card {
      width: 156px;
      height: 176px;
      border-radius: 16px;
      background: #f5efe6;
      color: #18181b;
      padding: 14px 12px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      text-align: center;
      box-shadow: 0 18px 36px rgba(0, 0, 0, 0.55);
      border-top: 6px solid var(--accent, #f59e0b);
      transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .card.shifted { transform: translateX(8px); }
    .card-artist { font-size: 0.82rem; font-weight: 700; color: #3f3f46; line-height: 1.2; }
    .card-year { font-size: 2.5rem; font-weight: 900; letter-spacing: -1px; color: var(--accent, #d97706); }
    .card-title { font-size: 0.78rem; font-style: italic; color: #52525b; line-height: 1.2; }

    /* Unten: Audio-Bühne */
    .audio-stage {
      display: flex;
      align-items: center;
      justify-content: space-between;
      max-width: 860px;
      width: 100%;
      margin: 0 auto;
      padding: 16px 24px;
      border-radius: 20px;
      background: rgba(20, 24, 36, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .deck-badge {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .deck-mini {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      background: conic-gradient(from 45deg, #f59e0b, #ec4899, #38bdf8, #f59e0b);
      display: grid;
      place-items: center;
      font-weight: 900;
      color: #111318;
      font-size: 0.85rem;
    }

    .now-playing {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .bars {
      display: flex;
      align-items: flex-end;
      gap: 4px;
      height: 28px;
    }

    .bars span {
      width: 5px;
      height: 10px;
      border-radius: 99px;
      background: #fbbf24;
      animation: pulseBar 1s infinite ease-in-out;
    }

    .bars span:nth-child(2) { animation-delay: 0.15s; }
    .bars span:nth-child(3) { animation-delay: 0.3s; }
    .bars span:nth-child(4) { animation-delay: 0.45s; }
    .bars span:nth-child(5) { animation-delay: 0.6s; }

    @keyframes pulseBar {
      0%, 100% { height: 8px; opacity: 0.5; }
      50% { height: 28px; opacity: 1; }
    }

    .hint { font-size: 0.85rem; color: #94a3b8; }
  </style>
</head>
<body>
  <header class="player-bar" id="playerBar"></header>

  <main class="timeline-stage" id="timelineStage"></main>

  <footer class="audio-stage">
    <div class="deck-badge">
      <div class="deck-mini">♪</div>
      <div>
        <div style="font-weight: 700;">Stapel bereit</div>
        <div class="hint" id="deckCount">34 Karten übrig</div>
      </div>
    </div>

    <div class="now-playing">
      <div class="bars" aria-hidden="true">
        <span></span><span></span><span></span><span></span><span></span>
      </div>
      <div>
        <div style="font-weight: 700;">Song läuft — Slot per Handy wählen</div>
        <div class="hint">Keine Spoiler auf dem Spielbrett</div>
      </div>
    </div>

    <div class="hint">TV / Tablet Stage</div>
  </footer>

  <script>
    const players = [
      { name: "Stefan", cards: 4, chips: 2, active: true },
      { name: "Anna", cards: 5, chips: 2, active: false },
      { name: "Lukas", cards: 3, chips: 1, active: false }
    ];

    const timeline = [
      { year: 1965, artist: "Simon & Garfunkel", title: "The Sound of Silence", accent: "#c2410c" },
      { year: 1985, artist: "a-ha", title: "Take On Me", accent: "#db2777" },
      { year: 2005, artist: "Nickelback", title: "Photograph", accent: "#2563eb" }
    ];

    let selectedSlot = 1;

    function render() {
      const playerBar = document.getElementById("playerBar");
      playerBar.innerHTML = players.map(p => `
        <div class="player-pill ${p.active ? "active" : ""}">
          <div>
            <div class="player-name">${p.name}</div>
            <div class="player-meta">${p.cards} Karten in Timeline</div>
          </div>
          <div class="chips">${Array.from({ length: p.chips }).map(() => `<span class="chip"></span>`).join("")}</div>
        </div>
      `).join("");

      const stage = document.getElementById("timelineStage");
      const parts = [];
      for (let i = 0; i <= timeline.length; i++) {
        parts.push(`<button class="slot-btn ${i === selectedSlot ? "selected" : ""}" onclick="selectSlot(${i})">+</button>`);
        if (i < timeline.length) {
          const c = timeline[i];
          const shifted = i >= selectedSlot ? "shifted" : "";
          parts.push(`
            <article class="card ${shifted}" style="--accent:${c.accent}">
              <div class="card-artist">${c.artist}</div>
              <div class="card-year">${c.year}</div>
              <div class="card-title">${c.title}</div>
            </article>
          `);
        }
      }
      stage.innerHTML = parts.join("");
    }

    window.selectSlot = function(idx) {
      selectedSlot = idx;
      render();
    };

    render();
  </script>
</body>
</html>
