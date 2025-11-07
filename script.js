document.addEventListener("DOMContentLoaded", () => {
  // ==================
  // GLOBAL LEADERBOARD (Live Firebase Sync)
  // ==================
  const leaderboardBtn = document.getElementById("leaderboard-btn");
  const leaderboardScreen = document.getElementById("leaderboard-screen");
  const leaderboardBody = document.getElementById("leaderboard-body");
  const leaderboardBack = document.getElementById("leaderboard-back");

  // Show leaderboard
  leaderboardBtn.addEventListener("click", () => {
    show("leaderboard-screen");
    startLeaderboardListener();
  });

  // Back button
  leaderboardBack.addEventListener("click", () => show("home"));

  // Keep a reference to unsubscribe function
  let leaderboardUnsub = null;

  function startLeaderboardListener() {
    if (!window._db) return console.warn("⚠️ Firebase not ready");

    // If already listening, stop old listener first
    if (leaderboardUnsub) leaderboardUnsub();

    const db = window._db;
    const leaderboardRef = window._ref(db, "leaderboard");

    // Use onValue for real-time updates
    const unsubscribe = window._onValue(leaderboardRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        leaderboardBody.innerHTML =
          "<tr><td colspan='3'>No players yet!</td></tr>";
        return;
      }

      const users = Object.values(data).sort((a, b) => b.points - a.points);

      leaderboardBody.innerHTML = "";
      users.slice(0, 10).forEach((u, i) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
        <td>${i + 1}</td>
        <td>${u.igname || u.username}</td>
        <td>${u.points}</td>
      `;
        leaderboardBody.appendChild(tr);
      });
    });

    leaderboardUnsub = unsubscribe;
  }

  let startTime = Date.now();

  setInterval(() => {
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    timePlayed = `${minutes}:${seconds.toString().padStart(2, "0")}`;
    localStorage.setItem(`${currentUser}_timePlayed`, timePlayed);

    saveUserRecord(
      currentUser,
      currentIgn,
      userPoints,
      rankSpan.textContent,
      level1Points,
      level2Points,
      level3Points,
      timePlayed
    );
  }, 10000); // update every 10 seconds

  // =====================================================
  // SAVE USER RECORD TO MASTER LIST (for Admin Dashboard)
  // =====================================================

  // ===============================
  // SAVE USER RECORD TO FIREBASE
  // ===============================
  async function saveUserRecord(
    username,
    igname,
    points,
    rank,
    level1,
    level2,
    level3,
    timePlayed
  ) {
    if (!window._db) return console.warn("⚠️ Firebase not ready");

    try {
      const db = window._db;
      const userPath = `leaderboard/${encodeURIComponent(igname)}`;
      await window._set(window._ref(db, userPath), {
        igname,
        username,
        points,
        rank,
        level1,
        level2,
        level3,
        timePlayed,
        updatedAt: new Date().toISOString(),
      });
      console.log("✅ User record updated:", igname);
    } catch (err) {
      console.error("🔥 Error saving to Firebase:", err);
    }
  }

  function startAccessCodeWatcher() {
    const ign = localStorage.getItem("eg_currentIgn");
    const code = localStorage.getItem("eg_accessCode");
    const deviceId = localStorage.getItem("eg_deviceId");

    if (!ign || !code) {
      alert("⚠️ You are not logged in. Redirecting...");
      window.location.href = "index.html";
      return;
    }

    // ===== Tester login: skip Firebase checks =====
    if (code === "TESTER123") {
      console.log("Tester login detected — skipping Firebase session checks.");
      // Initialize the game normally for testers
      startGameForTester(); // make sure this function exists
      return; // exit early
    }

    // ===== Normal player: attach Firebase watcher =====
    const codeRef = window._ref(window._db, "accessCodes/" + code);

    window._onValue(codeRef, (snapshot) => {
      const data = snapshot.val();

      if (!data) {
        alert("⚠️ Your session has expired or been revoked by the admin.");
        localStorage.clear();
        window.location.href = "index.html";
        return;
      }

      if (data.deviceId && data.deviceId !== deviceId) {
        alert("⚠️ Your code was used on another device.");
        localStorage.clear();
        window.location.href = "index.html";
        return;
      }

      if (!data.used) {
        alert("⚠️ Your access code is no longer valid.");
        localStorage.clear();
        window.location.href = "index.html";
        return;
      }
    });
  }

  document.getElementById("logout-btn").addEventListener("click", () => {
    alert("Logging out. You can resume with your same code later.");
    window.location.href = "index.html";
    // Notice we do NOT clear localStorage, so device remains linked
  });

  // ==========================
  // BACKGROUND MUSIC CONTROL
  // ==========================
  const bgMusic = document.getElementById("bg-music");
  const soundToggle = document.createElement("button");
  soundToggle.textContent = "Toggle Sound";
  soundToggle.style.display = "none"; // hidden by default (we’ll use Settings modal instead)

  // Start playing after any user interaction (bypass autoplay block)
  document.addEventListener(
    "click",
    () => {
      if (bgMusic.paused) {
        bgMusic.volume = 0.5; // 50% volume
        bgMusic.play().catch(() => {});
      }
    },
    { once: true }
  ); // runs only once

  // ==========================
  // SETTINGS MUSIC TOGGLE
  // ==========================
  const musicToggle = document.getElementById("music-toggle");

  musicToggle.addEventListener("change", () => {
    if (musicToggle.checked) {
      bgMusic.play().catch((err) => console.log(err));
      localStorage.setItem(`${currentUser}_music`, "true");
    } else {
      bgMusic.pause();
      localStorage.setItem(`${currentUser}_music`, "false");
    }
  });

  // On load, restore music state
  window.addEventListener("load", () => {
    const musicSaved = localStorage.getItem(`${currentUser}_music`);
    if (musicSaved === "false") {
      musicToggle.checked = false;
      bgMusic.pause();
    } else {
      musicToggle.checked = true;
      bgMusic.play().catch(() => {});
    }
  });

  // Restore previous state when reopening
  window.addEventListener("load", () => {
    const saved = localStorage.getItem("soundOn");
    if (saved === "false") {
      soundOn = false;
      bgMusic.pause();
    } else {
      soundOn = true;
      bgMusic.play().catch(() => {});
    }
  });

  // Display saved In-Game Name
  const profileBox = document.querySelector(".profile-box");
  const pointsSpan = document.getElementById("user-points");
  const rankSpan = document.getElementById("user-rank");

  // Read from localStorage using the same key as login
  const ign = localStorage.getItem("eg_currentIgn") || "Player"; // Default to "Player" if not set

  // Insert or update IG Name display (always put on top)
  if (profileBox) {
    // If an existing element was previously added, remove it first
    const existing = profileBox.querySelector(".profile-igname");
    if (existing) existing.remove();

    const ignLine = document.createElement("p");
    ignLine.className = "profile-igname";
    ignLine.innerHTML = `In-Game Name: <strong>${escapeHtml(ign)}</strong>`;
    ignLine.style.color = "#00ffff";
    ignLine.style.fontWeight = "700";
    ignLine.style.textShadow = "0 0 8px #00ffff";
    profileBox.insertBefore(ignLine, profileBox.firstChild);
  }

  // simple helper to avoid HTML injection
  function escapeHtml(str) {
    return str.replace(
      /[&<>"']/g,
      (m) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[m])
    );
  }

  // --- Simulated user points (for now, just to test the rank visuals) ---
  let userPoints = 0;

  const pointsDisplay = document.getElementById("user-points");

  function updateRank(points) {
    const rankSpan = document.getElementById("user-rank");
    const profileBox = document.querySelector(".profile-box");
    const centerBox = document.querySelector(".center-box");
    const ignLine = profileBox.querySelector(".profile-igname"); // ← in-game name element

    let rank = "Novice";
    let rankClass = "rank-novice";
    let glowColor = "#00ffff"; // default cyan glow

    if (points >= 50 && points < 150) {
      rank = "Apprentice";
      rankClass = "rank-apprentice";
      glowColor = "#7fff00"; // greenish glow
    } else if (points >= 150 && points < 300) {
      rank = "Adept";
      rankClass = "rank-adept";
      glowColor = "#ffcc00"; // gold glow
    } else if (points >= 300 && points < 500) {
      rank = "Expert";
      rankClass = "rank-expert";
      glowColor = "#ff66ff"; // magenta glow
    } else if (points >= 500) {
      rank = "Legend";
      rankClass = "rank-legend";
      glowColor = "#ff4500"; // fiery orange glow
    }

    rankSpan.textContent = rank;

    // Reset all rank classes first
    [profileBox, centerBox].forEach((el) => {
      el.classList.remove(
        "rank-novice",
        "rank-apprentice",
        "rank-adept",
        "rank-expert",
        "rank-legend"
      );
      el.classList.add(rankClass);
    });

    // 🌟 Apply glow to in-game name dynamically
    if (ignLine) {
      ignLine.style.color = glowColor;
      ignLine.style.textShadow = `0 0 8px ${glowColor}, 0 0 16px ${glowColor}`;
      ignLine.style.transition = "all 0.4s ease";
    }
  }

  // Manual testing: ↑ adds points, ↓ subtracts points
  document.addEventListener("keydown", (e) => {
    // Only enable manual testing for tester accounts
    const currentIgn = localStorage.getItem("eg_currentIgn");
    const currentCode = localStorage.getItem("eg_accessCode");

    if (currentIgn === "TESTER" && currentCode === "TESTER123") {
      // Manual testing: ↑ adds points, ↓ subtracts points
      document.addEventListener("keydown", (e) => {
        if (e.key === "ArrowUp") {
          userPoints += 50;
        } else if (e.key === "ArrowDown") {
          userPoints -= 50;
          if (userPoints < 0) userPoints = 0;
        }

        pointsDisplay.textContent = userPoints;
        updateRank(userPoints);
        saveProgress(); // <-- Save after updating
        saveUserRecord(
          currentUser,
          currentIgn,
          userPoints,
          rankSpan.textContent
        );
      });
    }

    pointsDisplay.textContent = userPoints;
    updateRank(userPoints);
    saveProgress(); // <-- Save after updating
    saveUserRecord(currentUser, currentIgn, userPoints, rankSpan.textContent);
  });

  const currentUser = localStorage.getItem("eg_currentUser") || "Guest";
  const currentIgn = localStorage.getItem("eg_currentIgn") || "Player";

  // --- LEVEL & TIME TRACKING ---
  let level1Points = parseInt(
    localStorage.getItem(`${currentUser}_level1`) || "0"
  );
  let level2Points = parseInt(
    localStorage.getItem(`${currentUser}_level2`) || "0"
  );
  let level3Points = parseInt(
    localStorage.getItem(`${currentUser}_level3`) || "0"
  );
  let timePlayed = localStorage.getItem(`${currentUser}_timePlayed`) || "0:00";

  saveUserRecord(currentUser, currentIgn, userPoints, rankSpan.textContent);

  // Load previous points
  const savedPoints = localStorage.getItem(`${currentUser}_points`);
  if (savedPoints) userPoints = parseInt(savedPoints);

  // Load previous rank
  const savedRank = localStorage.getItem(`${currentUser}_rank`);
  if (savedRank) updateRank(parseInt(savedPoints) || 0); // update glow and text

  // Save progress whenever points change
  function saveProgress() {
    localStorage.setItem(`${currentUser}_points`, userPoints);
    localStorage.setItem(`${currentUser}_rank`, rankSpan.textContent);

    // 🔹 Save level-specific progress
    localStorage.setItem(`${currentUser}_level1`, level1Points);
    localStorage.setItem(`${currentUser}_level2`, level2Points);
    localStorage.setItem(`${currentUser}_level3`, level3Points);
    localStorage.setItem(`${currentUser}_timePlayed`, timePlayed);

    // ✅ Update global record for Admin Dashboard
    const currentIgn =
      localStorage.getItem("eg_currentIgn") ||
      localStorage.getItem("eg_igname") ||
      "Player";

    saveUserRecord(
      currentUser,
      currentIgn,
      userPoints,
      rankSpan.textContent,
      level1Points,
      level2Points,
      level3Points,
      timePlayed
    );
  }

  // Display it in your game UI
  if (pointsDisplay) {
    pointsDisplay.textContent = userPoints;
  }

  updateRank(userPoints);

  const infoBtn = document.getElementById("info-btn");
  const infoModal = document.getElementById("info-modal");
  const closeInfo = document.getElementById("close-info");

  infoBtn.addEventListener("click", () => infoModal.classList.add("show"));
  closeInfo.addEventListener("click", () => infoModal.classList.remove("show"));
  window.addEventListener("click", (e) => {
    if (e.target === infoModal) infoModal.classList.remove("show");
  });

  // ==========================
  // SETTINGS MODAL (new)
  // ==========================
  const settingsBtn = document.getElementById("settings-btn");
  const settingsModal = document.getElementById("settings-modal");
  const closeSettings = document.getElementById("close-settings");

  // Open settings modal
  settingsBtn.addEventListener("click", () => {
    document.getElementById(
      "settings-level1"
    ).textContent = `Level 1 Points: ${level1Points}`;
    document.getElementById(
      "settings-level2"
    ).textContent = `Level 2 Points: ${level2Points}`;
    document.getElementById(
      "settings-level3"
    ).textContent = `Level 3 Points: ${level3Points}`;
    document.getElementById(
      "settings-time"
    ).textContent = `Time Played: ${timePlayed}`;

    if (infoModal.classList.contains("show"))
      infoModal.classList.remove("show");
    settingsModal.classList.add("show");
  });

  // Close with × button
  closeSettings.addEventListener("click", () => {
    settingsModal.classList.remove("show");
  });

  // Close when clicking outside modal content
  window.addEventListener("click", (e) => {
    // Only close if clicking the background (not the content)
    if (e.target === settingsModal) settingsModal.classList.remove("show");
  });

  // ===============================
  // STORY SCREEEEEEEEEEEEEEEEEEEEEN
  // ===============================
  const storyTextEl = document.getElementById("story-text");
  const storyScreen = document.getElementById("story-screen");
  const homeScreen = document.getElementById("home");

  const storyLines = [
    "Welcome to the mystical Kingdom of Exponentia.",
    "A land where numbers hold power.",
    "Where equations shape reality.",
    "For centuries, the Crystals of Power have maintained balance across the kingdom.",
    "But now… a shadow threatens Exponentia.",
    "Three ancient doors stand before you.",
    "Each guards a Crystal of Power.",
    "Only those who master the Laws of Exponents can unlock them.",
    "Your knowledge, logic, and courage will be tested.",
    "Prepare yourself…",
    "The journey to restore balance begins now.",
    "Inventors: Besinan, Dacera, Edullantes, Galindo, Mag-aso, Manual, Nodalo",
  ];

  let lineIndex = 0;
  const typingSpeed = 40;
  const dotDelay = 1000;
  let typingTimeout;
  let dotInterval;

  function typeSentence(sentence, callback) {
    clearTimeout(typingTimeout);
    clearInterval(dotInterval);

    storyTextEl.textContent = "";
    let i = 0;

    function typeChar() {
      if (i < sentence.length) {
        storyTextEl.textContent += sentence[i];
        i++;
        typingTimeout = setTimeout(typeChar, typingSpeed);
      } else {
        showLoadingDots(callback);
      }
    }

    typeChar();
  }

  function showLoadingDots(next) {
    const dots = document.createElement("span");
    dots.textContent = "";
    storyTextEl.appendChild(dots);

    let count = 0;
    dotInterval = setInterval(() => {
      dots.textContent += ".";
      count++;
      if (count === 3) {
        clearInterval(dotInterval);
        typingTimeout = setTimeout(next, dotDelay);
      }
    }, 300);
  }

  function playStory() {
    clearTimeout(typingTimeout);
    clearInterval(dotInterval);

    if (lineIndex < storyLines.length) {
      typeSentence(storyLines[lineIndex], () => {
        lineIndex++;
        playStory();
      });
    } else {
      fadeToHome();
    }
  }

  function fadeToHome() {
    storyScreen.style.transition = "opacity 1s ease";
    storyScreen.style.opacity = 0;
    setTimeout(() => {
      storyScreen.remove();
      document.getElementById("home").classList.add("active");
    }, 1000);
  }

  // --- Controls ---

  // Click to skip current line

  storyTextEl.addEventListener("click", () => {
    clearTimeout(typingTimeout);
    clearInterval(dotInterval);
    storyTextEl.textContent = ""; // clear previous text
    lineIndex++;
    if (lineIndex < storyLines.length) {
      typeSentence(storyLines[lineIndex], () => {
        lineIndex++;
        playStory();
      });
    } else {
      fadeToHome();
    }
  });

  // Skip button — instantly go to home
  document.getElementById("skip-btn").addEventListener("click", () => {
    clearTimeout(typingTimeout);
    clearInterval(dotInterval);
    fadeToHome();
  });

  // Start story
  playStory();

  // =================
  // SCREEN MANAGEMENT
  // =================
  function renderMathJax() {
    if (window.MathJax && MathJax.typesetPromise) {
      MathJax.typesetPromise().catch((e) =>
        console.warn("MathJax render failed:", e)
      );
    }
  }

  const screens = document.querySelectorAll(".screen");
  const show = (id) => {
    screens.forEach((s) => s.classList.remove("active"));
    const el = document.getElementById(id);
    if (el) el.classList.add("active");
    // re-render MathJax if needed
    if (window.MathJax && MathJax.typesetPromise) {
      MathJax.typesetPromise().catch((e) => console.warn("MathJax:", e));
    }
  };

  // simple btn helper: btn("id", handler)
  const btn = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("click", fn);
  };

  function loadReviewButtons() {
    const container = document.getElementById("review-options");
    container.innerHTML = "";

    for (let lesson in reviewLessons) {
      const button = document.createElement("button");
      button.className = "primary";
      button.textContent = lesson;

      // ✅ Show the section (no more new page)
      button.onclick = () => {
        show(reviewLessons[lesson]);
      };

      container.appendChild(button);
    }
  }

  // LESSON MENU BUTTONS
  document
    .getElementById("l1-btn")
    .addEventListener("click", () => show("lesson1"));
  document
    .getElementById("l2-btn")
    .addEventListener("click", () => show("lesson2"));
  document
    .getElementById("l3-btn")
    .addEventListener("click", () => show("lesson3"));
  document
    .getElementById("l4-btn")
    .addEventListener("click", () => show("lesson4"));
  document
    .getElementById("l5-btn")
    .addEventListener("click", () => show("lesson5"));

  // BACK TO HOME from lesson menu
  document
    .getElementById("l8-btn")
    .addEventListener("click", () => show("home-screen"));

  function loadNewTopicButtons() {
    container.innerHTML = "";
    for (let topic in newTopics) {
      const button = document.createElement("button");
      button.className = "primary";
      button.textContent = topic;
      button.onclick = () => alert(`You selected: ${topic}`);
      container.appendChild(button);
    }
  }

  // LESSON 1 EXAMPLES (Professional sequence)
  const exponentExamples = [
    "\\( 2^3 = 2 \\cdot 2 \\cdot 2 = 8 \\)",
    "\\( 3^4 = 81 \\)",
    "\\( 5^2 = 25 \\)",
    "\\( a^5 = a \\cdot a \\cdot a \\cdot a \\cdot a \\)",
    "\\( (2x)^3 = 8x^3 \\)",
    "\\( \\frac{1}{a^{-3}} = a^3 \\)",
    "\\( a^0 = 1 \\text{ (for } a \\neq 0) \\)",
  ];

  let currentExample = 0;

  function showExample() {
    const box = document.getElementById("currentExample");
    box.innerHTML = `<strong>Example:</strong> ${exponentExamples[currentExample]}`;
    MathJax.typesetPromise();
  }

  document.getElementById("nextExampleBtn").addEventListener("click", () => {
    currentExample = (currentExample + 1) % exponentExamples.length;
    showExample();
  });

  showExample();

  // ===== LESSON 2: Product & Quotient RULES - examples (one-by-one viewer) =====
  (function () {
    const vars = ["a", "b", "x", "y", "m", "n"];
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const randInt = (min, max) =>
      Math.floor(Math.random() * (max - min + 1)) + min;

    // Create formatted example object {title, steps: [...] } where each step is LaTeX string
    function genProductExampleNumeric() {
      const base = randInt(2, 6);
      const m = randInt(2, 5);
      const n = randInt(2, 5);
      const before = `\\( ${base}^{${m}} \\cdot ${base}^{${n}} \\)`;
      const combined = `\\( ${base}^{${m + n}} \\)`;
      const numeric = `\\( ${base}^${m} = ${Math.pow(
        base,
        m
      )}, \\quad ${base}^${n} = ${Math.pow(base, n)} \\)`;
      const numericCombined = `\\( ${Math.pow(base, m)} \\cdot ${Math.pow(
        base,
        n
      )} = ${Math.pow(base, m + n)} \\)`;
      return {
        title: `Product Rule (numeric) — combine exponents`,
        steps: [
          `Given: ${before}`,
          `Apply product rule: ${before} = ${combined}`,

          numeric,
          numericCombined,
        ],
      };
    }

    function genProductExampleVariable() {
      const v = pick(vars);
      const m = randInt(2, 6);
      const n = randInt(2, 6);
      const before = `\\( ${v}^{${m}} \\cdot ${v}^{${n}} \\)`;
      const combined = `\\( ${v}^{${m + n}} \\)`;
      // Expanded: actually write v * v * ... m times
      const expandedArray = Array(m).fill(v);
      const expanded = `\\( ${v}^{${m}} = ${expandedArray.join(
        " \\cdot "
      )} \\)`;
      const note = `Therefore ${before} = ${combined}`;
      return {
        title: `Product Rule (variable)`,
        steps: [
          `Given: ${before}`,
          expanded,
          `Apply rule: ${note}`,
          `Result: ${combined}`,
        ],
      };
    }

    function genQuotientExampleNumeric() {
      const base = randInt(2, 8);
      const m = randInt(2, 6);
      const n = randInt(0, m); // ensure m>=n to show non-negative exponent example
      const before = `\\( \\dfrac{${base}^{${m}}}{${base}^{${n}}} \\)`;
      const combined = `\\( ${base}^{${m - n}} \\)`;
      const numeric = `\\( ${base}^{${m}} = ${Math.pow(
        base,
        m
      )}, \\quad ${base}^{${n}} = ${Math.pow(base, n)} \\)`;
      const numericCombined = `\\( \\dfrac{${Math.pow(base, m)}}{${Math.pow(
        base,
        n
      )}} = ${Math.pow(base, m - n)} \\)`;
      return {
        title: `Quotient Rule (numeric)`,
        steps: [
          `Given: ${before}`,
          `Apply quotient rule: ${before} = ${combined}`,
          numeric,
          numericCombined,
        ],
      };
    }

    function genQuotientExampleNegative() {
      const base = randInt(2, 6);
      const m = randInt(0, 3);
      const n = randInt(m + 1, m + 4); // m < n to produce negative exponent
      const before = `\\( \\dfrac{${base}^{${m}}}{${base}^{${n}}} \\)`;
      const combined = `\\( ${base}^{${m - n}} = ${base}^{-${
        n - m
      }} = \\dfrac{1}{${base}^{${n - m}}} \\)`;
      return {
        title: `Quotient Rule (gives negative exponent)`,
        steps: [
          `Given: ${before}`,
          `Apply quotient rule: ${before} = ${combined}`,
          `Interpretation: the result is a reciprocal.`,
        ],
      };
    }

    function genMixedExample() {
      // combine product & quotient and power-of-product
      const v = pick(vars); // choose a variable
      const m = randInt(2, 4);
      const n = randInt(2, 4);
      const k = randInt(0, 2, 3);

      // plain LaTeX (no \\(...\\) here)
      const before = `\\frac{${v}^{${m}} \\cdot ${v}^{${n}}}{${v}^{${k}}}`;
      const combined = `${v}^{${m + n - k}}`;

      const step1 = `\\( \\text{Given: } ${before} \\)`;
      const step2 = `\\( \\text{Combine product: } ${v}^{${m}} \\cdot ${v}^{${n}} = ${v}^{${
        m + n
      }} \\)`;
      const step3 = `\\( \\text{Now divide by } ${v}^{${k}}: \\frac{${v}^{${
        m + n
      }}}{${v}^{${k}}} = ${combined} \\)`;
      const step4 = `\\( \\text{Result: } ${combined} \\)`;

      return {
        title: `Mixed: Product then Quotient`,
        steps: [step1, step2, step3, step4],
      };
    }

    // Build an examples array with a variety
    const lesson2Examples = [];
    for (let i = 0; i < 4; i++)
      lesson2Examples.push(genProductExampleNumeric());
    for (let i = 0; i < 3; i++)
      lesson2Examples.push(genProductExampleVariable());
    for (let i = 0; i < 4; i++)
      lesson2Examples.push(genQuotientExampleNumeric());
    lesson2Examples.push(genQuotientExampleNegative());
    lesson2Examples.push(genMixedExample());

    // Shuffle slightly for variety (non-cryptographic)
    function shuffle(arr) {
      return arr.sort(() => Math.random() - 0.5);
    }
    const examples2 = shuffle(lesson2Examples);

    // Viewer state
    let currentIdx2 = 0;
    const box2 = document.getElementById("currentExample2");
    const nextBtn2 = document.getElementById("nextExample2Btn");

    function renderExample2() {
      if (!box2) return;
      const ex = examples2[currentIdx2];
      // build HTML: title + each step displayed as LaTeX block
      let html = `<strong style="display:block;margin-bottom:.4rem">${ex.title}</strong>`;
      ex.steps.forEach((s, i) => {
        html += `<div style="margin-top:.5rem"><span style="opacity:.9">Step ${
          i + 1
        }:</span> ${s}</div>`;
      });
      box2.innerHTML = html;
      // typeset math
      if (window.MathJax && MathJax.typesetPromise) {
        MathJax.typesetPromise().catch(() => {
          /* swallow */
        });
      }
    }

    if (nextBtn2)
      nextBtn2.addEventListener("click", () => {
        currentIdx2 = (currentIdx2 + 1) % examples2.length;
        renderExample2();
      });

    // initial render
    renderExample2();
  })();

  // Improved Lesson 3 generator — fully simplifies numeric parts, removes ^1 and ^0
  function generateLesson3Example() {
    const vars = ["x", "y", "a", "b"];
    const randExp = (min, max) =>
      Math.floor(Math.random() * (max - min + 1)) + min;
    const exp1 = randExp(1, 6); // exponent 1..6
    const exp2 = randExp(1, 5); // inner exponent 1..5
    const baseNum = randExp(2, 9); // number base for numeric samples

    // helpers
    const isNum = (v) => typeof v === "number" || (!isNaN(v) && v !== "");
    const formatPow = (base, e) => (e === 1 ? `${base}` : `${base}^{${e}}`);
    const gcd = (a, b) => {
      a = Math.abs(a);
      b = Math.abs(b);
      while (b) {
        [a, b] = [b, a % b];
      }
      return a;
    };

    let problem = "";
    let steps = [];
    let answer = "";

    const type = Math.floor(Math.random() * 5);

    switch (type) {
      // 0: (a * b)^n  -- power of a product
      case 0: {
        // choose each factor either numeric or variable independently
        const pickFactor = () =>
          Math.random() < 0.5
            ? baseNum
            : vars[Math.floor(Math.random() * vars.length)];
        const f1 = pickFactor();
        const f2 = pickFactor();

        // show problem clearly with multiplication dot for numbers or adjacency for variables
        const showFactor = (f) => (isNum(f) ? f : f);
        problem = `(${showFactor(f1)} \\times ${showFactor(f2)})^{${exp1}}`;
        steps.push(
          `Step 1: Apply the power to each factor: \\((${showFactor(
            f1
          )} \\times ${showFactor(f2)})^{${exp1}} = ${formatPow(
            showFactor(f1),
            exp1
          )} \\times ${formatPow(showFactor(f2), exp1)}\\)`
        );

        // Now simplify numeric parts
        if (isNum(f1) && isNum(f2)) {
          // numeric only → compute final numeric
          const numeric = Math.pow(f1, exp1) * Math.pow(f2, exp1);
          steps.push(`Step 2: Compute numeric value → \\(${numeric}\\)`);
          answer = String(numeric);
        } else if (isNum(f1) && !isNum(f2)) {
          // number * variable^exp1 => compute number^exp1 and keep variable^exp1
          const n = Math.pow(f1, exp1);
          const varPart = formatPow(f2, exp1);
          steps.push(
            `Step 2: Simplify numeric part → \\(${n} \\times ${varPart}\\)`
          );
          answer = `${n}${isNaN(n) ? "" : ""}${!isNaN(n) ? "" : ""}${
            varPart.includes("^") ? varPart : varPart
          }`;
        } else if (!isNum(f1) && isNum(f2)) {
          const n = Math.pow(f2, exp1);
          const varPart = formatPow(f1, exp1);
          steps.push(
            `Step 2: Simplify numeric part → \\(${varPart} \\times ${n}\\)`
          );
          answer = `${n}${varPart.includes("^") ? varPart : varPart}`; // keep variable part after numeric (display order doesn't matter)
          // better present as `${n}${varPart}`
        } else {
          // both variables — combine if same var
          if (f1 === f2) {
            const combinedExp = exp1 * 2; // because (x * x)^n = x^{2n}
            steps.push(
              `Step 2: Combine like bases: \\((${f1} \\times ${f2})^{${exp1}} = ${formatPow(
                f1,
                combinedExp
              )}\\)`
            );
            answer = formatPow(f1, combinedExp);
          } else {
            answer = `${formatPow(f1, exp1)}${formatPow(f2, exp1)}`;
          }
        }

        // final clean-up: remove ^1 if produced
        if (typeof answer === "string") answer = answer.replace(/\^{1}\b/g, "");
        break;
      }

      // 1: (a/b)^n  -- power of a quotient
      case 1: {
        const pick = () =>
          Math.random() < 0.5
            ? baseNum
            : vars[Math.floor(Math.random() * vars.length)];
        const num = pick();
        const den = pick();
        problem = `(\\frac{${num}}{${den}})^{${exp1}}`;
        steps.push(
          `Step 1: Apply power to numerator and denominator: \\((\\frac{${num}}{${den}})^{${exp1}} = \\frac{${formatPow(
            num,
            exp1
          )}}{${formatPow(den, exp1)}}\\)`
        );

        // If both numeric, compute and reduce fraction
        if (isNum(num) && isNum(den)) {
          const numerator = Math.pow(num, exp1);
          const denominator = Math.pow(den, exp1);
          // reduce
          const g = gcd(numerator, denominator);
          const rn = numerator / g;
          const rd = denominator / g;
          if (rd === 1) {
            steps.push(`Step 2: Simplify fraction → \\(${rn}\\)`);
            answer = String(rn);
          } else {
            steps.push(
              `Step 2: Simplify fraction → \\(\\frac{${rn}}{${rd}}\\)`
            );
            answer = `\\frac{${rn}}{${rd}}`;
          }
        } else {
          // If numerator or denominator partly numeric (like 2^n), compute numeric if possible
          const numPart = isNum(num)
            ? String(Math.pow(num, exp1))
            : `${num}^{${exp1}}`;
          const denPart = isNum(den)
            ? String(Math.pow(den, exp1))
            : `${den}^{${exp1}}`;
          steps.push(
            `Step 2: Simplify numeric parts if any → \\(\\frac{${numPart}}{${denPart}}\\)`
          );
          answer = `\\frac{${numPart}}{${denPart}}`;
        }

        // remove ^1
        if (typeof answer === "string") answer = answer.replace(/\^{1}\b/g, "");
        break;
      }

      // 2: (a^m)^n  -- power of a power
      case 2: {
        const base =
          Math.random() < 0.5
            ? baseNum
            : vars[Math.floor(Math.random() * vars.length)];
        const innerExp = randExp(1, 5);
        problem = `(${formatPow(base, innerExp)})^{${exp1}}`;
        steps.push(
          `Step 1: Multiply exponents: \\((${formatPow(
            base,
            innerExp
          )})^{${exp1}} = ${formatPow(base, innerExp * exp1)}\\)`
        );

        if (isNum(base)) {
          const numeric = Math.pow(base, innerExp * exp1);
          steps.push(`Step 2: Compute numeric value → \\(${numeric}\\)`);
          answer = String(numeric);
        } else {
          answer = formatPow(base, innerExp * exp1);
        }

        if (typeof answer === "string") answer = answer.replace(/\^{1}\b/g, "");
        break;
      }

      // 3: a^0
      case 3: {
        const base =
          Math.random() < 0.5
            ? baseNum
            : vars[Math.floor(Math.random() * vars.length)];
        problem = `${formatPow(base, 0)}`;
        steps.push(
          `Step 1: Any nonzero base to the 0 power is 1: \\(${formatPow(
            base,
            0
          )} = 1\\)`
        );
        answer = "1";
        break;
      }

      // 4: a^1
      case 4: {
        const base =
          Math.random() < 0.5
            ? baseNum
            : vars[Math.floor(Math.random() * vars.length)];
        problem = `${formatPow(base, 1)}`;
        steps.push(
          `Step 1: Any base to the power of 1 remains itself: \\(${formatPow(
            base,
            1
          )} = ${base}\\)`
        );
        answer = String(base);
        break;
      }
    }

    // final cleaning: remove ^1 occurrences and tidy formatting for MathJax
    if (typeof answer === "string") {
      // remove occurrences like x^{1} or ^1
      answer = answer.replace(/\^\{1\}/g, "");
      answer = answer.replace(/\^1\b/g, "");
      // replace things like "2x^{3}" to "2x^{3}" is fine; ensure no trailing empty braces
      answer = answer.replace(/\{\s*\}/g, "");
    }

    return { problem, steps, answer };
  }

  // =====================
  // Example Viewer
  const currentExample3El = document.getElementById("currentExample3");

  function showExample3() {
    const ex = generateLesson3Example();

    let stepsHTML =
      '<div style="display: flex; flex-direction: column; gap: 0.5rem;">';
    ex.steps.forEach((step) => (stepsHTML += `<div>${step}</div>`));
    stepsHTML += "</div>";

    currentExample3El.innerHTML = `
      <div style="margin-bottom: 0.6rem;">Problem: \\(${ex.problem}\\)</div>
      ${stepsHTML}
      <div style="margin-top: 0.6rem;">Answer: \\(${ex.answer}\\)</div>
    `;

    MathJax.typesetPromise();
  }

  // Buttons
  document
    .getElementById("nextExample3Btn")
    .addEventListener("click", showExample3);
  // Initialize first example
  showExample3();

  // === LESSON 4 ENHANCED AUTO-GENERATED EXAMPLES ===
  let currentExampleIndex4 = 0;
  const currentExample4El = document.getElementById("currentExample4");

  // Function to generate a random integer between min and max (inclusive)
  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // Function to generate Lesson 4 examples (Zero or Negative Exponents) with steps
  function generateLesson4Example() {
    const variable = ["x", "y", "z"][Math.floor(Math.random() * 3)];
    const baseNum = randomInt(1, 10);
    const useZeroExponent = Math.random() < 0.5; // 50% chance

    let problem = "";
    let steps = [];
    let answer = "";

    if (useZeroExponent) {
      // Zero exponent example
      const useVariable = Math.random() < 0.5;
      if (useVariable) {
        problem = `${variable}^0`;
        steps.push(`Step 1: Any non-zero base raised to 0 is 1.`);
        answer = "1";
      } else {
        problem = `${baseNum}^0`;
        steps.push(`Step 1: Any non-zero base raised to 0 is 1.`);
        answer = "1";
      }
    } else {
      // Negative exponent example
      const exp = -randomInt(2, 6); // negative exponent -1 to -5
      const useVariable = Math.random() < 0.5;

      if (useVariable) {
        problem = `${variable}^{${exp}}`;
        steps.push(
          `Step 1: Negative exponent rule → move base to denominator: \\(${variable}^{${exp}} = \\frac{1}{${variable}^${Math.abs(
            exp
          )}}\\)`
        );
        answer = `\\frac{1}{${variable}^${Math.abs(exp)}}`;
      } else {
        problem = `${baseNum}^{${exp}}`;

        // Step explaining the negative exponent rule
        steps.push(
          `Step 1: Negative exponent rule → move base to denominator: \\(${baseNum}^{${exp}} = \\frac{1}{${baseNum}^${Math.abs(
            exp
          )}}\\)`
        );

        // Calculate final evaluated answer
        const denominatorValue = Math.pow(baseNum, Math.abs(exp));
        answer = `\\frac{1}{${denominatorValue}}`;
      }
    }

    return { problem, steps, answer };
  }

  // Function to show the example
  function showExample4(index) {
    currentExampleIndex4 = index;

    const ex = generateLesson4Example();

    let stepsHTML =
      '<div style="display: flex; flex-direction: column; gap: 0.5rem;">';
    ex.steps.forEach((step) => (stepsHTML += `<div>${step}</div>`));
    stepsHTML += "</div>";

    currentExample4El.innerHTML = `
    <div style="margin-bottom: 0.6rem;">Problem: \\(${ex.problem}\\)</div>
    ${stepsHTML}
    <div style="margin-top: 0.6rem;">Answer: \\(${ex.answer}\\)</div>
  `;

    MathJax.typesetPromise();
  }

  // Next/Prev buttons
  document.getElementById("nextExample4Btn").addEventListener("click", () => {
    showExample4(currentExampleIndex4 + 1);
  });

  // Initialize first example
  showExample4(0);

  // === LESSON 5 AUTO-GENERATED EXAMPLES ===
  function generateLesson5Example() {
    const vars = ["x", "y", "a", "b"];
    const nums = [2, 3, 4, 5];
    const baseOptions = vars.concat(nums);

    const base1 = baseOptions[Math.floor(Math.random() * baseOptions.length)];
    const base2 = baseOptions[Math.floor(Math.random() * baseOptions.length)];
    const base3 = baseOptions[Math.floor(Math.random() * baseOptions.length)];

    const exp1 = Math.floor(Math.random() * 3 + 2); // 2-4
    const exp2 = Math.floor(Math.random() * 3 + 2); // 2-4
    const exp3 = Math.floor(Math.random() * 2 + 2); // 2-3
    const exp4 = Math.floor(Math.random() * 2 + 2); // 2-3

    let problem = "";
    let steps = [];
    let answer = "";

    function assembleAnswer(numPart, varsMap) {
      // numPart = numeric multiplier
      // varsMap = { x: 12, y: 5 }
      const varPart = Object.entries(varsMap)
        .map(([v, e]) => formatVar(v, e))
        .filter(Boolean)
        .join(" ");

      let result = numPart !== 1 ? `${numPart}` : "";
      if (varPart) result += result ? ` ${varPart}` : varPart;
      if (result === "") result = "1";
      return result;
    }

    // For case 3 (fractions)
    function assembleFraction(numericNum, varsNum, numericDen, varsDen) {
      const numerator = assembleAnswer(numericNum, varsNum);
      const denominator = assembleAnswer(numericDen, varsDen);
      return `${numerator} / ${denominator}`;
    }

    // --- Helper: format variable with proper MathJax exponent ---
    function formatVar(base, exp) {
      if (exp === 0) return ""; // anything^0 = 1
      if (exp === 1) return `${base}`; // exponent 1: just base
      return `${base}^{${exp}}`; // wrap exponent in {}
    }

    const type = Math.floor(Math.random() * 4);

    switch (type) {
      case 0: // ((a^m * b^n) / b^p)^q
        problem = `\\left(\\frac{${base1}^{${exp1}} \\cdot ${base2}^{${exp2}}}{${base2}^{${exp3}}}\\right)^{${exp4}}`;

        steps.push(
          `Step 1: Apply quotient rule for ${base2}: \\(\\frac{${base2}^{${exp2}}}{${base2}^{${exp3}}} = ${base2}^{${
            exp2 - exp3
          }}\\)`
        );
        steps.push(
          `Step 2: Rewrite inside parentheses: \\(${base1}^{${exp1}} ${base2}^{${
            exp2 - exp3
          }}\\)`
        );
        steps.push(
          `Step 3: Apply power of a product: \\((${base1}^{${exp1}} ${base2}^{${
            exp2 - exp3
          }})^{${exp4}} = ${base1}^{${exp1 * exp4}} ${base2}^{${
            (exp2 - exp3) * exp4
          }}\\)`
        );

        // --- Compute final answer ---
        let numPart0 = 1;
        let varsMap0 = {};

        if (typeof base1 === "number") numPart0 *= Math.pow(base1, exp1 * exp4);
        else varsMap0[base1] = (varsMap0[base1] || 0) + exp1 * exp4;

        const base2Exp0 = (exp2 - exp3) * exp4;
        if (typeof base2 === "number") numPart0 *= Math.pow(base2, base2Exp0);
        else varsMap0[base2] = (varsMap0[base2] || 0) + base2Exp0;

        const varPart0 = Object.entries(varsMap0)
          .map(([v, e]) => formatVar(v, e))
          .filter(Boolean)
          .join(" ");

        answer =
          (numPart0 !== 1 ? numPart0 : "") + (varPart0 ? ` ${varPart0}` : "");
        if (answer === "") answer = "1";

        answer = assembleAnswer(numPart0, varsMap0); // or numPart1/2 and varsMap1/2

        break;

      case 1: // ((a^m * b^n) / b^p)^q (same as case0, just different randomization)
        problem = `\\left(\\frac{${base1}^{${exp1}} \\cdot ${base2}^{${exp2}}}{${base2}^{${exp3}}}\\right)^{${exp4}}`;

        steps.push(
          `Step 1: Apply quotient rule for ${base2}: \\(\\frac{${base2}^{${exp2}}}{${base2}^{${exp3}}} = ${base2}^{${
            exp2 - exp3
          }}\\)`
        );
        steps.push(
          `Step 2: Rewrite inside parentheses: \\(${base1}^{${exp1}} ${base2}^{${
            exp2 - exp3
          }}\\)`
        );
        steps.push(
          `Step 3: Apply power of a product: \\((${base1}^{${exp1}} ${base2}^{${
            exp2 - exp3
          }})^{${exp4}} = ${base1}^{${exp1 * exp4}} ${base2}^{${
            (exp2 - exp3) * exp4
          }}\\)`
        );

        let numPart1 = 1;
        let varsMap1 = {};

        if (typeof base1 === "number") numPart1 *= Math.pow(base1, exp1 * exp4);
        else varsMap1[base1] = (varsMap1[base1] || 0) + exp1 * exp4;

        const base2Exp1 = (exp2 - exp3) * exp4;
        if (typeof base2 === "number") numPart1 *= Math.pow(base2, base2Exp1);
        else varsMap1[base2] = (varsMap1[base2] || 0) + base2Exp1;

        const varPart1 = Object.entries(varsMap1)
          .map(([v, e]) => formatVar(v, e))
          .filter(Boolean)
          .join(" ");

        answer =
          (numPart1 !== 1 ? numPart1 : "") + (varPart1 ? ` ${varPart1}` : "");
        if (answer === "") answer = "1";
        break;

      case 2: // ((a^m)^n * b^p)^q
        problem = `\\left((${base1}^{${exp1}})^{${exp2}} \\cdot ${base2}^{${exp3}}\\right)^{${exp4}}`;

        steps.push(
          `Step 1: Apply power of a power: \\((${base1}^{${exp1}})^{${exp2}} = ${base1}^{${
            exp1 * exp2
          }}\\)`
        );
        steps.push(
          `Step 2: Rewrite inside parentheses: \\(${base1}^{${
            exp1 * exp2
          }} ${base2}^{${exp3}}\\)`
        );
        steps.push(
          `Step 3: Apply power of a product: \\((${base1}^{${
            exp1 * exp2
          }} ${base2}^{${exp3}})^{${exp4}} = ${base1}^{${
            exp1 * exp2 * exp4
          }} ${base2}^{${exp3 * exp4}}\\)`
        );

        let numPart2 = 1;
        let varsMap2 = {};

        if (typeof base1 === "number")
          numPart2 *= Math.pow(base1, exp1 * exp2 * exp4);
        else varsMap2[base1] = (varsMap2[base1] || 0) + exp1 * exp2 * exp4;

        const base2Exp2 = exp3 * exp4;
        if (typeof base2 === "number") numPart2 *= Math.pow(base2, base2Exp2);
        else varsMap2[base2] = (varsMap2[base2] || 0) + base2Exp2;

        const varPart2 = Object.entries(varsMap2)
          .map(([v, e]) => formatVar(v, e))
          .filter(Boolean)
          .join(" ");

        answer =
          (numPart2 !== 1 ? numPart2 : "") + (varPart2 ? ` ${varPart2}` : "");
        if (answer === "") answer = "1";
        break;

      case 3: // ((a^m * b^n) / (c^p * a^q))^r
        const powerR = exp2; // outer exponent

        problem = `\\left(\\frac{${base1}^{${exp1}} \\cdot ${base2}^{${exp2}}}{${base3}^{${exp3}} \\cdot ${base1}^{${exp4}}}\\right)^{${powerR}}`;

        steps.push(
          `Step 1: Combine same bases in fraction: \\(${base1}^{${exp1}} / ${base1}^{${exp4}} = ${base1}^{${
            exp1 - exp4
          }}\\)`
        );
        steps.push(
          `Step 2: Apply outer exponent: raise each factor to ${powerR}`
        );

        // --- Step 1: compute exponent after outer power ---
        const numVars = {};
        const denomVars = {};

        // Numerator contributions
        if (typeof base1 === "number")
          numVars["_num1"] = Math.pow(base1, (exp1 - exp4) * powerR);
        else numVars[base1] = (exp1 - exp4) * powerR;

        if (typeof base2 === "number")
          numVars["_num2"] = Math.pow(base2, exp2 * powerR);
        else numVars[base2] = exp2 * powerR;

        // Denominator contributions
        if (typeof base3 === "number")
          denomVars["_num3"] = Math.pow(base3, exp3 * powerR);
        else denomVars[base3] = exp3 * powerR;

        // --- Step 2: compute net exponents for variables present in both ---
        const finalNumVars = {};
        const finalDenVars = {};
        let finalNum = 1;
        let finalDen = 1;

        for (const [v, e] of Object.entries(numVars)) {
          if (v.startsWith("_num")) finalNum *= e; // numeric
          else {
            const denomE = denomVars[v] || 0;
            const net = e - denomE;
            if (net > 0) finalNumVars[v] = net;
            else if (net < 0) finalDenVars[v] = -net;
            // remove zero exponents automatically
          }
        }

        for (const [v, e] of Object.entries(denomVars)) {
          if (v.startsWith("_num")) finalDen *= e;
          else if (!numVars[v]) finalDenVars[v] = e; // variables only in denominator
        }

        // --- Step 3: assemble final answer ---
        answer = assembleFraction(
          finalNum,
          finalNumVars,
          finalDen,
          finalDenVars
        );
        break;
    }

    return { problem, steps, answer };
  }

  // --- Example Viewer ---
  const currentExample5El = document.getElementById("currentExample5");
  function showExample5() {
    const ex = generateLesson5Example();
    let stepsHTML =
      '<div style="display: flex; flex-direction: column; gap: 0.5rem;">';
    ex.steps.forEach((step) => (stepsHTML += `<div>${step}</div>`));
    stepsHTML += "</div>";

    currentExample5El.innerHTML = `
    <div style="margin-bottom: 0.6rem;">Problem: \\(${ex.problem}\\)</div>
    ${stepsHTML}
    <div style="margin-top: 0.6rem;">Answer: \\(${ex.answer}\\)</div>
  `;

    MathJax.typesetPromise();
  }

  // Buttons
  document
    .getElementById("nextExample5Btn")
    .addEventListener("click", showExample5);
  showExample5();

  document
    .querySelectorAll(".back-btn")
    .forEach((b) => b.addEventListener("click", () => show("home")));
  document
    .querySelectorAll(".back1-btn")
    .forEach((b) =>
      b.addEventListener("click", () => show("level1-start-screen"))
    );
  document
    .querySelectorAll(".l-back-btn")
    .forEach((b) => b.addEventListener("click", () => show("lesson-menu")));
  document
    .querySelectorAll(".back-btn2")
    .forEach((b) =>
      b.addEventListener("click", () => show("level2-start-screen"))
    );
  document
    .querySelectorAll(".back-btn3")
    .forEach((b) =>
      b.addEventListener("click", () => show("level3-start-screen"))
    );
  // ============
  // LEVEL 1 GAME
  // ============
  const variables = ["a", "b", "x", "y", "m", "n"];
  const numbers = [2, 3, 4, 5, 6, 7, 8, 9];
  const bases = [...variables, ...numbers]; // mix of variables and numbers

  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => arr.slice().sort(() => Math.random() - 0.5); // non-destructive

  const laws = [
    {
      name: "Product Rule",
      generate: () => {
        const v = pick(bases);
        const a = rand(1, 5);
        const b = rand(1, 5);
        return {
          problem: `${v}<sup>${a}</sup> × ${v}<sup>${b}</sup>`,
          answer: `${v}<sup>${a + b}</sup>`,
        };
      },
    },
    {
      name: "Power of a Power Rule",
      generate: () => {
        const v = pick(bases);
        const a = rand(1, 5);
        const b = rand(1, 5);
        return {
          problem: `(${v}<sup>${a}</sup>)<sup>${b}</sup>`,
          answer: `${v}<sup>${a * b}</sup>`,
        };
      },
    },
    {
      name: "Quotient Rule",
      generate: () => {
        const v = pick(bases);
        const a = rand(4, 8);
        const b = rand(1, 3);
        return {
          problem: `${v}<sup>${a}</sup> ÷ ${v}<sup>${b}</sup>`,
          answer: `${v}<sup>${a - b}</sup>`,
        };
      },
    },
    {
      name: "Power of a Product Rule",
      generate: () => {
        const v1 = pick(bases);
        const v2 = pick(bases);
        const x = rand(1, 5);
        const y = rand(1, 5);
        const n = rand(1, 5);
        return {
          problem: `(${v1}<sup>${x}</sup> × ${v2}<sup>${y}</sup>)<sup>${n}</sup>`,
          answer: `${v1}<sup>${x * n}</sup> × ${v2}<sup>${y * n}</sup>`,
        };
      },
    },
    {
      name: "Power of a Quotient Rule",
      generate: () => {
        const v1 = pick(bases);
        const v2 = pick(bases);
        const x = rand(1, 5);
        const y = rand(1, 5);
        const n = rand(1, 5);
        return {
          problem: `(${v1}<sup>${x}</sup> ÷ ${v2}<sup>${y}</sup>)<sup>${n}</sup>`,
          answer: `${v1}<sup>${x * n}</sup> ÷ ${v2}<sup>${y * n}</sup>`,
        };
      },
    },
  ];

  let score = 0;
  let maxScore = 50;
  let currentCorrectAnswer = null;

  function nextProblem() {
    currentCorrectAnswer = null;
    const selectedLaw = pick(laws);
    const prob = selectedLaw.generate();
    currentCorrectAnswer = selectedLaw.name;

    const problemEl = document.getElementById("problem");
    const choicesContainer = document.getElementById("choices-container");
    const feedbackEl = document.getElementById("feedback");
    const nextBtn = document.getElementById("next-btn");

    if (!problemEl || !choicesContainer || !feedbackEl || !nextBtn) {
      console.warn(
        "Missing DOM elements for level 1 game (problem, choices-container, feedback, next-btn)."
      );
      return;
    }

    problemEl.innerHTML = prob.problem;
    choicesContainer.innerHTML = "";
    feedbackEl.textContent = "";
    nextBtn.classList.add("hidden");

    shuffle(laws.map((l) => l.name)).forEach((lawName) => {
      const b = document.createElement("button");
      b.className = "secondary";
      b.textContent = lawName;
      b.type = "button";
      b.onclick = () => checkAnswer(lawName);
      choicesContainer.appendChild(b);
    });

    renderMathJax();
  }

  function checkAnswer(selected) {
    const fb = document.getElementById("feedback");
    const choicesContainer = document.getElementById("choices-container");

    if (!fb || !choicesContainer) return;

    // Disable all buttons so user can't click again
    choicesContainer
      .querySelectorAll("button")
      .forEach((b) => (b.disabled = true));

    fb.style.transition = "all 0.5s ease";
    fb.style.padding = "8px 15px";
    fb.style.borderRadius = "8px";
    fb.style.fontWeight = "bold";
    fb.style.fontFamily = "'Orbitron', sans-serif"; // futuristic font
    fb.style.textAlign = "center";
    fb.style.boxShadow = "0 0 15px rgba(0,0,0,0.3)";

    if (selected === currentCorrectAnswer) {
      fb.textContent = "✔ Correct!";
      fb.style.color = "#00ffea"; // neon cyan
      fb.style.backgroundColor = "rgba(0,0,0,0.2)"; // semi-transparent dark
      fb.style.textShadow = "0 0 8px #00ffea, 0 0 16px #00ffea";
      score += 1;

      // 🟢 Add points to global userPoints and update home display
      userPoints += 1; // example: +1 points per correct answer
      level1Points += 1;
      saveProgress();
      const pointsDisplay = document.getElementById("user-points");
      if (pointsDisplay) pointsDisplay.textContent = userPoints;
      updateRank(userPoints);
      localStorage.setItem(`${currentUser}_points`, userPoints);
    } else {
      fb.textContent = `✖ Correct: ${currentCorrectAnswer}`;
      fb.style.color = "#ff2d55"; // neon pink/red
      fb.style.backgroundColor = "rgba(0,0,0,0.2)";
      fb.style.textShadow = "0 0 8px #ff2d55, 0 0 16px #ff2d55";
    }

    updateProgress();

    const nextBtn = document.getElementById("next-btn");
    if (nextBtn) nextBtn.classList.remove("hidden");
  }

  function updateProgress() {
    const bar = document.getElementById("health-bar1");
    const text = document.getElementById("health-text1");
    if (bar) bar.style.width = `${(score / maxScore) * 100}%`;
    if (text) text.textContent = `${score} / ${maxScore}`;
  }

  function completeLevel1(pointsEarned) {
    level1Points += pointsEarned;
    userPoints += pointsEarned;

    localStorage.setItem(`${currentUser}_level1`, level1Points);
    localStorage.setItem(`${currentUser}_points`, userPoints);

    saveUserRecord(
      currentUser,
      currentIgn,
      userPoints,
      rankSpan.textContent,
      level1Points,
      level2Points,
      level3Points,
      timePlayed
    );
  }

  // wire next button
  btn("next-btn", () => nextProblem());

  // =================
  // BUTTON NAVIGATION
  // =================
  btn("lesson-btn", () => show("lesson-menu"));
  btn("review-btn", loadReviewButtons);
  btn("new-topic-btn", loadNewTopicButtons);

  btn("level1-btn", () => show("level1-start-screen"));
  btn("level1-start-btn", () => {
    score = 0;
    updateProgress();
    show("level1-screen");
    nextProblem();
  });

  // === BACK BUTTONS ===
  // All buttons with class "back-btn":
  document.querySelectorAll(".back-btn").forEach((b) => {
    const id = b.id || "";
    if (id === "back-lesson-from-review" || id === "back-lesson-from-new") {
      b.addEventListener("click", () => show("lesson-menu"));
    } else {
      b.addEventListener("click", () => show("home"));
    }
  });

  // Optional old pattern: if you used .back-btn1 elsewhere, keep this safe
  document
    .querySelectorAll(".back-btn1")
    .forEach((b) =>
      b.addEventListener("click", () => show("level1-start-screen"))
    );

  renderMathJax();

  // =====================
  // LEVEL 2 — Fixed Module
  // =====================
  btn("level2-btn", () => show("level2tart-screen"));
  btn("level2-start-btn", () => show("level2-screen"));

  /* --- DOM references (guarded) --- */
  const level2StartBtn = document.getElementById("level2-start-btn");
  const nextBtn2 = document.getElementById("next-btn2");
  const healthBar2 = document.getElementById("health-bar2");
  const healthText2 = document.getElementById("health-text2");
  const choicesContainer2 = document.getElementById("choices-container2");
  const problem2El = document.getElementById("problem2");
  const phaseTitle2El = document.getElementById("phase-title2");

  /* quick guard — if HTML isn't present, warn and skip */
  if (!choicesContainer2 || !problem2El || !phaseTitle2El) {
    console.warn(
      "Level 2: Important DOM nodes missing (choices-container2, problem2, phase-title2). Level 2 module skipped."
    );
  } else {
    // state
    let currentLaw2 = "";
    let currentProblem2 = "";
    let correctAnswer2 = "";
    let phase2 = 1;
    let score2 = 0;
    const maxScore2 = 50;

    // helpers (local)
    const rand2 = (min, max) =>
      Math.floor(Math.random() * (max - min + 1)) + min;
    const pick2 = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const shuffle2 = (arr) => arr.slice().sort(() => Math.random() - 0.5);

    const variables2 = ["a", "b", "x", "y", "m", "n"];
    const numbers2 = [2, 3, 4, 5, 6, 7, 8, 9];
    const bases2 = [...variables2, ...numbers2];
    const randomBase2 = () => pick2(bases2);

    const laws2 = [
      {
        name: "Product Rule",
        generate: () => {
          const v = randomBase2();
          const a = rand2(-6, 0);
          const b = rand2(-2, 2);
          let answer;
          if (!isNaN(v)) {
            // numeric base → fully simplified
            answer = Math.pow(Number(v), a) * Math.pow(Number(v), b);
          } else {
            answer = `${v}<sup>${a + b}</sup>`;
          }
          return {
            problem: `${v}<sup>${a}</sup> × ${v}<sup>${b}</sup>`,
            answer: answer.toString(),
          };
        },
      },
      {
        name: "Power of a Power Rule",
        generate: () => {
          const v = randomBase2();
          const a = rand2(-5, 5);
          const b = rand2(-5, 1);
          let answer;
          if (!isNaN(v)) {
            answer = Math.pow(Math.pow(Number(v), a), b);
          } else {
            answer = `${v}<sup>${a * b}</sup>`;
          }
          return {
            problem: `(${v}<sup>${a}</sup>)<sup>${b}</sup>`,
            answer: answer.toString(),
          };
        },
      },
      {
        name: "Quotient Rule",
        generate: () => {
          const v = randomBase2();
          const a = rand2(-4, 4);
          const b = rand2(-3, 1);
          let answer;
          if (!isNaN(v)) {
            answer = Math.pow(Number(v), a) / Math.pow(Number(v), b);
          } else {
            answer = `${v}<sup>${a - b}</sup>`;
          }
          return {
            problem: `${v}<sup>${a}</sup> ÷ ${v}<sup>${b}</sup>`,
            answer: answer.toString(),
          };
        },
      },
      {
        name: "Power of a Product Rule",
        generate: () => {
          const v1 = randomBase2();
          const v2 = randomBase2();
          const x = rand2(-5, 1);
          const y = rand2(-5, 2);
          const n = rand2(-5, 2);
          let answer;
          if (!isNaN(v1) && !isNaN(v2)) {
            answer = Math.pow(
              Math.pow(Number(v1), x) * Math.pow(Number(v2), y),
              n
            );
          } else {
            const part1 = !isNaN(v1)
              ? Math.pow(Number(v1), x * n)
              : `${v1}<sup>${x * n}</sup>`;
            const part2 = !isNaN(v2)
              ? Math.pow(Number(v2), y * n)
              : `${v2}<sup>${y * n}</sup>`;
            answer = `${part1} × ${part2}`;
          }
          return {
            problem: `(${v1}<sup>${x}</sup> × ${v2}<sup>${y}</sup>)<sup>${n}</sup>`,
            answer: answer.toString(),
          };
        },
      },
      {
        name: "Power of a Quotient Rule",
        generate: () => {
          const v1 = randomBase2();
          const v2 = randomBase2();
          const x = rand2(-4, 3);
          const y = rand2(-4, 3);
          const n = rand2(-4, 3);
          let answer;
          if (!isNaN(v1) && !isNaN(v2)) {
            answer = Math.pow(
              Math.pow(Number(v1), x) / Math.pow(Number(v2), y),
              n
            );
          } else {
            const part1 = !isNaN(v1)
              ? Math.pow(Number(v1), x * n)
              : `${v1}<sup>${x * n}</sup>`;
            const part2 = !isNaN(v2)
              ? Math.pow(Number(v2), y * n)
              : `${v2}<sup>${y * n}</sup>`;
            answer = `${part1} ÷ ${part2}`;
          }
          return {
            problem: `(${v1}<sup>${x}</sup> ÷ ${v2}<sup>${y}</sup>)<sup>${n}</sup>`,
            answer: answer.toString(),
          };
        },
      },
    ];

    // UI helpers
    function showLevel2StartScreen() {
      // assume you use show("level2-start-screen") elsewhere (btn helper) — this is just convenience
      if (typeof show === "function") show("level2-start-screen");
    }
    btn("level2-btn", () => show("level2-start-screen"));
    function updateProgress2() {
      if (healthBar2) healthBar2.style.width = `${(score2 / maxScore2) * 100}%`;
      if (healthText2) healthText2.textContent = `${score2} / ${maxScore2}`;
    }

    function disableChoices2() {
      document
        .querySelectorAll("#choices-container2 button")
        .forEach((b) => (b.disabled = true));
    }

    // Phase flows
    function newProblem2() {
      if (!choicesContainer2) return;
      if (nextBtn2) nextBtn2.classList.add("hidden");
      phase2 = 1;

      const lawObj = pick2(laws2);
      currentLaw2 = String(lawObj.name || "").trim();
      const { problem, answer } = lawObj.generate();
      currentProblem2 = problem;
      correctAnswer2 = String(answer || "").trim();

      if (phaseTitle2El)
        phaseTitle2El.textContent =
          "Phase 1: Identify which Law applies to this expression";
      if (problem2El) problem2El.innerHTML = problem;
      choicesContainer2.innerHTML = "";
      showLawChoices2();
      if (typeof renderMathJax === "function") renderMathJax();
    }

    function showLawChoices2() {
      choicesContainer2.innerHTML = "";
      const names = shuffle2(laws2.map((l) => l.name));
      names.forEach((lawName) => {
        const btn = document.createElement("button");
        btn.className = "secondary";
        btn.type = "button";
        btn.textContent = lawName;
        btn.addEventListener("click", () => checkPhase1_2(lawName));
        choicesContainer2.appendChild(btn);
      });
    }

    function checkPhase1_2(selected) {
      // normalize strings for comparison
      const sel = String(selected || "").trim();
      const correct = String(currentLaw2 || "").trim();

      // color buttons and disable them
      document.querySelectorAll("#choices-container2 button").forEach((btn) => {
        const txt = String(btn.textContent || "").trim();
        btn.disabled = true;
        if (txt === correct) {
          btn.style.backgroundColor = "#00c853";
          btn.style.color = "#fff";
        } else if (txt === sel) {
          btn.style.backgroundColor = "#d50000";
          btn.style.color = "#fff";
        } else {
          btn.style.opacity = "0.6";
        }
      });

      if (sel === correct) {
        // after short delay, present phase 2
        setTimeout(() => {
          showPhase2Choices();
        }, 650);
      } else {
        // user was wrong → only show Next so they can continue
        if (nextBtn2) nextBtn2.classList.remove("hidden");
      }
    }

    function randomWrongAnswer2(correct) {
      if (typeof correct !== "string") return correct;

      // Check if the correct answer is a fully numeric value
      const numericMatch = correct.match(/^[-]?\d+(\.\d+)?$/);
      if (numericMatch) {
        let wrong;
        do {
          // add or subtract a small random number to make it plausible
          wrong = Number(correct) + rand2(-5, 5);
        } while (wrong === Number(correct));
        return wrong.toString();
      }

      // Otherwise, handle variable bases (with exponents)
      const parts = correct.split(/ × | ÷ /); // handle multiplication/division
      const wrongParts = parts.map((p) => {
        const match = p.match(/<sup>(-?\d+)<\/sup>/);
        if (!match) return p; // fallback, return original if no exponent found
        const exp = parseInt(match[1], 10);
        let wrongExp = exp;
        while (wrongExp === exp) wrongExp = exp + rand2(-3, 3); // small variation
        return p.replace(/<sup>-?\d+<\/sup>/, `<sup>${wrongExp}</sup>`);
      });

      // Randomly swap some × and ÷ signs to make distractors trickier
      let connector = " × ";
      if (correct.includes(" ÷ ")) connector = " ÷ ";
      return wrongParts.join(connector);
    }

    function showPhase2Choices() {
      // build options (1 correct + 3 wrongs)
      if (!choicesContainer2) return;
      choicesContainer2.innerHTML = "";
      if (phaseTitle2El)
        phaseTitle2El.textContent = "Phase 2: Simplify the Expression";

      const optionsSet = new Set([correctAnswer2]);
      while (optionsSet.size < 4) {
        optionsSet.add(randomWrongAnswer2(correctAnswer2));
      }
      const options = shuffle2(Array.from(optionsSet));

      options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.className = "secondary";
        btn.type = "button";
        btn.innerHTML = opt;
        btn.addEventListener("click", () => checkPhase2_2(opt));
        choicesContainer2.appendChild(btn);
      });

      if (typeof renderMathJax === "function") renderMathJax();
    }

    function checkPhase2_2(selected) {
      const sel = String(selected || "").trim();
      const corr = String(correctAnswer2 || "").trim();

      // color and disable
      document.querySelectorAll("#choices-container2 button").forEach((btn) => {
        const inner = String(btn.innerHTML || "").trim();
        btn.disabled = true;
        if (inner === corr) {
          btn.style.backgroundColor = "#00c853";
          btn.style.color = "#fff";
        } else if (inner === sel) {
          btn.style.backgroundColor = "#d50000";
          btn.style.color = "#fff";
        } else {
          btn.style.opacity = "0.6";
        }
      });

      // scoring
      if (sel === corr) {
        score2 += 2;
        updateProgress2();

        // 🟢 Add points to global userPoints and update home display
        userPoints += 2; // example: +1 points per correct answer
        level2Points += 2;
        saveProgress();
        const pointsDisplay = document.getElementById("user-points");
        if (pointsDisplay) pointsDisplay.textContent = userPoints;
        updateRank(userPoints);
        localStorage.setItem(`${currentUser}_points`, userPoints);
      }

      // show next to continue
      if (nextBtn2) nextBtn2.classList.remove("hidden");
    }

    function completeLevel2(pointsEarned) {
      level2Points += pointsEarned;
      userPoints += pointsEarned;
      localStorage.setItem(`${currentUser}_level2`, level2Points);
      localStorage.setItem(`${currentUser}_points`, userPoints);
      saveUserRecord(
        currentUser,
        currentIgn,
        userPoints,
        rankSpan.textContent,
        level1Points,
        level2Points,
        level3Points,
        timePlayed
      );
    }

    // button wiring
    // the main start button (from level2-start-screen)
    if (level2StartBtn) {
      level2StartBtn.addEventListener("click", () => {
        score2 = 0;
        updateProgress2();
        if (typeof show === "function") show3("level2-screen");
        newProblem2();
      });
    } else {
      console.warn("Level 2: start button (level2-start-btn) not found.");
    }

    // next button
    if (nextBtn2) {
      nextBtn2.addEventListener("click", () => newProblem2());
    } else {
      console.warn("Level 2: next button (next-btn2) not found.");
    }

    // expose function in case you want to call it from console for testing
    window._level2_newProblem = newProblem2;
    window._level2_showPhase2 = showPhase2Choices;
    // initialize (optional) — comment out if you do not want it auto-ready
    // newProblem2();
  }

  // =========================
  // Level 3 GAME
  // =========================
  btn("level3-btn", () => show("level3-start-screen"));
  btn("level3-start-btn", () => show("level3-screen"));

  // --- DOM references ---
  const level3Btn = document.getElementById("level3-btn");
  const level3StartScreen = document.getElementById("level3-start-screen");
  const level3Screen = document.getElementById("level3-screen");
  const level3StartBtn = document.getElementById("level3-start-btn");
  const backLevel3Btn = document.getElementById("level3-back-btn");
  const nextBtn3 = document.getElementById("level3-next-btn");
  const healthBar3 = document.getElementById("level3-health-bar");
  const healthText3 = document.getElementById("level3-health-text");
  const choicesContainer3 = document.getElementById("level3-choices-container");
  const problem3El = document.getElementById("level3-problem");
  const phaseTitle3El = document.getElementById("level3-phase-title");
  const submitBtn3 = document.getElementById("level3-submit-btn");

  // --- Game state ---
  let health3 = 1000;
  let currentPhase3 = 1;
  let currentProblem3 = {};
  let score3 = 0;
  let maxScore3 = 30;

  // --- Helper functions ---
  function sup(val) {
    return `<sup>${val}</sup>`;
  }

  function shuffle3(arr) {
    return arr.sort(() => Math.random() - 0.5);
  }

  function rand3(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick3(arr) {
    return arr[rand3(0, arr.length - 1)];
  }

  function randomWrongAnswer3(correct) {
    // Extract variable/number from correct answer
    const match = correct.match(/([a-z]|\d+)/i);
    let base = match ? match[0] : "x"; // either variable or number
    let exponent = parseInt(correct.match(/\d+/)?.[0] || 1);
    let wrongExp = exponent + rand3(-3, 3);
    if (wrongExp === exponent) wrongExp += 1;

    // If base is a number, keep it as number; else as variable
    return `${base}${sup(wrongExp)}`;
  }

  // --- Screen management ---
  function show3(id) {
    if (id === "level3-start-screen") {
      level3StartScreen.classList.remove("hidden");
      level3Screen.classList.add("hidden");
    } else if (id === "level3-screen") {
      level3StartScreen.classList.add("hidden");
      level3Screen.classList.remove("hidden");
    }
  }

  // --- Initialize game ---
  function initializeLevel3Game() {
    score3 = 0;
    health3 = 1000;
    currentPhase3 = 1;

    updateProgress3();
    nextBtn3.classList.add("hidden");

    show3("level3-screen");
    generateNewProblem3();
  }

  // --- Problem generation ---
  function generateNewProblem3() {
    let v = ["x", "y", "z", "a", "b", "c"]; // Array of variables
    let v1 = rand3(2, 9); // Random number base between 2 and 9
    let v2 = rand3(2, 9); // Another random number base
    let e1 = rand3(1, 5); // Random exponent for base 1
    let e2 = rand3(1, 5); // Random exponent for base 2
    let e3 = rand3(1, 5); // Random exponent for power
    let e4 = rand3(1, 5); // Random exponent for the second base
    let type = [3, 5, 7, 9, 10, 11, 12, 13][rand3(0, 7)]; // Randomly select a problem type

    // Ensuring that both bases are either both numbers or both the same variable
    let baseType = rand3(0, 1); // 0 for both numbers, 1 for both variables
    let base1, base2;

    if (baseType === 0) {
      // Both bases are numbers
      base1 = v1; // numeric base
      base2 = v2; // numeric base
    } else {
      // Both bases are the same variable
      base1 = pick3(v); // select a variable
      base2 = base1; // ensure both bases are the same variable
    }

    let expr, display, simplified, correctSets;

    switch (type) {
      case 3:
        expr = `(${base1}^${e1} × ${base2}^${e2})^${e3} ÷ ${base2}^${e2}`;
        display = `(${base1}${sup(e1)} × ${base2}${sup(e2)})${sup(
          e3
        )} ÷ ${base2}${sup(e2)}`;
        simplified =
          typeof base1 === "number"
            ? `${Math.round(base1 ** ((e1 + e2) * e3 - e2))}` // Ensure whole number for numeric bases
            : `${base1}${sup((e1 + e2) * e3 - e2)}`;
        correctSets = [
          ["Power of a Product Rule", "1 Quotient Rule"],
          ["1 Product Rule", "1 Power of a Power Rule", "1 Quotient Rule"],
        ];
        break;

      case 5:
        expr = `(${base1}^${e1} ÷ ${base2}^${e2})^${e3} ÷ ${base2}^${e2}`;
        display = `(${base1}${sup(e1)} ÷ ${base2}${sup(e2)})${sup(
          e3
        )} ÷ ${base2}${sup(e2)}`;
        simplified =
          typeof base1 === "number"
            ? `${Math.round(base1 ** ((e1 - e2) * e3 - e2))}` // Ensure whole number for numeric bases
            : `${base1}${sup((e1 - e2) * e3 - e2)}`;
        correctSets = [
          ["Power of a Quotient Rule", "1 Quotient Rule"],
          ["2 Quotient Rule", "1 Power of a Power Rule"],
        ];
        break;

      case 7:
        expr = `(${base1}^${e1} ÷ ${base2}^${e2})^${e3} × ${base2}^${e2}`;
        display = `(${base1}${sup(e1)} ÷ ${base2}${sup(e2)})${sup(
          e3
        )} × ${base2}${sup(e2)}`;
        simplified =
          typeof base1 === "number"
            ? `${Math.round(base1 ** ((e1 - e2) * e3 + e2))}` // Ensure whole number for numeric bases
            : `${base1}${sup((e1 - e2) * e3 + e2)}`;
        correctSets = [
          ["Power of a Quotient Rule", "1 Product Rule"],
          ["1 Quotient Rule", "1 Power of a Power Rule", "1 Product Rule"],
        ];
        break;

      case 9:
        expr = `(${base1}^${e1} × ${base2}^${e2})^${e3} × ${base2}^${e2}`;
        display = `(${base1}${sup(e1)} × ${base2}${sup(e2)})${sup(
          e3
        )} × ${base2}${sup(e2)}`;
        simplified =
          typeof base1 === "number"
            ? `${Math.round(base1 ** ((e1 + e2) * e3 + e2))}` // Ensure whole number for numeric bases
            : `${base1}${sup((e1 + e2) * e3 + e2)}`;
        correctSets = [
          ["Power of a Product Rule", "1 Product Rule"],
          ["2 Product Rule", "1 Power of a Power Rule"],
        ];
        break;

      case 10:
        expr = `(( ${base1}^${e1} × ${base2}^${e2} )^${e3} ÷ ${base2}^${e4})^${e2}`;
        display = `((${base1}${sup(e1)} × ${base2}${sup(e2)})${sup(
          e3
        )} ÷ ${base2}${sup(e4)})${sup(e2)}`;
        simplified =
          typeof base1 === "number"
            ? `${Math.round(base1 ** (((e1 + e2) * e3 - e4) * e2))}` // Ensure whole number for numeric bases
            : `${base1}${sup(((e1 + e2) * e3 - e4) * e2)}`;
        correctSets = [
          [
            "Power of a Product Rule",
            "1 Quotient Rule",
            "1 Power of a Power Rule",
          ],
          ["1 Product Rule", "2 Power of a Power Rule", "1 Quotient Rule"],
        ];
        break;

      case 11:
        expr = `(( ${base1}^${e1} ÷ ${base2}^${e2} )^${e3} × ${base1}^${e4})^${e2}`;
        display = `((${base1}${sup(e1)} ÷ ${base2}${sup(e2)})${sup(
          e3
        )} × ${base1}${sup(e4)})${sup(e2)}`;
        simplified =
          typeof base1 === "number"
            ? `${Math.round(base1 ** (((e1 - e2) * e3 + e4) * e2))}` // Ensure whole number for numeric bases
            : `${base1}${sup(((e1 - e2) * e3 + e4) * e2)}`;
        correctSets = [
          [
            "Power of a Quotient Rule",
            "1 Product Rule",
            "1 Power of a Power Rule",
          ],
          ["1 Quotient Rule", "2 Power of a Power Rule", "1 Product Rule"],
        ];
        break;

      case 12:
        expr = `(( ${base1}^${e1} × ${base2}^${e2} ) ÷ ( ${base1}^${e3} × ${base2}^${e4} ))^${e2}`;
        display = `((${base1}${sup(e1)} × ${base2}${sup(e2)}) ÷ (${base1}${sup(
          e3
        )} × ${base2}${sup(e4)}))${sup(e2)}`;
        simplified =
          typeof base1 === "number"
            ? `${Math.round(base1 ** ((e1 + e2 - e3 - e4) * e2))}` // Ensure whole number for numeric bases
            : `${base1}${sup((e1 + e2 - e3 - e4) * e2)}`;
        correctSets = [
          ["2 Product Rule", "1 Quotient Rule", "1 Power of a Power Rule"],
        ];
        break;

      case 13:
        expr = `(( ${base1}^${e1} ÷ ${base2}^${e2} )^${e3} ÷ ( ${base1}^${e3} × ${base2}^${e4} ))^${e4}`;
        display = `((${base1}${sup(e1)} ÷ ${base2}${sup(e2)})${sup(
          e3
        )} ÷ (${base1}${sup(e3)} × ${base2}${sup(e4)}))${sup(e4)}`;
        simplified =
          typeof base1 === "number"
            ? `${Math.round(base1 ** (((e1 - e2) * e3 - e3 - e4) * e4))}` // Ensure whole number for numeric bases
            : `${base1}${sup(((e1 - e2) * e3 - e3 - e4) * e4)}`;
        correctSets = [
          [
            "Power of a Quotient Rule",
            "1 Quotient Rule",
            "1 Product Rule",
            "1 Power of a Power Rule",
          ],
          [
            "2 Quotient Rule",
            "1 Power of a Power Rule",
            "1 Product Rule",
            "1 Power of a Power Rule",
          ],
        ];
        break;
    }

    // NEW (good)
    currentProblem3 = { expr, display, simplified, correctSets };
    updateProblemDisplay3();
  }

  const allLaws = [
    "1 Product Rule",
    "2 Product Rule",
    "1 Quotient Rule",
    "2 Quotient Rule",
    "1 Power of a Power Rule",
    "2 Power of a Power Rule",
    "Power of a Product Rule",
    "Power of a Quotient Rule",
  ];

  let selectedLaws3 = [];
  const maxSelections3 = 4;

  // --- Display problem & choices ---
  function updateProblemDisplay3() {
    if (!currentProblem3) return;
    problem3El.innerHTML = currentProblem3.display;
    phaseTitle3El.textContent =
      "Select the correct rules that must be applied to simplify the expression:";
    updateChoicesDisplay3(allLaws);
  }

  function updateChoicesDisplay3(laws) {
    choicesContainer3.innerHTML = "";
    laws.forEach((law) => {
      const btn = document.createElement("button");
      btn.textContent = law;
      btn.classList.add("choice-btn");
      btn.addEventListener("click", () => handleLawSelection3(law, btn));
      choicesContainer3.appendChild(btn);
      submitBtn3.classList.remove("hidden");
    });
  }

  function handleLawSelection3(law, btn) {
    const ruleType = law.includes("Power of")
      ? law
      : law.split(" ").slice(1).join(" ");

    const existing = selectedLaws3.find((l) => {
      const type = l.includes("Power of") ? l : l.split(" ").slice(1).join(" ");
      return type === ruleType;
    });

    if (existing && existing !== law) {
      const btns = document.querySelectorAll(
        "#level3-choices-container button"
      );
      btns.forEach((b) => {
        if (b.textContent === existing) {
          b.classList.remove("selected-law");
          b.style.backgroundColor = "";
          b.style.color = "";
        }
      });
      selectedLaws3 = selectedLaws3.filter((l) => l !== existing);
    }

    if (selectedLaws3.includes(law)) {
      selectedLaws3 = selectedLaws3.filter((l) => l !== law);
      btn.classList.remove("selected-law");
      btn.style.backgroundColor = "";
      btn.style.color = "";
    } else {
      if (selectedLaws3.length < 4) {
        selectedLaws3.push(law);
        btn.classList.add("selected-law");
        btn.style.backgroundColor = "#ffd600";
        btn.style.color = "#000";
      }
    }
  }

  submitBtn3.addEventListener("click", () => {
    if (selectedLaws3.length === 0) return;

    const correctSet = currentProblem3.correctSets[0]; // ✅ fixed
    let fullyCorrect = true;

    // Loop through each choice button
    document
      .querySelectorAll("#level3-choices-container button")
      .forEach((b) => {
        const law = b.textContent;

        if (selectedLaws3.includes(law)) {
          if (correctSet.includes(law)) {
            b.style.backgroundColor = "#00c853"; // correct → green
            b.style.color = "#fff";
          } else {
            b.style.backgroundColor = "#d50000"; // wrong → red
            b.style.color = "#fff";
            fullyCorrect = false;
          }
          b.disabled = true;
        } else {
          if (correctSet.includes(law)) {
            b.style.backgroundColor = "#2196f3"; // missed correct → blue
            b.style.color = "#fff";
          }
          b.disabled = true;
        }
      });

    // Hide submit after checking
    submitBtn3.classList.add("hidden");

    if (fullyCorrect) {
      // ✅ all selected laws are correct → go to phase 2
      phaseTitle3El.textContent = "🎯 Correct! Proceed to simplification.";
      setTimeout(() => {
        currentPhase3 = 2;
        showPhase2Choices3();
      }, 800); // small delay for feedback
    } else {
      // ❌ wrong → show feedback and only allow Next/Back
      phaseTitle3El.textContent =
        "❌ Some choices are incorrect. Try next problem.";
      nextBtn3.classList.remove("hidden");
    }
  });

  function handleChoiceSelection3(law, btn) {
    const ruleType = law.includes("Power of")
      ? law
      : law.split(" ").slice(1).join(" ");

    const existing = selectedLaws3.find((l) => {
      const type = l.includes("Power of") ? l : l.split(" ").slice(1).join(" ");
      return type === ruleType;
    });

    if (existing && existing !== law) {
      const btns = document.querySelectorAll(
        "#level3-choices-container button"
      );
      btns.forEach((b) => {
        if (b.textContent === existing) {
          b.classList.remove("selected-law");
          b.style.backgroundColor = "";
          b.style.color = "";
        }
      });
      selectedLaws3 = selectedLaws3.filter((l) => l !== existing);
    }

    // Toggle selection
    if (selectedLaws3.includes(law)) {
      selectedLaws3 = selectedLaws3.filter((l) => l !== law);
      btn.classList.remove("selected-law");
      btn.style.backgroundColor = "";
      btn.style.color = "";
    } else {
      if (selectedLaws3.length < maxSelections3) {
        selectedLaws3.push(law);
        btn.classList.add("selected-law");
        btn.style.backgroundColor = "#ffd600";
        btn.style.color = "#000";
      }
    }

    // Check if user has selected all required laws
    checkPhase1Selections3();
  }

  function showPhase2Choices3() {
    phaseTitle3El.textContent = "Select the simplified expression:";
    const correctAnswer = currentProblem3.simplified;
    // ... generate distractors ...
    // Generate 3 unique distractors
    let distractors = [];
    while (distractors.length < 3) {
      const wrong = randomWrongAnswer3(correctAnswer);
      if (!distractors.includes(wrong) && wrong !== correctAnswer) {
        distractors.push(wrong);
      }
    }

    // Combine correct answer + distractors
    const phase2Choices = [correctAnswer, ...distractors];

    // Shuffle choices
    const shuffledChoices = shuffle3(phase2Choices);

    choicesContainer3.innerHTML = "";

    // Add buttons for Phase 2 choices
    shuffledChoices.forEach((answer) => {
      const btn = document.createElement("button");

      // Wrap the expression for MathJax
      btn.innerHTML = `${answer}`;
      btn.classList.add("choice-btn");

      // Handle selection
      btn.addEventListener("click", () => handlePhase2Answer3(answer, btn));

      choicesContainer3.appendChild(btn);
    });

    // Render MathJax
    MathJax.Hub.Queue(["Typeset", MathJax.Hub]);
    if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise();
  }

  // --- Handle Phase 2 Answer Selection ---
  function handlePhase2Answer3(selectedAnswer, btn) {
    // Disable all buttons once a choice is made
    document
      .querySelectorAll("#level3-choices-container button")
      .forEach((button) => {
        button.disabled = true;
      });

    // Check if the selected answer is correct
    const correctAnswer = currentProblem3.simplified;
    if (selectedAnswer === correctAnswer) {
      btn.style.backgroundColor = "#00c853";
      btn.style.color = "#fff";
      score3 += 3;

      // 🟢 Add points to global userPoints and update home display
      userPoints += 3; // example: +10 points per correct answer
      level3Points += 3;
      saveProgress();
      const pointsDisplay = document.getElementById("user-points");
      if (pointsDisplay) pointsDisplay.textContent = userPoints;
      updateRank(userPoints);
      localStorage.setItem(`${currentUser}_points`, userPoints);
    } else {
      btn.style.backgroundColor = "#d50000";
      btn.style.color = "#fff";
    }

    const correctSet = currentProblem3.correctSets[0];

    updateProgress3();

    showNextBtn();
  }

  function completeLevel3(pointsEarned) {
    level3Points += pointsEarned;
    userPoints += pointsEarned;
    localStorage.setItem(`${currentUser}_level3`, level3Points);
    localStorage.setItem(`${currentUser}_points`, userPoints);
    saveUserRecord(
      currentUser,
      currentIgn,
      userPoints,
      rankSpan.textContent,
      level1Points,
      level2Points,
      level3Points,
      timePlayed
    );
  }

  // --- Show Next Button ---
  function showNextBtn() {
    nextBtn3.classList.remove("hidden");
    level3Screen.classList.add("hidden");
  }

  // --- Event listeners ---

  nextBtn3.addEventListener("click", () => {
    selectedLaws3 = [];
    choicesContainer3.innerHTML = "";
    submitBtn3.classList.add("hidden");
    nextBtn3.classList.add("hidden");
    generateNewProblem3();
  });

  function updateProgress3() {
    if (healthBar3) healthBar3.style.width = `${(score3 / maxScore3) * 100}%`;
    if (healthText3) healthText3.textContent = `${score3} / ${maxScore3}`;
  }

  function showNextBtn() {
    nextBtn3.classList.remove("hidden");
    level3Screen.classList.add("hidden");
  }

  // --- Event listeners ---
  level3Btn.addEventListener("click", () => show("level3-start-screen"));
  level3StartBtn.addEventListener("click", initializeLevel3Game);
  nextBtn3.addEventListener("click", () => {
    generateNewProblem3();
    nextBtn3.classList.add("hidden");
  });
});
