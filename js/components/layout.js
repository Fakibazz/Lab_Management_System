(function () {
  const P = (p) => "pages/" + p + ".html";
  const ITEMS = {
    overview: ["Overview", "grid"], rooms: ["Lab rooms", "monitor", "labs/rooms"], issues: ["My issues", "issue", "issues/list"],
    recommend: ["Recommendations", "chart", "recommendations/index"], movements: ["Movement Request", "move", "movements/index"],
    reservations: ["Exam reservations", "calendar", "reservations/index"], maintenance: ["Maintenance", "tool", "devices/maintenance"],
    disposal: ["Disposal", "box", "devices/disposal"], reports: ["Reports", "file", "reports/index"],
  };
  const MENU = {
    student: ["overview", "rooms", "issues", "recommend"],
    teacher: ["overview", "rooms", "issues", "recommend", "movements", "reservations"],
    assistant: ["overview", "rooms", "issues", "maintenance", "movements", "reservations", "recommend", "disposal", "reports"],
  };
  const ASSISTANT_NAMES = { rooms: "Labs", issues: "Issues", movements: "Transfers", recommend: "Planning", reservations: "Reservations" };
  const get = (k) => { try { return localStorage.getItem(k) === "true"; } catch { return false; } };
  const getTheme = () => get("lms_dark_mode");
  const home = (role) => UI.link(P("dashboard/" + role));
  const roleName = (r) => (r === "assistant" ? "Lab assistant" : r[0].toUpperCase() + r.slice(1));
  const setTheme = (on) => { localStorage.setItem("lms_dark_mode", String(on)); document.body.classList.toggle("dark", on); };

  async function notices(user) {
    const issues = await API.getIssues();
    if (user.role !== "assistant") {
      return { counts: {}, list: issues.filter((i) => ["Awaiting verification", "In progress"].includes(i.status)).map((i) => [`${i.id}: ${i.status}`, "issues/list"]) };
    }
    const [res, mov] = await Promise.all([API.getReservations(), API.getMovements()]);
    const counts = {
      issues: issues.filter((i) => i.status === "Awaiting verification").length,
      reservations: res.filter((r) => r.status === "Pending").length,
      movements: mov.filter((m) => m.status === "Pending approval").length,
    };
    const text = { issues: "issues to verify", reservations: "reservations to confirm", movements: "transfers to review" };
    return { counts, list: Object.keys(counts).filter((k) => counts[k]).map((k) => [`${counts[k]} ${text[k]}`, ITEMS[k][2]]) };
  }

  function sidebar(user, nav, counts) {
    const dashboard = document.body.dataset.nav === "overview";
    const items = MENU[user.role].map((key) => {
      let [label, ic, path] = ITEMS[key];
      if (key === "overview") path = "dashboard/" + user.role;
      if (user.role === "assistant") label = ASSISTANT_NAMES[key] || label;
      else if (key === "rooms" && dashboard) label = "Browse laboratories";
      let active = key === nav;
      // The report screens rename "My issues" and highlight it, as in the design.
      if (key === "issues" && nav === "report") { label = "Report an issue"; active = true; path = "issues/identify-pc"; }
      return html`<a class="${active ? "active" : ""}" href="${UI.link(P(path))}">${icon(ic)}<span>${label}</span>${counts[key] ? html`<em class="count">${counts[key]}</em>` : ""}</a>`;
    });
    return html`<aside class="sidebar" aria-label="Main navigation">
      <a class="brand" href="${home(user.role)}"><i>${icon("grid", 22)}</i>${user.role === "assistant" ? html`<span class="track">LabTrack</span>` : html`<span><small>LabManagement</small>System</span>`}</a>
      <nav class="nav">${items}</nav>
      <button class="help" id="helpBtn">${icon("help")}<span>Help &amp; documentation</span></button>
      <div class="signed">Signed in as<b>${roleName(user.role)}</b><span>${user.role === "assistant" ? "All laboratories" : roleName(user.role) + " workspace"}</span>
        <button class="linkbtn" id="logoutBtn">Log out</button></div>
    </aside>`;
  }

  const avatar = (user) => user.role === "assistant" ? "" : html`<img class="avatar" src="${UI.link("assets/images/profile.png")}" alt="">`;

  function topbar(user) {
    return html`<header class="topbar">
      <button class="menu-btn" aria-label="Open menu">${icon("menu")}</button>
      <span class="crumb">${user.role === "assistant" ? "Workspace" : roleName(user.role) + " portal"} ${icon("chevron", 12)} <b>Overview</b></span>
      <form class="search" id="searchForm">${icon("search", 16)}<input name="q" aria-label="Search" placeholder="${user.role === "assistant" ? "Search assets, issues…" : "Search labs or asset tags…"}"><kbd>⌘ K</kbd></form>
      ${user.role === "assistant" ? "" : html`<label class="theme">Dark mode<input type="checkbox" id="themeBox" ${getTheme() ? html`checked` : ""}><i></i></label>`}
      <a class="scan" href="${UI.link("scan.html")}">${icon("qr", 18)}<span>Scan asset</span></a>
      <button class="bell" aria-label="Notifications">${icon("bell", 19)}</button>
      <div class="user">${avatar(user)}<div><b>${user.name}</b>${roleName(user.role)}</div></div>
    </header>`;
  }

  async function page(render) {
    document.body.classList.toggle("dark", getTheme());
    const user = Session.get();
    if (!user || !MENU[user.role]) return location.replace(UI.link("index.html"));
    if (user.mustChange) return location.replace(UI.link("change-password.html"));
    const { roles, nav, shell } = document.body.dataset;
    if (roles && !roles.split(",").includes(user.role)) return location.replace(home(user.role));
    const app = document.getElementById("app");
    try {
      const { counts, list } = await notices(user);
      app.innerHTML = html`<div class="shell ${shell === "bare" ? "bare" : ""}">
        ${shell === "bare" ? "" : sidebar(user, nav, counts)}
        <div class="workspace">${shell === "dash" ? topbar(user) : shell === "bare" ? "" : html`<button class="menu-btn float" aria-label="Open menu">${icon("menu")}</button>`}<main></main></div>
      </div>`;
      const $ = (s) => app.querySelector(s);
      const side = $(".sidebar");
      app.querySelectorAll(".menu-btn").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); side.classList.toggle("open"); }));
      if (side) {
        document.addEventListener("click", (e) => { if (!side.contains(e.target)) side.classList.remove("open"); });
        $("#logoutBtn").onclick = () => { Session.clear(); location.href = UI.link("index.html"); };
        $("#helpBtn").onclick = () => UI.modal("Help", html`<p>Open a lab room to see each PC. Report a problem from the PC's card, by its asset tag or by scanning its QR label.</p>
          ${CONFIG.USE_MOCK ? html`<p class="muted">This demo keeps data in your browser. <button type="button" class="linkbtn" onclick="DB.reset();location.reload()">Reset sample data</button></p>` : ""}`, "Done", () => {});
      }
      const showNotices = () => UI.modal("Notifications", list.length ? html`${list.map(([t, p]) => html`<a class="item" href="${UI.link(P(p))}">${t}</a>`)}` : html`<p class="muted">Nothing new.</p>`, "Done", () => {});
      if (shell === "dash") {
        $(".bell").onclick = showNotices;
        const theme = $("#themeBox");
        if (theme) theme.onchange = () => setTheme(theme.checked);
        UI.onSubmit($("#searchForm"), async (data) => {
          const q = data.get("q").trim();
          if (!q) return;
          const rooms = await API.getRooms();
          const room = rooms.find((r) => r.id.toLowerCase() === q.toLowerCase());
          if (room) return void (location.href = UI.link(P("labs/room-details")) + "?room=" + room.id);
          const a = await API.getAsset(q);
          location.href = UI.link(P("labs/computer-details")) + "?asset=" + encodeURIComponent(a.tag);
        });
        document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("#searchForm input").focus(); } });
      }
      await render($("main"), user, { showNotices, toggleTheme: () => setTheme(!getTheme()), avatar: avatar(user) });
    } catch (err) {
      console.error(err);
      (app.querySelector("main") || app).innerHTML = html`<div class="card">${UI.empty(err.message)}</div>`;
    }
  }
  window.Layout = { page, home, getTheme };
})();
