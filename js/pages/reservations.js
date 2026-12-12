Layout.page(async (main, user) => {
  const { badge, link, empty, actions, modal, toast } = UI;
  async function draw() {
    const [all, rooms] = await Promise.all([API.getReservations(), API.getRooms()]);
    const staff = ["assistant", "admin"].includes(user.role);
    const list = all.filter((r) => staff || r.teacher === user.id);
    const card = (r) => {
      const room = rooms.find((x) => x.id === r.room) || { usable: 0, total: 0 };
      return html`<article class="item"><div class="row"><h3>Room ${r.room} · ${r.course}</h3>${badge(r.status)}</div>
        <span>${r.date}, ${r.start}–${r.end} · ${r.needed} PCs needed</span>
        <span class="small muted">${r.id} · ${r.teacherName}${r.note ? " · " + r.note : ""}${r.reason ? " · Reason: " + r.reason : ""}</span>
        ${["Pending", "Confirmed"].includes(r.status) ? html`<span class="small badge ${room.usable >= r.needed ? "ok" : "bad"}">${room.usable} of ${room.total} PCs usable now${room.usable >= r.needed ? "" : ", not enough"}</span>` : ""}
        <div class="actions">${staff && r.status === "Pending" ? html`<button class="btn sm purple" data-action="confirm" data-id="${r.id}">Confirm</button><button class="btn sm danger" data-action="reject" data-id="${r.id}">Reject</button>` : ""}
          ${r.teacher === user.id && ["Pending", "Confirmed"].includes(r.status) ? html`<button class="btn sm" data-action="cancel" data-id="${r.id}">Cancel reservation</button>` : ""}</div></article>`;
    };
    main.innerHTML = html`<div class="head"><div><h1>Exam room reservations</h1><p class="muted">${staff ? "Review and confirm or reject teachers’ requests." : "Reserve a lab room for an exam. The lab assistant confirms it."}</p></div>
      ${staff ? "" : html`<a class="btn primary" href="${link("pages/reservations/new.html")}">+ Reserve a room</a>`}</div>
      <section class="card">${list.length ? list.map(card) : empty("No reservations yet.")}</section>`;
    const send = async (id, action, reason) => { await API.reservationAction(id, { action, reason }); toast("Reservation updated."); await draw(); };
    actions(main, {
      confirm: ({ id }) => send(id, "confirm"),
      cancel: ({ id }) => send(id, "cancel"),
      reject: ({ id }) => modal("Reject reservation", html`<label class="field">Reason<textarea name="reason" required></textarea></label>`, "Reject", ({ reason }) => send(id, "reject", reason)),
    });
  }
  await draw();
});
