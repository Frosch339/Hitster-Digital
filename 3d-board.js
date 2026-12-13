// Neues 2D/Neon-Zeitstrahl-Spielfeld (kompatibel zu allen bisherigen Board-Aufrufen)
let currentAnimFrameId = null;
let currentResizeHandler = null;

window.init3DBoard = function (container) {
  if (!container) return;

  if (container._boardInstance && container._boardInstance.isConnected()) {
    container._boardInstance.resize();
    return;
  }

  if (currentAnimFrameId !== null) {
    cancelAnimationFrame(currentAnimFrameId);
    currentAnimFrameId = null;
  }
  if (currentResizeHandler) {
    window.removeEventListener("resize", currentResizeHandler);
    currentResizeHandler = null;
  }

  container.innerHTML = "";

  // Styles einmalig einfügen
  if (!document.getElementById("neon-timeline-board-styles")) {
    const style = document.createElement("style");
    style.id = "neon-timeline-board-styles";
    style.textContent = `
      .ntb-root {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 18px 24px 22px;
        box-sizing: border-box;
        font-family: 'Segoe UI', Roboto, Arial, sans-serif;
        color: #f8fafc;
        background:
          radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.16) 0%, rgba(6, 11, 24, 0.92) 58%, #040812 100%);
        user-select: none;
      }
      .ntb-bg-wave {
        position: absolute;
        inset: 0;
        pointer-events: none;
        background:
          radial-gradient(ellipse 75% 28% at 20% 52%, rgba(52, 211, 153, 0.13), transparent 70%),
          radial-gradient(ellipse 75% 28% at 80% 48%, rgba(34, 211, 238, 0.12), transparent 70%);
        z-index: 0;
      }
      .ntb-top-bar {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        width: 100%;
      }
      .ntb-badge-box {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 18px;
        border-radius: 16px;
        background: rgba(15, 23, 42, 0.78);
        border: 1px solid rgba(148, 163, 184, 0.25);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
        flex-shrink: 0;
      }
      .ntb-badge-icon {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        background: rgba(74, 222, 128, 0.16);
        color: #4ade80;
      }
      .ntb-badge-label {
        font-size: 12px;
        color: #94a3b8;
        line-height: 1.1;
      }
      .ntb-badge-value {
        font-size: 20px;
        font-weight: 800;
        color: #ffffff;
        line-height: 1.2;
      }
      .ntb-players-strip {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        flex: 1;
        flex-wrap: wrap;
      }
      .ntb-player-pill {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 14px;
        border-radius: 16px;
        background: rgba(15, 23, 42, 0.72);
        border: 1.5px solid rgba(148, 163, 184, 0.22);
        transition: all 0.28s ease;
        min-width: 155px;
      }
      .ntb-player-pill.active {
        background: rgba(20, 48, 38, 0.88);
        border-color: #4ade80;
        box-shadow: 0 0 22px rgba(74, 222, 128, 0.42);
        transform: translateY(-2px);
      }
      .ntb-avatar {
        width: 38px;
        height: 38px;
        border-radius: 11px;
        background: linear-gradient(135deg, #1e293b, #334155);
        border: 1.5px solid rgba(255, 255, 255, 0.2);
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 800;
        font-size: 15px;
        color: #e2e8f0;
        overflow: hidden;
        flex-shrink: 0;
      }
      .ntb-avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .ntb-player-info {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .ntb-player-head {
        display: flex;
        align-items: baseline;
        gap: 8px;
      }
      .ntb-player-name {
        font-size: 14px;
        font-weight: 700;
        color: #ffffff;
      }
      .ntb-player-pts {
        font-size: 12px;
        color: #94a3b8;
        font-weight: 600;
      }
      .ntb-mini-slots {
        display: flex;
        gap: 4px;
      }
      .ntb-mini-slot {
        width: 12px;
        height: 14px;
        border-radius: 3px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(15, 23, 42, 0.5);
      }
      .ntb-mini-slot.filled {
        background: linear-gradient(135deg, #4ade80, #22d3ee);
        border-color: #86efac;
      }

      /* Mitte: Equalizer links + verdeckte Karte + Equalizer rechts */
      .ntb-center-stage {
        position: relative;
        z-index: 2;
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 28px;
        min-height: 0;
        padding: 8px 0;
      }
      .ntb-eq-side {
        display: flex;
        align-items: center;
        gap: 6px;
        height: 170px;
      }
      .ntb-eq-bar {
        width: 6px;
        height: 18px;
        border-radius: 999px;
        background: linear-gradient(180deg, #86efac 0%, #4ade80 55%, #10b981 100%);
        box-shadow: 0 0 10px rgba(74, 222, 128, 0.55);
        transition: height 0.07s linear;
      }
      .ntb-center-card-wrap {
        perspective: 1100px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      @keyframes ntbCenterPulse {
        0%, 100% {
          box-shadow: 0 0 28px rgba(74, 222, 128, 0.42), 0 16px 36px rgba(0, 0, 0, 0.65);
        }
        50% {
          box-shadow: 0 0 46px rgba(74, 222, 128, 0.72), 0 18px 40px rgba(0, 0, 0, 0.72);
        }
      }
      .ntb-center-card {
        width: clamp(190px, 21vh, 240px);
        height: clamp(190px, 21vh, 240px);
        border-radius: 22px;
        position: relative;
        transform-style: preserve-3d;
        transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease;
        animation: ntbCenterPulse 2.2s ease-in-out infinite;
        border: 3px solid #4ade80;
        background: radial-gradient(circle at 30% 25%, #1e293b 0%, #0f172a 65%, #060b18 100%);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .ntb-center-card.hidden-state {
        opacity: 0;
        transform: scale(0.76) translateY(14px);
        pointer-events: none;
        animation: none;
      }
      .ntb-center-card.flipping {
        transform: rotateY(90deg) scale(1.04);
        }
      .ntb-card-back-vinyl {
        width: 64%;
        height: 64%;
        border-radius: 50%;
        border: 3px solid rgba(74, 222, 128, 0.55);
        background:
          repeating-radial-gradient(circle, rgba(255,255,255,0.05) 0 2px, transparent 2px 7px),
          radial-gradient(circle, #4ade80 0 16%, #0f172a 18% 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: inset 0 0 18px rgba(0,0,0,0.7);
      }
      .ntb-card-back-q {
        font-size: 32px;
        font-weight: 900;
        color: #052e16;
      }
      .ntb-center-revealed {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 12px;
        box-sizing: border-box;
        text-align: center;
        background: linear-gradient(180deg, #162238 0%, #090f1d 100%);
      }
      .ntb-center-revealed img {
        width: 96px;
        height: 96px;
        border-radius: 12px;
        object-fit: cover;
        border: 1.5px solid rgba(255,255,255,0.25);
      }
      .ntb-rev-year {
        font-size: 26px;
        font-weight: 900;
        color: #4ade80;
        line-height: 1;
      }
      .ntb-rev-title {
        font-size: 14px;
        font-weight: 800;
        color: #ffffff;
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ntb-rev-artist {
        font-size: 12px;
        color: #cbd5e1;
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* Unten: Zeitstrahl über die volle Breite */
     .ntb-timeline-dock {
        position: relative;
        z-index: 2;
        width: 100%;
        flex-shrink: 0;
        overflow: hidden;
        padding: 14px 18px;
        border-radius: 24px;
        background: rgba(10, 18, 32, 0.86);
        border: 2px solid #4ade80;
        box-shadow: 0 0 32px rgba(74, 222, 128, 0.32), inset 0 0 24px rgba(74, 222, 128, 0.08);
        box-sizing: border-box;
      }
     .ntb-timeline-row {
        display: flex;
        align-items: stretch;
        justify-content: center;
        gap: 10px;
        width: 100%;
        height: 360px;
        min-height: 360px;
        max-height: 360px;
        flex-shrink: 0;
        overflow-x: auto;
        padding: 4px 2px;
      }

      .ntb-tcard {
        flex: 1 1 0;
        max-width: 175px;
        min-width: 112px;
        min-height: 195px;
        border-radius: 16px;
        background: linear-gradient(180deg, #1b2842 0%, #0d1526 100%);
        border: 1.5px solid rgba(255, 255, 255, 0.24);
        padding: 9px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        gap: 6px;
        text-align: center;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
        transition: transform 0.28s ease, border-color 0.28s ease, box-shadow 0.28s ease;
      }

      .ntb-tcard.inserted {
        border: 2.5px solid #86efac;
        box-shadow: 0 0 26px rgba(74, 222, 128, 0.72);
        transform: none;
      }

      .ntb-tcard-year {
        font-size: clamp(25px, 2.2vw, 32px);
        font-weight: 900;
        color: #b8f36b;
        line-height: 1.1;
        margin-bottom: 2px;
        text-shadow:
          0 0 5px rgba(184, 243, 107, 0.65),
          0 0 12px rgba(184, 243, 107, 0.4),
          0 0 22px rgba(184, 243, 107, 0.2);
      }

     .ntb-tcard-cover {
        width: 100%;
        aspect-ratio: 1 / 1;
        flex-shrink: 0;
        border-radius: 11px;
        background: linear-gradient(135deg, #1e293b, #0f172a);
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.16);
      }

      .ntb-tcard-cover img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

     .ntb-tcard-title {
        font-size: 16px;
        font-weight: 800;
        color: #ffffff;
        width: 100%;
        min-height: 40px;
        display: flex;
        align-items: center;
        justify-content: center;
        line-height: 1.25;
        white-space: normal;
        overflow-wrap: anywhere;
        margin-top: 4px;
      }

     .ntb-tcard-artist {
        font-size: 14px;
        font-weight: 600;
        color: #cbd5e1;
        width: 100%;
        min-height: 37px;
        display: flex;
        align-items: center;
        justify-content: center;
        line-height: 1.3;
        white-space: normal;
        overflow-wrap: anywhere;
        margin-bottom: 4px;
      }

      /* Holografische Vorschau der ausgewählten Position */
      .ntb-tcard.mystery {
        position: relative;
        overflow: hidden;
        justify-content: center;
        gap: 12px;
        border: 1.5px solid #86efac;
        color: #86efac;
        background:
          repeating-linear-gradient(0deg, rgba(74, 222, 128, 0.08) 0 1px, transparent 1px 5px),
          linear-gradient(145deg, rgba(74, 222, 128, 0.15), rgba(74, 222, 128, 0.025));
        box-shadow: inset 0 0 25px rgba(74, 222, 128, 0.2), 0 0 16px rgba(74, 222, 128, 0.25);
      }

      .ntb-preview-icon {
        font-size: clamp(32px, 4vw, 58px);
        line-height: 1;
        font-weight: 900;
        text-shadow: 0 0 18px rgba(74, 222, 128, 0.8);
      }

      .ntb-preview-label {
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 1.2px;
      }

      .ntb-tcard.mystery::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        top: 0;
        height: 2px;
        background: #86efac;
        box-shadow: 0 0 14px #4ade80;
        pointer-events: none;
        animation: ntbPreviewScan 2.4s linear infinite;
      }

      @keyframes ntbPreviewScan {
        from { top: 0; }
        to { top: 100%; }
      }

      /* Auflösung: die Karte wächst tatsächlich im Flex-Layout.
         Dadurch weichen die Equalizer synchron nach außen. */
      .ntb-center-card-wrap, .ntb-eq-side { flex-shrink: 0; }
      .ntb-center-card { z-index: 6; box-sizing: border-box; }
      .ntb-center-card.ntb-resolving {
        animation: none;
        transition: width 750ms cubic-bezier(.22,1,.36,1),
                    height 750ms cubic-bezier(.22,1,.36,1),
                    border-color 200ms ease, box-shadow 250ms ease;
        transform: none;
      }
      .ntb-center-card.ntb-correct {
        border-color: #4ade80;
        box-shadow: 0 0 18px #4ade80, 0 0 48px rgba(74,222,128,.72);
      }
      .ntb-center-card.ntb-wrong {
        border-color: #ef4444;
        box-shadow: 0 0 18px #ef4444, 0 0 48px rgba(239,68,68,.72);
      }
      .ntb-center-revealed {
        gap: 5px;
        justify-content: center;
        overflow: hidden;
      }
      .ntb-center-revealed img {
        width: auto;
        height: 48%;
        max-width: 90%;
        aspect-ratio: 1;
        flex-shrink: 1;
        min-height: 0;
      }
      .ntb-rev-year { font-size: clamp(24px, 3.2vh, 38px); color: #b8f36b; }
      .ntb-rev-title, .ntb-rev-artist {
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.2;
      }
      .ntb-rev-title { font-size: clamp(14px, 1.9vh, 20px); }
      .ntb-rev-artist { font-size: clamp(12px, 1.5vh, 16px); }
      .ntb-teleport-particle {
        position: absolute;
        z-index: 8;
        pointer-events: none;
        border-radius: 50%;
        width: 4px;
        height: 4px;
        background: #d9ffbd;
        box-shadow: 0 0 8px #4ade80;
      }
      .ntb-tcard.mystery.ntb-preview-wrong {
        border-color: #ef4444;
        color: #fca5a5;
        background: rgba(239,68,68,.12);
        box-shadow: inset 0 0 24px rgba(239,68,68,.3);
      }
      .ntb-tcard.mystery.ntb-preview-wrong::after {
        background: #fca5a5;
        box-shadow: 0 0 14px #ef4444;
      }
/* Nur Gestaltung, keine Eingriffe in Karten oder bestehende Animationen. */
.ntb-root{isolation:isolate;background:radial-gradient(ellipse at 50% 40%,#1d6c523b,transparent 65%),#080d18}
.ntb-root .ntb-bg-wave{background:radial-gradient(ellipse at 50% 56%,#32d3991c,transparent 56%),radial-gradient(ellipse at 80% 34%,#22d3ee0e,transparent 50%);overflow:hidden}
.ntb-design-atmosphere{position:absolute;inset:0;pointer-events:none;z-index:0;overflow:hidden}
.ntb-design-orb{position:absolute;inset:6% 12% 27%;background:radial-gradient(ellipse,#34d39929,transparent 68%);filter:blur(35px);animation:designBreathe 8s ease-in-out infinite alternate}
.ntb-design-grid{position:absolute;left:-30%;right:-30%;height:100%;top:43%;transform:perspective(450px) rotateX(58deg);transform-origin:top;background-image:linear-gradient(to right,#89f7cd13 1px,transparent 1px),linear-gradient(to bottom,#89f7cd13 1px,transparent 1px);background-size:70px 70px;mask-image:linear-gradient(transparent,#000 20%,#000 55%,transparent 90%)}
.ntb-design-ray{position:absolute;width:27%;height:84%;top:-22%;background:linear-gradient(to bottom,#5af9ae2a,transparent 87%);clip-path:polygon(47% 0,53% 0,100% 100%,0 100%);transform-origin:50% 0;opacity:.65;animation:designSweep 12s ease-in-out infinite alternate}.ntb-design-ray.left{left:10%;transform:rotate(-30deg)}.ntb-design-ray.right{right:10%;transform:rotate(30deg);animation-direction:alternate-reverse;background:linear-gradient(to bottom,#42d8f52a,transparent 87%)}
.ntb-design-shards{position:absolute;inset:0;width:100%;height:100%}.ntb-design-shards polygon{stroke:#65fba9;stroke-opacity:.19;stroke-width:1;fill:#3cdc9910;animation:designBreathe 9s infinite alternate}.ntb-design-shards polygon:nth-child(2n){animation-delay:-4s;stroke:#42d8f5;fill:#42d8f50b}
@keyframes designBreathe{from{opacity:.45}to{opacity:1}}@keyframes designSweep{from{rotate:-7deg}to{rotate:7deg}}
/* Kopf: bestehende Spielerleiste und Kartenfortschritte bleiben. */
.ntb-root .ntb-badge-box{background:rgba(12,21,34,.78);border:1px solid #c8f8e326;box-shadow:0 6px 24px #0004;border-radius:13px}
.ntb-root .ntb-badge-label{font-size:10px;letter-spacing:.15em;text-transform:uppercase;font-weight:700;color:#9eb0c4}
.ntb-root .ntb-badge-value{font-size:24px;font-weight:900}.ntb-root .ntb-badge-box:last-child{text-align:right}.ntb-root .ntb-badge-box:last-child .ntb-badge-icon{order:2}
.ntb-root .ntb-top-bar{padding-bottom:10px;border-bottom:1px solid #d8f6ff14}
/* Equalizer: andere Optik, originale Höhenberechnung und Bewegung bleiben. */
.ntb-root .ntb-eq-side{gap:clamp(3px,.5vw,7px);mask-image:linear-gradient(90deg,transparent,#000 13% 87%,transparent)}
.ntb-root .ntb-eq-bar{width:clamp(4px,.45vw,7px);background:linear-gradient(180deg,#38d6e9 0%,#65fba9 52%,#39d999 100%);box-shadow:0 0 11px #4ade8060}
.ntb-root .ntb-center-stage::before,.ntb-root .ntb-center-stage::after{content:'';position:absolute;left:50%;top:53%;width:clamp(240px,32vw,470px);aspect-ratio:1;border:1px solid #65fba933;border-radius:50%;transform:translate(-50%,-50%) rotateX(65deg);box-shadow:0 0 28px #34d39916,inset 0 0 22px #34d39912;pointer-events:none;z-index:-1}
.ntb-root .ntb-center-stage::after{width:clamp(270px,39vw,550px);border-style:dashed;opacity:.5;box-shadow:none}
.ntb-root .ntb-timeline-dock{border:2px solid #52736d80;background:rgba(10,18,32,.84);box-shadow:0 10px 35px #0006,inset 0 1px 0 #d9ffed0d,inset 0 0 24px #4ade800b}
.ntb-root .ntb-timeline-dock::before{content:'';position:absolute;left:25%;right:25%;top:0;height:2px;background:linear-gradient(90deg,transparent,#65fba9 50%,transparent);box-shadow:0 0 16px #65fba9bb;pointer-events:none}
@media(prefers-reduced-motion:reduce){.ntb-design-orb,.ntb-design-ray,.ntb-design-shards polygon{animation:none}}


/* Freigegebene Kartenaufteilung: Jahreszahl, Interpret, Cover, Titel. */
.ntb-root {--ntb-card-width:180px;--ntb-cover-size:160px;--ntb-row-size:340px}
.ntb-root .ntb-timeline-row {justify-content:safe center;height:var(--ntb-row-size);min-height:var(--ntb-row-size);max-height:var(--ntb-row-size);gap:10px;align-items:stretch}
.ntb-root .ntb-tcard {flex:0 0 var(--ntb-card-width);width:var(--ntb-card-width);min-width:var(--ntb-card-width);max-width:var(--ntb-card-width);min-height:0;padding:8px;gap:4px;border-radius:14px}
.ntb-root .ntb-tcard:not(.mystery) {display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:34px 49px var(--ntb-cover-size) 53px;grid-template-areas:"year" "artist" "cover" "title";align-content:center;align-items:center;justify-items:center;overflow:hidden;background:linear-gradient(155deg,var(--ntb-card-tint,#163b57),#101827 54%,#0d1526);border-color:var(--ntb-card-accent,#43b4ba);}
.ntb-root .ntb-tcard:not(.mystery).inserted {border-color:#86efac}
.ntb-root .ntb-tcard-year {grid-area:year;font-size:30px;line-height:1.1;margin:0;color:var(--ntb-card-light,#b8f36b);text-shadow:0 0 12px var(--ntb-card-tint,#163b57)}
.ntb-root .ntb-tcard-cover {grid-area:cover;width:var(--ntb-cover-size);height:var(--ntb-cover-size);max-width:100%;aspect-ratio:1;margin:0;border:0;border-radius:8px;overflow:hidden;background-size:contain;background-position:center;background-repeat:no-repeat;}
.ntb-root .ntb-tcard-cover img {width:100%;height:100%;object-fit:contain;display:block}
.ntb-root .ntb-tcard-artist,.ntb-root .ntb-tcard-title {display:flex;align-items:center;justify-content:center;align-self:stretch;width:100%;min-height:0;margin:0;padding:0;white-space:normal;overflow-wrap:anywhere;line-height:1.18}
.ntb-root .ntb-tcard-artist {grid-area:artist;font-size:13px;font-weight:600}
.ntb-root .ntb-tcard-title {grid-area:title;font-size:14px;font-weight:800;border-top:0}
.ntb-root .ntb-tcard.mystery {gap:12px}
.ntb-root .ntb-center-revealed {background:linear-gradient(155deg,var(--ntb-card-tint,#163b57),#101827 65%)}
.ntb-root .ntb-rev-artist,.ntb-root .ntb-rev-title {white-space:normal;overflow-wrap:anywhere;text-overflow:clip;line-height:1.12}
.ntb-root .ntb-rev-cover {width:96px;height:96px;flex-shrink:0;border-radius:8px;background-size:contain;background-position:center;background-repeat:no-repeat;overflow:hidden;}
.ntb-root .ntb-rev-cover img {width:100%;height:100%;border:0;border-radius:0;object-fit:contain}
@media (min-height:950px) and (min-width:1250px){.ntb-root{--ntb-card-width:200px;--ntb-cover-size:180px;--ntb-row-size:360px}}
@media (max-height:740px){.ntb-root{padding:10px 16px 10px}.ntb-root .ntb-top-bar{gap:9px;padding-bottom:5px}.ntb-root .ntb-timeline-dock{padding:8px 10px}.ntb-root .ntb-center-card{width:clamp(135px,21vh,190px);height:clamp(135px,21vh,190px)}}


/* Einreihiger Zeitstrahl: automatisch gefuehrtes Sichtfenster, max. 10 Karten. */
.ntb-root {--ntb-gap:6px;--ntb-pad:6px;--ntb-inner-gap:4px;--ntb-year-h:30px;--ntb-artist-h:49px;--ntb-title-h:53px;--ntb-year-font:30px;--ntb-artist-font:13px;--ntb-title-font:14px}
.ntb-root .ntb-timeline-dock{padding:9px 10px 6px}
.ntb-root .ntb-timeline-row{overflow:hidden;overflow-anchor:none;scroll-behavior:auto;scrollbar-width:none;touch-action:pan-y;flex-wrap:nowrap;justify-content:center;gap:var(--ntb-gap);padding:0;box-sizing:border-box;margin:0 auto}
.ntb-root .ntb-timeline-row::-webkit-scrollbar{display:none}
.ntb-root .ntb-timeline-row[data-windowed="true"]{justify-content:flex-start}
.ntb-root .ntb-tcard{padding:var(--ntb-pad);gap:var(--ntb-inner-gap);border-radius:clamp(7px,1vw,14px)}
.ntb-root .ntb-tcard:not(.mystery){grid-template-rows:var(--ntb-year-h) var(--ntb-artist-h) var(--ntb-cover-size) var(--ntb-title-h)}
.ntb-root .ntb-tcard-year{font-size:var(--ntb-year-font)}
.ntb-root .ntb-tcard-artist{font-size:var(--ntb-artist-font)}
.ntb-root .ntb-tcard-title{font-size:var(--ntb-title-font)}
.ntb-root .ntb-tcard-artist span,.ntb-root .ntb-tcard-title span{display:block;width:100%;overflow-wrap:anywhere;white-space:normal}
.ntb-root .ntb-preview-icon{font-size:clamp(20px,3vw,45px)}
.ntb-root .ntb-preview-label{font-size:var(--ntb-artist-font);letter-spacing:0}
.ntb-window-info{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#a6b9c9;padding:5px 4px 0;min-height:18px;font-variant-numeric:tabular-nums}
.ntb-window-info[hidden]{display:none}
.ntb-root .ntb-badge-box.ntb-tiebreak{border-color:#e7c56e;background:linear-gradient(145deg,#45351d,#17202d);box-shadow:0 0 22px #e7c56e25}
.ntb-root .ntb-tiebreak .ntb-badge-label,.ntb-root .ntb-tiebreak .ntb-badge-value,.ntb-root .ntb-tiebreak .ntb-badge-icon{color:#ffe7a7}
@media(max-width:1150px){.ntb-root{padding-left:12px;padding-right:12px}.ntb-root .ntb-top-bar{gap:8px}.ntb-root .ntb-badge-box{padding:8px 10px;gap:7px}.ntb-root .ntb-badge-value{font-size:20px}.ntb-root .ntb-player-pill{min-width:0;padding:6px 9px;gap:6px}.ntb-root .ntb-avatar{width:28px;height:28px}.ntb-root .ntb-players-strip{gap:6px}.ntb-root .ntb-mini-slot{width:8px;height:10px}.ntb-root .ntb-mini-slots{gap:3px}}

       `;
    document.head.appendChild(style);
  }

  // Grundstruktur aufbauen
  const root = document.createElement("div");
  root.className = "ntb-root";
  root.innerHTML = `
    <div class="ntb-bg-wave"><div class="ntb-design-atmosphere"><div class="ntb-design-orb"></div><div class="ntb-design-grid"></div><div class="ntb-design-ray left"></div><div class="ntb-design-ray right"></div><svg class="ntb-design-shards" viewBox="0 0 1400 800" preserveAspectRatio="none"><polygon points="0,0 330,0 0,270"/><polygon points="0,270 330,0 200,380"/><polygon points="1400,0 1090,0 1400,260"/><polygon points="1400,260 1090,0 1170,410"/><polygon points="0,570 200,380 310,800 0,800"/><polygon points="1400,570 1170,410 1110,800 1400,800"/></svg></div></div>

    <div class="ntb-top-bar">
      <div class="ntb-badge-box">
        <div class="ntb-badge-icon">♫</div>
        <div>
          <div class="ntb-badge-label">Runde</div>
          <div class="ntb-badge-value" id="ntb-round-text">1</div>
        </div>
      </div>

      <div class="ntb-players-strip" id="ntb-players-strip"></div>

      <div class="ntb-badge-box">
        <div class="ntb-badge-icon">★</div>
        <div>
          <div class="ntb-badge-label">Ziel</div>
          <div class="ntb-badge-value" id="ntb-goal-text">10 Karten</div>
        </div>
      </div>
    </div>

    <div class="ntb-center-stage">
      <div class="ntb-eq-side" id="ntb-eq-left"></div>
      <div class="ntb-center-card-wrap">
        <div class="ntb-center-card hidden-state" id="ntb-center-card"></div>
      </div>
      <div class="ntb-eq-side" id="ntb-eq-right"></div>
    </div>

    <div class="ntb-timeline-dock">
      <div class="ntb-timeline-row" id="ntb-timeline-row"></div>
      <div class="ntb-window-info" hidden><span></span><span></span><span></span></div>
    </div>
  `;
  container.appendChild(root);

  const playersStripEl = root.querySelector("#ntb-players-strip");
  const roundTextEl = root.querySelector("#ntb-round-text");
  const goalTextEl = root.querySelector("#ntb-goal-text");
  const roundBadge = roundTextEl.closest(".ntb-badge-box");
  const windowInfo = root.querySelector(".ntb-window-info");
  const eqLeftEl = root.querySelector("#ntb-eq-left");
  const eqRightEl = root.querySelector("#ntb-eq-right");
  const centerCardEl = root.querySelector("#ntb-center-card");
  const timelineRowEl = root.querySelector("#ntb-timeline-row");

  // Equalizer-Balken erzeugen
  const barsPerSide = 18;
  const leftBars = [];
  const rightBars = [];
  for (let i = 0; i < barsPerSide; i++) {
    const bL = document.createElement("div");
    bL.className = "ntb-eq-bar";
    eqLeftEl.appendChild(bL);
    leftBars.push(bL);

    const bR = document.createElement("div");
    bR.className = "ntb-eq-bar";
    eqRightEl.appendChild(bR);
    rightBars.push(bR);
  }

  // Spielzustand
  let allCards = [];
  let currentPlayerCount = 1;
  let currentActivePlayerIndex = 0;
  let playerProfiles = [];
  let maxGoalCards = 10;
  let currentRound = 1;
  let currentPhase = "normal";
  let currentTiebreakRound = 1;
  const timelineFocus = new Map();

  let currentGuessCard = null;
  let guessCardVisible = false;
  let guessCardRevealed = false;
  let placedInsertIndex = null;
  let placedCardData = null;
  let placedCardRevealed = false;
  let isResolving = false;

  // Audio-Anbindung für die Equalizer-Balken
  let externalAudioLevels = null;
  let lastExternalUpdate = 0;
  let audioCtx = null;
  let analyser = null;
  let freqData = null;

  window.setBoardAudioLevels = function (levels) {
    if (Array.isArray(levels) && levels.length > 0) {
      externalAudioLevels = levels;
      lastExternalUpdate = performance.now();
    }
  };

  window.connectBoardAudioElement = function (audioElement) {
    if (!audioElement) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
        const source = audioCtx.createMediaElementSource(audioElement);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        freqData = new Uint8Array(analyser.frequencyBinCount);
        source.connect(analyser);
        analyser.connect(audioCtx.destination);
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
    } catch (_) {}
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderTopBar() {
    const tie = currentPhase === "tiebreak";
    roundBadge.classList.toggle("ntb-tiebreak", tie);
    roundBadge.querySelector(".ntb-badge-label").textContent = tie ? "Stechrunde" : "Runde";
    roundBadge.querySelector(".ntb-badge-icon").textContent = tie ? "★" : "♫";
    roundTextEl.textContent = String(tie ? currentTiebreakRound : currentRound);
    goalTextEl.textContent = `${maxGoalCards} Karten`;

    const count = Math.max(1, currentPlayerCount);
    const htmlParts = [];

    for (let p = 0; p < count; p++) {
      const profile = playerProfiles[p] || {};
      const playerCards = allCards.filter(
        (c) => Number(c?.playerIndex ?? c?.sideIndex ?? 0) === p
      );
      const name = profile.name || `Spieler ${p + 1}`;
      const points = profile.score ?? profile.cardsCount ?? profile.points ?? playerCards.length;
      const isActive = p === currentActivePlayerIndex;
      const initial = name.trim().charAt(0).toUpperCase() || "S";

      const slotCount = Math.min(Math.max(maxGoalCards, 5), 10);
      let miniSlotsHtml = "";
      for (let s = 0; s < slotCount; s++) {
        miniSlotsHtml += `<span class="ntb-mini-slot ${s < playerCards.length ? "filled" : ""}"></span>`;
      }

      htmlParts.push(`
        <div class="ntb-player-pill ${isActive ? "active" : ""}">
          <div class="ntb-avatar">
            ${profile.avatarUrl ? `<img src="${escapeHtml(profile.avatarUrl)}" alt="">` : escapeHtml(initial)}
          </div>
          <div class="ntb-player-info">
            <div class="ntb-player-head">
              <span class="ntb-player-name">${escapeHtml(name)}</span>
              <span class="ntb-player-pts">${points} Pkt.</span>
            </div>
            <div class="ntb-mini-slots">${miniSlotsHtml}</div>
          </div>
        </div>
      `);
    }

    playersStripEl.innerHTML = htmlParts.join("");
  }

  function renderCenterCard() {
    if (isResolving) return;
    if (!guessCardVisible || !currentGuessCard) {
      centerCardEl.classList.add("hidden-state");
      return;
    }
    centerCardEl.classList.remove("hidden-state");
    const html = `<div class="ntb-card-back-vinyl">
      <span class="ntb-card-back-q">?</span>
    </div>`;
    if (!centerCardEl.querySelector(".ntb-card-back-vinyl")) {
      centerCardEl.innerHTML = html;
    }
  }

  // Stabile Farbpalette; unabhängig von Jahr, Spieler und Cover-Verfügbarkeit.
  const cardPalettes = [
    ["#163b57", "#43b4ba", "#a5eff2"],
    ["#53334f", "#ed9b69", "#ffd0b6"],
    ["#26365d", "#9e94e9", "#d8d0ff"],
    ["#22483d", "#80bd86", "#c2f4c4"],
    ["#574233", "#e7c56e", "#ffe7a7"]
  ];
  function getCardPalette(card) {
    const id = Number(card.id);
    if (card.id != null && Number.isSafeInteger(id)) return cardPalettes[Math.abs(id) % cardPalettes.length];
    let hash = 0;
    for (const ch of String(card.spotifyId || `${card.artist || ""}|${card.title || ""}`)) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) | 0;
    return cardPalettes[Math.abs(hash) % cardPalettes.length];
  }
  function cardColorStyle(card) {
    const [a,b,c] = getCardPalette(card);
    return `--ntb-card-tint:${a};--ntb-card-accent:${b};--ntb-card-light:${c}`;
  }
  function cardFallback(card) {
    const [a,b] = getCardPalette(card);
    const grooves = [33,45,57,69,81,93].map(r => `<circle cx="150" cy="150" r="${r}"/>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x2="100%" y2="100%"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="150" cy="150" r="105" fill="#101827" stroke="${b}" stroke-width="2"/><g fill="none" stroke="${b}" opacity=".55">${grooves}</g><circle cx="150" cy="150" r="26" fill="${b}"/><circle cx="150" cy="150" r="5" fill="#101827"/></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg).replace(/'/g, "%27");
  }
  function cardCoverHtml(card, className) {
    const fallback = cardFallback(card);
    let image = "";
    // Nur HTTPS-Cover; bei fehlendem oder nicht erreichbarem Bild bleibt der lokale Ersatz sichtbar.
    if (typeof card.coverUrl === "string" && /^https:\/\//i.test(card.coverUrl)) {
      image = `<img src="${escapeHtml(card.coverUrl)}" alt="Albumcover" onerror="this.style.display='none'">`;
    }
    return `<div class="${className}" style="background-image:url('${escapeHtml(fallback)}')">${image}</div>`;
  }

  function renderRevealedCenter(card) {
    centerCardEl.innerHTML = `
      <div class="ntb-center-revealed" style="${cardColorStyle(card)}">
        <div class="ntb-rev-year">${escapeHtml(card.year || "")}</div>
        <div class="ntb-rev-artist">${escapeHtml(card.artist || "")}</div>
        ${cardCoverHtml(card,"ntb-rev-cover")}
        <div class="ntb-rev-title">${escapeHtml(card.title || "")}</div>
      </div>`;
  }

  function buildTimelineCardHtml(card, isInserted = false, isMystery = false) {
    if (isMystery) {
      return `
        <div class="ntb-tcard mystery">
          <div class="ntb-preview-icon">♫</div>
          <div class="ntb-preview-label">VORSCHAU</div>
        </div>
      `;
    }
    return `
      <div class="ntb-tcard ${isInserted ? "inserted" : ""}" style="${cardColorStyle(card)}">
        <div class="ntb-tcard-year">${escapeHtml(card.year || "")}</div>
        <div class="ntb-tcard-artist"><span>${escapeHtml(card.artist || "")}</span></div>
        ${cardCoverHtml(card,"ntb-tcard-cover")}
        <div class="ntb-tcard-title"><span>${escapeHtml(card.title || "Unbekannt")}</span></div>
      </div>`;
  }

  // Spielerwechsel: alten Zeitstrahl als visuelle Kopie nach rechts schieben,
  // waehrend der echte Zeitstrahl gleichzeitig von links einfaehrt.
  let lastTimelinePlayerIndex = null;
  let timelinePlayerSlide = null;
  let outgoingTimeline = null;

  function captureOutgoingTimeline() {
    if (timelinePlayerSlide) timelinePlayerSlide.cancel();
    timelinePlayerSlide = null;
    if (outgoingTimeline) outgoingTimeline.remove();
    outgoingTimeline = null;

    const dock = timelineRowEl.closest(".ntb-timeline-dock");
    if (!dock || !timelineRowEl.children.length ||
        typeof timelineRowEl.animate !== "function") return null;

    const dockRect = dock.getBoundingClientRect();
    const rowRect = timelineRowEl.getBoundingClientRect();
    const firstRect = timelineRowEl.firstElementChild.getBoundingClientRect();
    const copy = timelineRowEl.cloneNode(true);
    copy.removeAttribute("id");
    copy.setAttribute("aria-hidden", "true");
    copy.classList.add("ntb-outgoing-timeline");
    Object.assign(copy.style, {
      position: "absolute",
      left: `${rowRect.left - dockRect.left - dock.clientLeft}px`,
      top: `${rowRect.top - dockRect.top - dock.clientTop}px`,
      width: `${timelineRowEl.offsetWidth}px`,
      height: `${timelineRowEl.offsetHeight}px`,
      minHeight: `${timelineRowEl.offsetHeight}px`,
      maxHeight: `${timelineRowEl.offsetHeight}px`,
      boxSizing: "border-box",
      margin: "0",
      pointerEvents: "none",
      zIndex: "3"
    });
    for (const prop of ["--ntb-card-width","--ntb-cover-size","--ntb-row-size","--ntb-gap","--ntb-pad","--ntb-inner-gap","--ntb-year-h","--ntb-artist-h","--ntb-title-h","--ntb-year-font","--ntb-artist-font","--ntb-title-font"]) {
      copy.style.setProperty(prop,getComputedStyle(timelineRowEl).getPropertyValue(prop));
    }
    dock.appendChild(copy);
    copy.scrollLeft = timelineRowEl.scrollLeft;
    outgoingTimeline = copy;
    return {
      copy,
      dock,
      distance: dockRect.right - Math.max(rowRect.left, firstRect.left)
    };
  }

  function playTimelinePlayerChange(outgoing) {
    const { copy, dock } = outgoing;
    const rowRect = timelineRowEl.getBoundingClientRect();
    const dockRect = dock.getBoundingClientRect();
    const lastRect = timelineRowEl.lastElementChild.getBoundingClientRect();
    const incomingDistance = Math.min(rowRect.right, lastRect.right) - dockRect.left;
    const distance = Math.ceil(Math.max(outgoing.distance, incomingDistance)) + 24;
    const timing = { duration: 750, easing: "cubic-bezier(0.45, 0, 0.25, 1)" };

    const outAnimation = copy.animate([
      { transform: "translateX(0px)" },
      { transform: `translateX(${distance}px)` }
    ], { ...timing, fill: "forwards" });
    const inAnimation = timelineRowEl.animate([
      { transform: `translateX(-${distance}px)` },
      { transform: "translateX(0px)" }
    ], timing);
    timelinePlayerSlide = inAnimation;

    outAnimation.onfinish = () => {
      copy.remove();
      if (outgoingTimeline === copy) outgoingTimeline = null;
    };
    inAnimation.onfinish = () => {
      if (timelinePlayerSlide === inAnimation) timelinePlayerSlide = null;
    };
  }

  function layoutTimeline(count, focus) {
    const dock = timelineRowEl.closest(".ntb-timeline-dock");
    const ds = getComputedStyle(dock);
    const rs = getComputedStyle(root);
    const available = Math.max(100, dock.clientWidth - parseFloat(ds.paddingLeft) - parseFloat(ds.paddingRight));
    const n = Math.min(10, Math.max(1,count));
    const gap = 6;
    const topH = root.querySelector(".ntb-top-bar").offsetHeight;
    const vertical = root.clientHeight - topH - parseFloat(rs.paddingTop) - parseFloat(rs.paddingBottom) - 205 - 42;
    const maxH = Math.max(150,Math.min(340,vertical));
    const w = Math.max(20,Math.floor(Math.min(180,(available-(n-1)*gap)/n, maxH-135)));
    const pad = w < 105 ? 4 : 8;
    const innerGap = w < 105 ? 3 : 4;
    const cover = Math.max(12,w-2*pad-4);
    const yearH = w < 105 ? 26 : 34;
    const rowH = Math.min(maxH,Math.max(190,cover+175));
    const textH = Math.max(24,rowH-cover-yearH-2*pad-3*innerGap-6);
    const artistH = Math.floor(textH/2);
    const titleH = textH-artistH;
    const props = {"--ntb-card-width":w,"--ntb-cover-size":cover,"--ntb-row-size":rowH,"--ntb-gap":gap,"--ntb-pad":pad,"--ntb-inner-gap":innerGap,"--ntb-year-h":yearH,"--ntb-artist-h":artistH,"--ntb-title-h":titleH,"--ntb-year-font":Math.max(15,Math.min(30,w*.25)),"--ntb-artist-font":Math.max(9,Math.min(13,w*.12)),"--ntb-title-font":Math.max(9,Math.min(14,w*.13))};
    for (const [k,v] of Object.entries(props)) root.style.setProperty(k,`${v}px`);
    timelineRowEl.dataset.windowed = String(count>10);
    timelineRowEl.style.width = count>10 ? `${10*w+9*gap}px` : "100%";
    const start = Math.max(0, Math.min(count-10, Math.max(0,focus-4)));
    timelineRowEl.scrollLeft = start*(w+gap);
    windowInfo.hidden = count<=10;
    windowInfo.children[0].textContent = start ? `← ${start} davor` : "";
    windowInfo.children[1].textContent = count>10 ? `${start+1}–${Math.min(count,start+10)} von ${count}` : "";
    windowInfo.children[2].textContent = count-start-10>0 ? `${count-start-10} danach →` : "";
  }

  function fitTimelineText() {
    for (const el of timelineRowEl.querySelectorAll(".ntb-tcard-artist,.ntb-tcard-title")) {
      const span = el.firstElementChild;
      if (!span) continue;
      span.style.fontSize = "";
      let font = parseFloat(getComputedStyle(span).fontSize);
      while (span.offsetHeight > el.clientHeight + 1 && font > 7.5) {
        font -= .5;
        span.style.fontSize = `${font}px`;
      }
    }
  }

  function renderTimeline() {
    const activeCards = allCards.filter(
      (c) => Number(c?.playerIndex ?? c?.sideIndex ?? 0) === currentActivePlayerIndex
    );

    const hasPlaced = placedInsertIndex !== null && placedCardData !== null;
    const clampedIdx = hasPlaced
      ? Math.max(0, Math.min(placedInsertIndex, activeCards.length))
      : -1;

    const entries = [];
    const occurrences = new Map();
    for (let i = 0; i <= activeCards.length; i++) {
      if (hasPlaced && i === clampedIdx) {
        entries.push({
          key: `preview-${currentActivePlayerIndex}`,
          html: buildTimelineCardHtml(placedCardData, true, !placedCardRevealed),
          preview: !placedCardRevealed
        });
      }

      if (i < activeCards.length) {
        const card = activeCards[i];
        const identity = JSON.stringify([card.spotifyId || "",card.id ?? "",card.artist || "",card.title || "",card.year ?? ""]);
        const occurrence = occurrences.get(identity) || 0;
        occurrences.set(identity, occurrence + 1);
        entries.push({
          key: `card-${currentActivePlayerIndex}-${identity}-${occurrence}`,
          html: buildTimelineCardHtml(card, false, false),
          preview: false
        });
      }
    }

    if (hasPlaced) timelineFocus.set(currentActivePlayerIndex, clampedIdx);
    const focus = Math.max(0,Math.min(entries.length-1,timelineFocus.get(currentActivePlayerIndex) ?? 0));

    // Nur ein echter Wechsel des aktiven Spielers loest den Uebergang aus.
    const playerChanged = lastTimelinePlayerIndex !== null &&
      lastTimelinePlayerIndex !== currentActivePlayerIndex;
    lastTimelinePlayerIndex = currentActivePlayerIndex;
    const outgoing = playerChanged && !isDealingStartCards && entries.length
      ? captureOutgoingTimeline()
      : null;

    // Vorhandene Karten und ihre aktuelle Bildschirmposition merken.
    const previous = new Map();
    for (const node of Array.from(timelineRowEl.children)) {
      if (!node.dataset.cardKey) continue;
      previous.set(node.dataset.cardKey, {
        node,
        rect: node.getBoundingClientRect()
      });
    }

    // Wenn sich nichts geändert hat, laufende Animationen nicht unterbrechen.
    const currentNodes = Array.from(timelineRowEl.children);
    if (
      currentNodes.length === entries.length &&
      entries.every((entry, i) =>
        currentNodes[i].dataset.cardKey === entry.key &&
        currentNodes[i]._ntbHtml === entry.html
      )
    ) {
      layoutTimeline(entries.length,focus);
      fitTimelineText();
      return;
    }

    // Bestehende Kartenelemente wiederverwenden statt neu aufzubauen.
    const nextNodes = entries.map((entry) => {
      const old = previous.get(entry.key)?.node;
      if (old && old._ntbHtml === entry.html) return old;

      const template = document.createElement("template");
      template.innerHTML = entry.html.trim();
      const node = template.content.firstElementChild;
      node.dataset.cardKey = entry.key;
      node._ntbHtml = entry.html;
      return node;
    });

    for (const { node } of previous.values()) {
      if (node._ntbMove) node._ntbMove.cancel();
    }

    const wanted = new Set(nextNodes);
    for (const node of Array.from(timelineRowEl.children)) {
      if (!wanted.has(node)) node.remove();
    }

    nextNodes.forEach((node, i) => {
      if (timelineRowEl.children[i] !== node) {
        timelineRowEl.insertBefore(node, timelineRowEl.children[i] || null);
      }
    });

    layoutTimeline(entries.length,focus);
    fitTimelineText();

    if (outgoing) {
      playTimelinePlayerChange(outgoing);
      return;
    }

    // Karten sanft von der bisherigen zur neuen Position bewegen.
    nextNodes.forEach((node, i) => {
      if (typeof node.animate !== "function") return;
      const old = previous.get(entries[i].key);
      const rect = node.getBoundingClientRect();

      if (old) {
        const dx = old.rect.left - rect.left;
        const dy = old.rect.top - rect.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          node._ntbMove = node.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)` },
              { transform: "translate(0, 0)" }
            ],
            { duration: 450, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
        }
      } else if (entries[i].preview) {
        node._ntbMove = node.animate(
          [
            { opacity: 0, transform: "scale(0.96)" },
            { opacity: 1, transform: "scale(1)" }
          ],
          { duration: 400, easing: "ease-out" }
        );
      }
    });
  }

  function renderAll() {
    renderTopBar();
    renderCenterCard();
    renderTimeline();
  }

  // Öffentliche API (kompatibel zu bestehenden Aufrufen)
  window.setBoardCards = function (cards = [], _activeIndex = -1, playerCount = currentPlayerCount) {
    allCards = Array.isArray(cards) ? [...cards] : [];
    if (playerCount) currentPlayerCount = Math.max(1, Number(playerCount) || 1);
    renderAll();
  };

  window.setBoardTurnState = function (state = {}) {
    currentPlayerCount = Math.max(1, Number(state.playerCount) || 1);
    currentActivePlayerIndex = Math.max(0, Math.min(currentPlayerCount - 1, Number(state.activePlayerIndex) || 0));
    playerProfiles = Array.isArray(state.players) ? state.players : [];
    currentRound = Number(state.roundNumber) || 1;
    currentPhase = state.phase || "normal";
    currentTiebreakRound = Number(state.tiebreakRound) || 1;
    maxGoalCards = Number(state.targetCards) || 10;
    renderTopBar();
  };

  window.clearBoardGuess = function () {
    placedInsertIndex = null;
    placedCardData = null;
    placedCardRevealed = false;
    currentGuessCard = null;
    guessCardVisible = false;
    guessCardRevealed = false;
    renderAll();
  };

  window.showGuessCardOnTable = function (cardData = {}) {
    placedInsertIndex = null;
    placedCardData = null;
    placedCardRevealed = false;
    currentGuessCard = cardData || {};
    guessCardVisible = true;
    guessCardRevealed = false;
    renderAll();
  };

 window.dealCardFromCenter = function (cardData = {}, targetPlayerIndex = 0) {
    currentActivePlayerIndex = (((Number(targetPlayerIndex) || 0) % currentPlayerCount) + currentPlayerCount) % currentPlayerCount;
    currentGuessCard = cardData || {};
    guessCardVisible = false;
    guessCardRevealed = false;
    renderTopBar();

    if (typeof window.slideCardFromLeftToTimeline === "function") {
      window.slideCardFromLeftToTimeline(cardData, currentActivePlayerIndex, null);
    } else {
      renderTimeline();
    }
  };

    window.slideCardFromLeftToTimeline = function (
    cardData = {},
    targetPlayerIndex = 0,
    slotPosition = null,
    onComplete = null
  ) {
    currentActivePlayerIndex =
      (((Number(targetPlayerIndex) || 0) % currentPlayerCount)
      + currentPlayerCount) % currentPlayerCount;

    const dockEl = timelineRowEl.closest(".ntb-timeline-dock");

    if (!dockEl) {
      if (typeof onComplete === "function") onComplete();
      else renderAll();
      return;
    }

    const oldCard = dockEl.querySelector(".ntb-slide-from-left");
    if (oldCard) oldCard.remove();

    const rowRect = timelineRowEl.getBoundingClientRect();
    const dockRect = dockEl.getBoundingClientRect();
    const dockStyle = getComputedStyle(dockEl);

    const cardEl = document.createElement("div");
    cardEl.className = "ntb-slide-from-left";
    cardEl.style.position = "absolute";
    cardEl.style.zIndex = "45";
    cardEl.style.pointerEvents = "none";

    cardEl.innerHTML = buildTimelineCardHtml(
      cardData || {}, false, false
    );

    const innerCard = cardEl.firstElementChild;

    // Tatsächliche Kartengröße im Zeitstrahl ermitteln
    const testCard = innerCard.cloneNode(true);
    testCard.style.visibility = "hidden";

    timelineRowEl.appendChild(testCard);

    const cardRect = testCard.getBoundingClientRect();
    const cardWidth = cardRect.width;
    const cardHeight = cardRect.height;

    testCard.remove();

    const borderLeft = parseFloat(dockStyle.borderLeftWidth) || 0;
    const borderTop = parseFloat(dockStyle.borderTopWidth) || 0;

    const startLeft = -cardWidth - 30;

    const targetLeft =
      rowRect.left - dockRect.left - borderLeft
      + rowRect.width / 2 - cardWidth / 2;

    cardEl.style.left = `${startLeft}px`;
    cardEl.style.top = `${cardRect.top - dockRect.top - borderTop}px`;
    cardEl.style.width = `${cardWidth}px`;
    cardEl.style.height = `${cardHeight}px`;

    innerCard.style.width = "100%";
    innerCard.style.height = "100%";
    innerCard.style.maxWidth = "none";
    innerCard.style.transform = "none";

    cardEl.style.transition =
      "transform 650ms cubic-bezier(0.22, 1, 0.36, 1)";

    dockEl.appendChild(cardEl);

    cardEl.getBoundingClientRect();

    let finished = false;

    function finishAnimation() {
      if (finished) return;
      finished = true;

      cardEl.remove();

      if (typeof onComplete === "function") {
        onComplete();
      } else {
        renderTopBar();
        renderTimeline();
      }
    }

    cardEl.addEventListener(
      "transitionend",
      finishAnimation,
      { once: true }
    );

    requestAnimationFrame(() => {
      cardEl.style.transform =
        `translate3d(${targetLeft - startLeft}px, 0, 0)`;
    });

    setTimeout(finishAnimation, 750);
  };

  window.openHandFocusWithGuessCard = function (cardData = null) {
    if (cardData) {
      window.showGuessCardOnTable(cardData);
    } else if (currentGuessCard) {
      guessCardVisible = true;
      renderCenterCard();
    }
  };

  window.placeGuessCardInSlot = function (insertIndex = 0, cardData = null) {
    placedCardData = cardData || currentGuessCard || {};
    placedInsertIndex = Math.max(0, Number(insertIndex) || 0);
    placedCardRevealed = false;

    // Die verdeckte Karte bleibt bis zur Auflösung in der Mitte.
    currentGuessCard = placedCardData;
    guessCardVisible = true;
    guessCardRevealed = false;
    renderAll();
  };

  // 750 ms Drehung, 1900 ms Ergebnis, 850 ms Teleport.
  // Die endgültige Kartenliste wird erst beim Teleport übernommen.
  window.resolvePlacedCard = function (
    isCorrect = true, revealedCardData = null, onComplete = null, finalCards = null
  ) {
    if (isResolving) return;
    const finalCard = revealedCardData || placedCardData || currentGuessCard || {};
    const slot = placedInsertIndex;
    const stage = centerCardEl.closest(".ntb-center-stage");
    const startSize = centerCardEl.getBoundingClientRect().width;
    const availableWidth = stage.clientWidth - eqLeftEl.offsetWidth - eqRightEl.offsetWidth - 68;
    const availableHeight = stage.clientHeight - 28;
    const targetSize = Math.max(startSize, Math.min(startSize * 1.85, availableWidth, availableHeight));
    const preview = timelineRowEl.querySelector(".ntb-tcard.mystery");
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const play = (el, frames, options) => {
      if (!el || typeof el.animate !== "function") return null;
      return el.animate(frames, options);
    };

    currentGuessCard = finalCard;
    guessCardVisible = true;
    renderCenterCard();
    isResolving = true;
    centerCardEl.classList.add("ntb-resolving");
    // Startgröße fixieren, dann den echten Layout-Platz vergrößern.
    centerCardEl.style.width = `${startSize}px`;
    centerCardEl.style.height = `${startSize}px`;
    centerCardEl.getBoundingClientRect();
    centerCardEl.style.width = `${targetSize}px`;
    centerCardEl.style.height = `${targetSize}px`;

    function particles(el, parent) {
      const r = el.getBoundingClientRect();
      const pr = parent.getBoundingClientRect();
      for (let i = 0; i < 36; i++) {
        const dot = document.createElement("span");
        dot.className = "ntb-teleport-particle";
        const x = Math.random() * r.width;
        const y = Math.random() * r.height;
        dot.style.left = `${r.left - pr.left + x}px`;
        dot.style.top = `${r.top - pr.top + y}px`;
        parent.appendChild(dot);
        const dx = (x - r.width / 2) * .75 + (Math.random() - .5) * 70;
        const dy = (y - r.height / 2) * .65 - 25;
        const anim = play(dot, [
          { opacity: 1, transform: "scale(1.3)" },
          { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0)` }
        ], { duration: 550 + Math.random() * 250, easing: "ease-out", fill: "forwards" });
        if (anim) anim.onfinish = () => dot.remove();
        setTimeout(() => dot.remove(), 850);
      }
    }

    async function reveal() {
      let flip = play(centerCardEl, [
        { transform: "rotateY(0deg)" }, { transform: "rotateY(90deg)" }
      ], { duration: 375, easing: "ease-in", fill: "forwards" });
      await wait(375);
      renderRevealedCenter(finalCard);
      if (flip) flip.cancel();
      flip = play(centerCardEl, [
        { transform: "rotateY(-90deg)" }, { transform: "rotateY(0deg)" }
      ], { duration: 375, easing: "ease-out" });
      await wait(375);
      centerCardEl.classList.add(isCorrect ? "ntb-correct" : "ntb-wrong");
      await wait(1900);

      // Beide Effekte beginnen im selben Bild: Mitte verschwindet,
      // und die Karte materialisiert sich an der gewählten Stelle.
      const vanish = play(centerCardEl, [
        { opacity: 1, filter: "brightness(1)", clipPath: "inset(0 0 0 0)" },
        { opacity: .8, filter: "brightness(2)", clipPath: "inset(0 0 0 0)", offset: .18 },
        { opacity: 0, filter: "brightness(2.5)", clipPath: "inset(100% 0 0 0)" }
      ], { duration: 850, easing: "ease-in-out", fill: "forwards" });
      if (isCorrect) {
        particles(centerCardEl, stage);
        if (Array.isArray(finalCards)) allCards = [...finalCards];
        else if (slot !== null) {
          const indices = allCards.map((c, i) => Number(c.playerIndex ?? c.sideIndex ?? 0) === currentActivePlayerIndex ? i : -1).filter(i => i >= 0);
          const at = indices[slot] ?? (indices.length ? indices[indices.length - 1] + 1 : allCards.length);
          allCards.splice(at, 0, { ...finalCard, playerIndex: currentActivePlayerIndex, sideIndex: currentActivePlayerIndex });
        }
        placedInsertIndex = null;
        placedCardData = null;
        placedCardRevealed = false;
        renderTimeline();
        const target = timelineRowEl.children[slot ?? 0];
        play(target, [
          { opacity: 0, filter: "brightness(3)", clipPath: "inset(100% 0 0 0)" },
          { opacity: 1, filter: "brightness(1.8)", clipPath: "inset(0 0 0 0)", offset: .68 },
          { opacity: 1, filter: "brightness(1)", clipPath: "inset(0 0 0 0)" }
        ], { duration: 850, easing: "ease-out" });
        if (target) {
          play(target, [ { borderColor: "#86efac", boxShadow: "0 0 24px #4ade80" },
            { borderColor: "rgba(255,255,255,.24)", boxShadow: "0 8px 20px rgba(0,0,0,.45)" } ], { duration: 1200 });
        }
      } else if (preview) {
        preview.classList.add("ntb-preview-wrong");
        play(preview, [ { opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.92)" } ],
          { duration: 550, fill: "forwards" });
        await wait(550);
        placedInsertIndex = null;
        placedCardData = null;
        placedCardRevealed = false;
        renderTimeline();
        await wait(300);
      } else {
        await wait(850);
      }
      if (isCorrect) await wait(850);
      // Mitte verstecken, Equalizer zurückfahren lassen, danach freigeben.
      centerCardEl.classList.add("hidden-state");
      centerCardEl.style.opacity = "0";
      if (vanish) vanish.cancel();
      centerCardEl.style.width = "";
      centerCardEl.style.height = "";
      await wait(750);
    }

    reveal().catch(error => console.error("Auflösungsanimation:", error)).finally(() => {
      if (Array.isArray(finalCards)) allCards = [...finalCards];
      placedInsertIndex = null;
      placedCardData = null;
      placedCardRevealed = false;
      currentGuessCard = null;
      guessCardVisible = false;
      guessCardRevealed = false;
      centerCardEl.classList.remove("ntb-resolving", "ntb-correct", "ntb-wrong", "flipping");
      centerCardEl.style.width = "";
      centerCardEl.style.height = "";
      centerCardEl.style.opacity = "";
      isResolving = false;
      renderAll();
      if (typeof onComplete === "function") onComplete();
    });
  };

  window.setBoardHandFocus = function () {};

  // Startkarten ohne Glitches nacheinander verteilen
  let isDealingStartCards = false;
    window.dealStartingCardsFromCenter = function (
    cardsList = [],
    playerCount = 1,
    onComplete = null
  ) {
    if (isDealingStartCards) return;

    const count = Math.max(1, Number(playerCount) || 1);
    const queue = Array.isArray(cardsList) ? [...cardsList] : [];

    isDealingStartCards = true;
    currentPlayerCount = count;
    allCards = [];
    guessCardVisible = false;
    placedInsertIndex = null;
    placedCardData = null;

    renderAll();

    if (queue.length === 0) {
      isDealingStartCards = false;
      if (typeof onComplete === "function") onComplete();
      return;
    }

    let step = 0;

    function dealNext() {
      if (step >= queue.length) {
        isDealingStartCards = false;
        guessCardVisible = false;
        renderAll();

        if (typeof onComplete === "function") onComplete();
        return;
      }

      const item = queue[step];

      const targetIdx =
        (((Number(item?.playerIndex ?? step) % count)
        + count) % count);

      const normalized = {
        ...item,
        playerIndex: targetIdx,
        sideIndex: targetIdx
      };

      currentActivePlayerIndex = targetIdx;
      currentGuessCard = null;
      guessCardVisible = false;
      guessCardRevealed = false;

      renderAll();

      function finishDeal() {
        allCards.push(normalized);
        guessCardVisible = false;

        renderAll();

        step++;
        setTimeout(dealNext, 300);
      }

      if (typeof window.slideCardFromLeftToTimeline === "function") {
        window.slideCardFromLeftToTimeline(
          normalized,
          targetIdx,
          null,
          finishDeal
        );
      } else {
        finishDeal();
      }
    }

    setTimeout(dealNext, 350);
  };

  // Equalizer-Animation (reagiert auf Audio oder sanften Leerlauf)
  let startTime = performance.now();
  function animateEqualizer(now) {
    currentAnimFrameId = requestAnimationFrame(animateEqualizer);
    const t = (now - startTime) * 0.001;

    let hasLiveAudio = false;
    if (analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
      hasLiveAudio = true;
    }
    const hasExternal = externalAudioLevels && now - lastExternalUpdate < 1500;

    for (let i = 0; i < barsPerSide; i++) {
      // Zur Mitte hin höher wie in der Vorlage
      const centerWeight = Math.sin(((i + 0.5) / barsPerSide) * Math.PI);
      let level = 0.15;

      if (hasLiveAudio) {
        const bin = Math.min(Math.floor((i / barsPerSide) * freqData.length * 0.7), freqData.length - 1);
        level = Math.max(0.12, (freqData[bin] / 255) * (0.45 + 0.65 * centerWeight));
      } else if (hasExternal) {
        const idx = Math.floor((i / barsPerSide) * externalAudioLevels.length);
        level = Math.max(0.12, (Number(externalAudioLevels[idx]) || 0.2) * (0.45 + 0.65 * centerWeight));
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * 3.4 + i * 0.55);
        level = 0.1 + wave * 0.35 * centerWeight;
      }

      const heightPx = Math.round(14 + level * 145);
      leftBars[i].style.height = `${heightPx}px`;
      rightBars[barsPerSide - 1 - i].style.height = `${heightPx}px`;
    }
  }
  currentAnimFrameId = requestAnimationFrame(animateEqualizer);

  currentResizeHandler = function () {
    renderAll();
  };
  window.addEventListener("resize", currentResizeHandler);

  renderAll();

  container._boardInstance = {
    isConnected: () => container.isConnected && container.contains(root),
    resize: () => renderAll()
  };
};


