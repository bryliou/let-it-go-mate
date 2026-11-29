const PATTERN = /\bman(chester)?\s*(united|utd)\b|\bman\s*u\b|\bMUFC\b|\bold trafford\b/i;
// "I'm strong" silences a site (all tabs, all its pages) for this long.
const DISMISS_MS = 24 * 60 * 60 * 1000;

// Moscow 2008: Van der Sar's penalty save. The one United page that's always safe.
const HAPPY_VIDEO_ID = "GieEKm5HI8o";
const HAPPY_URL = `https://www.youtube.com/watch?v=${HAPPY_VIDEO_ID}&t=105s`;
const SAFE_YOUTUBE_IDS = [HAPPY_VIDEO_ID];

function isSafePage() {
  const url = new URL(location.href);
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (host === "youtube.com" && url.pathname === "/watch") {
    return SAFE_YOUTUBE_IDS.includes(url.searchParams.get("v"));
  }
  if (host === "youtu.be") {
    return SAFE_YOUTUBE_IDS.includes(url.pathname.slice(1));
  }
  return false;
}

function pageMentionsUnited() {
  return PATTERN.test(document.body.innerText);
}

function showOverlay() {
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "closed" });

  shadow.innerHTML = `
    <style>
      .backdrop {
        position: fixed; inset: 0;
        z-index: 2147483647;
        display: flex; align-items: center; justify-content: center;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(8px);
        font-family: system-ui, sans-serif;
      }
      .card {
        max-width: 420px; padding: 32px;
        background: #1a1a1a; color: #fff;
        border-radius: 16px; text-align: center;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      }
      h1 { margin: 0 0 16px; font-size: 22px; color: #ffcc00; }
      p { font-size: 18px; line-height: 1.4; }
      button {
        margin: 8px 4px; padding: 10px 16px;
        border: 0; border-radius: 8px;
        font-size: 14px; cursor: pointer;
      }
      .stay { background: #333; color: #fff; }
      .leave { background: #da291c; color: #fff; }
      .close { background: transparent; color: #fff; outline: 1px solid #555; }
    </style>
    <div class="backdrop">
      <div class="card">
        <h1>⚠️ SELF-CARE REMINDER</h1>
        <p>This page contains mentions of Manchester United.</p>
        <button class="stay">I'm strong, show me anyway</button>
        <button class="leave">Take me somewhere happier</button>
        <button class="close">Close the tab</button>
      </div>
    </div>
  `;

  shadow.querySelector(".stay").addEventListener("click", () => {
    dismissSite();
    host.remove();
  });

  shadow.querySelector(".close").addEventListener("click", () => {
    // Pages can't close their own tab, so ask background.js to do it.
    chrome.runtime.sendMessage("close-tab");
  });

  shadow.querySelector(".leave").addEventListener("click", () => {
    location.href = HAPPY_URL;
  });

  document.documentElement.appendChild(host);
}

// Main domain, so login.manutd.com and www.manutd.com count as one site.
// Handles two-part endings like bbc.co.uk or abc.com.au.
function baseDomain(hostname) {
  const parts = hostname.split(".");
  const twoPartEnding = parts.length > 2 && parts.at(-1).length === 2 && parts.at(-2).length <= 3;
  return parts.slice(twoPartEnding ? -3 : -2).join(".");
}

function siteKey() {
  return "dismissed:" + baseDomain(location.hostname);
}

async function isSiteDismissed() {
  const key = siteKey();
  const stored = await chrome.storage.local.get(key);
  return stored[key] > Date.now();
}

function dismissSite() {
  chrome.storage.local.set({ [siteKey()]: Date.now() + DISMISS_MS });
}

// Pages like YouTube, X, Reddit and Google keep adding text after they load,
// and YouTube switches videos without a reload. So we re-check when the page
// changes, at most once a second, and stop for good after the first match.
let stopped = false;
let pendingCheck = null;

function stopWatching() {
  stopped = true;
  observer.disconnect();
  clearTimeout(pendingCheck);
}

async function check() {
  // isSafePage() runs every time, so moving from the Moscow video to
  // another United video on YouTube still gets caught.
  if (stopped || isSafePage() || !pageMentionsUnited()) return;
  stopWatching();
  if (await isSiteDismissed()) return;
  showOverlay();
}

const observer = new MutationObserver(() => {
  if (pendingCheck) return;
  pendingCheck = setTimeout(() => {
    pendingCheck = null;
    check();
  }, 1000);
});

observer.observe(document.body, { childList: true, subtree: true, characterData: true });
check();