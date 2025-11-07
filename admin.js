// ===============================
// ADMIN DASHBOARD SCRIPT (admin.js)
// ===============================
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  onValue,
  remove,
  update,
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-database.js";

// 🔥 Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyDeWZqNG_5xHeSWXRG-lOU7_KJ4SwqPnAA",
  authDomain: "exponentia-game.firebaseapp.com",
  databaseURL: "https://exponentia-game-default-rtdb.firebaseio.com",
  projectId: "exponentia-game",
  storageBucket: "exponentia-game.firebasestorage.app",
  messagingSenderId: "663846217085",
  appId: "1:663846217085:web:ec5aefec36dad958599814",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

const generateBtn = document.getElementById("generate-code-btn");
const newCodeDisplay = document.getElementById("new-code-display");
const codesBody = document.getElementById("codes-body");
const adminBody = document.getElementById("admin-body");

// ===============================
// GENERATE ACCESS CODE
// ===============================
generateBtn.addEventListener("click", async () => {
  const code = "EXPO-" + Math.floor(1000 + Math.random() * 9000);

  try {
    await set(ref(db, "accessCodes/" + code), {
      code,
      used: false,
      revoked: false,
      usedBy: "—",
      createdAt: Date.now(),
    });
    newCodeDisplay.value = code;
    alert(`✅ New access code generated: ${code}`);
  } catch (err) {
    console.error(err);
    alert("❌ Failed to generate code.");
  }
});

// ===============================
// LIVE ACCESS CODE LISTENER
// ===============================
function startCodesListener() {
  const codesRef = ref(db, "accessCodes");

  onValue(codesRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      codesBody.innerHTML = "<tr><td colspan='5'>No codes found.</td></tr>";
      return;
    }

    const list = Object.values(data).sort((a, b) => b.createdAt - a.createdAt);
    codesBody.innerHTML = "";

    list.forEach((codeData) => {
      const date = new Date(codeData.createdAt).toLocaleString();
      const status = codeData.revoked
        ? "🚫 Revoked"
        : codeData.used
        ? "✅ Used"
        : "🟡 Active";

      const tr = document.createElement("tr");

      // 🔴 Highlight revoked codes in red
      if (codeData.revoked) {
        tr.style.backgroundColor = "rgba(255, 0, 0, 0.15)";
      }

      tr.innerHTML = `
        <td>${codeData.code}</td>
        <td>${codeData.usedBy || "—"}</td>
        <td>${status}</td>
        <td>${date}</td>
        <td>
          ${
            codeData.revoked
              ? `<button onclick="reopenCode('${codeData.code}')">Reopen</button>`
              : `<button onclick="revokeCode('${codeData.code}')">Revoke</button>`
          }
          <button onclick="deleteCode('${codeData.code}', '${
        codeData.usedBy || ""
      }')">Delete</button>
        </td>
      `;
      codesBody.appendChild(tr);
    });
  });
}

startCodesListener();

// ===============================
// REVOKE CODE
// ===============================
window.revokeCode = async (code) => {
  const confirmRev = confirm(`Revoke access for code ${code}?`);
  if (!confirmRev) return;

  try {
    await update(ref(db, "accessCodes/" + code), { revoked: true });
    alert("🚫 Code revoked — user will be logged out.");
  } catch (err) {
    console.error(err);
    alert("❌ Failed to revoke code.");
  }
};

// ===============================
// REOPEN CODE
// ===============================
window.reopenCode = async (code) => {
  const confirmRe = confirm(`Reopen access for code ${code}?`);
  if (!confirmRe) return;

  try {
    await update(ref(db, "accessCodes/" + code), { revoked: false });
    alert("✅ Code access restored!");
  } catch (err) {
    console.error(err);
    alert("❌ Failed to reopen code.");
  }
};

// ===============================
// DELETE CODE + PLAYER DATA
// ===============================
window.deleteCode = async (code, usedBy) => {
  const confirmDel = confirm(
    `⚠️ Delete code ${code}${
      usedBy ? " and player " + usedBy : ""
    } permanently?`
  );
  if (!confirmDel) return;

  try {
    // 🗑️ Remove code
    await remove(ref(db, "accessCodes/" + code));

    // 🧹 Also remove leaderboard record if usedBy exists
    if (usedBy && usedBy !== "—") {
      await remove(ref(db, "leaderboard/" + encodeURIComponent(usedBy)));
      console.log("✅ Player record deleted:", usedBy);
    }

    alert("🗑️ Code and related player data deleted.");
  } catch (err) {
    console.error(err);
    alert("❌ Failed to delete.");
  }
};

// ===============================
// PLAYER DATA LISTENER
// ===============================
function loadAdminData() {
  const leaderboardRef = ref(db, "leaderboard");

  onValue(leaderboardRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      adminBody.innerHTML =
        "<tr><td colspan='7'>No player data found.</td></tr>";
      return;
    }

    const users = Object.values(data).sort((a, b) => b.points - a.points);
    adminBody.innerHTML = "";

    users.forEach((u) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${u.igname || "-"}</td>
        <td>${u.points ?? 0}</td>
        <td>${u.rank ?? "-"}</td>
        <td>${u.level1 ?? 0}</td>
        <td>${u.level2 ?? 0}</td>
        <td>${u.level3 ?? 0}</td>
        <td>${u.timePlayed ?? "0:00"}</td>
      `;
      adminBody.appendChild(tr);
    });
  });
}

loadAdminData();

document.getElementById("admin-logout-btn").addEventListener("click", () => {
  alert("Logging out…");
  // Clear localStorage if you want to completely reset session
  localStorage.removeItem("eg_currentIgn");
  localStorage.removeItem("eg_accessCode");
  localStorage.removeItem("eg_deviceId");
  window.location.href = "index.html"; // redirect to login page
});
