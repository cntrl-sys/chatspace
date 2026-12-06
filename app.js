
"use strict";

/* =========================================
   CHATSPACE – HAUPTANWENDUNG
   Supabase Auth, Foren und private Chats
========================================= */

const supabaseClient = window.chatSpaceSupabase;

if (!supabaseClient) {
  throw new Error(
    "Supabase ist nicht initialisiert. Prüfe supabase-config.js."
  );
}

/* =========================================
   ELEMENTE
========================================= */

const $ = (id) => document.getElementById(id);

const elements = {
  authScreen: $("auth-screen"),
  mainScreen: $("main-screen"),

  loginTab: $("login-tab"),
  registerTab: $("register-tab"),
  loginForm: $("login-form"),
  registerForm: $("register-form"),
  authMessage: $("auth-message"),

  sidebarAvatar: $("sidebar-avatar"),
  sidebarUsername: $("sidebar-username"),
  logoutButton: $("logout-button"),

  forumList: $("forum-list"),
  conversationList: $("conversation-list"),

  chatTypeLabel: $("chat-type-label"),
  chatTitle: $("chat-title"),
  chatDescription: $("chat-description"),

  messagesContainer: $("messages-container"),
  welcomeState: $("welcome-state"),
  messagesList: $("messages-list"),

  messageComposer: $("message-composer"),
  messageForm: $("message-form"),
  messageInput: $("message-input"),

  newChatButton: $("new-chat-button"),
  newChatModal: $("new-chat-modal"),
  newChatForm: $("new-chat-form"),
  chatUsername: $("chat-username"),
  newChatMessage: $("new-chat-message"),

  toastContainer: $("toast-container")
};

/* =========================================
   ANWENDUNGSSTATUS
========================================= */

const state = {
  user: null,
  profile: null,
  activeType: null,
  activeId: null,
  realtimeChannel: null,
  subscriptions: [],
  loading: false
};

/* =========================================
   HILFSFUNKTIONEN
========================================= */

function showElement(element) {
  element?.classList.remove("hidden");
}

function hideElement(element) {
  element?.classList.add("hidden");
}

function setStatus(element, message, type = "") {
  if (!element) return;

  element.textContent = message;
  element.className = "status-message";

  if (type) {
    element.classList.add(type);
  }
}

function showToast(message, type = "") {
  const toast = document.createElement("div");

  toast.className = `toast ${type}`;
  toast.textContent = message;

  elements.toastContainer.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, 4000);
}

function getInitial(name) {
  return (name || "?").trim().charAt(0).toUpperCase();
}

function formatTime(dateString) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function escapeError(error) {
  return error?.message || "Ein unbekannter Fehler ist aufgetreten.";
}

function resetMessages() {
  elements.messagesList.replaceChildren();
}

function scrollToBottom() {
  elements.messagesContainer.scrollTop =
    elements.messagesContainer.scrollHeight;
}

function stopRealtime() {
  if (state.realtimeChannel) {
    supabaseClient.removeChannel(state.realtimeChannel);
    state.realtimeChannel = null;
  }
}

/* =========================================
   AUTHENTIFIZIERUNG
========================================= */

function showLogin() {
  elements.loginTab.classList.add("active");
  elements.registerTab.classList.remove("active");

  showElement(elements.loginForm);
  hideElement(elements.registerForm);

  setStatus(elements.authMessage, "");
}

function showRegister() {
  elements.registerTab.classList.add("active");
  elements.loginTab.classList.remove("active");

  showElement(elements.registerForm);
  hideElement(elements.loginForm);

  setStatus(elements.authMessage, "");
}

elements.loginTab.addEventListener("click", showLogin);
elements.registerTab.addEventListener("click", showRegister);

/* ANMELDEN */

elements.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = $("login-email").value.trim();
  const password = $("login-password").value;

  setStatus(elements.authMessage, "Anmeldung läuft ...");

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    setStatus(
      elements.authMessage,
      escapeError(error),
      "error"
    );
    return;
  }

  elements.loginForm.reset();
});

/* REGISTRIEREN */

elements.registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = $("register-username").value.trim();
  const email = $("register-email").value.trim();
  const password = $("register-password").value;

  if (!/^[a-zA-Z0-9_-]{3,24}$/.test(username)) {
    setStatus(
      elements.authMessage,
      "Der Benutzername darf nur Buchstaben, Zahlen, _ und - enthalten.",
      "error"
    );
    return;
  }

  setStatus(elements.authMessage, "Konto wird erstellt ...");

  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: {
        username
      }
    }
  });

  if (error) {
    setStatus(
      elements.authMessage,
      escapeError(error),
      "error"
    );
    return;
  }

  if (data.session) {
    elements.registerForm.reset();
    showToast("Dein Konto wurde erstellt.", "success");
  } else {
    setStatus(
      elements.authMessage,
      "Registrierung erfolgreich! Bitte bestätige deine E-Mail-Adresse, bevor du dich anmeldest.",
      "success"
    );
  }
});

/* ABMELDEN */

elements.logoutButton.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showToast(escapeError(error), "error");
  }
});

/* =========================================
   SITZUNG UND BENUTZERPROFIL
========================================= */

async function initializeApp() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    showToast(escapeError(error), "error");
    return;
  }

  await handleAuthChange(data.session);
}

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === "INITIAL_SESSION") return;

  // Die Arbeit wird außerhalb des Auth-Callbacks erledigt,
  // damit keine verschachtelten Auth-Aufrufe entstehen.
  window.setTimeout(() => {
    handleAuthChange(session);
  }, 0);
});

async function handleAuthChange(session) {
  if (!session) {
    state.user = null;
    state.profile = null;
    state.activeType = null;
    state.activeId = null;

    stopRealtime();

    showElement(elements.authScreen);
    hideElement(elements.mainScreen);

    return;
  }

  state.user = session.user;

  hideElement(elements.authScreen);
  showElement(elements.mainScreen);

  await loadProfile();
  await loadForums();
  await loadConversations();

  showWelcome();
}

async function loadProfile() {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, username")
    .eq("id", state.user.id)
    .maybeSingle();

  if (error) {
    showToast("Profil konnte nicht geladen werden: " + error.message, "error");
    return;
  }

  if (!data) {
    showToast(
      "Dein Profil wurde noch nicht angelegt. Prüfe den Datenbank-Trigger.",
      "error"
    );
    return;
  }

  state.profile = data;

  elements.sidebarUsername.textContent = data.username;
  elements.sidebarAvatar.textContent = getInitial(data.username);
}

/* =========================================
   ÖFFENTLICHE FOREN
========================================= */

async function loadForums() {
  const { data, error } = await supabaseClient
    .from("forums")
    .select("id, name, slug, description")
    .order("name");

  if (error) {
    elements.forumList.textContent = "Foren konnten nicht geladen werden.";
    showToast(escapeError(error), "error");
    return;
  }

  elements.forumList.replaceChildren();

  if (!data || data.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted-text";
    empty.textContent = "Noch keine Foren vorhanden.";

    elements.forumList.appendChild(empty);
    return;
  }

  data.forEach((forum) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "nav-item";
    button.dataset.id = forum.id;

    const icon = document.createElement("span");
    icon.className = "nav-icon";
    icon.textContent = "#";

    const name = document.createElement("span");
    name.className = "nav-name";
    name.textContent = forum.name;

    button.append(icon, name);

    button.addEventListener("click", () => {
      openForum(forum);
    });

    elements.forumList.appendChild(button);
  });
}

async function openForum(forum) {
  stopRealtime();

  state.activeType = "forum";
  state.activeId = forum.id;

  elements.chatTypeLabel.textContent = "ÖFFENTLICHES FORUM";
  elements.chatTitle.textContent = forum.name;
  elements.chatDescription.textContent =
    forum.description || "Öffentlicher Austausch mit der Community.";

  showElement(elements.messageComposer);
  hideElement(elements.welcomeState);

  elements.messageInput.placeholder = `Nachricht an #${forum.name} ...`;

  updateNavigation();
  resetMessages();

  await loadForumMessages(forum.id);
  subscribeToForum(forum.id);
}

/* =========================================
   NACHRICHTEN IN FOREN
========================================= */

async function loadForumMessages(forumId) {
  const { data, error } = await supabaseClient
    .from("forum_messages")
    .select("id, user_id, content, created_at")
    .eq("forum_id", forumId)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    showToast("Nachrichten konnten nicht geladen werden.", "error");
    return;
  }

  await renderMessages(data || [], "forum");
}

async function sendForumMessage(content) {
  const { error } = await supabaseClient
    .from("forum_messages")
    .insert({
      forum_id: state.activeId,
      user_id: state.user.id,
      content
    });

  if (error) {
    showToast(escapeError(error), "error");
  }
}

function subscribeToForum(forumId) {
  state.realtimeChannel = supabaseClient
    .channel(`forum-${forumId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "forum_messages",
        filter: `forum_id=eq.${forumId}`
      },
      async (payload) => {
        if (state.activeId !== forumId) return;

        await appendMessage(payload.new, "forum");
      }
    )
    .subscribe();
}

/* =========================================
   PRIVATE KONVERSATIONEN
========================================= */

async function loadConversations() {
  const { data: memberships, error } = await supabaseClient
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", state.user.id);

  if (error) {
    showToast("Private Chats konnten nicht geladen werden.", "error");
    return;
  }

  elements.conversationList.replaceChildren();

  if (!memberships || memberships.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted-text";
    empty.textContent = "Noch keine privaten Chats.";

    elements.conversationList.appendChild(empty);
    return;
  }

  const conversationIds = memberships.map(
    (item) => item.conversation_id
  );

  const { data: allMembers, error: memberError } = await supabaseClient
    .from("conversation_members")
    .select("conversation_id, user_id")
    .in("conversation_id", conversationIds);

  if (memberError) {
    showToast("Chat-Mitglieder konnten nicht geladen werden.", "error");
    return;
  }

  const otherUserIds = [
    ...new Set(
      (allMembers || [])
        .filter((member) => member.user_id !== state.user.id)
        .map((member) => member.user_id)
    )
  ];

  const profilesById = {};

  if (otherUserIds.length > 0) {
    const { data: profiles, error: profileError } = await supabaseClient
      .from("profiles")
      .select("id, username")
      .in("id", otherUserIds);

    if (profileError) {
      showToast("Benutzerprofile konnten nicht geladen werden.", "error");
      return;
    }

    (profiles || []).forEach((profile) => {
      profilesById[profile.id] = profile;
    });
  }

  for (const membership of memberships) {
    const otherMember = (allMembers || []).find(
      (member) =>
        member.conversation_id === membership.conversation_id &&
        member.user_id !== state.user.id
    );

    if (!otherMember) continue;

    const profile = profilesById[otherMember.user_id];

    if (!profile) continue;

    const button = document.createElement("button");

    button.type = "button";
    button.className = "nav-item";
    button.dataset.id = membership.conversation_id;

    const icon = document.createElement("span");
    icon.className = "nav-icon";
    icon.textContent = getInitial(profile.username);

    const name = document.createElement("span");
    name.className = "nav-name";
    name.textContent = profile.username;

    button.append(icon, name);

    button.addEventListener("click", () => {
      openConversation(
        membership.conversation_id,
        profile.username
      );
    });

    elements.conversationList.appendChild(button);
  }
}

/* =========================================
   PRIVATEN CHAT ÖFFNEN
========================================= */

async function openConversation(conversationId, username) {
  stopRealtime();

  state.activeType = "private";
  state.activeId = conversationId;

  elements.chatTypeLabel.textContent = "PRIVATER CHAT";
  elements.chatTitle.textContent = username;
  elements.chatDescription.textContent =
    "Private Unterhaltung mit " + username;

  elements.messageInput.placeholder =
    `Nachricht an ${username} ...`;

  showElement(elements.messageComposer);
  hideElement(elements.welcomeState);

  updateNavigation();
  resetMessages();

  await loadPrivateMessages(conversationId);
  subscribeToPrivateMessages(conversationId);
}

async function loadPrivateMessages(conversationId) {
  const { data, error } = await supabaseClient
    .from("private_messages")
    .select("id, sender_id, content, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    showToast("Private Nachrichten konnten nicht geladen werden.", "error");
    return;
  }

  await renderMessages(data || [], "private");
}

async function sendPrivateMessage(content) {
  const { error } = await supabaseClient
    .from("private_messages")
    .insert({
      conversation_id: state.activeId,
      sender_id: state.user.id,
      content
    });

  if (error) {
    showToast(escapeError(error), "error");
  }
}

function subscribeToPrivateMessages(conversationId) {
  state.realtimeChannel = supabaseClient
    .channel(`private-${conversationId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "private_messages",
        filter: `conversation_id=eq.${conversationId}`
      },
      async (payload) => {
        if (state.activeId !== conversationId) return;

        await appendMessage(payload.new, "private");
      }
    )
    .subscribe();
}

/* =========================================
   NACHRICHTEN DARSTELLEN
========================================= */

async function getUsernames(userIds) {
  const uniqueIds = [...new Set(userIds)];

  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, username")
    .in("id", uniqueIds);

  if (error) {
    console.error("Profilnamen konnten nicht geladen werden:", error);
    return {};
  }

  return Object.fromEntries(
    (data || []).map((profile) => [
      profile.id,
      profile.username
    ])
  );
}

async function renderMessages(messages, type) {
  resetMessages();

  const userIds = messages.map((message) =>
    type === "forum" ? message.user_id : message.sender_id
  );

  const usernames = await getUsernames(userIds);

  messages.forEach((message) => {
    const userId =
      type === "forum" ? message.user_id : message.sender_id;

    createMessageElement(
      message,
      usernames[userId] || "Unbekannt",
      userId === state.user.id
    );
  });

  scrollToBottom();
}

async function appendMessage(message, type) {
  const userId =
    type === "forum" ? message.user_id : message.sender_id;

  // Verhindert doppelte Nachrichten bei Realtime-Updates.
  if (
    elements.messagesList.querySelector(
      `[data-message-id="${CSS.escape(String(message.id))}"]`
    )
  ) {
    return;
  }

  const usernames = await getUsernames([userId]);

  createMessageElement(
    message,
    usernames[userId] || "Unbekannt",
    userId === state.user.id
  );

  scrollToBottom();
}

function createMessageElement(message, username, isOwnMessage) {
  const article = document.createElement("article");
  article.className = "message";
  article.dataset.messageId = String(message.id);

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = getInitial(username);

  const content = document.createElement("div");
  content.className = "message-content";

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const author = document.createElement("span");
  author.className = "message-author";
  author.textContent = isOwnMessage ? "Du" : username;

  const time = document.createElement("span");
  time.className = "message-time";
  time.textContent = formatTime(message.created_at);

  const text = document.createElement("div");
  text.className = "message-text";
  text.textContent = message.content;

  meta.append(author, time);
  content.append(meta, text);
  article.append(avatar, content);

  elements.messagesList.appendChild(article);
}

/* =========================================
   NACHRICHTEN SENDEN
========================================= */

elements.messageForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!state.user || !state.activeId) return;
  if (state.loading) return;

  const content = elements.messageInput.value.trim();

  if (!content) return;

  if (content.length > 2000) {
    showToast("Die Nachricht ist zu lang.", "error");
    return;
  }

  state.loading = true;
  elements.messageInput.disabled = true;

  try {
    if (state.activeType === "forum") {
      await sendForumMessage(content);
    } else if (state.activeType === "private") {
      await sendPrivateMessage(content);
    }

    // Die Nachricht wird durch Realtime angezeigt.
    // Bei Fehlern bleibt der Text zur Korrektur erhalten.
    // Die Sende-Funktionen melden Fehler selbst.
    elements.messageInput.value = "";
  } finally {
    state.loading = false;
    elements.messageInput.disabled = false;
    elements.messageInput.focus();
  }
});

/* =========================================
   NEUEN PRIVATEN CHAT STARTEN
========================================= */

elements.newChatButton.addEventListener("click", () => {
  showElement(elements.newChatModal);
  elements.chatUsername.focus();

  setStatus(elements.newChatMessage, "");
});

elements.newChatModal
  .querySelectorAll("[data-close-modal]")
  .forEach((button) => {
    button.addEventListener("click", () => {
      hideElement(elements.newChatModal);
      elements.newChatForm.reset();
    });
  });

elements.newChatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = elements.chatUsername.value.trim();

  if (!username || !state.user) return;

  setStatus(elements.newChatMessage, "Benutzer wird gesucht ...");

  const { data: target, error: searchError } = await supabaseClient
    .from("profiles")
    .select("id, username")
    .ilike("username", username)
    .maybeSingle();

  if (searchError) {
    setStatus(
      elements.newChatMessage,
      escapeError(searchError),
      "error"
    );
    return;
  }

  if (!target) {
    setStatus(
      elements.newChatMessage,
      "Dieser Benutzer wurde nicht gefunden.",
      "error"
    );
    return;
  }

  if (target.id === state.user.id) {
    setStatus(
      elements.newChatMessage,
      "Du kannst keinen Chat mit dir selbst starten.",
      "error"
    );
    return;
  }

  setStatus(elements.newChatMessage, "Chat wird geöffnet ...");

  try {
    const conversationId = await findOrCreateConversation(target.id);

    hideElement(elements.newChatModal);
    elements.newChatForm.reset();

    await loadConversations();

    await openConversation(
      conversationId,
      target.username
    );

    showToast("Privater Chat geöffnet.", "success");
  } catch (error) {
    setStatus(
      elements.newChatMessage,
      escapeError(error),
      "error"
    );
  }
});

async function findOrCreateConversation(otherUserId) {
  const { data: myMemberships, error: membershipError } =
    await supabaseClient
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", state.user.id);

  if (membershipError) throw membershipError;

  const myConversationIds = (myMemberships || []).map(
    (item) => item.conversation_id
  );

  if (myConversationIds.length > 0) {
    const { data: otherMemberships, error: otherError } =
      await supabaseClient
        .from("conversation_members")
        .select("conversation_id")
        .eq("user_id", otherUserId)
        .in("conversation_id", myConversationIds);

    if (otherError) throw otherError;

    if (otherMemberships && otherMemberships.length > 0) {
      return otherMemberships[0].conversation_id;
    }
  }

  // Neue Unterhaltung anlegen.
  const { data: conversation, error: createError } =
    await supabaseClient
      .from("conversations")
      .insert({
        created_by: state.user.id
      })
      .select("id")
      .single();

  if (createError) throw createError;

  // Beide Mitglieder hinzufügen.
  const { error: addMembersError } = await supabaseClient
    .from("conversation_members")
    .insert([
      {
        conversation_id: conversation.id,
        user_id: state.user.id
      },
      {
        conversation_id: conversation.id,
        user_id: otherUserId
      }
    ]);

  if (addMembersError) {
    // Nicht versuchen, Sicherheitsregeln zu umgehen.
    // Die Datenbank muss die Mitgliedschaft erlauben.
    throw addMembersError;
  }

  return conversation.id;
}

/* =========================================
   NAVIGATION
========================================= */

function updateNavigation() {
  document
    .querySelectorAll(".nav-item")
    .forEach((button) => {
      const isActive =
        button.dataset.id === String(state.activeId);

      button.classList.toggle("active", isActive);
    });
}

function showWelcome() {
  stopRealtime();

  state.activeType = null;
  state.activeId = null;

  elements.chatTypeLabel.textContent = "WILLKOMMEN";
  elements.chatTitle.textContent = "Willkommen bei ChatSpace";
  elements.chatDescription.textContent =
    "Wähle links ein Forum oder einen privaten Chat aus.";

  hideElement(elements.messageComposer);
  showElement(elements.welcomeState);

  resetMessages();

  updateNavigation();
}

/* =========================================
   START
========================================= */

initializeApp().catch((error) => {
  console.error("ChatSpace konnte nicht gestartet werden:", error);
  showToast("ChatSpace konnte nicht gestartet werden.", "error");
});
