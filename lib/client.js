window.__ModuleLoader__.load({
  id: "dsh-auth-lock",
  factory: () => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const API = "/auth-lock";
    const inject = [];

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

    function apply(ctx) {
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
        const errorText = error => {
          if (error?.status === 429) return "尝试次数过多，请稍后再试。";
          if (error?.status === 401) return "密码错误，请重试。";
          if (error?.message === "origin rejected") return "请求来源验证失败。";
          return "操作失败，请重试。";
        };

        const renderIncompatible = () => {
          clearRoot(); clearToolbar();
          const view = card("Auth Lock 与当前 DSH 不兼容", "当前 DSH WebServer 缺少认证策略扩展点。Auth Lock 已停用，不会阻止 DSH 正常使用，也不会提供任何认证保护。请在运行 DSH 的电脑上卸载本插件，然后重启 dsh web。");
          const command = document.createElement("code");
          command.dataset.authLockCommand = "";
          command.textContent = "dsh plugin --profile web remove dsh-auth-lock";
          const note = document.createElement("div");
          note.dataset.authLockNote = "";
          note.textContent = "卸载后执行 dsh web 重新启动。关闭此提示可以继续使用 DSH，但当前没有密码认证保护。";
          const dismiss = button("继续使用 DSH（无认证）", true);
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
          const view = card(configured ? "DSH 已锁定" : "设置 Auth Lock", configured ? "输入 Host 访问密码后才能使用项目、API 和实时连接。" : "创建 Host 访问密码。密码摘要保存在 DSH Home，浏览器不会保存密码。");
          const password = field(configured ? "访问密码" : "新密码（4–16 位）");
          password.input.autocomplete = configured ? "current-password" : "new-password";
          password.input.minLength = 4;
          password.input.maxLength = 16;
          const confirm = configured ? null : field("确认密码");
          const error = document.createElement("div"); error.dataset.authLockError = "";
          const submit = button(configured ? "登录" : "启用 Host 认证");
          const actions = document.createElement("div"); actions.dataset.authLockActions = ""; actions.append(submit);
          const run = async () => {
            error.textContent = "";
            if (!configured && (password.input.value.length < 4 || password.input.value.length > 16)) { error.textContent = "密码需要包含 4 到 16 个字符。"; return; }
            if (confirm && password.input.value !== confirm.input.value) { error.textContent = "两次输入的密码不一致。"; return; }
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
          note.textContent = configured
            ? "忘记密码？请在运行 DSH 的电脑上先停止 dsh web，执行 dsh plugin --profile web exec dsh-auth-lock-reset --yes，然后重启 dsh web 并设置新密码。"
            : "认证由 DSH Host 执行，并覆盖 API 与 WebSocket。";
          view.append(note);
          mount(view); setTimeout(() => password.input.focus(), 0);
        };

        const showSettings = () => {
          const view = card("Auth Lock 设置", "配置自动退出时间，或使用当前密码更换访问密码。");
          const minutes = field("无操作后自动退出（分钟）", "number"); minutes.input.value = String(idleMinutes); minutes.input.min = "1"; minutes.input.max = "1440"; minutes.input.inputMode = "numeric";
          const currentPassword = field("当前密码（修改密码时填写）");
          const newPassword = field("新密码（4–16 位，可选）"); newPassword.input.minLength = 4; newPassword.input.maxLength = 16;
          const confirmPassword = field("确认新密码"); confirmPassword.input.minLength = 4; confirmPassword.input.maxLength = 16;
          const error = document.createElement("div"); error.dataset.authLockError = "";
          const cancel = button("取消", true); const save = button("保存");
          const actions = document.createElement("div"); actions.dataset.authLockActions = ""; actions.append(cancel, save);
          cancel.onclick = showUnlocked;
          save.onclick = async () => {
            const value = Number(minutes.input.value);
            if (!Number.isInteger(value) || value < 1 || value > 1440) { error.textContent = "请输入 1 到 1440 之间的整数。"; return; }
            const changingPassword = currentPassword.input.value !== "" || newPassword.input.value !== "" || confirmPassword.input.value !== "";
            if (changingPassword && (newPassword.input.value.length < 4 || newPassword.input.value.length > 16)) { error.textContent = "新密码需要包含 4 到 16 个字符。"; return; }
            if (changingPassword && newPassword.input.value !== confirmPassword.input.value) { error.textContent = "两次输入的新密码不一致。"; return; }
            save.disabled = true; error.textContent = "";
            try {
              if (changingPassword) await call("/password", { method: "POST", body: JSON.stringify({ currentPassword: currentPassword.input.value, newPassword: newPassword.input.value }) });
              const result = await call("/settings", { method: "POST", body: JSON.stringify({ idleMinutes: value }) });
              idleMinutes = result.idleMinutes; lastActivity = Date.now();
              if (changingPassword) window.location.reload(); else showUnlocked();
            } catch (reason) { error.textContent = errorText(reason); }
            finally { save.disabled = false; }
          };
          view.append(minutes.wrap, currentPassword.wrap, newPassword.wrap, confirmPassword.wrap, error, actions); mount(view); setTimeout(() => minutes.input.focus(), 0);
        };

        const logout = async () => {
          try { await call("/logout", { method: "POST", body: "{}" }); } catch {}
          renderLogin(true);
        };

        const showUnlocked = () => {
          clearRoot(); clearToolbar(); lastActivity = Date.now();
          toolbar = document.createElement("div"); toolbar.dataset.authLockToolbar = "";
          const settings = document.createElement("button"); settings.type = "button"; settings.dataset.authLockTool = ""; settings.textContent = "⚙"; settings.title = "Auth Lock 设置"; settings.setAttribute("aria-label", "Auth Lock 设置"); settings.onclick = showSettings;
          const lock = document.createElement("button"); lock.type = "button"; lock.dataset.authLockTool = ""; lock.textContent = "🔒"; lock.title = "退出并锁定"; lock.setAttribute("aria-label", "退出并锁定"); lock.onclick = () => { void logout(); };
          toolbar.append(settings, lock); document.body.appendChild(toolbar);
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
