Layout.page(async (main) => {
  const rooms = await API.getRooms();
  const card = (r) => html`<a class="room ${r.active ? (r.special ? "special" : "") : "off"}" href="${UI.link("pages/labs/room-details.html")}?room=${r.id}" data-search="${(r.id + " " + r.name + " " + r.bestFor).toLowerCase()}">
    <span class="small">${r.active ? "Active" : "Inactive"}</span><strong>${r.id}</strong><span>${r.name}</span><span class="small">${r.total ? `${r.usable} of ${r.total} PCs usable` : "No PCs"}</span></a>`;
  const section = (title, list) => html`<section class="card"><div class="head"><h2>${title}</h2><span class="muted">${list.length} rooms</span></div><div class="room-grid">${list.map(card)}</div></section>`;
  main.innerHTML = html`<div class="head"><div><h1>Lab rooms</h1><p class="muted">Browse lab rooms and check their condition.</p></div>
    <input id="search" placeholder="Search room or course…" aria-label="Search rooms" style="width:260px"></div>
    ${section("Room number", rooms.filter((r) => !r.special))}${section("Special rooms", rooms.filter((r) => r.special))}`;
  main.querySelector("#search").oninput = (e) => {
    const q = e.target.value.trim().toLowerCase();
    main.querySelectorAll("[data-search]").forEach((el) => (el.hidden = !el.dataset.search.includes(q)));
  };
  // .room sets display:flex, so hidden needs help.
  document.head.insertAdjacentHTML("beforeend", "<style>[hidden]{display:none!important}</style>");
});
