// ==========================================
// HITSTER DIGITAL – SPIELVERBINDUNG
// ==========================================

const SUPABASE_URL = "https://emxuwtoysqizvazvylyb.supabase.co";
const SUPABASE_KEY = "sb_publishable__9lNBaOjKcmpIPbwX9Kr9Q_WNeyoWGo";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.querySelector("#app");

let currentChannel = null;
let currentLobby = null;
let currentPlayer = null;
let currentView = "home";
let selectedCard = false;
const AUTO_NEXT_TURN_DELAY = 250;


// ==========================================
// HILFSFUNKTIONEN
// ==========================================

function createId() {
  if (crypto.randomUUID) return crypto.randomUUID();

  return "player-" + Date.now() + "-" +
    Math.random().toString(16).slice(2);
}

function getPlayerId() {
  let id = localStorage.getItem("hitster-player-id");

  if (!id) {
    id = createId();
    localStorage.setItem("hitster-player-id", id);
  }

  return id;
}

function createGameCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[character];
  });
}


// ==========================================
// HITSTER – KARTENRÜCKSEITE
// ==========================================


function renderCardBackDesign(song) {
  const qrContent = song?.spotifyId
    ? `https://open.spotify.com/track/${song.spotifyId}`
    : "HITSTER DIGITAL";

  return `
    <div class="hitster-card-rings">

      <div class="ring ring1"></div>
      <div class="ring ring2"></div>
      <div class="ring ring3"></div>
      <div class="ring ring4"></div>

      <div class="open-ring open1"></div>
      <div class="open-ring open2"></div>
      <div class="open-ring open3"></div>

      <div
        class="hitster-card-qr"
        data-qr-url="${escapeHtml(qrContent)}"
      ></div>

    </div>
  `;
}


function shuffleArray(array) {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function stopRealtime() {
  if (currentChannel) {
    db.removeChannel(currentChannel);
    currentChannel = null;
  }
}

async function loadLobby(code) {
  const { data, error } = await db
    .from("game_lobbies")
    .select("*")
    .eq("code", code)
    .single();

  if (error) throw error;

  currentLobby = data;
  return data;
}

function subscribeToLobby(code) {
  stopRealtime();

  let updatesSeen = 0;
  const channel = db
    .channel("game-" + code + "-" + getPlayerId())
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "game_lobbies",
        filter: "code=eq." + code
      },
      payload => {
        if (currentChannel !== channel) return;
        updatesSeen++;
        currentLobby = payload.new;
        handleLobbyUpdate(code, payload.new);
      }
    );
  currentChannel = channel;
  channel.subscribe(async status => {
    if (status !== "SUBSCRIBED" || currentChannel !== channel || !["host-lobby", "phone-lobby"].includes(currentView)) return;
    const seen = updatesSeen;
    try {
      const { data, error } = await db.from("game_lobbies").select("*").eq("code", code).single();
      if (!error && currentChannel === channel && updatesSeen === seen && ["host-lobby", "phone-lobby"].includes(currentView)) {
        currentLobby = data;
        handleLobbyUpdate(code, data);
      }
    } catch (error) { console.error(error); }
  });
}

// Spotify-Fenster-Fernsteuerung: nur Lobby-Befehle, keine Spotify-Zugangsdaten.
async function sendMusicWindowRequest(code, command) {
  if (currentView !== "phone-lobby" || !currentPlayer?.isHost) throw new Error("Nur der Spielleiter kann das Fenster anfordern.");
  const { data: lobby, error: loadError } = await db.from("game_lobbies")
    .select("*").eq("code", code).single();
  if (loadError) throw loadError;
  if (lobby.status !== "waiting" || !lobby.players?.some(p => p.id === currentPlayer?.id && p.isHost)) {
    throw new Error("Die Lobby ist nicht mehr verfügbar.");
  }
  const { data, error } = await db.from("game_lobbies")
    .update({ game_state: { ...(lobby.game_state || {}), music_window: command } })
    .eq("id", lobby.id).eq("status", "waiting").select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Die Lobby wurde bereits gestartet.");
}

// Rückmeldungen dürfen nur den noch aktuellen Befehl verändern.
let musicAckQueue = Promise.resolve();
function acknowledgeMusicWindow(code, requestId, status) {
  const action = async () => {
    if (currentView !== "host-lobby" || currentPlayer) return;
    const { data: lobby, error: loadError } = await db.from("game_lobbies")
      .select("*").eq("code", code).single();
    if (loadError) throw loadError;
    const command = lobby.game_state?.music_window;
    if (lobby.status !== "waiting" || command?.request_id !== requestId || command.status === status) return;
    const { error } = await db.from("game_lobbies")
      .update({ game_state: { ...lobby.game_state, music_window: { ...command, status } } })
      .eq("id", lobby.id).eq("status", "waiting")
      .eq("game_state->music_window->>request_id", requestId);
    if (error) throw error;
  };
  const result = musicAckQueue.then(action);
  musicAckQueue = result.catch(() => {});
  return result;
}

function handleLobbyUpdate(code, lobby) {
  if (lobby.status === "started" || lobby.status === "finished") {
    if (currentPlayer) {
      if (currentView !== "phone-game") {
        showPhoneGameScreen(code);
      } else {
        renderPhoneGame();
      }
    } else {
      if (currentView !== "tablet-game") {
        showTabletGameScreen(code);
      } else {
        renderTabletGame();
      }
    }

    return;
  }

  if (currentView === "host-lobby") {
    renderHostLobby(lobby.players || [], lobby.status);
    window.HitsterMusicSettings?.syncWindowLobby(lobby, true);
  }

  if (currentView === "phone-lobby" && currentPlayer) {
    const updatedPlayer = (lobby.players || []).find(
      player => player.id === currentPlayer.id
    );

    if (!updatedPlayer) {
      showRemovedPage();
      return;
    }

    const oldIsHost = currentPlayer.isHost;
    currentPlayer = updatedPlayer;

    if (oldIsHost !== updatedPlayer.isHost) {
      showJoinedPage(code);
    }
    if (updatedPlayer.isHost) window.HitsterMusicSettings?.syncWindowLobby(lobby, false);
  }
}

function showStartseite() {
  stopRealtime();

  currentPlayer = null;
  currentLobby = null;
  currentView = "home";

  document.body.classList.remove("board-active");
  app.classList.remove("lobby-screen");
  app.classList.remove("game-screen");

  app.innerHTML = `
    <div class="logo">♫</div>
    <p class="untertitel">DAS MUSIKSPIEL</p>
    <h1>Hitster <span>Digital</span></h1>

    <p class="beschreibung">
      Erkenne die Songs, ordne sie auf deiner Zeitleiste ein
      und finde heraus, wer die Musikgeschichte am besten kennt.
    </p>

    <button id="create-game">Spiel erstellen</button>

    <p class="hinweis">
      Ein Tablet als Spielzentrale – jeder spielt mit dem eigenen Smartphone.
    </p>
  `;

  document.querySelector("#create-game")
    .addEventListener("click", createGame);
}


// ==========================================
// SPIEL ERSTELLEN
// ==========================================

async function createGame() {
  app.innerHTML = `
    <div class="logo">♫</div>
    <p class="untertitel">SPIEL WIRD ERSTELLT</p>
    <h1>Einen Moment ...</h1>
  `;

  try {
    const code = createGameCode();

    const { data, error } = await db
      .from("game_lobbies")
      .insert({
        code,
        players: []
      })
      .select()
      .single();

    if (error) throw error;

    currentLobby = data;

    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("host", code);
    history.pushState({}, "", url);

    showHostLobby(code);

  } catch (error) {
    console.error(error);
    showError(error.message);
  }
}

function showError(message) {
  app.innerHTML = `
    <h1>Fehler</h1>
    <p class="beschreibung">${escapeHtml(message)}</p>
    <button id="back-home">Zurück</button>
  `;

  document.querySelector("#back-home")
    .addEventListener("click", showStartseite);
}


// ==========================================
// TABLET – LOBBY
// ==========================================

async function showHostLobby(code) {
  stopRealtime();
  currentView = "host-lobby";

  app.classList.add("lobby-screen");
  app.classList.remove("game-screen");

  app.innerHTML = `
    <div class="lobby-layout">
      <section class="qr-section">
        <p class="untertitel">SPIELZENTRALE</p>
        <h1>Deine Lobby</h1>

        <p class="beschreibung">
          Scanne den QR-Code mit deinem Smartphone,
          um dem Spiel beizutreten.
        </p>

        <div id="qrcode"></div>

        <p class="hinweis">ODER GIB DEN SPIELCODE EIN</p>
        <div class="game-code">${escapeHtml(code)}</div>
      </section>

      <section class="players-section">
        <p class="untertitel">SPIELRUNDE</p>
        <h2>Spieler</h2>

        <div id="player-list" class="player-list">
          <p class="hinweis">Warte auf Spieler ...</p>
          </div>

        <p id="host-status" class="hinweis">
          Sobald Spieler beitreten, erscheinen sie hier.
        </p>
      </section>
    </div>
  `;
  const musicWindowContainer = document.createElement("div");

  document.querySelector(".players-section")
    .appendChild(musicWindowContainer);

  window.HitsterMusicSettings?.mountWindowLobby(
    musicWindowContainer,
    code,
    { ack: (requestId, status) => acknowledgeMusicWindow(code, requestId, status) }
  );
  const joinUrl = new URL(location.href);
  joinUrl.search = "";
  joinUrl.searchParams.set("join", code);

  new QRCode(document.querySelector("#qrcode"), {
    text: joinUrl.toString(),
    width: 220,
    height: 220,
    colorDark: "#10131c",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.H
  });

  try {
    const lobby = await loadLobby(code);

    if (lobby.status === "started" || lobby.status === "finished") {
      showTabletGameScreen(code);
      return;
    }

    renderHostLobby(lobby.players || [], lobby.status);
    window.HitsterMusicSettings?.syncWindowLobby(lobby, true);

    subscribeToLobby(code);
  } catch (error) {
    console.error(error);
    showError(error.message);
  }
}

function renderHostLobby(players, status) {
  const list = document.querySelector("#player-list");
  const statusText = document.querySelector("#host-status");

  if (!list) return;

  if (!players.length) {
    list.innerHTML = `
      <p class="hinweis">Noch keine Spieler beigetreten.</p>
    `;
  } else {
    list.innerHTML = players.map((player, index) => `
      <div class="player-item">
        <span>${index + 1}. ${escapeHtml(player.name)}</span>
        ${
          player.isHost
            ? '<span class="host-label">SPIELLEITER</span>'
            : ""
        }
      </div>
    `).join("");
  }

  if (statusText) {
    statusText.textContent =
      players.length + (players.length === 1 ? " Spieler" : " Spieler") +
      " in der Lobby";
  }
}


// ==========================================
// SMARTPHONE – BEITRITT
// ==========================================

function showJoinPage(code) {
  stopRealtime();
  currentView = "join-page";

  app.classList.remove("lobby-screen");
  app.classList.remove("game-screen");

  app.innerHTML = `
    <div class="logo">♫</div>
    <p class="untertitel">DU BIST DABEI</p>
    <h1>Spiel beitreten</h1>

    <p class="beschreibung">
      Gib deinen Namen ein, damit dich die anderen Spieler erkennen.
    </p>

    <label for="player-name">Dein Spielername</label>

    <input
      id="player-name"
      type="text"
      placeholder="Dein Name"
      maxlength="20"
      autocomplete="nickname"
    >

    <button id="join-game">Spiel beitreten</button>
    <p id="lobby-message" class="hinweis"></p>
  `;

  document.querySelector("#join-game")
    .addEventListener("click", () => joinGame(code));

  document.querySelector("#player-name")
    .addEventListener("keydown", event => {
      if (event.key === "Enter") joinGame(code);
    });
}

async function joinGame(code) {
  const nameInput = document.querySelector("#player-name");
  const name = nameInput.value.trim();

  if (!name) {
    document.querySelector("#lobby-message").textContent =
      "Bitte gib zuerst deinen Namen ein.";
    nameInput.focus();
    return;
  }

  const button = document.querySelector("#join-game");
  button.disabled = true;
  button.textContent = "Beitritt läuft ...";

  try {
    const lobby = await loadLobby(code);

    if (lobby.status !== "waiting") {
      throw new Error("Das Spiel hat bereits begonnen.");
    }

    const playerId = getPlayerId();
    const players = lobby.players || [];

    const existingPlayer = players.find(
      player => player.id === playerId
    );

    if (existingPlayer) {
      currentPlayer = existingPlayer;
      showJoinedPage(code);
      return;
    }

    const newPlayer = {
      id: playerId,
      name,
      isHost: players.length === 0
    };

    players.push(newPlayer);

    const { data: updatedLobby, error } = await db
      .from("game_lobbies")
      .update({ players })
      .eq("id", lobby.id)
      .select()
      .single();

    if (error) throw error;

    currentPlayer = newPlayer;
    currentLobby = updatedLobby;

    showJoinedPage(code);

  } catch (error) {
    console.error(error);

    const message = document.querySelector("#lobby-message");
    if (message) message.textContent = error.message;

    button.disabled = false;
    button.textContent = "Spiel beitreten";
  }
}


// ==========================================
// SMARTPHONE – LOBBY
// ==========================================


function showJoinedPage(code) {
  stopRealtime();
  currentView = "phone-lobby";

  app.classList.remove("lobby-screen");
  app.classList.remove("game-screen");

  const isHost = currentPlayer && currentPlayer.isHost;

  app.innerHTML = `
    <div class="logo">♫</div>
    <p class="untertitel">DU BIST DABEI</p>
    <h1>Hallo, ${escapeHtml(currentPlayer.name)}!</h1>

    ${
      isHost
        ? `
          <div class="waiting-box">
            <h2>Du bist Spieler 1</h2>
            <p>Du bist der Spielleiter und kannst die Runde starten.</p>
          </div>

          <label for="target-cards">Karten zum Sieg</label>

          <select id="target-cards">
            <option value="5">5 Karten</option>
            <option value="10" selected>10 Karten</option>
            <option value="15">15 Karten</option>
            <option value="20">20 Karten</option>
          </select>

          <div id="music-settings"></div>

          <button id="start-game">Spiel starten</button>
        `
        : `
          <div class="waiting-box">
            <h2>Warte auf den Spielstart</h2>
            <p>Der Spielleiter startet das Spiel, sobald alle bereit sind.</p>
          </div>
        `
    }

    <button id="leave-game" class="secondary">
      Lobby verlassen
    </button>
  `;

  if (isHost) {
    window.HitsterMusicSettings?.mount(
      document.querySelector("#music-settings"),
      code,
      { send: command => sendMusicWindowRequest(code, command) }
    );

    document.querySelector("#start-game")
      .addEventListener("click", () => {
        const target = Number(
          document.querySelector("#target-cards").value
        );

        startGame(code, target);
      });
  }

  document.querySelector("#leave-game")
    .addEventListener("click", () => leaveLobby(code));

  subscribeToLobby(code);
}



// ==========================================
// SPIELSTART – KARTENSTAPEL ERSTELLEN
// ==========================================


async function startGame(code, targetCards = 10) {
  if (!currentPlayer || !currentPlayer.isHost) return;

  const button = document.querySelector("#start-game");

  if (button) {
    button.disabled = true;
    button.textContent = "Spiel startet ...";
  }

  try {
    const lobby = await loadLobby(code);
    const players = lobby.players || [];

    if (!players.length) {
      throw new Error("Es sind keine Spieler in der Lobby.");
    }

    if (!Array.isArray(window.songs) || window.songs.length < players.length + 1) {
      throw new Error("Die Songliste konnte nicht richtig geladen werden.");
    }

    if (![5, 10, 15, 20].includes(targetCards)) {
      throw new Error("Ungültige Zielanzahl.");
    }

    const playbackMode = window.HitsterMusicSettings?.getPlaybackMode() || "app";
    if (playbackMode === "window" && (lobby.game_state?.music_window?.action !== "open" || lobby.game_state.music_window.status !== "open" || lobby.game_state.music_window.request_id !== window.HitsterMusicSettings?.getWindowRequestId())) {
      throw new Error("Bitte zuerst das Spotify-Fenster auf der Spielzentrale öffnen und auf die Rückmeldung am Handy warten.");
    }

    // Songs mischen
    const deck = shuffleArray(window.songs);

    // Jeder Spieler erhält eine zufällige Startkarte
    const timelines = {};

    players.forEach(player => {
      timelines[player.id] = [deck.pop()];
    });

    // Erste Karte für den ersten Spielzug ziehen
    const firstCard = deck.pop();

    const currentCard = {
      song: firstCard,
      player_id: players[0].id,
      position: null,
      revealed: false,
      correct: null
    };

    const { error } = await db
      .from("game_lobbies")
      .update({
        status: "started",
        current_player_index: 0,
        timelines,
        current_card: currentCard,
        game_deck: deck,
        round_number: 1,

        // Neue Spieleinstellungen
        game_state: {
          target_cards: targetCards,
          music_playback: playbackMode,
          phase: "normal",
          finishing_players: [],
          tiebreak_players: [],
          tiebreak_round: 0,
          first_target_player: null
        }
      })
      .eq("code", code);

    if (error) throw error;

  } catch (error) {
    console.error(error);
    alert("Das Spiel konnte nicht gestartet werden: " + error.message);

    if (button) {
      button.disabled = false;
      button.textContent = "Spiel starten";
    }
  }
}



// ==========================================
// TABLET – SPIELANSICHT
// ==========================================


async function showTabletGameScreen(code) {
  stopRealtime();
  currentView = "tablet-game";
  currentPlayer = null;

  app.classList.remove("startseite");
  app.classList.remove("lobby-screen");
  app.classList.add("game-screen");

  try {
    await loadLobby(code);
    renderTabletGame();
    subscribeToLobby(code);
  } catch (error) {
    console.error(error);
    showError(error.message);
  }
}

function renderTabletGame() {
  document.body.classList.add("board-active");
  const lobby = currentLobby;
  if (!lobby) return;

  window.HitsterMusicSettings?.syncWindowGame(lobby);

  const players = lobby.players || [];
  const timelines = lobby.timelines || {};
  const playerIndex = lobby.current_player_index || 0;
  const activePlayer = players[playerIndex];
  const currentCard = lobby.current_card;
  const turnKey = getBoardTurnKey(lobby);
  let threeBoard = document.querySelector("#three-board");

  // Während einer Animation den neuesten Zustand in currentLobby behalten.
  // Erst nach dem Teleport wird der nächste Spielzug gezeichnet.
  if (threeBoard?.dataset.revealInProgress === "1" ||
      threeBoard?.dataset.startDealDone === "0") return;

  if (lobby.status === "finished" && (!threeBoard || !currentCard?.revealed ||
      threeBoard.dataset.lastRevealKey === turnKey)) {
    app.innerHTML = `
      <div class="arena-screen">
        <div class="arena-finished">
          <h1>Spiel beendet!</h1>
          <p>Vielen Dank fürs Mitspielen.</p>
          <button type="button" id="new-game-same-window">Neues Spiel erstellen</button>
          <p class="hinweis">Die Spielzentrale bleibt geöffnet. Alle Spieler treten der neuen Lobby bei.</p>
        </div>
      </div>`;
    document.querySelector("#new-game-same-window").addEventListener("click", () => {
      if (currentView !== "tablet-game" || currentLobby?.status !== "finished") return;
      showStartseite(); // Alte Verbindung trennen, ohne die Seite neu zu laden.
      createGame();
    }, { once: true });
    return;
  }
  if (!activePlayer || !players.length) return;

  if (!threeBoard) {
    app.innerHTML = `<div id="three-board" class="three-board"></div>`;
    threeBoard = document.querySelector("#three-board");
  }
  if (!threeBoard.querySelector(".ntb-root")) window.init3DBoard(threeBoard);

  const cardsForBoard = [];
  players.forEach((player, pIdx) => {
    (timelines[player.id] || []).forEach((song, cIdx) => {
      cardsForBoard.push({ ...song,
        id: song.id ?? `p${pIdx}-c${cIdx}`,
        playerIndex: pIdx, sideIndex: pIdx, hidden: false,
        timelineIndex: cIdx,
        colorIndex: Math.abs(Number(song.id) || (pIdx + cIdx)) % 5
      });
    });
  });

  // Startkarten werden nur einmal verteilt; bei späterem Wiedereinstieg
  // direkt den aktuellen Spielstand anzeigen.
  if (threeBoard.dataset.startDealDone !== "1") {
    const freshGame = lobby.status === "started" && (lobby.round_number || 1) === 1 &&
      playerIndex === 0 && currentCard && !currentCard.revealed &&
      currentCard.position === null && players.every(p => (timelines[p.id] || []).length === 1);
    if (freshGame && typeof window.dealStartingCardsFromCenter === "function") {
      threeBoard.dataset.startDealDone = "0";
      window.setBoardCards([], -1, players.length);
      const starterQueue = [{
        ...timelines[activePlayer.id][0],
        playerIndex: playerIndex,
        sideIndex: playerIndex
      }];
      window.dealStartingCardsFromCenter(starterQueue, players.length, () => {
        threeBoard.dataset.startDealDone = "1";
        renderTabletGame();
      });
      return;
    }
    threeBoard.dataset.startDealDone = "1";
  }

  const revealPending = Boolean(currentCard?.revealed && threeBoard.dataset.lastRevealKey !== turnKey);
  // Die Datenbank enthält die gewonnene Karte bereits. Vor dem Teleport
  // wird genau diese Karte aus der visuellen Liste herausgefiltert.
  const displayCards = revealPending && currentCard.correct
    ? cardsForBoard.filter(c => !(c.playerIndex === playerIndex && c.timelineIndex === currentCard.position))
    : cardsForBoard;
  const playersWithScore = players.map((player, pIdx) => {
    const count = displayCards.filter(c => c.playerIndex === pIdx).length;
    return { ...player, name: player.name || "Spieler", score: count, cardsCount: count };
  });

  const turnChanged = threeBoard.dataset.lastTurnKey !== turnKey;
  if (turnChanged) {
    threeBoard.dataset.lastTurnKey = turnKey;
    delete threeBoard.dataset.lastThreeCardStateKey;
    window.clearBoardGuess();
  }
  window.setBoardTurnState({
    playerCount: players.length,
    activePlayerIndex: playerIndex,
    players: playersWithScore,
    roundNumber: lobby.round_number || 1,
    gameCode: lobby.code || "",
    targetCards: lobby.game_state?.target_cards || 10
  });
  const boardSyncKey = JSON.stringify([playerIndex, displayCards]);
  if (threeBoard.dataset.lastBoardSyncKey !== boardSyncKey || turnChanged) {
    threeBoard.dataset.lastBoardSyncKey = boardSyncKey;
    window.setBoardCards(displayCards, playerIndex, players.length);
  }

  if (!currentCard?.song) return;
  if (revealPending) {
    threeBoard.dataset.revealInProgress = "1";
    window.placeGuessCardInSlot(currentCard.position, currentCard.song);
    window.resolvePlacedCard(Boolean(currentCard.correct), currentCard.song, () => {
      threeBoard.dataset.lastRevealKey = turnKey;
      delete threeBoard.dataset.revealInProgress;
      renderTabletGame();
    }, cardsForBoard);
    return;
  }
  if (currentCard.revealed) {
    scheduleAutomaticNextTurn(threeBoard, turnKey);
    return;
  }
  const stateKey = JSON.stringify([turnKey, currentCard.position]);
  if (threeBoard.dataset.lastThreeCardStateKey === stateKey) return;
  threeBoard.dataset.lastThreeCardStateKey = stateKey;
  if (Number.isInteger(currentCard.position)) {
    window.placeGuessCardInSlot(currentCard.position, currentCard.song);
  } else {
    window.showGuessCardOnTable(currentCard.song);
  }
}


// ==========================================
// SMARTPHONE – SPIELANSICHT
// ==========================================


async function showPhoneGameScreen(code) {
  stopRealtime();
  currentView = "phone-game";
  selectedCard = false;

  app.classList.remove("startseite");
  app.classList.remove("lobby-screen");
  app.classList.add("game-screen");

  try {
    await loadLobby(code);
    renderPhoneGame();
    subscribeToLobby(code);
  } catch (error) {
    console.error(error);
    showError(error.message);
  }
}


function renderPhoneGame() {
  const lobby = currentLobby;
  if (!lobby || !currentPlayer) return;

  const players = lobby.players || [];
  const timelines = lobby.timelines || {};
  const playerIndex = lobby.current_player_index || 0;
  const activePlayer = players[playerIndex];
  const isMyTurn = activePlayer && activePlayer.id === currentPlayer.id;
  const timeline = timelines[currentPlayer.id] || [];
  const currentCard = lobby.current_card;

  if (lobby.status === "finished") {
    app.innerHTML = `
      <div class="phone-game">
        <div class="logo">♫</div>
        <p class="untertitel">HITSTER DIGITAL</p>
       <h1>Spiel beendet!</h1>
        <p class="beschreibung">Vielen Dank fürs Mitspielen!</p>
      </div>
    `;

    window.HitsterMusicSettings?.syncGame(
      lobby,
      currentPlayer
    );

    return;
  }

  if (!activePlayer) return;

  let turnContent = "";

  if (currentCard && currentCard.revealed) {
    turnContent = `
      <div class="reveal-panel ${currentCard.correct ? "correct" : "incorrect"}">
        <p class="untertitel">AUFGELÖST</p>
        <h2>${escapeHtml(currentCard.song.title)}</h2>
        <p>${escapeHtml(currentCard.song.artist)}</p>
        <div class="reveal-year">${currentCard.song.year}</div>
        <strong>
          ${currentCard.correct ? "Richtig eingeordnet!" : "Leider falsch eingeordnet"}
        </strong>
      </div>

      <p class="waiting-note">Der nächste Spielzug startet automatisch.</p>
    `;
  } else if (isMyTurn) {
    turnContent = `
      <div class="phone-turn-panel">
        <p class="untertitel">DEIN SPIELZUG</p>
        <h2>Neue Karte</h2>
        <p>Ordne die verdeckte Karte an der passenden Stelle ein.</p>

       <div class="new-game-card">
  <div class="record-icon">♫</div>
  <strong>Neue Karte</strong>
  <span>Wähle eine Lücke in deiner Zeitleiste</span>
</div>

        <p class="placement-help">
          ${
            currentCard && currentCard.position !== null
              ? "Position ausgewählt. Du kannst jetzt auflösen."
              : "Tippe auf die gewünschte Lücke in deiner Zeitleiste."
          }
        </p>

        <button id="resolve-card"
          ${!currentCard || currentCard.position === null ? "disabled" : ""}>
          Auflösen
        </button>
      </div>
    `;
  } else {
    turnContent = `
      <div class="waiting-box">
        <h2>${escapeHtml(activePlayer.name)} ist am Zug</h2>
        <p>Du bist als Nächstes dran. Deine Zeitleiste bleibt hier sichtbar.</p>
      </div>
    `;
  }

  app.innerHTML = `
    <div class="phone-game">
      <header class="phone-game-header">
        <div>
          <p class="untertitel">HITSTER DIGITAL</p>
          <h1>Deine Zeitleiste</h1>
        </div>
        <div class="round-label">RUNDE ${lobby.round_number || 1}</div>
      </header>

      <div class="phone-turn-status ${isMyTurn ? "my-turn" : ""}">
        ${
          isMyTurn
            ? "Du bist jetzt an der Reihe!"
            : "Am Zug: " + escapeHtml(activePlayer.name)
        }
      </div>

      ${turnContent}

      <section class="phone-timeline-section">
        <div class="section-heading">
          <h2>Deine Karten</h2>
          <span>${timeline.length} Karten</span>
        </div>

        <div class="timeline-vertical">
          ${
            isMyTurn && currentCard && !currentCard.revealed
              ? timeline.map((song, index) => `
                  ${renderTimelineSlot(index, currentCard.position)}
                  ${renderTimelineCard(song, index)}
                `).join("") +
                renderTimelineSlot(timeline.length, currentCard.position)
              : timeline.map((song, index) =>
                  renderTimelineCard(song, index)
                ).join("")
          }
        </div>
      </section>
    </div>
  `;

  attachPhoneGameEvents(lobby);

  window.HitsterMusicSettings?.syncGame(
    lobby,
    currentPlayer
  );
}


function renderTimelineCard(song, index) {
  return `
    <div class="phone-timeline-card">
      <span class="timeline-card-number">${index + 1}</span>
      <div>
        <span class="card-artist">${escapeHtml(song.artist)}</span>
        <strong class="card-year">${song.year}</strong>
        <span class="card-title">${escapeHtml(song.title)}</span>
      </div>
    </div>
  `;
}


function renderTimelineSlot(position, selectedPosition) {
  const isPlaced = selectedPosition === position;

  return `
    <button
      class="timeline-slot ${isPlaced ? "placed" : ""}"
      data-position="${position}"
      type="button"
    >
      ${isPlaced ? "✓ Ausgewählt" : "+"}
    </button>
  `;
}


// ==========================================
// SMARTPHONE – KARTE VERSCHIEBEN
// ==========================================

function attachPhoneGameEvents(lobby) {
  // Gewünschte Lücke direkt auswählen
  document.querySelectorAll(".timeline-slot").forEach(slot => {
    slot.addEventListener("click", () => {
      placeCardAt(Number(slot.dataset.position));
    });
  });

  // Karte auflösen
  const resolveButton = document.querySelector("#resolve-card");

  if (resolveButton) {
    resolveButton.addEventListener("click", resolveCard);
  }

}

async function placeCardAt(position) {
  if (!currentLobby || !currentPlayer) return;

  const lobby = currentLobby;
  const players = lobby.players || [];
  const activePlayer = players[lobby.current_player_index || 0];

  // Nur der aktive Spieler darf eine Position auswählen
  if (!activePlayer || activePlayer.id !== currentPlayer.id) return;

  const card = lobby.current_card;

  if (!card || card.revealed) return;

  const updatedCard = {
    ...card,
    position: position
  };

  const { error } = await db
    .from("game_lobbies")
    .update({ current_card: updatedCard })
    .eq("code", lobby.code);

  if (error) {
    console.error(error);
    alert("Die Position konnte nicht gespeichert werden.");
    return;
  }

  // Lokale Anzeige aktualisieren
  currentLobby.current_card = updatedCard;
  renderPhoneGame();
}

// ==========================================
// KARTE AUFLÖSEN UND PRÜFEN
// ==========================================


async function resolveCard() {
  if (!currentPlayer || !currentLobby) return;

  try {
    const lobby = await loadLobby(currentLobby.code);
    const players = lobby.players || [];
    const playerIndex = lobby.current_player_index || 0;
    const activePlayer = players[playerIndex];
    const card = lobby.current_card;

    if (!activePlayer || activePlayer.id !== currentPlayer.id) {
      return;
    }

    if (!card || card.position === null || card.revealed) {
      return;
    }

    const timelines = { ...(lobby.timelines || {}) };
    const timeline = [...(timelines[currentPlayer.id] || [])];
    const position = card.position;
    const year = Number(card.song.year);

    const previousSong = position > 0
      ? timeline[position - 1]
      : null;

    const nextSong = position < timeline.length
      ? timeline[position]
      : null;

    const afterPrevious =
      !previousSong || year >= Number(previousSong.year);

    const beforeNext =
      !nextSong || year <= Number(nextSong.year);

    const correct = afterPrevious && beforeNext;

    // Richtige Karte in die Zeitleiste aufnehmen
    if (correct) {
      timeline.splice(position, 0, card.song);
      timelines[currentPlayer.id] = timeline;
    }

    const updatedCard = {
      ...card,
      revealed: true,
      correct
    };

    const gameState = {
      ...(lobby.game_state || {})
    };

    const targetCards = Number(gameState.target_cards || 10);

    // ------------------------------------------
    // ERREICHT EIN SPIELER ALS ERSTER DIE ZIELZAHL?
    // ------------------------------------------

    if (
      correct &&
      gameState.phase === "normal" &&
      timeline.length >= targetCards
    ) {
      const remainingPlayers = [];

      // Nur Spieler NACH dem aktuellen Spieler berücksichtigen.
      // Kein Zurückspringen zum Anfang der Spielerliste!
      for (let i = playerIndex + 1; i < players.length; i++) {
        remainingPlayers.push(players[i].id);
      }

      gameState.first_target_player = currentPlayer.id;

      // ------------------------------------------
      // FALL 1: ES KOMMEN NOCH SPIELER
      // ------------------------------------------

      if (remainingPlayers.length > 0) {
        gameState.phase = "finishing";
        gameState.finishing_players = remainingPlayers;
        gameState.tiebreak_players = [];
        gameState.tiebreak_round = 0;

        const { error } = await db
          .from("game_lobbies")
          .update({
            timelines,
            current_card: updatedCard,
            game_state: gameState
          })
          .eq("code", lobby.code);

        if (error) throw error;

        return;
      }

      // ------------------------------------------
      // FALL 2: AKTUELLER SPIELER IST DER LETZTE
      // ------------------------------------------

      const ranking = players
        .map(player => ({
          player_id: player.id,
          name: player.name,
          cards: (timelines[player.id] || []).length
        }))
        .sort((a, b) => b.cards - a.cards);

      const highestScore = ranking[0]?.cards || 0;

      const winners = ranking
        .filter(player => player.cards === highestScore)
        .map(player => player.player_id);

      gameState.phase = "finished";
      gameState.ranking = ranking;
      gameState.winners = winners;
      gameState.finishing_players = [];
      gameState.tiebreak_players = [];

      const { error } = await db
        .from("game_lobbies")
        .update({
          timelines,
          current_card: updatedCard,
          status: "finished",
          game_state: gameState
        })
        .eq("code", lobby.code);

      if (error) throw error;

      return;
    }

    // ------------------------------------------
    // NORMALE AUFLÖSUNG
    // ------------------------------------------

    const { error } = await db
      .from("game_lobbies")
      .update({
        timelines,
        current_card: updatedCard,
        game_state: gameState
      })
      .eq("code", lobby.code);

    if (error) throw error;

  } catch (error) {
    console.error(error);
    alert("Die Karte konnte nicht aufgelöst werden: " + error.message);
  }
}


// ==========================================
// NÄCHSTER SPIELER
// ==========================================


function getBoardTurnKey(lobby) {
  const song = lobby?.current_card?.song;
  return JSON.stringify([lobby?.id || lobby?.code, lobby?.round_number || 1,
    lobby?.current_player_index || 0, song?.id ?? song?.spotifyId ?? song?.title ?? null]);
}

// Nur die Spielzentrale startet den nächsten Zug – nach vollständiger Animation.
function scheduleAutomaticNextTurn(board, turnKey) {
  if (currentLobby?.status !== "started" || !currentLobby?.current_card?.revealed ||
      board.dataset.lastRevealKey !== turnKey || board.dataset.autoNextTurnKey === turnKey) return;
  board.dataset.autoNextTurnKey = turnKey;

  function isStillCurrent() {
    return currentView === "tablet-game" && !currentPlayer &&
      document.querySelector("#three-board") === board &&
      currentLobby?.status === "started" && currentLobby?.current_card?.revealed &&
      getBoardTurnKey(currentLobby) === turnKey;
  }

  async function advance(attempt = 1) {
    if (!isStillCurrent()) return;
    const ok = await nextTurn(turnKey);
    if (ok === false && isStillCurrent()) {
      if (attempt < 3) {
        setTimeout(() => advance(attempt + 1), 3000);
      } else {
        alert("Der automatische Spielerwechsel ist fehlgeschlagen. Bitte lade die Spielzentrale neu.");
      }
    }
  }

  setTimeout(advance, AUTO_NEXT_TURN_DELAY);
}

async function nextTurn(expectedTurnKey) {
  if (currentView !== "tablet-game" || currentPlayer || !currentLobby ||
      currentLobby.status !== "started" || !currentLobby.current_card?.revealed ||
      getBoardTurnKey(currentLobby) !== expectedTurnKey) return;

  try {
    const code = currentLobby.code;
    const { data: lobby, error: loadError } = await db.from("game_lobbies")
      .select("*").eq("code", code).single();
    if (loadError) throw loadError;
    if (!lobby || lobby.status !== "started" || !lobby.current_card?.revealed ||
        getBoardTurnKey(lobby) !== expectedTurnKey || currentView !== "tablet-game" ||
        currentPlayer || getBoardTurnKey(currentLobby) !== expectedTurnKey) return;
    const players = lobby.players || [];
    const deck = [...(lobby.game_deck || [])];
    const timelines = lobby.timelines || {};
    const gameState = { ...(lobby.game_state || {}) };

    if (!lobby.current_card || !lobby.current_card.revealed) {
      throw new Error("Die aktuelle Karte muss zuerst aufgelöst werden.");
    }

    const oldIndex = lobby.current_player_index || 0;
    const currentPlayerId = players[oldIndex]?.id;

    // Rangliste erstellen
    function getRanking() {
      return players
        .map(player => ({
          player_id: player.id,
          name: player.name,
          cards: (timelines[player.id] || []).length
        }))
        .sort((a, b) => b.cards - a.cards);
    }

    // Spiel beenden
    async function finishGame() {
      const ranking = getRanking();
      const highestScore = ranking[0]?.cards || 0;

      const winners = ranking
        .filter(player => player.cards === highestScore)
        .map(player => player.player_id);

      gameState.phase = "finished";
      gameState.ranking = ranking;
      gameState.winners = winners;
      gameState.finishing_players = [];
      gameState.tiebreak_players = [];

      const { error } = await db
        .from("game_lobbies")
        .update({
          status: "finished",
          current_card: null,
          game_state: gameState
        })
        .eq("code", lobby.code)
        .eq("status", "started")
        .eq("current_card", JSON.stringify(lobby.current_card));

      if (error) throw error;
    }

    // Spieler in Zugreihenfolge sortieren
    function orderPlayersAfter(index, eligibleIds) {
      const ordered = [];

      for (let i = 1; i <= players.length; i++) {
        const player = players[(index + i) % players.length];

        if (player && eligibleIds.includes(player.id)) {
          ordered.push(player.id);
        }
      }

      return ordered;
    }

    let nextPlayerId = null;
    let newRound = lobby.round_number || 1;

    // ------------------------------------------
    // NORMALE SPIELRUNDE
    // ------------------------------------------

    if (gameState.phase === "normal" || !gameState.phase) {
      const nextIndex = (oldIndex + 1) % players.length;

      nextPlayerId = players[nextIndex]?.id;

      if (nextIndex === 0) {
        newRound++;
      }
    }

    // ------------------------------------------
    // LETZTE REGULÄRE RUNDE
    // ------------------------------------------

    else if (gameState.phase === "finishing") {
      const remainingPlayers = (
        gameState.finishing_players || []
      ).filter(id => id !== currentPlayerId);

      gameState.finishing_players = remainingPlayers;

      if (remainingPlayers.length > 0) {
        nextPlayerId = remainingPlayers[0];
      } else {
        const ranking = getRanking();
        const highestScore = ranking[0]?.cards || 0;

        const leaders = ranking
          .filter(player => player.cards === highestScore)
          .map(player => player.player_id);

        // Eindeutiger Sieger
        if (leaders.length <= 1) {
          await finishGame();
          return;
        }

        // Gleichstand: Stechrunde starten
        gameState.phase = "tiebreak";
        gameState.tiebreak_round = 1;

        gameState.tiebreak_players =
          orderPlayersAfter(oldIndex, leaders);

        nextPlayerId = gameState.tiebreak_players[0];
      }
    }

    // ------------------------------------------
    // STECHRUNDEN
    // ------------------------------------------

    else if (gameState.phase === "tiebreak") {
      const remainingPlayers = (
        gameState.tiebreak_players || []
      ).filter(id => id !== currentPlayerId);

      gameState.tiebreak_players = remainingPlayers;

      if (remainingPlayers.length > 0) {
        nextPlayerId = remainingPlayers[0];
      } else {
        const ranking = getRanking();
        const highestScore = ranking[0]?.cards || 0;

        const leaders = ranking
          .filter(player => player.cards === highestScore)
          .map(player => player.player_id);

        // Gleichstand aufgelöst
        if (leaders.length <= 1) {
          await finishGame();
          return;
        }

        // Gleichstand besteht: nächste Stechrunde
        gameState.tiebreak_round =
          (gameState.tiebreak_round || 1) + 1;

        gameState.tiebreak_players =
          orderPlayersAfter(oldIndex, leaders);

        nextPlayerId = gameState.tiebreak_players[0];
      }
    }

    // ------------------------------------------
    // NÄCHSTEN SPIELZUG VORBEREITEN
    // ------------------------------------------

    if (!nextPlayerId) {
      await finishGame();
      return;
    }

    if (!deck.length) {
      await finishGame();
      return;
    }

    const nextIndex = players.findIndex(
      player => player.id === nextPlayerId
    );

    if (nextIndex === -1) {
      throw new Error("Der nächste Spieler wurde nicht gefunden.");
    }

    const nextCard = deck.pop();

    const currentCard = {
      song: nextCard,
      player_id: nextPlayerId,
      position: null,
      revealed: false,
      correct: null
    };

    const { error } = await db
      .from("game_lobbies")
      .update({
        current_player_index: nextIndex,
        round_number: newRound,
        game_deck: deck,
        current_card: currentCard,
        game_state: gameState
      })
      .eq("code", lobby.code)
        .eq("status", "started")
        .eq("current_card", JSON.stringify(lobby.current_card));

    if (error) throw error;

  } catch (error) {
    console.error(error);
    return false;
  }
}



// ==========================================
// LOBBY VERLASSEN
// ==========================================

async function leaveLobby(code) {
  if (!currentPlayer || !currentLobby) return;

  try {
    const lobby = await loadLobby(code);

    let players = (lobby.players || []).filter(
      player => player.id !== currentPlayer.id
    );

    if (players.length > 0 && !players.some(player => player.isHost)) {
      players = players.map((player, index) => ({
        ...player,
        isHost: index === 0
      }));
    }

    const { error } = await db
      .from("game_lobbies")
      .update({ players })
      .eq("id", lobby.id);

    if (error) throw error;

    const url = new URL(location.href);
    url.search = "";
    history.pushState({}, "", url);

    showStartseite();

  } catch (error) {
    console.error(error);
    alert("Die Lobby konnte nicht verlassen werden.");
  }
}


// ==========================================
// SPIELER WURDE ENTFERNT
// ==========================================

function showRemovedPage() {
  stopRealtime();

  currentPlayer = null;
  currentLobby = null;
  currentView = "removed";

 document.body.classList.remove("board-active");
  app.classList.remove("lobby-screen");
  app.classList.remove("game-screen");

  app.innerHTML = `
    <div class="logo">♫</div>
    <h1>Lobby verlassen</h1>
    <p class="beschreibung">
      Du bist nicht mehr Teil dieser Spielrunde.
    </p>
    <button id="back-home">Zur Startseite</button>
  `;

  document.querySelector("#back-home")
    .addEventListener("click", showStartseite);
}


// ==========================================
// SEITE ANHAND DER URL ÖFFNEN
// ==========================================


async function openJoinLink(code) {
  try {
    const lobby = await loadLobby(code);
    const playerId = getPlayerId();

    const existingPlayer = (lobby.players || []).find(
      player => player.id === playerId
    );

    if (
      existingPlayer &&
      (lobby.status === "started" || lobby.status === "finished")
    ) {
      currentPlayer = existingPlayer;
      showPhoneGameScreen(code);
    } else {
      showJoinPage(code);
    }
  } catch (error) {
    console.error(error);
    showError(error.message);
  }
}

function initializeApp() {
  const params = new URLSearchParams(location.search);

  const hostCode = params.get("host");
  const joinCode = params.get("join");

  if (hostCode) {
    showHostLobby(hostCode);
  } else if (joinCode) {
    openJoinLink(joinCode);
  } else {
    showStartseite();
  }
}

initializeApp();
