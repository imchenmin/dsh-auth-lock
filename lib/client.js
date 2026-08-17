window.__ModuleLoader__.load({
  id: "dsh-auth-lock",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const STORAGE_KEY = "dsh.authLock.v1";
    const SESSION_KEY = "dsh.authLock.unlocked.v1";
    const ITERATIONS = 210000;
    const DEFAULT_MINUTES = 10;
    const encoder = new TextEncoder();

    const inject = ["slots", "sessions", "workspaces"];

    function bytesToBase64(bytes) {
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return btoa(binary);
    }

    function base64ToBytes(value) {
      const binary = atob(value);
      return Uint8Array.from(binary, char => char.charCodeAt(0));
    }

    async function deriveHash(password, salt) {
      const material = await crypto.subtle.importKey(
        "raw",
        encoder.encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
      );
      const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
        material,
        256
      );
      return bytesToBase64(new Uint8Array(bits));
    }

    function safeReadConfig() {
      try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
        if (!parsed || parsed.version !== 1) return null;
        return {
          version: 1,
          enabled: parsed.enabled !== false,
          salt: String(parsed.salt || ""),
          hash: String(parsed.hash || ""),
          idleMinutes: Number.isFinite(parsed.idleMinutes) ? Math.min(1440, Math.max(1, parsed.idleMinutes)) : DEFAULT_MINUTES,
          scope: parsed.scope === "primary" ? "primary" : "global",
          primaryProject: typeof parsed.primaryProject === "string" ? parsed.primaryProject : ""
        };
      } catch {
        return null;
      }
    }

    function saveConfig(config) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    }

    function currentProject(ctx) {
      try {
        const sessions = ctx.sessions.list.getSnapshot();
        const workspaces = ctx.workspaces.list.getSnapshot();
        const current = sessions.current;
        if (!current) return null;
        const workspace = workspaces.items.find(item => Array.isArray(item.sessionIds) && item.sessionIds.includes(current));
        if (!workspace) return null;
        return {
          key: String(workspace.workspaceId || workspace.path || ""),
          title: String(workspace.title || workspace.name || workspace.path || "当前项目"),
          path: String(workspace.path || "")
        };
      } catch {
        return null;
      }
    }

    function appliesToCurrentProject(ctx, config) {
      if (!config || !config.enabled) return false;
      if (config.scope === "global") return true;
      const project = currentProject(ctx);
      return project !== null && project.key === config.primaryProject;
    }

    function apply(ctx) {
      ctx.effect(() => {
        const style = document.createElement("style");
        style.dataset.solidLock = "styles";
        style.textContent = `
          [data-solid-lock-root] { position: fixed; inset: 0; z-index: 2147483600; display: grid; place-items: center; padding: max(18px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(18px, env(safe-area-inset-left)); background: radial-gradient(circle at 18% 15%, rgba(78,107,254,.22), transparent 34%), radial-gradient(circle at 85% 85%, rgba(90,65,180,.2), transparent 38%), rgba(10,12,18,.86); backdrop-filter: blur(22px) saturate(120%); -webkit-backdrop-filter: blur(22px) saturate(120%); box-sizing: border-box; color: #f7f8fc; font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
          [data-solid-lock-card] { width: min(440px, 100%); max-height: min(720px, 100%); overflow: auto; box-sizing: border-box; border: 1px solid rgba(255,255,255,.14); border-radius: 26px; padding: 32px; background: rgba(25,28,38,.9); box-shadow: 0 28px 90px rgba(0,0,0,.5); }
          [data-solid-lock-mark] { width: 58px; height: 58px; margin: 0 auto 18px; display: grid; place-items: center; border-radius: 18px; background: linear-gradient(145deg,#637cff,#4535ad); box-shadow: 0 10px 30px rgba(78,107,254,.38); font-size: 29px; }
          [data-solid-lock-card] h1 { margin: 0; text-align: center; font-size: 26px; line-height: 1.25; letter-spacing: -.02em; }
          [data-solid-lock-card] p { margin: 10px 0 24px; color: rgba(239,241,250,.68); text-align: center; font-size: 14px; line-height: 1.6; }
          [data-solid-lock-field] { display: grid; gap: 8px; margin: 16px 0; }
          [data-solid-lock-field] label { font-size: 13px; font-weight: 650; color: rgba(248,249,255,.88); }
          [data-solid-lock-field] input, [data-solid-lock-field] select { width: 100%; min-height: 48px; box-sizing: border-box; border: 1px solid rgba(255,255,255,.16); border-radius: 13px; padding: 0 14px; outline: none; color: #fff; background: rgba(255,255,255,.07); font: inherit; font-size: 16px; }
          [data-solid-lock-field] input:focus, [data-solid-lock-field] select:focus { border-color: #7c8fff; box-shadow: 0 0 0 3px rgba(99,124,255,.2); }
          [data-solid-lock-actions] { display: flex; gap: 10px; margin-top: 22px; }
          [data-solid-lock-button] { min-height: 48px; flex: 1; border: 0; border-radius: 13px; padding: 0 16px; color: #fff; background: linear-gradient(135deg,#627bff,#4d3bc2); font: inherit; font-weight: 700; cursor: pointer; touch-action: manipulation; }
          [data-solid-lock-button="secondary"] { color: rgba(247,248,255,.88); background: rgba(255,255,255,.1); }
          [data-solid-lock-button]:disabled { opacity: .55; cursor: wait; }
          [data-solid-lock-error] { min-height: 20px; margin-top: 12px; color: #ff9f9f; text-align: center; font-size: 13px; }
          [data-solid-lock-note] { margin: 14px 0 0; padding: 12px 14px; border-radius: 12px; background: rgba(255,255,255,.055); color: rgba(239,241,250,.62); font-size: 12px; line-height: 1.55; }
          [data-solid-lock-toolbar] { position: fixed; z-index: 2147483500; top: max(12px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); display: flex; gap: 8px; }
          [data-solid-lock-tool] { width: 40px; height: 40px; border: 1px solid rgba(127,127,127,.22); border-radius: 12px; color: inherit; background: color-mix(in srgb, Canvas 90%, transparent); box-shadow: 0 6px 24px rgba(0,0,0,.12); cursor: pointer; font-size: 17px; }
          [data-solid-lock-overlay-settings] { position: fixed; inset: 0; z-index: 2147483550; display: grid; place-items: center; padding: 18px; background: rgba(8,10,16,.64); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
          [data-solid-lock-switch] { display:flex; align-items:center; justify-content:space-between; gap:16px; margin:15px 0; }
          [data-solid-lock-switch] input { width:22px; height:22px; }
          @media (max-width: 560px) {
            [data-solid-lock-root] { align-items: end; padding: 0; }
            [data-solid-lock-card] { width: 100%; max-height: 92dvh; border-radius: 26px 26px 0 0; padding: 28px 22px calc(24px + env(safe-area-inset-bottom)); }
            [data-solid-lock-card] h1 { font-size: 23px; }
            [data-solid-lock-actions] { flex-direction: column-reverse; }
            [data-solid-lock-overlay-settings] { align-items: end; padding: 0; }
          }
        `;
        document.head.appendChild(style);

        let config = safeReadConfig();
        let unlocked = sessionStorage.getItem(SESSION_KEY) === "yes";
        let lastActivity = Date.now();
        let timer = 0;
        let root = null;
        let toolbar = null;
        let settingsOverlay = null;
        let disposed = false;

        const setProductInert = (value) => {
          const app = document.getElementById("root");
          if (!app) return;
          if (value) {
            app.setAttribute("inert", "");
            app.setAttribute("aria-hidden", "true");
          } else {
            app.removeAttribute("inert");
            app.removeAttribute("aria-hidden");
          }
        };

        const removeRoot = () => {
          if (root) root.remove();
          root = null;
          setProductInert(false);
        };

        const lock = () => {
          if (!config || !appliesToCurrentProject(ctx, config)) return;
          unlocked = false;
          sessionStorage.removeItem(SESSION_KEY);
          render();
        };

        const unlock = () => {
          unlocked = true;
          lastActivity = Date.now();
          sessionStorage.setItem(SESSION_KEY, "yes");
          render();
        };

        const field = (label, type, value) => {
          const wrap = document.createElement("div");
          wrap.dataset.solidLockField = "";
          const title = document.createElement("label");
          title.textContent = label;
          const input = document.createElement("input");
          input.type = type;
          if (value !== undefined) input.value = value;
          wrap.append(title, input);
          return { wrap, input };
        };

        const button = (text, secondary = false) => {
          const element = document.createElement("button");
          element.type = "button";
          element.dataset.solidLockButton = secondary ? "secondary" : "primary";
          element.textContent = text;
          return element;
        };

        const cardShell = (title, description) => {
          const card = document.createElement("section");
          card.dataset.solidLockCard = "";
          const mark = document.createElement("div");
          mark.dataset.solidLockMark = "";
          mark.setAttribute("aria-hidden", "true");
          mark.textContent = "🔒";
          const heading = document.createElement("h1");
          heading.textContent = title;
          const desc = document.createElement("p");
          desc.textContent = description;
          card.append(mark, heading, desc);
          return card;
        };

        const showSetup = () => {
          removeRoot();
          root = document.createElement("div");
          root.dataset.solidLockRoot = "";
          root.setAttribute("role", "dialog");
          root.setAttribute("aria-modal", "true");
          root.setAttribute("aria-label", "设置 Auth Lock");
          const card = cardShell("设置 Auth Lock", "创建访问密码，之后打开受保护的 DSH 项目时需要先解锁。密码不会以明文保存。");
          const password = field("新密码（至少 8 位）", "password");
          const confirm = field("确认密码", "password");
          const error = document.createElement("div");
          error.dataset.solidLockError = "";
          const save = button("启用并解锁");
          const actions = document.createElement("div");
          actions.dataset.solidLockActions = "";
          actions.append(save);
          save.onclick = async () => {
            error.textContent = "";
            if (password.input.value.length < 8) { error.textContent = "密码至少需要 8 位。"; return; }
            if (password.input.value !== confirm.input.value) { error.textContent = "两次输入的密码不一致。"; return; }
            save.disabled = true;
            try {
              const salt = crypto.getRandomValues(new Uint8Array(16));
              config = {
                version: 1,
                enabled: true,
                salt: bytesToBase64(salt),
                hash: await deriveHash(password.input.value, salt),
                idleMinutes: DEFAULT_MINUTES,
                scope: "global",
                primaryProject: ""
              };
              saveConfig(config);
              unlock();
            } catch {
              error.textContent = "当前浏览器无法创建安全密码摘要。";
              save.disabled = false;
            }
          };
          card.append(password.wrap, confirm.wrap, error, actions);
          root.append(card);
          document.body.appendChild(root);
          setProductInert(true);
          setTimeout(() => password.input.focus(), 0);
        };

        const showUnlock = () => {
          removeRoot();
          root = document.createElement("div");
          root.dataset.solidLockRoot = "";
          root.setAttribute("role", "dialog");
          root.setAttribute("aria-modal", "true");
          root.setAttribute("aria-label", "项目已锁定");
          const project = currentProject(ctx);
          const card = cardShell("项目已锁定", project ? `输入密码以继续访问「${project.title}」。` : "输入密码以继续访问 DSH。");
          const password = field("访问密码", "password");
          password.input.autocomplete = "current-password";
          const error = document.createElement("div");
          error.dataset.solidLockError = "";
          const submit = button("解锁");
          const actions = document.createElement("div");
          actions.dataset.solidLockActions = "";
          actions.append(submit);
          const verify = async () => {
            error.textContent = "";
            submit.disabled = true;
            try {
              const candidate = await deriveHash(password.input.value, base64ToBytes(config.salt));
              if (candidate !== config.hash) {
                error.textContent = "密码错误，请重试。";
                password.input.select();
                return;
              }
              unlock();
            } catch {
              error.textContent = "无法验证密码，请检查浏览器安全功能。";
            } finally {
              submit.disabled = false;
            }
          };
          submit.onclick = verify;
          password.input.onkeydown = event => { if (event.key === "Enter") void verify(); };
          card.append(password.wrap, error, actions);
          root.append(card);
          document.body.appendChild(root);
          setProductInert(true);
          setTimeout(() => password.input.focus(), 0);
        };

        const showSettings = () => {
          if (!config || settingsOverlay) return;
          settingsOverlay = document.createElement("div");
          settingsOverlay.dataset.solidLockOverlaySettings = "";
          settingsOverlay.setAttribute("role", "presentation");
          const card = cardShell("Auth Lock 设置", "配置自动锁定范围和超时时间。更改密码需要先输入当前密码。");

          const enabledRow = document.createElement("label");
          enabledRow.dataset.solidLockSwitch = "";
          enabledRow.textContent = "启用项目锁";
          const enabled = document.createElement("input");
          enabled.type = "checkbox";
          enabled.checked = config.enabled;
          enabledRow.append(enabled);

          const minutes = field("无操作后自动锁定（分钟）", "number", String(config.idleMinutes));
          minutes.input.min = "1";
          minutes.input.max = "1440";
          minutes.input.inputMode = "numeric";

          const scopeWrap = document.createElement("div");
          scopeWrap.dataset.solidLockField = "";
          const scopeLabel = document.createElement("label");
          scopeLabel.textContent = "锁定范围";
          const scope = document.createElement("select");
          scope.innerHTML = '<option value="global">全局锁定（所有项目）</option><option value="primary">仅锁定主项目</option>';
          scope.value = config.scope;
          scopeWrap.append(scopeLabel, scope);

          const project = currentProject(ctx);
          const primary = document.createElement("div");
          primary.dataset.solidLockNote = "";
          const updatePrimaryText = () => {
            primary.textContent = project
              ? `当前项目：${project.title}${project.path ? `\n${project.path}` : ""}。选择“仅锁定主项目”并保存后，会将它设为主项目。`
              : "当前没有打开可识别的项目。若选择主项目范围，将保留之前设置的主项目。";
            primary.style.whiteSpace = "pre-wrap";
          };
          updatePrimaryText();

          const currentPassword = field("当前密码（仅更改密码时填写）", "password");
          const newPassword = field("新密码（可选，至少 8 位）", "password");
          const error = document.createElement("div");
          error.dataset.solidLockError = "";
          const cancel = button("取消", true);
          const save = button("保存设置");
          const actions = document.createElement("div");
          actions.dataset.solidLockActions = "";
          actions.append(cancel, save);
          cancel.onclick = () => { settingsOverlay.remove(); settingsOverlay = null; };
          settingsOverlay.onclick = event => { if (event.target === settingsOverlay) cancel.click(); };
          save.onclick = async () => {
            error.textContent = "";
            const parsedMinutes = Number(minutes.input.value);
            if (!Number.isFinite(parsedMinutes) || parsedMinutes < 1 || parsedMinutes > 1440) {
              error.textContent = "自动锁定时间需要在 1 到 1440 分钟之间。";
              return;
            }
            if (newPassword.input.value && newPassword.input.value.length < 8) {
              error.textContent = "新密码至少需要 8 位。";
              return;
            }
            save.disabled = true;
            try {
              let nextSalt = config.salt;
              let nextHash = config.hash;
              if (newPassword.input.value) {
                const currentHash = await deriveHash(currentPassword.input.value, base64ToBytes(config.salt));
                if (currentHash !== config.hash) { error.textContent = "当前密码错误。"; return; }
                const salt = crypto.getRandomValues(new Uint8Array(16));
                nextSalt = bytesToBase64(salt);
                nextHash = await deriveHash(newPassword.input.value, salt);
              }
              config = {
                ...config,
                enabled: enabled.checked,
                idleMinutes: Math.round(parsedMinutes),
                scope: scope.value === "primary" ? "primary" : "global",
                primaryProject: scope.value === "primary" && project ? project.key : config.primaryProject,
                salt: nextSalt,
                hash: nextHash
              };
              saveConfig(config);
              lastActivity = Date.now();
              cancel.click();
              render();
            } catch {
              error.textContent = "保存失败，请重试。";
            } finally {
              save.disabled = false;
            }
          };
          card.append(enabledRow, minutes.wrap, scopeWrap, primary, currentPassword.wrap, newPassword.wrap, error, actions);
          settingsOverlay.append(card);
          document.body.appendChild(settingsOverlay);
        };

        const renderToolbar = (allowWhenUnprotected = false) => {
          if (!config || (!unlocked && !allowWhenUnprotected)) {
            if (toolbar) toolbar.remove();
            toolbar = null;
            return;
          }
          if (toolbar) return;
          toolbar = document.createElement("div");
          toolbar.dataset.solidLockToolbar = "";
          const settings = document.createElement("button");
          settings.dataset.solidLockTool = "";
          settings.type = "button";
          settings.title = "Auth Lock 设置";
          settings.setAttribute("aria-label", "Auth Lock 设置");
          settings.textContent = "⚙";
          settings.onclick = showSettings;
          const lockNow = document.createElement("button");
          lockNow.dataset.solidLockTool = "";
          lockNow.type = "button";
          lockNow.title = "立即锁定";
          lockNow.setAttribute("aria-label", "立即锁定");
          lockNow.textContent = "🔒";
          lockNow.onclick = () => {
            if (!appliesToCurrentProject(ctx, config)) return;
            lock();
          };
          toolbar.append(settings, lockNow);
          document.body.appendChild(toolbar);
        };

        const render = () => {
          if (disposed) return;
          config = safeReadConfig();
          if (!config) {
            if (toolbar) { toolbar.remove(); toolbar = null; }
            showSetup();
            return;
          }
          const protectedHere = appliesToCurrentProject(ctx, config);
          if (!protectedHere || !config.enabled) {
            removeRoot();
            renderToolbar(true);
            return;
          }
          if (unlocked) {
            removeRoot();
            renderToolbar();
          } else {
            if (toolbar) { toolbar.remove(); toolbar = null; }
            showUnlock();
          }
        };

        const activity = () => {
          if (!unlocked || settingsOverlay) return;
          lastActivity = Date.now();
        };
        const activityEvents = ["pointerdown", "keydown", "touchstart", "wheel"];
        for (const event of activityEvents) window.addEventListener(event, activity, { capture: true, passive: true });
        const visibility = () => {
          if (document.visibilityState === "visible") {
            if (config && unlocked && Date.now() - lastActivity >= config.idleMinutes * 60000) lock();
            else render();
          }
        };
        document.addEventListener("visibilitychange", visibility);
        timer = window.setInterval(() => {
          if (!config || !unlocked || !appliesToCurrentProject(ctx, config)) return;
          if (Date.now() - lastActivity >= config.idleMinutes * 60000) lock();
        }, 15000);

        const sessionUnsub = ctx.sessions.list.subscribe(render);
        const workspaceUnsub = ctx.workspaces.list.subscribe(render);
        render();

        return () => {
          disposed = true;
          window.clearInterval(timer);
          sessionUnsub();
          workspaceUnsub();
          for (const event of activityEvents) window.removeEventListener(event, activity, { capture: true });
          document.removeEventListener("visibilitychange", visibility);
          removeRoot();
          if (toolbar) toolbar.remove();
          if (settingsOverlay) settingsOverlay.remove();
          style.remove();
        };
      }, "auth-lock: responsive privacy gate");
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  }
});
