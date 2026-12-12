// Pieces used on more than one page.
(function () {
  const { badge, when, link, empty } = UI;
  const stat = (label, value, note) => html`<article class="card stat">${label}<strong>${value}</strong><span class="small">${note}</span></article>`;
  const assetLink = (tag) => html`<a href="${link("pages/labs/computer-details.html")}?asset=${encodeURIComponent(tag)}">${tag}</a>`;

  const issueCard = (i, user) => html`<article class="item">
    <div class="row"><span class="small">${i.id} · ${i.requestType === "SERVICE_REQUEST" ? "Service request" : "Incident"} · ${i.category} · ${i.severity} severity</span><span class="small muted">${when(i.createdAt)}</span></div>
    <div class="row"><h3>${i.title}</h3>${badge(i.status)}</div>
    <div class="small muted">Room ${i.room} · Workstation ${i.seat} · ${assetLink(i.tag)} · Reported by ${i.reporterName}</div>
    <div>${i.description}</div>
    ${i.files && i.files.length ? html`<div class="small muted">Attachments: ${i.files.map((f) => typeof f === "string" ? f : html`<button class="btn sm" data-action="attachment" data-file-id="${f.id}" data-file-name="${f.originalName}">${f.originalName}</button>`)}</div>` : ""}
    ${i.log.map((l) => html`<div class="small muted">${l.status} by ${l.by}, ${when(l.at)}${l.note ? ": " + l.note : ""}</div>`)}
    <div class="actions">
      ${["assistant", "admin"].includes(user.role) && ["Awaiting verification", "Reopened"].includes(i.status) ? html`<button class="btn sm purple" data-action="accept" data-id="${i.id}">Accept</button><button class="btn sm danger" data-action="reject" data-id="${i.id}">Reject</button>` : ""}
      ${["assistant", "admin"].includes(user.role) && i.status === "In progress" ? html`<button class="btn sm purple" data-action="resolve" data-id="${i.id}">Mark resolved</button><button class="btn sm" data-action="maintain" data-tag="${i.tag}">Send to maintenance</button>` : ""}
      ${i.reporter === user.id && i.status === "Awaiting verification" ? html`<button class="btn sm" data-action="withdraw" data-id="${i.id}">Withdraw</button>` : ""}
      ${i.reporter === user.id && i.status === "Resolved" ? html`<button class="btn sm purple" data-action="confirm" data-id="${i.id}">Confirm fixed</button><button class="btn sm" data-action="reopen" data-id="${i.id}">Still not fixed</button>` : ""}
    </div></article>`;

  const noteField = (label) => html`<label class="field">${label}<textarea name="note" required></textarea></label>`;
  const assetModal = (tag, action, title, done) => UI.modal(title + ": " + tag, noteField("Note"), title, async ({ note }) => {
    await API.assetAction(tag, { action, note });
    UI.toast("Saved.");
    await done();
  });

  const issueHandlers = (done) => {
    const send = async (id, action, note) => { await API.issueAction(id, { action, note }); UI.toast("Issue updated."); await done(); };
    const ask = (title, label, id, action) => UI.modal(title, noteField(label), title, ({ note }) => send(id, action, note));
    return {
      accept: ({ id }) => send(id, "accept"),
      withdraw: ({ id }) => send(id, "withdraw"),
      confirm: ({ id }) => send(id, "confirm"),
      reopen: ({ id }) => send(id, "reopen"),
      reject: ({ id }) => ask("Reject issue", "Reason", id, "reject"),
      resolve: ({ id }) => ask("Resolve issue", "Record the root cause, repair or service performed, parts used (if any), and how you tested the result.", id, "resolve"),
      maintain: ({ tag }) => assetModal(tag, "maintenance", "Send to maintenance", done),
      attachment: async ({ fileId, fileName }) => { const blob = await API.downloadIssueFile(fileId); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = fileName || "attachment"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); },
    };
  };

  const seatTone = { Working: "ok", Reported: "warn", "In process": "info", "In maintenance": "mnt", "Not working": "bad", "In transit": "info", Disposed: "" };
  const seatCode = { Working: "OK", Reported: "Issue", "In process": "Fixing", "In maintenance": "Maint.", "Not working": "Dead", "In transit": "Moving" };
  const seatMap = (pcs, selected) => {
    const live = pcs.filter((p) => p.lifecycle !== "Disposed").sort((a, b) => a.seat - b.seat);
    return html`<div class="front">FRONT OF ROOM</div>
      ${live.length ? html`<div class="seats">${live.map((p) => html`<button type="button" class="seat ${seatTone[p.status]} ${p.tag === selected ? "selected" : ""}" data-action="seat" data-tag="${p.tag}" aria-label="Workstation ${p.seat}, ${p.status}">${String(p.seat).padStart(2, "0")}<small>${seatCode[p.status]}</small></button>`)}</div>` : empty("No computers in this room yet.")}
      <div class="legend">${Object.keys(seatCode).map((s) => badge(s))}</div>`;
  };

  window.Parts = { stat, assetLink, issueCard, issueHandlers, assetModal, noteField, seatMap };
})();
