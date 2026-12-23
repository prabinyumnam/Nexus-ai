
/*
  NEXUS AI — Version 1.0

  SECURITY:
  Never put an AI provider API key in this file.
  Set API_ENDPOINT to your deployed backend URL.
*/

// 1. BACKEND CONFIGURATION
const API_ENDPOINT = "";

// Example after deploying your backend:
// const API_ENDPOINT = "https://your-worker.your-subdomain.workers.dev/api/chat";

const STORAGE_KEY = "nexus_ai_sessions_v1";
const MAX_SESSIONS = 30;
const MAX_MESSAGES = 40;

const $ = (id) => document.getElementById(id);

const form = $("chatForm");
const input = $("messageInput");
const chatArea = $("chatArea");
const welcome = $("welcome");
const typing = $("typingIndicator");
const sendBtn = $("sendBtn");
const connectionText = $("connectionText");
const historyPanel = $("historyPanel");
const historyList = $("historyList");

let busy = false;
let sessions = loadSessions();
let activeId = sessions[0]?.id || null;

// 2. SESSION MANAGEMENT

function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function loadSessions() {
  try {
    const data = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    if (!Array.isArray(data)) return [];

    return data
      .filter(s =>
        s &&
        typeof s.id === "string" &&
        Array.isArray(s.messages)
      )
      .slice(0, MAX_SESSIONS);
  } catch {
    return [];
  }
}

function saveSessions() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(sessions)
    );
  } catch {
    connectionText.textContent =
      "LOCAL STORAGE UNAVAILABLE";
  }
}

function getActiveSession() {
  return sessions.find(s => s.id === activeId);
}

function createSession() {
  const session = {
    id: makeId(),
    title: "New conversation",
    messages: [],
    updatedAt: Date.now()
  };

  sessions.unshift(session);
  sessions = sessions.slice(0, MAX_SESSIONS);
  activeId = session.id;

  saveSessions();
  render();
}

function updateSession() {
  const session = getActiveSession();
  if (!session) return;

  const firstUserMessage = session.messages.find(
    m => m.role === "user"
  );

  if (firstUserMessage) {
    session.title =
      firstUserMessage.content.slice(0, 45);
  }

  session.updatedAt = Date.now();

  sessions.sort((a, b) =>
    b.updatedAt - a.updatedAt
  );

  saveSessions();
}

// 3. MESSAGE DISPLAY

function addMessage(role, content) {
  const session = getActiveSession();
  if (!session) return;

  session.messages.push({
    role,
    content: String(content)
  });

  // Keep recent messages only.
  session.messages =
    session.messages.slice(-MAX_MESSAGES);

  updateSession();
  render();
}

function createMessageElement(message) {
  const wrapper = document.createElement("div");
  wrapper.className = "message " + message.role;

  const label = document.createElement("div");
  label.className = "message-label";
  label.textContent =
    message.role === "user" ? "YOU" : "NEXUS AI";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";

  // textContent prevents HTML/script injection.
  bubble.textContent = message.content;

  wrapper.append(label, bubble);

  if (message.role === "assistant") {
    const actions = document.createElement("div");
    actions.className = "message-actions";

    const copy = document.createElement("button");
    copy.className = "copy-button";
    copy.type = "button";
    copy.textContent = "Copy response";

    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(
          message.content
        );
        copy.textContent = "Copied!";
      } catch {
        copy.textContent = "Copy unavailable";
      }
    });

    actions.appendChild(copy);
    wrapper.appendChild(actions);
  }

  return wrapper;
}

function render() {
  const session = getActiveSession();
  const messages = session?.messages || [];

  welcome.hidden = messages.length > 0;
  chatArea.replaceChildren();

  messages.forEach(message => {
    chatArea.appendChild(
      createMessageElement(message)
    );
  });

  renderHistory();

  requestAnimationFrame(() => {
    const main = document.querySelector(".main-content");
    main.scrollTop = main.scrollHeight;
  });
}

// 4. CONVERSATION HISTORY

function renderHistory() {
  historyList.replaceChildren();

  sessions.forEach(session => {
    const button = document.createElement("button");

    button.className =
      "history-item" +
      (session.id === activeId ? " active" : "");

    button.type = "button";
    button.textContent = session.title;

    button.addEventListener("click", () => {
      if (busy) return;

      activeId = session.id;
      historyPanel.hidden = true;
      saveSessions();
      render();
    });

    historyList.appendChild(button);
  });

  if (!sessions.length) {
    const empty = document.createElement("p");
    empty.textContent = "No saved conversations yet.";
    empty.style.color = "#8195ae";
    historyList.appendChild(empty);
  }
}

// 5. AI CONNECTION

function updateConnectionStatus() {
  if (API_ENDPOINT) {
    connectionText.textContent =
      "BACKEND ENDPOINT CONFIGURED";
    connectionText.style.color = "#55d8ff";
  } else {
    connectionText.textContent =
      "AI BACKEND NOT CONNECTED";
    connectionText.style.color = "#e7a53c";
  }
}

async function askAI() {
  const session = getActiveSession();
  if (!session) throw new Error("No active conversation.");

  if (!API_ENDPOINT) {
    throw new Error(
      "NEXUS AI is not connected to an AI engine yet. " +
      "The interface is working. Configure the secure " +
      "backend endpoint to enable real AI responses."
    );
  }

  const messages = session.messages
    .slice(-20)
    .map(m => ({
      role: m.role,
      content: m.content
    }));

  const response = await fetch(API_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ messages })
  });

  if (!response.ok) {
    throw new Error(
      "AI service error (" + response.status + ")."
    );
  }

  const data = await response.json();

  if (
    !data ||
    typeof data.reply !== "string" ||
    !data.reply.trim()
  ) {
    throw new Error(
      "The AI backend returned an invalid response."
    );
  }

  return data.reply.trim();
}

// 6. SEND MESSAGE

async function sendMessage(text) {
  const cleanText = text.trim();

  if (!cleanText || busy) return;

  if (!getActiveSession()) {
    createSession();
  }

  busy = true;
  sendBtn.disabled = true;
  typing.hidden = false;

  addMessage("user", cleanText);

  input.value = "";
  input.style.height = "auto";

  try {
    const answer = await askAI();
    addMessage("assistant", answer);
  } catch (error) {
    addMessage(
      "assistant",
      "Connection notice: " +
      (error.message || "Unable to reach the AI service.")
    );
  } finally {
    busy = false;
    sendBtn.disabled = false;
    typing.hidden = true;
    input.focus();
  }
}

// 7. USER INTERACTIONS

form.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage(input.value);
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height =
    Math.min(input.scrollHeight, 120) + "px";
});

input.addEventListener("keydown", event => {
  if (
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.isComposing
  ) {
    event.preventDefault();
    form.requestSubmit();
  }
});

$("newChatBtn").addEventListener("click", () => {
  if (busy) return;
  createSession();
  historyPanel.hidden = true;
});

$("historyBtn").addEventListener("click", () => {
  historyPanel.hidden = !historyPanel.hidden;
});

$("closeHistoryBtn").addEventListener("click", () => {
  historyPanel.hidden = true;
});

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    sendMessage(button.dataset.prompt || "");
  });
});

// 8. SERVICE WORKER REGISTRATION

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(error => {
        console.error("Service worker error:", error);
      });
  });
}

// 9. START APPLICATION

if (!getActiveSession() && sessions.length === 0) {
  createSession();
} else {
  render();
}

updateConnectionStatus();
