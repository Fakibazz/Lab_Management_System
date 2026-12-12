Layout.page(async (main, user, ui) => {
  const rooms = await API.getRooms();
  const card = (r) => html`<a class="room ${r.active ? "" : "off"}" href="${UI.link("pages/labs/room-details.html")}?room=${r.id}">
    <span>${r.active ? "Active" : "Inactive"}</span><strong>${r.label || r.id}</strong>${r.special ? html`<em>${r.name}</em>` : ""}</a>`;
  const section = (title, list) => html`<section class="section"><header><h2>${title}</h2><span>${list.length} rooms</span></header><div class="rooms">${list.map(card)}</div></section>`;
  main.innerHTML = html`<div class="roomhead"><div><h1>Lab rooms</h1><p>Browse lab rooms and check their availability.</p></div>
    <div class="actions" style="gap:30px"><button class="square" data-action="theme" aria-label="Dark mode">${icon("moon", 35)}</button><button class="square" data-action="bell" aria-label="Notifications">${icon("bellFill", 35)}</button>
    ${user.role === "assistant" ? "" : html`<span class="square" style="border-radius:50%">${ui.avatar}</span>`}</div></div>
    ${section("Room Number", rooms.filter((r) => !r.special))}${section("Special Rooms", rooms.filter((r) => r.special))}`;
  UI.actions(main, { theme: ui.toggleTheme, bell: ui.showNotices });
});
