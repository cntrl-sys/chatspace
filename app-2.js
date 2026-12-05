
"use strict";

/*
 * ChatSpace – Frontend
 * Benötigt:
 *   - supabase-config.js
 *   - Supabase-Tabellen aus database/schema.sql
 *   - RPC-Funktion create_direct_conversation aus database/schema.sql
 */

(() => {
  const db = window.chatSpaceSupabase;

  if (!db) {
    console.error("ChatSpace: Supabase ist nicht konfiguriert.");
    return;
  }

  const $ = (selector) => document.querySelector(selector);

  const elements = {
    authScreen: $("#auth-screen"),
    mainScreen: $("#main-screen"),
    loginForm: $("#login-form"),
    registerForm: $("#register-form"),
    loginTab: $("#login-tab"),
    registerTab: $("#register-tab"),
    authMessage: $("#auth-message"),
    sidebarUsername: $("#sidebar-username"),
    sidebarAvatar: $("#sidebar-avatar"),
    forumList: $("#forum-list"),
    conversationList: $("#conversation-list"),
    messagesList: $("#messages-list"),
    messagesContainer: $("#messages-container"),
    welcomeState: $("#welcome-state"),
    composer: $("#message-composer"),
    messageForm: $("#message-form"),
    messageInput: $("#message-input"),
    chatTypeLabel: $("#chat-type-label"),
    chatTitle: $("#chat-title"),
    chatDescription: $("#chat-description"),
    logoutButton: $("#logout-button"),
    newChatButton: $("#new-chat-button"),
    newChatModal: $("#new-chat-modal"),
    newChatForm: $("#new-chat-form"),
    chatUsername: $("#chat-username"),
    newChatMessage: $("#new-chat-message"),
    toastContainer: $("#toast-container")
  };

  const state = {
    user: null,
    profile: null,
    activeType: null,
    activeId: null,
    activeChannel: null,
    forums: [],
    conversations: [],
    messages: [],
    sending: false,
    loadingMessages: false
  };

  function setStatus(element, message, type = "") {
    if (!element) return;
    element.textContent = message;
    element.classList.remove("error", "success");
    if (type) element.classList.add(type);
  }

  function showToast(message, type = "") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`.trim();
    toast.textContent = message;
    elements.toastContainer.appendChild(toast);
    window.setTimeout(() => toast.remove(), 4000);
  }

  function setScreen(isAuthenticated) {
    elements.authScreen.classList.toggle("hidden", isAuthenticated);
    elements.mainScreen.classList.toggle("hidden", !isAuthenticated);
  }

  function setAuthTab(tab) {
    const isLogin = tab === "login";
    elements.loginForm.classList.toggle("hidden", !isLogin);
    elements.registerForm.classList.toggle("hidden", isLogin);
    elements.loginTab.classList.toggle("active", isLogin);
    elements.registerTab.classList.toggle("active", !isLogin);
    setStatus(elements.authMessage, "");
  }

  function safeText(value) {
    return String(value ?? "");
  }

  function formatTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("de-DE", {
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function updateProfileUI() {
    const username = state.profile?.username || "Benutzer";
    elements.sidebarUsername.textContent = username;
    elements.sidebarAvatar.textContent =
      username.trim().charAt(0).toUpperCase() || "U";
  }

  async function loadProfile() {
    const { data, error } = await db
      .from("profiles")
      .select("id, username")
      .eq("id", state.user.id)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      state.profile = data;
      updateProfileUI();
      return;
    }

    const fallbackUsername =
      state.user.user_metadata?.username ||
      state.user.email?.split("@")[0] ||
      "Benutzer";

    const { data: created, error: insertError } = await db
      .from("profiles")
      .insert({
        id: state.user.id,
        username: fallbackUsername
      })
      .select("id, username")
      .single();

    if (insertError) throw insertError;

    state.profile = created;
    updateProfileUI();
  }

  async function handleLogin(event) {
    event.preventDefault();
    setStatus(elements.authMessage, "Anmeldung läuft ...");

    const email = $("#login-email").value.trim();
    const password = $("#login-password").value;

    const { error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setStatus(elements.authMessage, error.message, "error");
      return;
    }

    setStatus(elements.authMessage, "Erfolgreich angemeldet.", "success");
  }

  async function handleRegister(event) {
    event.preventDefault();
    setStatus(elements.authMessage, "Konto wird erstellt ...");

    const username = $("#register-username").value.trim();
    const email = $("#register-email").value.trim();
    const password = $("#register-password").value;

    if (username.length < 3 || username.length > 24) {
      setStatus(
        elements.authMessage,
        "Der Benutzername muss 3 bis 24 Zeichen lang sein.",
        "error"
      );
      return;
    }

    if (password.length < 8) {
      setStatus(
        elements.authMessage,
        "Das Passwort muss mindestens 8 Zeichen lang sein.",
        "error"
      );
      return;
    }

    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: {
        data: { username }
      }
    });

    if (error) {
      setStatus(elements.authMessage, error.message, "error");
      return;
    }

    if (data.session) {
      showToast("Dein ChatSpace-Konto wurde erstellt.", "success");
    } else {
      setStatus(
        elements.authMessage,
        "Konto erstellt! Bitte bestätige deine E-Mail-Adresse, bevor du dich anmeldest.",
        "success"
      );
    }
  }

  async function handleLogout() {
    const { error } = await db.auth.signOut();
    if (error) showToast(error.message, "error");
  }

  async function loadForums() {
    const { data, error } = await db
      .from("forums")
      .select("id, name, slug, description")
      .order("name", { ascending: true });

    if (error) throw error;

    state.forums = data || [];
    renderForums();
  }

  function renderForums() {
    elements.forumList.replaceChildren();

    if (!state.forums.length) {
      elements.forumList.append(
        createElement("p", "muted-text", "Noch keine Foren vorhanden.")
      );
      return;
    }

    state.forums.forEach((forum) => {
      const button = createElement("button", "nav-item");
      button.type = "button";
      button.classList.toggle(
        "active",
        state.activeType === "forum" && state.activeId === forum.id
      );

      const icon = createElement("span", "nav-icon", "#");
      const name = createElement("span", "nav-name", forum.name);

      button.append(icon, name);
      button.addEventListener("click", () => openForum(forum));
      elements.forumList.append(button);
    });
  }

  async function loadConversations() {
    const { data: memberships, error } = await db
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", state.user.id);

    if (error) throw error;

    const conversationIds = (memberships || []).map(
      (membership) => membership.conversation_id
    );

    if (!conversationIds.length) {
      state.conversations = [];
      renderConversations();
      return;
    }

    const { data: conversations, error: conversationError } = await db
      .from("conversations")
      .select("id, created_at")
      .in("id", conversationIds)
      .order("created_at", { ascending: false });

    if (conversationError) throw conversationError;

    const results = await Promise.all(
      (conversations || []).map(async (conversation) => {
        const { data: members, error: memberError } = await db
          .from("conversation_members")
          .select("user_id")
          .eq("conversation_id", conversation.id);

        if (memberError) throw memberError;

        const otherMember = (members || []).find(
          (member) => member.user_id !== state.user.id
        );

        if (!otherMember) return null;

        const { data: profile, error: profileError } = await db
          .from("profiles")
          .select("id, username")
          .eq("id", otherMember.user_id)
          .maybeSingle();

        if (profileError) throw profileError;

        return {
          id: conversation.id,
          username: profile?.username || "Chat-Mitglied"
        };
      })
    );

    state.conversations = results.filter(Boolean);
    renderConversations();
  }

  function renderConversations() {
    elements.conversationList.replaceChildren();

    if (!state.conversations.length) {
      elements.conversationList.append(
        createElement("p", "muted-text", "Noch keine Chats vorhanden.")
      );
      return;
    }

    state.conversations.forEach((conversation) => {
      const button = createElement("button", "nav-item");
      button.type = "button";
      button.classList.toggle(
        "active",
        state.activeType === "private" &&
          state.activeId === conversation.id
      );

      const icon = createElement(
        "span",
        "nav-icon",
        conversation.username.charAt(0).toUpperCase()
      );
      const name = createElement(
        "span",
        "nav-name",
        conversation.username
      );

      button.append(icon, name);
      button.addEventListener("click", () =>
        openConversation(conversation)
      );
      elements.conversationList.append(button);
    });
  }

  function clearActiveChannel() {
    if (state.activeChannel) {
      db.removeChannel(state.activeChannel);
      state.activeChannel = null;
    }
  }

  function setActiveChat(type, id, title, description) {
    clearActiveChannel();

    state.activeType = type;
    state.activeId = id;
    state.messages = [];

    elements.chatTypeLabel.textContent =
      type === "forum" ? "ÖFFENTLICHES FORUM" : "PRIVATER CHAT";
    elements.chatTitle.textContent = title;
    elements.chatDescription.textContent = description || "";
    elements.messagesList.replaceChildren();
    elements.welcomeState.classList.add("hidden");
    elements.composer.classList.remove("hidden");

    elements.messageInput.value = "";
    renderForums();
    renderConversations();
  }

  async function openForum(forum) {
    setActiveChat(
      "forum",
      forum.id,
      forum.name,
      forum.description || "Öffentlicher Austausch"
    );

    await loadMessages();
    subscribeToMessages();
  }

  async function openConversation(conversation) {
    setActiveChat(
      "private",
      conversation.id,
      conversation.username,
      "Private Unterhaltung"
    );

    await loadMessages();
    subscribeToMessages();
  }

  async function loadMessages() {
    if (!state.activeId || state.loadingMessages) return;

    state.loadingMessages = true;

    try {
      const table =
        state.activeType === "forum"
          ? "forum_messages"
          : "private_messages";

      const foreignKey =
        state.activeType === "forum" ? "forum_id" : "conversation_id";

      const { data, error } = await db
        .from(table)
        .select("id, user_id, sender_id, content, created_at")
        .eq(foreignKey, state.activeId)
        .order("created_at", { ascending: true })
        .limit(200);

      if (error) throw error;

      const messages = data || [];
      const userIds = [
        ...new Set(
          messages.map((message) =>
            state.activeType === "forum"
              ? message.user_id
              : message.sender_id
          )
        )
      ];

      let profileMap = {};

      if (userIds.length) {
        const { data: profiles, error: profileError } = await db
          .from("profiles")
          .select("id, username")
          .in("id", userIds);

        if (profileError) throw profileError;

        profileMap = Object.fromEntries(
          (profiles || []).map((profile) => [
            profile.id,
            profile.username
          ])
        );
      }

      state.messages = messages.map((message) => {
        const authorId =
          state.activeType === "forum"
            ? message.user_id
            : message.sender_id;

        return {
          id: message.id,
          authorId,
          username: profileMap[authorId] || "Unbekannt",
          content: message.content,
          created_at: message.created_at
        };
      });

      renderMessages();
    } catch (error) {
      console.error("Nachrichten konnten nicht geladen werden:", error);
      showToast("Nachrichten konnten nicht geladen werden.", "error");
    } finally {
      state.loadingMessages = false;
    }
  }

  function renderMessages() {
    elements.messagesList.replaceChildren();

    if (!state.messages.length) {
      elements.welcomeState.classList.remove("hidden");
      elements.welcomeState.querySelector("h2").textContent =
        "Noch keine Nachrichten";
      elements.welcomeState.querySelector("p").textContent =
        "Schreibe die erste Nachricht in diesem Chat.";
      return;
    }

    elements.welcomeState.classList.add("hidden");

    state.messages.forEach((message) => {
      const row = createElement("article", "message");
      const initial =
        message.username.trim().charAt(0).toUpperCase() || "?";

      const avatar = createElement("div", "message-avatar", initial);
      const content = createElement("div", "message-content");
      const meta = createElement("div", "message-meta");
      const author = createElement(
        "span",
        "message-author",
        message.username
      );
      const time = createElement(
        "time",
        "message-time",
        formatTime(message.created_at)
      );
      const text = createElement(
        "div",
        "message-text",
        message.content
      );

      meta.append(author, time);
      content.append(meta, text);
      row.append(avatar, content);
      elements.messagesList.append(row);
    });

    elements.messagesContainer.scrollTop =
      elements.messagesContainer.scrollHeight;
  }

  function subscribeToMessages() {
    if (!state.activeId || !state.activeType) return;

    const table =
      state.activeType === "forum"
        ? "forum_messages"
        : "private_messages";

    const foreignKey =
      state.activeType === "forum" ? "forum_id" : "conversation_id";

    const activeId = state.activeId;

    state.activeChannel = db
      .channel(`chat-${state.activeType}-${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter: `${foreignKey}=eq.${activeId}`
        },
        () => {
          if (state.activeId === activeId) {
            loadMessages();
          }
        }
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR") {
          console.error("Realtime-Verbindung fehlgeschlagen.");
        }
      });
  }

  async function sendMessage(event) {
    event.preventDefault();

    const content = elements.messageInput.value.trim();

    if (!content || !state.activeId || state.sending) return;

    state.sending = true;
    const submitButton = elements.messageForm.querySelector(
      'button[type="submit"]'
    );
    submitButton.disabled = true;

    try {
      const table =
        state.activeType === "forum"
          ? "forum_messages"
          : "private_messages";

      const payload =
        state.activeType === "forum"
          ? {
              forum_id: state.activeId,
              user_id: state.user.id,
              content
            }
          : {
              conversation_id: state.activeId,
              sender_id: state.user.id,
              content
            };

      const { error } = await db.from(table).insert(payload);

      if (error) throw error;

      elements.messageInput.value = "";
      await loadMessages();
    } catch (error) {
      console.error("Nachricht konnte nicht gesendet werden:", error);
      showToast(error.message || "Nachricht konnte nicht gesendet werden.", "error");
    } finally {
      state.sending = false;
      submitButton.disabled = false;
      elements.messageInput.focus();
    }
  }

  function openNewChatModal() {
    elements.newChatModal.classList.remove("hidden");
    elements.chatUsername.value = "";
    setStatus(elements.newChatMessage, "");
    elements.chatUsername.focus();
  }

  function closeNewChatModal() {
    elements.newChatModal.classList.add("hidden");
  }

  async function createPrivateChat(event) {
    event.preventDefault();

    const username = elements.chatUsername.value.trim();

    if (!username) return;

    setStatus(elements.newChatMessage, "Chat wird erstellt ...");

    try {
      /*
       * Diese RPC-Funktion wird in database/schema.sql angelegt.
       * Sie sucht den Nutzer und erstellt die Unterhaltung samt
       * Mitgliedschaften atomar und mit geprüften Berechtigungen.
       */
      const { data, error } = await db.rpc(
        "create_direct_conversation",
        { p_username: username }
      );

      if (error) throw error;

      const conversationId =
        typeof data === "string" ? data : data?.conversation_id;

      if (!conversationId) {
        throw new Error("Die Chat-ID wurde nicht zurückgegeben.");
      }

      await loadConversations();

      const conversation = state.conversations.find(
        (item) => item.id === conversationId
      );

      closeNewChatModal();

      if (conversation) {
        await openConversation(conversation);
      } else {
        await loadConversations();
        showToast("Chat erstellt. Bitte wähle ihn links aus.", "success");
      }
    } catch (error) {
      console.error("Privater Chat konnte nicht erstellt werden:", error);
      setStatus(
        elements.newChatMessage,
        error.message || "Chat konnte nicht erstellt werden.",
        "error"
      );
    }
  }

  async function initializeApp(user) {
    state.user = user;
    setScreen(true);

    try {
      await loadProfile();
      await Promise.all([loadForums(), loadConversations()]);
    } catch (error) {
      console.error("ChatSpace konnte nicht geladen werden:", error);
      showToast("Ein Teil der App konnte nicht geladen werden.", "error");
    }
  }

  function bindEvents() {
    elements.loginTab.addEventListener("click", () => setAuthTab("login"));
    elements.registerTab.addEventListener("click", () =>
      setAuthTab("register")
    );

    elements.loginForm.addEventListener("submit", handleLogin);
    elements.registerForm.addEventListener("submit", handleRegister);
    elements.logoutButton.addEventListener("click", handleLogout);
    elements.messageForm.addEventListener("submit", sendMessage);

    elements.newChatButton.addEventListener("click", openNewChatModal);
    elements.newChatForm.addEventListener("submit", createPrivateChat);

    elements.newChatModal
      .querySelectorAll("[data-close-modal]")
      .forEach((button) =>
        button.addEventListener("click", closeNewChatModal)
      );

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeNewChatModal();
    });
  }

  async function start() {
    bindEvents();
    setScreen(false);

    const {
      data: { session },
      error
    } = await db.auth.getSession();

    if (error) {
      console.error("Sitzung konnte nicht geladen werden:", error);
    }

    if (session?.user) {
      await initializeApp(session.user);
    }

    db.auth.onAuthStateChange((event, sessionData) => {
      if (sessionData?.user) {
        if (state.user?.id !== sessionData.user.id) {
          window.setTimeout(() => {
            initializeApp(sessionData.user);
          }, 0);
        }
      } else {
        clearActiveChannel();
        state.user = null;
        state.profile = null;
        state.activeType = null;
        state.activeId = null;
        state.forums = [];
        state.conversations = [];
        state.messages = [];
        setScreen(false);
      }
    });
  }

  start().catch((error) => {
    console.error("ChatSpace-Start fehlgeschlagen:", error);
    showToast("ChatSpace konnte nicht gestartet werden.", "error");
  });
})();
