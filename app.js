(() => {
  const $ = (id) => document.getElementById(id);

  const els = {
    exerciseCount: $("exercise-count"),
    startBtn: $("start-btn"),
    backBtn: $("back-btn"),
    roundLabel: $("round-label"),
    grid: $("grid"),
    finishBtn: $("finish-btn"),
    doneSummary: $("done-summary"),
    restartBtn: $("restart-btn"),
  };

  // Écrans
  const screens = {
    home: $("home"),
    mosaic: $("mosaic"),
    done: $("done"),
  };

  // État : repsRemaining[round][exerciseCol] = reps restantes
  let selected = [];        // 3 exercices sélectionnés
  let repsRemaining = [];   // 3 arrays de 3 valeurs
  let audioCtx = null;
  let wakeLock = null;

  // ---- Helpers ----
  function showScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove("active"));
    screens[name].classList.add("active");
  }

  // Beep audio + vibration
  function beep(times = 1, freq = 880) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      audioCtx.resume();
      for (let i = 0; i < times; i++) {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.frequency.value = freq;
        o.connect(g);
        g.connect(audioCtx.destination);
        const t = audioCtx.currentTime + i * 0.2;
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        o.start(t);
        o.stop(t + 0.18);
      }
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate(80);
  }

  // Wake lock (écran reste allumé)
  async function keepAwake(on) {
    try {
      if (on && "wakeLock" in navigator) {
        wakeLock = await navigator.wakeLock.request("screen");
      } else if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (e) {}
  }

  // Sélection aléatoire de 3 exercices
  function pickRandom() {
    const shuffled = [...EXERCISES].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3);
  }

  // Construire la grille mosaïque
  // 3 lignes = 3 rounds, 3 colonnes = les 3 exercices
  // Ligne 1 = round 1, Ligne 2 = round 2, Ligne 3 = round 3
  function buildGrid() {
    els.grid.innerHTML = "";
    repsRemaining = [];

    for (let r = 0; r < 3; r++) {
      repsRemaining[r] = [];

      for (let c = 0; c < 3; c++) {
        const ex = selected[c];
        repsRemaining[r][c] = ex.reps;

        const cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.round = r;
        cell.dataset.col = c;

        // Image
        const img = document.createElement("img");
        img.src = ex.image;
        img.alt = ex.name;
        img.loading = "lazy";
        img.onerror = () => {
          img.style.display = "none";
          const fb = document.createElement("div");
          fb.className = "fallback";
          fb.textContent = "🏋️\n" + ex.name;
          cell.appendChild(fb);
        };
        cell.appendChild(img);

        // Overlay info (nom + reps)
        const info = document.createElement("div");
        info.className = "cell-info";
        info.innerHTML = `
          <span class="cell-name">${ex.name}</span>
          <span class="cell-reps">${ex.reps}<small> reps</small></span>
        `;
        cell.appendChild(info);

        // Tip (conseil)
        if (ex.tip) {
          const tip = document.createElement("div");
          tip.className = "cell-tip";
          tip.textContent = ex.tip;
          cell.appendChild(tip);
        }

        // Click → décompter une répétition
        cell.addEventListener("click", () => {
          tapCell(r, c, cell);
        });

        els.grid.appendChild(cell);
      }
    }

    updateAllDisplays();
  }

  // Taper sur une cellule = -1 répétition
  function tapCell(round, col, cellEl) {
    if (repsRemaining[round][col] <= 0) return; // déjà terminée

    repsRemaining[round][col]--;
    beep(1, 660);

    // Mettre à jour l'affichage de cette cellule
    const repsEl = cellEl.querySelector(".cell-reps");
    if (repsEl) {
      const ex = selected[col];
      repsEl.innerHTML = `${repsRemaining[round][col]}<small> / ${ex.reps}</small>`;
    }

    // Si terminée
    if (repsRemaining[round][col] <= 0) {
      beep(2, 990);
      cellEl.classList.add("done");
      cellEl.classList.remove("active");

      // Vérifier si TOUTES les cellules de ce round sont terminées
      const roundDone = repsRemaining[round].every(v => v <= 0);

      if (roundDone) {
        // Vérifier si TOUTES les rounds sont terminés
        const allDone = repsRemaining.every(roundReps =>
          roundReps.every(v => v <= 0)
        );
        if (allDone) {
          finishSession();
        }
      }
    }
  }

  // Mettre à jour tous les affichages de reps
  function updateAllDisplays() {
    const cells = els.grid.querySelectorAll(".cell");
    cells.forEach(cell => {
      const r = parseInt(cell.dataset.round);
      const c = parseInt(cell.dataset.col);
      const repsEl = cell.querySelector(".cell-reps");
      const ex = selected[c];
      if (repsEl) {
        repsEl.innerHTML = `${repsRemaining[r][c]}<small> / ${ex.reps}</small>`;
      }
    });
  }

  function finishSession() {
    keepAwake(false);
    const names = selected.map(e => e.name).join(" × 3 ");
    els.doneSummary.textContent = `${names} — 3 rounds complétés !`;
    showScreen("done");
  }

  // ---- Démarrer une session ----
  function startSession() {
    selected = pickRandom();
    els.roundLabel.textContent = "3 exercices × 3 rounds";
    buildGrid();
    showScreen("mosaic");
    keepAwake(true);
  }

  // ---- Événements ----
  els.startBtn.addEventListener("click", () => {
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {}
    startSession();
  });

  els.finishBtn.addEventListener("click", () => {
    finishSession();
  });

  els.backBtn.addEventListener("click", () => {
    keepAwake(false);
    showScreen("home");
  });

  els.restartBtn.addEventListener("click", () => {
    startSession();
  });

  // Réactive le wake lock quand on revient sur l'app
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") keepAwake(true);
  });

  // ---- Init ----
  els.exerciseCount.textContent = `${EXERCISES.length} exercices disponibles dans votre liste`;
  showScreen("home");

  // Service worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js");
  }
})();
