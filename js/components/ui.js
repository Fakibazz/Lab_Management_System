(function () {
  class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const render = (v) => Array.isArray(v) ? v.map(render).join("") : v instanceof Safe ? v.s : v === null || v === undefined || v === false ? "" : esc(v);
  // html`...` escapes every value, so text typed by users can never run as code.
  window.html = (parts, ...values) => new Safe(parts.reduce((out, p, i) => out + p + (i < values.length ? render(values[i]) : ""), ""));

  const TONE = {
    Working: "ok", Resolved: "ok", Closed: "ok", Confirmed: "ok", Completed: "ok", Approved: "ok", Endorsed: "ok", Connected: "ok", Active: "ok",
    Reported: "warn", "Awaiting verification": "warn", Pending: "warn", "Pending approval": "warn", Submitted: "warn", Reopened: "warn",
    "In process": "info", "In progress": "info", "In transit": "info", "In maintenance": "mnt",
    "Not working": "bad", Rejected: "bad", Declined: "bad", "Not accepted": "bad", Disconnected: "bad", Inactive: "bad",
  };
  const badge = (s) => html`<span class="badge ${TONE[s] || ""}">${s}</span>`;
  const when = (iso) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const param = (name) => new URLSearchParams(location.search).get(name);
  const link = (path) => (document.body.dataset.root || "") + path;
  const empty = (text) => html`<p class="empty">${text}</p>`;

  function toast(message, isError) {
    document.querySelector(".toast")?.remove();
    const el = document.createElement("div");
    el.className = "toast" + (isError ? " error" : "");
    el.setAttribute("role", "status");
    el.textContent = message;
    document.body.append(el);
    setTimeout(() => el.remove(), 3500);
  }

  // Opens a small form. onSubmit gets the field values; an error keeps the dialog open.
  function modal(title, fields, submitLabel, onSubmit) {
    const dialog = document.createElement("dialog");
    dialog.innerHTML = html`<form><h2>${title}</h2>${fields}<div class="row"><button type="button" class="btn" data-close>Cancel</button><button class="btn purple">${submitLabel}</button></div></form>`;
    document.body.append(dialog);
    dialog.querySelector("[data-close]").onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    dialog.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      try { await onSubmit(Object.fromEntries(new FormData(e.target))); dialog.close(); }
      catch (err) { toast(err.message, true); }
    };
    dialog.showModal();
  }

  // One click handler for all [data-action] buttons inside an element.
  function actions(root, handlers) {
    root.onclick = async (e) => {
      const el = e.target.closest("[data-action]");
      if (!el || !handlers[el.dataset.action]) return;
      try { await handlers[el.dataset.action](el.dataset, el); } catch (err) { toast(err.message, true); }
    };
  }

  function onSubmit(form, handler) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const button = form.querySelector("button:not([type=button])");
      if (button) button.disabled = true;
      try { await handler(new FormData(form)); }
      catch (err) { toast(err.message, true); }
      if (button) button.disabled = false;
    };
  }

  window.UI = { badge, when, param, link, empty, toast, modal, actions, onSubmit };
})();
