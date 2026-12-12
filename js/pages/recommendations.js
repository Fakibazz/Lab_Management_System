Layout.page(async (main, user) => {
  const { badge, link, empty, actions, modal, toast, when } = UI;
  async function draw() {
    const list = await API.getRecommendations();
    main.innerHTML = html`<div class="head"><div><h1>Recommendations</h1><p class="sub">Suggested component upgrades.</p></div><a class="btn primary" href="${link("pages/recommendations/new.html")}">+ Suggest an upgrade</a></div>
      <section class="card">${list.length ? list.map((r) => html`<article class="item"><div class="row"><h3>${r.part}: ${r.proposed}</h3>${badge(r.status)}</div>
        <span class="small muted">${r.id} · ${r.byName} · ${when(r.createdAt)} · Room ${r.room} · ${r.tag} · Urgency ${r.urgency} of 5</span><span>${r.reason}</span>${Parts.attachments(r)}
        ${r.response ? html`<span class="small">Lab response: ${r.response}</span>` : ""}
        <div class="actions"><span class="small muted">${r.supporters.length} supporters</span>
          ${r.by !== user.id && !r.supporters.includes(user.id) ? html`<button class="btn sm" data-action="support" data-id="${r.id}">Support</button>` : ""}
          ${user.role === "assistant" && r.status === "Submitted" ? html`<button class="btn sm primary" data-action="review" data-status="Endorsed" data-id="${r.id}">Endorse</button><button class="btn sm danger" data-action="review" data-status="Declined" data-id="${r.id}">Decline</button>` : ""}</div></article>`) : empty("No recommendations yet.")}</section>`;
    actions(main, {
      file: ({ id, name }) => downloadFile(id, name),
      support: async ({ id }) => { await API.supportRecommendation(id); await draw(); },
      review: ({ id, status }) => modal(status === "Endorsed" ? "Endorse" : "Decline", html`<label class="field">Reason<textarea name="response" required></textarea></label>`, "Save",
        async ({ response }) => { await API.reviewRecommendation(id, { status, response }); toast("Saved."); await draw(); }),
    });
  }
  await draw();
});
