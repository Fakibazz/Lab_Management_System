// Pieces used on more than one page.
(function () {
  const { badge, when, link, empty } = UI;
  const stat = (label, value, note, tone = "muted") => html`<article class="card stat">${label}<strong>${value}</strong><span class="t-${tone}">${note}</span></article>`;
  const assetUrl = (tag) => link("pages/labs/computer-details.html") + "?asset=" + encodeURIComponent(tag);
  const reportUrl = (tag) => link("pages/issues/report.html") + "?asset=" + encodeURIComponent(tag);
  const assetLink = (tag) => html`<a href="${assetUrl(tag)}">${tag}</a>`;

  // Short card used on the dashboards.
  const issueSummary = (i) => html`<a class="item" href="${link("pages/issues/list.html")}">
    <div class="issue-top"><b>${i.id}</b><span>Reported ${when(i.createdAt)}</span></div><h3>${i.title}</h3>
    <div class="where"><span>Room ${i.room} · Seat ${String(i.seat).padStart(2, "0")}</span>${badge(i.status)}</div></a>`;

  // On the real server each attachment can be downloaded; the demo only has the names.
  const attachments = (x) => x.fileLinks && x.fileLinks.length
    ? html`<div class="small muted">Attachments: ${x.fileLinks.map((f) => html`<button class="linkbtn" data-action="file" data-id="${f.id}" data-name="${f.name}">${f.name}</button> `)}</div>`
    : x.files && x.files.length ? html`<div class="small muted">Attachments: ${x.files.join(", ")}</div>` : "";

  // Full card with the actions, used on the issues page.
  const issueCard = (i, user) => html`<article class="item">
    <div class="issue-top"><b>${i.id}</b><span>${when(i.createdAt)}</span></div>
    <div class="row"><h3>${i.title}</h3>${badge(i.status)}</div>
    <div class="small muted">${i.category} · ${i.severity} severity · Room ${i.room} · Workstation ${i.seat} · ${assetLink(i.tag)} · ${i.reporterName}</div>
    <div>${i.description}</div>
    ${attachments(i)}
    ${i.log.map((l) => html`<div class="small muted">${l.status} by ${l.by}, ${when(l.at)}${l.note ? ": " + l.note : ""}</div>`)}
    <div class="actions">
      ${user.role === "assistant" && i.status === "Awaiting verification" ? html`<button class="btn sm primary" data-action="accept" data-id="${i.id}">Accept</button><button class="btn sm danger" data-action="reject" data-id="${i.id}">Reject</button>` : ""}
      ${user.role === "assistant" && i.status === "In progress" ? html`<button class="btn sm primary" data-action="resolve" data-id="${i.id}">Mark resolved</button><button class="btn sm" data-action="maintain" data-tag="${i.tag}">Send to maintenance</button>` : ""}
      ${i.reporter === user.id && i.status === "Awaiting verification" ? html`<button class="btn sm" data-action="withdraw" data-id="${i.id}">Withdraw</button>` : ""}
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
      file: ({ id, name }) => downloadFile(id, name),
      accept: ({ id }) => send(id, "accept"),
      withdraw: ({ id }) => send(id, "withdraw"),
      reject: ({ id }) => ask("Reject issue", "Reason", id, "reject"),
      resolve: ({ id }) => ask("Resolve issue", "Closing note (what was fixed)", id, "resolve"),
      maintain: ({ tag }) => assetModal(tag, "maintenance", "Send to maintenance", done),
    };
  };

  window.Parts = { attachments, stat, assetUrl, reportUrl, assetLink, issueSummary, issueCard, issueHandlers, assetModal, noteField };
})();
