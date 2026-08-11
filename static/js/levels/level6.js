/* Level 6 — Circular Seating Logic */

document.addEventListener("DOMContentLoaded", () => {
  // Clue Texts
  const clueDatabase = {
    1: "1. Suresh is directly opposite 1. Of the two people adjacent to Suresh, Mathew is counter-clockwise and David is clockwise.",
    2: "2. David faces Rahul. Rahul's two immediate neighbours are 1 and 4, with 1 counter-clockwise and 4 clockwise.",
    3: "3. Mathew faces Kumar. Moving counter-clockwise from Kumar, the first person is Vetri, while moving clockwise leads to 1.",
    4: "4. Vetri and 5 occupy opposite positions. The person numbered 7 sits immediately counter-clockwise of Vetri.",
    5: "5. 7 faces 4. Starting from 4 and moving clockwise, 5 is the first person encountered and Mathew is the second. Moving counter-clockwise, Rahul is the first and 1 is the second.",
    6: "6. Starting from Mathew and moving counter-clockwise, 5 is the first person encountered."
  };

  // Secure SHA-256 hashes of the defunct teams (includes variations)
  const teamHashes = [
    "2f6528431005f2a7b168ef2d204d46a791194ee70ba21c75c546d0fef58cd5a6", // deccan_chargers
    "913b1abb09c2dd57e6a6e7b88e51944548fd39f8b971cc0c6b06d1801a3cb955", // kochi_tuskers
    "6acc7748603ce96de26cea81d4c2f1d783a821d1db304204cb7da27da5803eb3", // pune_warriors_india
    "0cddf4dfedac65b38a7c2e424ef2894576dfa1e646271a357ed92a7a40bfae49", // pune_warriors
    "b094d7d505fd01f1bed79767ec72fc1e2655b43acbb86367b378ebe475264c5e", // gujarat_lions
    "fa7f8c9d8c26370c46b68f197695fdb0901a3b48085fadf15880d209c4f3b31e", // rising_pune_supergiant
  ];

  let solvedTeams = new Set();
  let unlockedCluesCount = 1;

  function normalizeString(str) {
    if (!str) return "";
    return str.trim().toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
  }

  async function sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Handle Franchise Input Verification
  const franchiseBlocks = document.querySelectorAll('.franchise-block');

  franchiseBlocks.forEach(block => {
    const inputEl = block.querySelector('.franchise-input');
    const verifyBtn = block.querySelector('.verify-btn');
    const statusEl = block.querySelector('.block-status');

    async function checkBlockInput() {
      if (block.classList.contains('solved')) return;

      const rawVal = inputEl.value;
      const normalizedVal = normalizeString(rawVal);

      if (!normalizedVal) {
        statusEl.textContent = "PLEASE ENTER A TEAM NAME";
        statusEl.style.color = "#ff0055";
        return;
      }

      const hash = await sha256(normalizedVal);

      if (teamHashes.includes(hash)) {
        // Group variations together (e.g., kochi_tuskers vs kochi_tuskers_kerala) so typing both isn't allowed
        const teamCanonicalGroup = normalizedVal.startsWith("kochi_tuskers") ? "kochi" : 
                                    normalizedVal.startsWith("pune_warriors") ? "pune_warriors" : 
                                    normalizedVal.startsWith("rising_pune") ? "rps" : normalizedVal;

        if (solvedTeams.has(teamCanonicalGroup)) {
          statusEl.textContent = "TEAM ALREADY ENTERED IN ANOTHER BLOCK";
          statusEl.style.color = "#d29922";
          return;
        }

        solvedTeams.add(teamCanonicalGroup);
        block.classList.add('solved');
        inputEl.disabled = true;
        verifyBtn.disabled = true;
        statusEl.textContent = "VERIFIED FRANCHISE ACCEPTED";
        statusEl.style.color = "#3fb950";

        unlockedCluesCount++;
        unlockClue(unlockedCluesCount);
      } else {
        statusEl.textContent = "INVALID DEFUNCT FRANCHISE NAME";
        statusEl.style.color = "#ff0055";
      }
    }

    verifyBtn.addEventListener('click', checkBlockInput);
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === "Enter") checkBlockInput();
    });
  });

  function unlockClue(clueNumber) {
    if (clueNumber > 6) return;

    const clueBox = document.getElementById(`clue-${clueNumber}`);
    const counterEl = document.getElementById('clue-counter');

    if (clueBox) {
      clueBox.classList.remove('locked');
      clueBox.classList.add('unlocked');
      clueBox.querySelector('p').textContent = clueDatabase[clueNumber];
    }

    if (counterEl) {
      counterEl.textContent = `${clueNumber}/6`;
    }
  }

  if (typeof IPL !== 'undefined' && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
