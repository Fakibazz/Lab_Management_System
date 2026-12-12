Layout.page(async (main) => {
  const rooms = (await API.getRooms()).filter((r) => r.active);
  const today = new Date().toLocaleDateString("en-CA");
  main.innerHTML = html`<a href="${UI.link("pages/reservations/index.html")}">← Reservations</a><div><h1>Reserve a room for a lab exam</h1><p class="muted">The lab assistant will confirm your request.</p></div>
    <section class="cols"><form class="card"><div class="fields">
      <label class="field full">Course / exam name *<input name="course" required></label>
      <label class="field">Room *<select name="room">${rooms.map((r) => html`<option value="${r.id}" ${r.id === UI.param("room") ? html`selected` : ""}>Room ${r.id} · ${r.name}</option>`)}</select></label>
      <label class="field">PCs needed *<input name="needed" type="number" min="1" required></label>
      <label class="field">Date *<input name="date" type="date" min="${today}" required></label><span></span>
      <label class="field">Start time *<input name="start" type="time" required></label>
      <label class="field">End time *<input name="end" type="time" required></label>
      <label class="field full">Software or other needs<textarea name="note"></textarea></label>
    </div><div><button class="btn purple">Send request</button></div></form>
    <aside class="card" id="readiness"></aside></section>`;
  const form = main.querySelector("form");
  const show = () => {
    const r = rooms.find((x) => x.id === form.room.value);
    const needed = Number(form.needed.value);
    main.querySelector("#readiness").innerHTML = html`<h2>Room ${r.id}</h2><span>${r.usable} of ${r.total} PCs usable now</span>
      <span>Best suited for: ${r.bestFor}</span>${needed ? html`<span class="badge ${needed <= r.usable ? "ok" : "bad"}">${needed <= r.usable ? "Enough PCs" : "Not enough usable PCs"}</span>` : ""}
      <a href="${UI.link("pages/labs/room-details.html")}?room=${r.id}">See the room layout →</a>`;
  };
  form.room.onchange = show;
  form.needed.oninput = show;
  show();
  UI.onSubmit(form, async (data) => {
    await API.createReservation(Object.fromEntries(data));
    location.href = UI.link("pages/reservations/index.html");
  });
});
