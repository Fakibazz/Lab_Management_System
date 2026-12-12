Layout.page(async (main, user) => {
  const { badge, link, empty, actions, modal, toast } = UI;
  async function draw() {
    const list = await API.getMovements();
    const staff = user.role === "assistant";
    main.innerHTML = html`<div class="head"><div><h1>Movement requests</h1><p class="sub">Moving equipment between lab rooms.</p></div><a class="btn primary" href="${link("pages/movements/new.html")}">+ New request</a></div>
      <section class="card">${list.length ? list.map((m) => html`<article class="item"><div class="row"><h3>Room ${m.from} → Room ${m.to}</h3>${badge(m.status)}</div>
        <span>${m.tags.join(", ")}</span><span class="small muted">${m.id} · ${m.byName} · ${m.date} · ${m.type}</span><span>${m.reason}</span>${m.note ? html`<span class="small">Declined: ${m.note}</span>` : ""}
        <div class="actions">${staff && m.status === "Pending approval" ? html`<button class="btn sm primary" data-action="accept" data-id="${m.id}">Approve</button><button class="btn sm danger" data-action="decline" data-id="${m.id}">Decline</button>` : ""}
          ${staff && m.status === "In transit" ? html`<button class="btn sm primary" data-action="arrive" data-id="${m.id}">Confirm arrival</button>` : ""}</div></article>`) : empty("No movement requests.")}</section>`;
    const send = async (id, action, note) => { await API.movementAction(id, { action, note }); toast("Request updated."); await draw(); };
    actions(main, {
      accept: ({ id }) => send(id, "accept"),
      arrive: ({ id }) => send(id, "arrive"),
      decline: ({ id }) => modal("Decline request", Parts.noteField("Reason"), "Decline", ({ note }) => send(id, "decline", note)),
    });
  }
  await draw();
});
