(() => {
  if (window.__n2pLoaded) return;
  window.__n2pLoaded = true;

  const KEY = "n2p.pending";
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const host = document.createElement("div");
  host.id = "n2p-host";
  const root = host.attachShadow({ mode: "open" });

  const styles = `
      :host { all: initial; }
      * { box-sizing: border-box; }
      button { font: inherit; cursor: pointer; }
      .fab {
        display: inline-flex; align-items: center; gap: 6px;
        height: 32px; padding: 0 12px;
        border: 1px solid #dde1eb; border-radius: 999px; background: #fff;
        color: #1b1b1c; font: 500 13px/1 "Google Sans", Roboto, system-ui, sans-serif;
        box-shadow: 0 1px 2px rgba(0, 0, 0, .06);
        white-space: nowrap;
      }
      .fab:hover { background: #f7f8fa; }
      .fab:disabled { opacity: .6; cursor: default; }
      .fab svg { width: 15px; height: 15px; display: block; }
      dialog {
        width: 440px; max-width: calc(100vw - 32px);
        padding: 0; border: 0; border-radius: 14px; background: #fff;
        color: #1b1b1c; box-shadow: 0 24px 60px rgba(0, 0, 0, .25);
        font: 14px/1.5 "Google Sans", Roboto, system-ui, -apple-system, sans-serif;
      }
      dialog::backdrop { background: rgba(17, 24, 39, .45); }
      .panel { padding: 20px; }
      h2 { margin: 0 0 4px; font-size: 18px; line-height: 1.3; }
      .hint { margin: 0; color: #5f6368; font-size: 12px; }
      .targets { display: grid; gap: 8px; margin: 16px 0 12px; }
      .target {
        display: flex; gap: 10px; align-items: flex-start;
        padding: 10px 12px; border: 1px solid #dde1eb; border-radius: 10px;
        cursor: pointer;
      }
      .target:hover { border-color: #c5cad3; }
      .target.selected { border-color: #ed4b00; background: #fff8f4; }
      .target input { margin: 3px 0 0; accent-color: #ed4b00; }
      .target .name { display: block; font-weight: 600; }
      .target .detail { display: block; color: #5f6368; font-size: 12px; }
      .toggles { display: grid; gap: 8px; margin-top: 4px; }
      .toggle { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; }
      .toggle input { margin: 3px 0 0; accent-color: #ed4b00; }
      .empty { margin: 16px 0 4px; color: #5f6368; }
      .error { margin: 12px 0 0; color: #b3261e; font-size: 13px; }
      .actions { display: flex; align-items: center; gap: 8px; margin-top: 18px; }
      .actions .spacer { flex: 1; }
      .btn {
        height: 34px; padding: 0 14px; border: 1px solid #dde1eb;
        border-radius: 8px; background: #fff; color: #1b1b1c; font-weight: 500;
      }
      .btn:hover { background: #f7f8fa; }
      .btn.primary { background: #ed4b00; border-color: #ed4b00; color: #fff; }
      .btn.primary:hover { background: #d94300; }
      .btn:disabled { opacity: .6; cursor: default; }
      .manual { font-size: 13px; color: #1a73e8; }
      [hidden] { display: none !important; }
  `;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  root.adoptedStyleSheets = [sheet];

  root.innerHTML = `
    <button class="fab" id="fab" title="Export this notebook to PDF">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/>
      </svg>
      Export PDF
    </button>
    <dialog id="dialog" aria-labelledby="n2p-title" aria-describedby="n2p-hint">
      <div class="panel">
        <h2 id="n2p-title">Export to PDF</h2>
        <p class="hint" id="n2p-hint">A print preview opens in a new tab. Choose “Save as PDF”.</p>
        <div class="targets" id="targets"></div>
        <div class="toggles">
          <label class="toggle" id="user-row"><input type="checkbox" id="include-user" checked> Include user messages</label>
          <label class="toggle"><input type="checkbox" id="include-cites" checked> Include citation numbers and a sources list</label>
        </div>
        <p class="error" id="error" hidden></p>
        <div class="actions">
          <a class="manual" id="manual" target="_blank" rel="noopener" hidden>Open export page</a>
          <span class="spacer"></span>
          <button type="button" class="btn" id="cancel">Cancel</button>
          <button type="button" class="btn primary" id="export">Export</button>
        </div>
      </div>
    </dialog>
  `;

  const ui = {
    fab: root.getElementById("fab"),
    dialog: root.getElementById("dialog"),
    targets: root.getElementById("targets"),
    userRow: root.getElementById("user-row"),
    includeUser: root.getElementById("include-user"),
    includeCites: root.getElementById("include-cites"),
    error: root.getElementById("error"),
    manual: root.getElementById("manual"),
    cancel: root.getElementById("cancel"),
    export: root.getElementById("export"),
  };

  let targets = [];
  let busy = false;

  function element(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function query(selector, scope = document) {
    return scope.querySelector(selector);
  }

  function chatPanel() {
    return query("section.chat-panel, chat-panel");
  }

  function noteNode() {
    return (
      query("section.studio-panel form.note-form") ||
      query("section.studio-panel artifact-viewer div.artifact-content") ||
      query("artifact-viewer div.artifact-content")
    );
  }

  function sourceNode() {
    return (
      query("section.source-panel source-viewer .elements-container") ||
      query("section.source-panel .elements-container")
    );
  }

  function sourceTitle() {
    const title = query("section.source-panel #source-title");
    if (!title) return "";
    return (title.getAttribute("title") || title.textContent || "").trim();
  }

  function noteTitle(node) {
    if (node.matches("form.note-form")) {
      const title = query(
        ".note-title-container input, .note-title-container textarea, .note-title-container",
        node,
      );
      if (title) {
        const value = "value" in title ? title.value : title.textContent;
        if (value && value.trim()) return value.trim();
      }
    }
    const artifact = query(
      "section.studio-panel .artifact-title, artifact-viewer .artifact-title",
    );
    return artifact && artifact.textContent ? artifact.textContent.trim() : "";
  }

  function detectTargets() {
    const found = [];
    const panel = chatPanel();
    const pairs = panel ? panel.querySelectorAll(".chat-message-pair") : [];
    if (pairs.length) {
      found.push({
        id: "chat",
        name: "Chat conversation",
        detail: `${pairs.length} message${pairs.length === 1 ? "" : "s"}`,
      });
    }
    const note = noteNode();
    if (note) {
      found.push({
        id: "note",
        name: "Open note or report",
        detail: note.matches("form.note-form")
          ? "Note editor"
          : "Artifact viewer",
      });
    }
    if (sourceNode()) {
      found.push({
        id: "source",
        name: "Open source",
        detail: sourceTitle() || "Source viewer",
      });
    }
    return found;
  }

  function renderTargets() {
    ui.targets.replaceChildren();
    const hasTargets = targets.length > 0;
    ui.export.disabled = !hasTargets;
    ui.userRow.hidden = true;
    ui.includeUser.disabled = true;

    if (!hasTargets) {
      const empty = element("p", "empty");
      empty.textContent =
        "Nothing to export here. Open a notebook conversation, note or source, then try again.";
      ui.targets.append(empty);
      return;
    }

    targets.forEach((target, index) => {
      const label = element("label", "target");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "n2p-target";
      radio.value = target.id;
      radio.checked = index === 0;
      radio.addEventListener("change", syncTargetOptions);
      const text = element("span");
      text.append(
        Object.assign(element("span", "name"), { textContent: target.name }),
        Object.assign(element("span", "detail"), {
          textContent: target.detail,
        }),
      );
      label.append(radio, text);
      ui.targets.append(label);
    });
    syncTargetOptions();
  }

  function syncTargetOptions() {
    ui.targets.querySelectorAll(".target").forEach((label) => {
      const input = label.querySelector("input");
      label.classList.toggle("selected", Boolean(input && input.checked));
    });
    const isChat = selectedTarget() === "chat";
    ui.userRow.hidden = !isChat;
    ui.includeUser.disabled = !isChat;
  }

  function selectedTarget() {
    const checked = ui.targets.querySelector("input:checked");
    return checked ? checked.value : "";
  }

  function setBusy(value, label) {
    busy = value;
    ui.export.disabled = value || targets.length === 0;
    ui.cancel.disabled = value;
    ui.export.textContent = value ? label || "Preparing…" : "Export";
  }

  function showError(message) {
    ui.error.textContent = message;
    ui.error.hidden = false;
  }

  function clearError() {
    ui.error.hidden = true;
    ui.error.textContent = "";
    ui.manual.hidden = true;
  }

  async function openDialog() {
    targets = detectTargets();
    clearError();
    renderTargets();
    setBusy(false);
    if (!ui.dialog.open) ui.dialog.showModal();
  }

  function iconLabel(button) {
    const icon = button.querySelector("mat-icon");
    return (
      (icon && icon.getAttribute("aria-label")) ||
      button.getAttribute("aria-label") ||
      ""
    ).trim();
  }

  async function expandCitations(scope) {
    for (let round = 0; round < 10; round += 1) {
      const toggles = [
        ...scope.querySelectorAll("button.citation-marker"),
      ].filter((button) => iconLabel(button) === "Show additional citations");
      if (toggles.length === 0) break;
      toggles.forEach((button) => {
        try {
          button.click();
        } catch {}
      });
      await sleep(80);
    }
  }

  function replaceFormValues(original, clone) {
    const originals = original.querySelectorAll("input, textarea, select");
    const clones = clone.querySelectorAll("input, textarea, select");
    const count = Math.min(originals.length, clones.length);
    for (let index = 0; index < count; index += 1) {
      const source = originals[index];
      let value = "";
      if (source instanceof HTMLInputElement) {
        const type = (source.type || "").toLowerCase();
        value =
          type === "checkbox" || type === "radio"
            ? source.checked
              ? "✓"
              : ""
            : source.value || source.getAttribute("value") || "";
      } else if (source instanceof HTMLTextAreaElement) {
        value = source.value || source.textContent || "";
      } else if (source instanceof HTMLSelectElement) {
        value = [...source.selectedOptions]
          .map((option) => option.textContent || "")
          .join(", ");
      }
      const replacement = document.createElement("span");
      replacement.textContent = value;
      clones[index].replaceWith(replacement);
    }
  }

  function cleanClone(node) {
    const clone = node.cloneNode(true);
    clone
      .querySelectorAll(
        "script, style, link, iframe, .message-actions, thinking-chain-view, .thinking-chain, follow-up, .suggestions-container, .follow-up-vertical-container, .source-guide-container, .note-header__notices, .ql-toolbar, .menubar, .mat-mdc-tooltip, .cdk-overlay-container, .notebookLM-pdf-checkbox",
      )
      .forEach((item) => item.remove());

    clone
      .querySelectorAll(
        'button[aria-haspopup]:not(.citation-marker), button[aria-label="More"], button[aria-label="Delete note"]',
      )
      .forEach((item) => item.remove());

    replaceFormValues(node, clone);

    clone
      .querySelectorAll('a[href^="https://www.google.com/url?"]')
      .forEach((link) => {
        try {
          const target = new URL(link.href).searchParams.get("q");
          if (target) link.href = target;
        } catch {}
      });

    clone.querySelectorAll(".ng-star-inserted").forEach((item) => {
      if (item.closest("table") || item.closest(".katex")) return;
      const hasContent =
        item.textContent.trim() ||
        item.querySelector("img, svg, video, audio, canvas, table");
      if (!hasContent) item.remove();
    });

    return clone;
  }

  function addCitations(root, sources) {
    for (const marker of [...root.querySelectorAll(".citation-marker")]) {
      if (marker.closest(".katex")) continue;
      const label = (
        (marker.querySelector("[aria-label]") &&
          marker.querySelector("[aria-label]").getAttribute("aria-label")) ||
        marker.getAttribute("aria-label") ||
        ""
      ).trim();
      const match = label.match(/^(\d+)\s*:\s*(.+)$/);
      if (!match) {
        marker.remove();
        continue;
      }
      const name = match[2].replace(/\s+/g, " ").trim();
      let number = sources.get(name);
      if (!number) {
        number = sources.size + 1;
        sources.set(name, number);
      }
      const link = document.createElement("a");
      link.className = "cite";
      link.href = `#source-${number}`;
      link.textContent = String(number);
      marker.replaceWith(link);
    }
  }

  function stripCitations(root) {
    root
      .querySelectorAll(".citation-marker")
      .forEach((marker) => marker.remove());
  }

  function sourcesSection(sources) {
    const section = element("section", "sources");
    const heading = document.createElement("h2");
    heading.textContent = "Sources";
    const list = document.createElement("ol");
    const ordered = [...sources].sort((a, b) => a[1] - b[1]);
    for (const [name, number] of ordered) {
      const item = document.createElement("li");
      item.id = `source-${number}`;
      item.textContent = name;
      list.append(item);
    }
    section.append(heading, list);
    return section;
  }

  function message(kind, content) {
    const wrapper = element("div", `message ${kind}`);
    wrapper.append(content);
    return wrapper;
  }

  async function buildChat(includeUser, includeCites) {
    const panel = chatPanel();
    if (!panel) throw new Error("The chat panel was not found on this page.");
    if (includeCites) await expandCitations(panel);

    const sources = new Map();
    const content = element("div", "content");
    panel.querySelectorAll(".chat-message-pair").forEach((pair) => {
      const row = element("div", "message-pair");
      const user = pair.querySelector(".from-user-container");
      const assistant = pair.querySelector(".to-user-container");

      if (includeUser && user) {
        const clone = cleanClone(user);
        if (includeCites) addCitations(clone, sources);
        else stripCitations(clone);
        row.append(message("user-message", clone));
      }
      if (assistant) {
        const clone = cleanClone(assistant);
        if (includeCites) addCitations(clone, sources);
        else stripCitations(clone);
        row.append(message("ai-message", clone));
      }
      if (row.children.length > 0) content.append(row);
    });

    if (content.children.length === 0) {
      throw new Error("No messages were found in this conversation.");
    }
    if (sources.size > 0) content.append(sourcesSection(sources));
    return content;
  }

  async function buildNote(includeCites) {
    const node = noteNode();
    if (!node) throw new Error("No open note or report was found.");
    if (includeCites) await expandCitations(node);

    const clone = cleanClone(node);
    if (node.matches("form.note-form")) {
      const title = clone.querySelector(".note-title-container");
      if (title) title.remove();
    }

    const sources = new Map();
    if (includeCites) addCitations(clone, sources);
    else stripCitations(clone);

    const content = element("div", "content");
    content.append(message("ai-message", clone));
    if (sources.size > 0) content.append(sourcesSection(sources));
    return content;
  }

  function buildSource(includeCites) {
    const node = sourceNode();
    if (!node) throw new Error("No open source was found.");
    const clone = cleanClone(node);
    const sources = new Map();
    if (includeCites) addCitations(clone, sources);
    else stripCitations(clone);

    const content = element("div", "content");
    content.append(message("ai-message", clone));
    if (sources.size > 0) content.append(sourcesSection(sources));
    return content;
  }

  function buildArticle(title, content) {
    const heading = document.createElement("h1");
    heading.textContent = title;
    const timestamp = element("div", "timestamp");
    timestamp.textContent = `Exported on: ${new Date().toLocaleString()}`;
    return `${heading.outerHTML}${timestamp.outerHTML}${content.outerHTML}`;
  }

  async function build() {
    const kind = selectedTarget();
    const includeUser = ui.includeUser.checked;
    const includeCites = ui.includeCites.checked;
    let title = document.title || "NotebookLM export";
    let content;

    if (kind === "chat") {
      content = await buildChat(includeUser, includeCites);
    } else if (kind === "note") {
      const node = noteNode();
      title = noteTitle(node) || title;
      content = await buildNote(includeCites);
    } else if (kind === "source") {
      title = sourceTitle() || title;
      content = buildSource(includeCites);
    } else {
      throw new Error("Choose something to export.");
    }

    return { title, html: buildArticle(title, content) };
  }

  function exportToPrintTab() {
    const url = `${chrome.runtime.getURL("src/print.html")}#${encodeURIComponent(KEY)}`;
    const win = window.open(url, "_blank");
    if (!win) {
      ui.manual.href = url;
      ui.manual.hidden = false;
      showError(
        "The print tab was blocked. Allow pop-ups for this site, then click the link below.",
      );
      setBusy(false);
      return;
    }
    ui.dialog.close();
  }

  async function runExport() {
    if (busy) return;
    clearError();
    setBusy(true);
    try {
      const payload = await build();
      chrome.storage.local.set({ [KEY]: payload }, () => {
        if (chrome.runtime.lastError) {
          showError(
            `Could not prepare the export: ${chrome.runtime.lastError.message}`,
          );
          setBusy(false);
          return;
        }
        exportToPrintTab();
      });
    } catch (error) {
      showError(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  }

  ui.fab.addEventListener("click", openDialog);
  ui.cancel.addEventListener("click", () => ui.dialog.close());
  ui.export.addEventListener("click", runExport);
  ui.dialog.addEventListener("close", () => {
    setBusy(false);
    clearError();
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.type === "n2p:open") {
      openDialog();
      sendResponse({ ok: true });
    }
  });

  function mount() {
    const panel = chatPanel();
    if (!panel) {
      host.style.display = "none";
      return;
    }
    host.style.display = "inline-flex";

    const header = panel.querySelector(".panel-header");
    if (header) {
      host.style.flex = "0 0 auto";
      host.style.position = "";
      host.style.top = "";
      host.style.right = "";
      host.style.zIndex = "";
      if (host.parentElement !== header) {
        header.insertBefore(host, header.children[1] || null);
      }
      return;
    }

    if (host.parentElement !== panel) panel.append(host);
    host.style.position = "absolute";
    host.style.top = "12px";
    host.style.right = "16px";
    host.style.zIndex = "10";
    if (getComputedStyle(panel).position === "static") {
      panel.style.position = "relative";
    }
  }

  let mountTimer = 0;
  const scheduleMount = () => {
    clearTimeout(mountTimer);
    mountTimer = setTimeout(mount, 200);
  };
  new MutationObserver(scheduleMount).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  mount();
})();
