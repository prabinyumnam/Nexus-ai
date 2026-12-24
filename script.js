NEXUS AI — Version 1.0

  SECURITY:
  Never put an AI provider API key in this file.
  Set API_ENDPOINT to your deployed backend URL.
*/

// 1. BACKEND CONFIGURATION
const API_ENDPOINT = "https://nexus-ai.prabinyumnam19.workers.dev";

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
