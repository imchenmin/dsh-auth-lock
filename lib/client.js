window.__ModuleLoader__.load({
  id: "dsh-auth-lock",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    const React = require("react");

    const API = "/auth-lock";
    const LOCALE_NS = "auth-lock";
    const inject = ["slots", "locale"];
    const dictionaries = {
      zh: {
        nav: "访问锁",
        sectionTitle: "Auth Lock",
        sectionIntro: "管理 Host 登录会话、自动退出时间和访问密码。",
        languageLabel: "界面语言",
        languageZh: "中文",
        languageEn: "English",
        idleLabel: "无操作后自动退出（分钟）",
        currentPassword: "当前密码（修改密码时填写）",
        newPassword: "新密码（4–16 位，可选）",
        confirmPassword: "确认新密码",
        save: "保存",
        saving: "保存中…",
        saved: "设置已保存。",
        lockNow: "立即退出并锁定",
        passwordLength: "新密码需要包含 4 到 16 个字符。",
        passwordMismatch: "两次输入的新密码不一致。",
        idleInvalid: "请输入 1 到 1440 之间的整数。",
        incompatible: "当前 DSH 不支持 Auth Lock 认证策略。请卸载插件后重启 DSH。",
        uninstall: "卸载命令",
        quickLock: "退出并锁定",
        errorRateLimit: "尝试次数过多，请稍后再试。",
        errorPassword: "密码错误，请重试。",
        errorOrigin: "请求来源验证失败。",
        errorGeneric: "操作失败，请重试。",
        restartRequired: "DSH Host 仍在运行旧版 Auth Lock。请重启 dsh web 后再修改语言。",
        lockedTitle: "DSH 已锁定",
        setupTitle: "设置 Auth Lock",
        lockedDescription: "输入 Host 访问密码后才能使用项目、API 和实时连接。",
        setupDescription: "创建 Host 访问密码。密码摘要保存在 DSH Home，浏览器不会保存密码。",
        accessPassword: "访问密码",
        newSetupPassword: "新密码（4–16 位）",
        confirmSetupPassword: "确认密码",
        login: "登录",
        enable: "启用 Host 认证",
        setupPasswordLength: "密码需要包含 4 到 16 个字符。",
        setupPasswordMismatch: "两次输入的密码不一致。",
        resetHint: "忘记密码？请在运行 DSH 的电脑上先停止 dsh web，执行 dsh plugin --profile web exec dsh-auth-lock-reset --yes，然后重启 dsh web 并设置新密码。",
        authHint: "认证由 DSH Host 执行，并覆盖 API 与 WebSocket。",
        incompatibleTitle: "Auth Lock 与当前 DSH 不兼容",
        incompatibleDescription: "当前 DSH WebServer 缺少认证策略扩展点。Auth Lock 已停用，不会阻止 DSH 正常使用，也不会提供任何认证保护。请在运行 DSH 的电脑上卸载本插件，然后重启 dsh web。",
        incompatibleHint: "卸载后执行 dsh web 重新启动。关闭此提示可以继续使用 DSH，但当前没有密码认证保护。",
        continueUnsafe: "继续使用 DSH（无认证）",
      },
      en: {
        nav: "Access Lock",
        sectionTitle: "Auth Lock",
        sectionIntro: "Manage Host login sessions, idle expiration, and the access password.",
        languageLabel: "Interface language",
        languageZh: "中文",
        languageEn: "English",
        idleLabel: "Automatically log out after inactivity (minutes)",
        currentPassword: "Current password (required to change password)",
        newPassword: "New password (4–16 characters, optional)",
        confirmPassword: "Confirm new password",
        save: "Save",
        saving: "Saving…",
        saved: "Settings saved.",
        lockNow: "Log out and lock now",
        passwordLength: "The new password must contain 4 to 16 characters.",
        passwordMismatch: "The new passwords do not match.",
        idleInvalid: "Enter an integer from 1 to 1440.",
        incompatible: "This DSH version does not support the Auth Lock policy. Uninstall the plugin and restart DSH.",
        uninstall: "Uninstall command",
        quickLock: "Log out and lock",
        errorRateLimit: "Too many attempts. Try again later.",
        errorPassword: "Incorrect password. Try again.",
        errorOrigin: "Request origin validation failed.",
        errorGeneric: "The operation failed. Try again.",
        restartRequired: "The DSH Host is still running an older Auth Lock build. Restart dsh web before changing the language.",
        lockedTitle: "DSH is locked",
        setupTitle: "Set up Auth Lock",
        lockedDescription: "Enter the Host access password to use projects, APIs, and live connections.",
        setupDescription: "Create the Host access password. Its verifier is stored in DSH Home; the browser does not store the password.",
        accessPassword: "Access password",
        newSetupPassword: "New password (4–16 characters)",
        confirmSetupPassword: "Confirm password",
        login: "Log in",
        enable: "Enable Host authentication",
        setupPasswordLength: "The password must contain 4 to 16 characters.",
        setupPasswordMismatch: "The passwords do not match.",
        resetHint: "Forgot the password? On the computer running DSH, stop dsh web, run dsh plugin --profile web exec dsh-auth-lock-reset --yes, then restart dsh web and create a new password.",
        authHint: "Authentication is enforced by the DSH Host for APIs and WebSockets.",
        incompatibleTitle: "Auth Lock is incompatible with this DSH build",
        incompatibleDescription: "This DSH WebServer lacks the authentication policy extension points. Auth Lock is inactive and does not block normal DSH use, but it provides no authentication protection. Uninstall it on the computer running DSH, then restart dsh web.",
        incompatibleHint: "Restart with dsh web after uninstalling. You may dismiss this notice and keep using DSH without authentication.",
        continueUnsafe: "Continue without authentication",
      },
    };

    function authReturnPath() {
      const value = new URL(window.location.href).searchParams.get("authReturn");
      if (value === null || !value.startsWith("/") || value.startsWith("//")) return null;
      return value;
    }

    function finishAuthentication() {
      const target = authReturnPath();
      if (target === null) window.location.reload();
      else window.location.replace(target);
    }

    async function call(path, options = {}) {
      const response = await fetch(`${API}${path}`, {
        credentials: "same-origin",
        cache: "no-store",
        ...options,
        headers: {
          ...(options.body === undefined ? {} : { "content-type": "application/json" }),
          ...options.headers,
        },
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(typeof value.error === "string" ? value.error : `request failed (${response.status})`);
        error.status = response.status;
        throw error;
      }
      return value;
    }

    function createTranslator(language) {
      const active = dictionaries[language] ? language : "zh";
      return key => dictionaries[active][key] ?? dictionaries.zh[key] ?? key;
    }

    function localizedError(error, t) {
      if (error?.status === 429) return t("errorRateLimit");
      if (error?.status === 401) return t("errorPassword");
      if (error?.message === "origin rejected") return t("errorOrigin");
      if (error?.message === "language update requires Host restart") return t("restartRequired");
      return t("errorGeneric");
    }

    function AuthLockSettings({ t }) {
      const [status, setStatus] = React.useState(null);
      const [language, setLanguage] = React.useState("zh");
      const [idleMinutes, setIdleMinutes] = React.useState("10");
      const [currentPassword, setCurrentPassword] = React.useState("");
      const [newPassword, setNewPassword] = React.useState("");
      const [confirmPassword, setConfirmPassword] = React.useState("");
      const [busy, setBusy] = React.useState(false);
      const [message, setMessage] = React.useState("");

      React.useEffect(() => {
        let active = true;
        call("/status").then(value => {
          if (!active) return;
          setStatus(value);
          setLanguage(value.language === "en" ? "en" : "zh");
          setIdleMinutes(String(value.idleMinutes || 10));
        }).catch(() => { if (active) setMessage(t("incompatible")); });
        return () => { active = false; };
      }, [t]);

      const save = async () => {
        const idle = Number(idleMinutes);
        if (!Number.isInteger(idle) || idle < 1 || idle > 1440) { setMessage(t("idleInvalid")); return; }
        const changingPassword = currentPassword !== "" || newPassword !== "" || confirmPassword !== "";
        if (changingPassword && (newPassword.length < 4 || newPassword.length > 16)) { setMessage(t("passwordLength")); return; }
        if (changingPassword && newPassword !== confirmPassword) { setMessage(t("passwordMismatch")); return; }
        setBusy(true);
        setMessage("");
        try {
          if (changingPassword) await call("/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
          const next = await call("/settings", { method: "POST", body: JSON.stringify({ idleMinutes: idle, language }) });
          if (next.language !== language) throw new Error("language update requires Host restart");
          setIdleMinutes(String(next.idleMinutes));
          setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
          if (changingPassword || next.language !== status?.language) window.location.reload(); else setMessage(t("saved"));
        } catch (error) { setMessage(localizedError(error, t)); }
        finally { setBusy(false); }
      };

      if (status?.compatible === false) return React.createElement("section", { style: { maxWidth: 620, padding: 24 } },
        React.createElement("h2", null, t("sectionTitle")),
        React.createElement("p", null, t("incompatible")),
        React.createElement("strong", null, t("uninstall")),
        React.createElement("code", { style: { display: "block", marginTop: 10, padding: 12, overflow: "auto", borderRadius: 10, background: "rgba(127,127,127,.12)" } }, "dsh plugin --profile web remove dsh-auth-lock"));

      const controlStyle = { minHeight: 42, boxSizing: "border-box", padding: "0 12px", border: "1px solid rgba(127,127,127,.28)", borderRadius: 10, color: "inherit", background: "transparent", font: "inherit" };
      const input = (label, value, setValue, type = "password") => React.createElement("label", { style: { display: "grid", gap: 7 } },
        React.createElement("span", { style: { fontSize: 13, fontWeight: 600 } }, label),
        React.createElement("input", { type, value, onChange: event => setValue(event.target.value), min: type === "number" ? 1 : undefined, max: type === "number" ? 1440 : undefined, minLength: type === "password" ? 4 : undefined, maxLength: type === "password" ? 16 : undefined, style: controlStyle }));
      const languageSelect = React.createElement("label", { style: { display: "grid", gap: 7 } },
        React.createElement("span", { style: { fontSize: 13, fontWeight: 600 } }, t("languageLabel")),
        React.createElement("select", { value: language, onChange: event => setLanguage(event.target.value), style: controlStyle },
          React.createElement("option", { value: "zh" }, t("languageZh")),
          React.createElement("option", { value: "en" }, t("languageEn"))));

      return React.createElement("section", { style: { display: "grid", gap: 16, maxWidth: 620, padding: 24 } },
        React.createElement("div", null, React.createElement("h2", { style: { margin: 0 } }, t("sectionTitle")), React.createElement("p", { style: { opacity: .68, lineHeight: 1.6 } }, t("sectionIntro"))),
        languageSelect,
        input(t("idleLabel"), idleMinutes, setIdleMinutes, "number"),
        input(t("currentPassword"), currentPassword, setCurrentPassword),
        input(t("newPassword"), newPassword, setNewPassword),
        input(t("confirmPassword"), confirmPassword, setConfirmPassword),
        message ? React.createElement("div", { role: "status", style: { fontSize: 13 } }, message) : null,
        React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: 10 } },
          React.createElement("button", { type: "button", disabled: busy, onClick: save, style: { minHeight: 40, padding: "0 16px", border: 0, borderRadius: 10, color: "white", background: "#4d6bfe", font: "inherit", fontWeight: 700 } }, busy ? t("saving") : t("save")),
          React.createElement("button", { type: "button", onClick: () => { void call("/logout", { method: "POST", body: "{}" }).finally(() => window.location.reload()); }, style: { minHeight: 40, padding: "0 16px", border: "1px solid rgba(127,127,127,.28)", borderRadius: 10, color: "inherit", background: "transparent", font: "inherit" } }, t("lockNow"))));
    }

    async function apply(ctx) {
      const initialStatus = await call("/status").catch(() => ({ language: "zh" }));
      const language = initialStatus.language === "en" ? "en" : "zh";
      const t = createTranslator(language);
      ctx.effect(() => ctx.locale.register(LOCALE_NS, { [language]: dictionaries[language] }), "auth-lock: configured language dictionary");
      ctx.slots.inject("settings.section", () => ctx.slots.register({
        name: "settings.section",
        id: "auth-lock",
        order: 35,
        label: () => t("nav"),
        inject: () => ({ t }),
      }, AuthLockSettings));

      ctx.effect(() => {
        const style = document.createElement("style");
        style.dataset.authLock = "styles";
        style.textContent = `
          [data-auth-lock-root] { position:fixed; inset:0; z-index:2147483600; display:grid; place-items:center; box-sizing:border-box; padding:max(18px,env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left)); color:#f7f8fc; background:radial-gradient(circle at 18% 15%,rgba(78,107,254,.24),transparent 34%),radial-gradient(circle at 85% 85%,rgba(90,65,180,.2),transparent 38%),rgba(10,12,18,.9); backdrop-filter:blur(22px) saturate(120%); -webkit-backdrop-filter:blur(22px) saturate(120%); font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif }
          [data-auth-lock-card] { width:min(440px,100%); max-height:min(720px,100%); overflow:auto; box-sizing:border-box; padding:32px; border:1px solid rgba(255,255,255,.14); border-radius:26px; background:rgba(25,28,38,.94); box-shadow:0 28px 90px rgba(0,0,0,.5) }
          [data-auth-lock-mark] { width:58px; height:58px; margin:0 auto 18px; display:grid; place-items:center; border-radius:18px; background:linear-gradient(145deg,#637cff,#4535ad); box-shadow:0 10px 30px rgba(78,107,254,.38); font-size:29px }
          [data-auth-lock-card] h1 { margin:0; text-align:center; font-size:26px; line-height:1.25; letter-spacing:-.02em }
          [data-auth-lock-card] p { margin:10px 0 24px; color:rgba(239,241,250,.68); text-align:center; font-size:14px; line-height:1.6 }
          [data-auth-lock-field] { display:grid; gap:8px; margin:16px 0 }
          [data-auth-lock-field] label { font-size:13px; font-weight:650; color:rgba(248,249,255,.88) }
          [data-auth-lock-field] input { width:100%; min-height:48px; box-sizing:border-box; padding:0 14px; border:1px solid rgba(255,255,255,.16); border-radius:13px; outline:none; color:#fff; background:rgba(255,255,255,.07); font:inherit; font-size:16px }
          [data-auth-lock-field] input:focus { border-color:#7c8fff; box-shadow:0 0 0 3px rgba(99,124,255,.2) }
          [data-auth-lock-actions] { display:flex; gap:10px; margin-top:22px }
          [data-auth-lock-button] { min-height:48px; flex:1; border:0; border-radius:13px; padding:0 16px; color:#fff; background:linear-gradient(135deg,#627bff,#4d3bc2); font:inherit; font-weight:700; cursor:pointer; touch-action:manipulation }
          [data-auth-lock-button="secondary"] { color:rgba(247,248,255,.88); background:rgba(255,255,255,.1) }
          [data-auth-lock-button]:disabled { opacity:.55; cursor:wait }
          [data-auth-lock-error] { min-height:20px; margin-top:12px; color:#ff9f9f; text-align:center; font-size:13px }
          [data-auth-lock-note] { margin-top:14px; color:rgba(239,241,250,.58); text-align:center; font-size:12px; line-height:1.55 }
          [data-auth-lock-command] { display:block; margin:14px 0; padding:11px 12px; overflow:auto; border-radius:10px; color:#fff; background:rgba(0,0,0,.28); font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; user-select:all; white-space:nowrap }
          [data-auth-lock-toolbar] { position:fixed; z-index:2147483500; top:50%; right:max(10px,env(safe-area-inset-right)); display:flex; flex-direction:column; gap:8px; transform:translateY(-50%) }
          [data-auth-lock-tool] { width:38px; height:38px; border:1px solid rgba(127,127,127,.22); border-radius:12px; color:inherit; background:color-mix(in srgb,Canvas 90%,transparent); box-shadow:0 6px 24px rgba(0,0,0,.12); cursor:pointer; font-size:16px; opacity:.72 }
          [data-auth-lock-tool]:hover,[data-auth-lock-tool]:focus-visible { opacity:1 }
          @media (max-width:720px) { [data-auth-lock-toolbar] { top:auto; right:max(10px,env(safe-area-inset-right)); bottom:calc(86px + env(safe-area-inset-bottom)); gap:6px; transform:none } [data-auth-lock-tool] { width:36px; height:36px } }
          @media (max-width:560px) { [data-auth-lock-root] { align-items:end; padding:0 } [data-auth-lock-card] { width:100%; max-height:92dvh; padding:28px 22px calc(24px + env(safe-area-inset-bottom)); border-radius:26px 26px 0 0 } [data-auth-lock-card] h1 { font-size:23px } [data-auth-lock-actions] { flex-direction:column-reverse } }
        `;
        document.head.appendChild(style);

        let root = null;
        let toolbar = null;
        let idleMinutes = 10;
        let lastActivity = Date.now();
        let timer = 0;
        let disposed = false;

        const productInert = value => {
          const app = document.getElementById("root");
          if (!app) return;
          if (value) { app.setAttribute("inert", ""); app.setAttribute("aria-hidden", "true"); }
          else { app.removeAttribute("inert"); app.removeAttribute("aria-hidden"); }
        };
        const clearRoot = () => { if (root) root.remove(); root = null; productInert(false); };
        const clearToolbar = () => { if (toolbar) toolbar.remove(); toolbar = null; };
        const field = (label, type = "password") => {
          const wrap = document.createElement("div"); wrap.dataset.authLockField = "";
          const text = document.createElement("label"); text.textContent = label;
          const input = document.createElement("input"); input.type = type;
          wrap.append(text, input); return { wrap, input };
        };
        const button = (text, secondary = false) => {
          const value = document.createElement("button"); value.type = "button";
          value.dataset.authLockButton = secondary ? "secondary" : "primary"; value.textContent = text; return value;
        };
        const card = (title, description) => {
          const value = document.createElement("section"); value.dataset.authLockCard = "";
          const mark = document.createElement("div"); mark.dataset.authLockMark = ""; mark.textContent = "🔒"; mark.setAttribute("aria-hidden", "true");
          const heading = document.createElement("h1"); heading.textContent = title;
          const desc = document.createElement("p"); desc.textContent = description;
          value.append(mark, heading, desc); return value;
        };
        const mount = content => {
          clearRoot(); clearToolbar();
          root = document.createElement("div"); root.dataset.authLockRoot = "";
          root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true");
          root.append(content); document.body.appendChild(root); productInert(true);
        };
        const errorText = error => localizedError(error, t);

        const renderIncompatible = () => {
          clearRoot(); clearToolbar();
          const view = card(t("incompatibleTitle"), t("incompatibleDescription"));
          const command = document.createElement("code");
          command.dataset.authLockCommand = "";
          command.textContent = "dsh plugin --profile web remove dsh-auth-lock";
          const note = document.createElement("div");
          note.dataset.authLockNote = "";
          note.textContent = t("incompatibleHint");
          const dismiss = button(t("continueUnsafe"), true);
          dismiss.onclick = clearRoot;
          const actions = document.createElement("div");
          actions.dataset.authLockActions = "";
          actions.append(dismiss);
          view.append(command, note, actions);
          root = document.createElement("div");
          root.dataset.authLockRoot = "";
          root.setAttribute("role", "status");
          root.append(view);
          document.body.appendChild(root);
          productInert(false);
        };

        const renderLogin = configured => {
          const view = card(configured ? t("lockedTitle") : t("setupTitle"), configured ? t("lockedDescription") : t("setupDescription"));
          const password = field(configured ? t("accessPassword") : t("newSetupPassword"));
          password.input.autocomplete = configured ? "current-password" : "new-password";
          password.input.minLength = 4;
          password.input.maxLength = 16;
          const confirm = configured ? null : field(t("confirmSetupPassword"));
          const error = document.createElement("div"); error.dataset.authLockError = "";
          const submit = button(configured ? t("login") : t("enable"));
          const actions = document.createElement("div"); actions.dataset.authLockActions = ""; actions.append(submit);
          const run = async () => {
            error.textContent = "";
            if (!configured && (password.input.value.length < 4 || password.input.value.length > 16)) { error.textContent = t("setupPasswordLength"); return; }
            if (confirm && password.input.value !== confirm.input.value) { error.textContent = t("setupPasswordMismatch"); return; }
            submit.disabled = true;
            try {
              const result = await call(configured ? "/login" : "/setup", { method: "POST", body: JSON.stringify({ password: password.input.value }) });
              idleMinutes = result.idleMinutes || 10;
              lastActivity = Date.now();
              finishAuthentication();
            } catch (reason) { error.textContent = errorText(reason); password.input.select(); }
            finally { submit.disabled = false; }
          };
          submit.onclick = run; password.input.onkeydown = event => { if (event.key === "Enter") void run(); };
          view.append(password.wrap); if (confirm) view.append(confirm.wrap); view.append(error, actions);
          const note = document.createElement("div");
          note.dataset.authLockNote = "";
          note.textContent = configured ? t("resetHint") : t("authHint");
          view.append(note);
          mount(view); setTimeout(() => password.input.focus(), 0);
        };


        const logout = async () => {
          try { await call("/logout", { method: "POST", body: "{}" }); } catch {}
          renderLogin(true);
        };

        const showUnlocked = () => {
          clearRoot(); clearToolbar(); lastActivity = Date.now();
          toolbar = document.createElement("div"); toolbar.dataset.authLockToolbar = "";
          const lock = document.createElement("button"); lock.type = "button"; lock.dataset.authLockTool = ""; lock.textContent = "🔒"; lock.title = t("quickLock"); lock.setAttribute("aria-label", t("quickLock")); lock.onclick = () => { void logout(); };
          toolbar.append(lock); document.body.appendChild(toolbar);
        };

        const start = async () => {
          try {
            const status = await call("/status"); idleMinutes = status.idleMinutes || 10;
            if (status.compatible === false) { renderIncompatible(); return; }
            if (status.authenticated) {
              const target = authReturnPath();
              if (target === null) showUnlocked(); else window.location.replace(target);
            } else renderLogin(status.configured);
          } catch { renderLogin(true); }
        };
        const activity = () => { if (!root) lastActivity = Date.now(); };
        const events = ["pointerdown", "keydown", "touchstart", "wheel"];
        for (const event of events) window.addEventListener(event, activity, { capture: true, passive: true });
        timer = window.setInterval(() => { if (!root && Date.now() - lastActivity >= idleMinutes * 60000) void logout(); }, 15000);
        void start();

        return () => {
          disposed = true; void disposed;
          window.clearInterval(timer);
          for (const event of events) window.removeEventListener(event, activity, { capture: true });
          clearRoot(); clearToolbar(); style.remove();
        };
      }, "auth-lock: Host authentication client");
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  }
});
