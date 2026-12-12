(function () {
  const MENU = {
    student: [["Overview", "pages/dashboard/student.html", "overview"], ["Lab rooms", "pages/labs/rooms.html", "rooms"], ["Report an issue", "pages/issues/identify-pc.html", "report"], ["My issues", "pages/issues/list.html", "issues"], ["Recommendations", "pages/recommendations/index.html", "recommend"]],
    teacher: [["Overview", "pages/dashboard/teacher.html", "overview"], ["Lab rooms", "pages/labs/rooms.html", "rooms"], ["Exam reservations", "pages/reservations/index.html", "reservations"], ["Report an issue", "pages/issues/identify-pc.html", "report"], ["My issues", "pages/issues/list.html", "issues"], ["Recommendations", "pages/recommendations/index.html", "recommend"], ["Movement requests", "pages/movements/index.html", "movements"]],
    assistant: [["Overview", "pages/dashboard/assistant.html", "overview"], ["Lab rooms", "pages/labs/rooms.html", "rooms"], ["Issues", "pages/issues/list.html", "issues"], ["Devices", "pages/devices/index.html", "devices"], ["Maintenance", "pages/devices/maintenance.html", "maintenance"], ["Reservations", "pages/reservations/index.html", "reservations"], ["Movements", "pages/movements/index.html", "movements"], ["Recommendations", "pages/recommendations/index.html", "recommend"]],
    admin: [["Overview & approvals", "pages/dashboard/admin.html", "overview"], ["Lab rooms", "pages/labs/rooms.html", "rooms"], ["Devices", "pages/devices/index.html", "devices"], ["Maintenance", "pages/devices/maintenance.html", "maintenance"], ["Issues", "pages/issues/list.html", "issues"], ["Reservations", "pages/reservations/index.html", "reservations"], ["Movements", "pages/movements/index.html", "movements"], ["Recommendations", "pages/recommendations/index.html", "recommend"]],
  };
  const getTheme = () => { try { return localStorage.getItem("lms_dark_mode") === "true"; } catch { return false; } };
  const home = (role) => UI.link(`pages/dashboard/${role}.html`);

  async function waiting(user) {
    if (!["assistant", "admin"].includes(user.role)) return {};
    const [issues, res, mov] = await Promise.all([API.getIssues(), API.getReservations(), API.getMovements()]);
    return {
      issues: issues.filter((i) => i.status === "Awaiting verification").length,
      reservations: res.filter((r) => r.status === "Pending").length,
      movements: mov.filter((m) => m.status === "Pending approval").length,
    };
  }

  // page(render): checks sign-in and role, draws sidebar and top bar, then calls render(main, user).
  async function page(render) {
    document.body.classList.toggle("dark", getTheme());
    const user = Session.get();
    if (!user || !MENU[user.role]) return location.replace(UI.link("index.html"));
    if (user.mustChangePassword && !location.pathname.endsWith("change-password.html")) return location.replace(UI.link("pages/account/change-password.html"));
    const { roles, nav, title } = document.body.dataset;
    if (roles && !roles.split(",").includes(user.role)) return location.replace(home(user.role));

    const app = document.getElementById("app");
    try {
      const counts = await waiting(user);
      app.innerHTML = html`<div class="shell">
        <aside class="sidebar" aria-label="Main navigation">
          <a class="brand" href="${home(user.role)}"><i>▦</i><span>Lab Management<br>System</span></a>
          <nav class="nav">${MENU[user.role].map(([label, path, key]) => html`<a class="${key === nav ? "active" : ""}" href="${UI.link(path)}"><span>${label}</span>${counts[key] ? html`<span class="count">${counts[key]}</span>` : ""}</a>`)}</nav>
          <div class="side-foot">
            ${CONFIG.USE_MOCK ? html`<button class="side-btn" id="resetBtn">Reset sample data</button>` : ""}
            <button class="side-btn" id="logoutBtn">Log out</button>
            <div class="signed">Signed in as<b>${user.role === "assistant" ? "Lab assistant" : user.role === "admin" ? "Main Admin" : user.role}</b></div>
          </div>
        </aside>
        <div>
          <header class="topbar">
            <button class="btn sm menu-btn" id="menuBtn" aria-label="Open menu">☰</button>
            <span class="crumb">${user.role === "assistant" ? "Workspace" : user.role === "admin" ? "University administration" : user.role === "teacher" ? "Teacher portal" : "Student portal"} › <b>${title}</b></span>
            <a class="btn sm" href="${UI.link("scan.html")}">Scan asset</a>
            <button class="btn sm" id="themeBtn">Dark mode</button>
            <div class="user"><div class="avatar">${user.name[0]}</div><div><b>${user.name}</b>${user.role}</div></div>
          </header>
          <main></main>
        </div></div>`;

      const sidebar = app.querySelector(".sidebar");
      app.querySelector("#menuBtn").onclick = (e) => { e.stopPropagation(); sidebar.classList.toggle("open"); };
      document.addEventListener("click", (e) => { if (!sidebar.contains(e.target)) sidebar.classList.remove("open"); });
      app.querySelector("#themeBtn").onclick = () => localStorage.setItem("lms_dark_mode", String(document.body.classList.toggle("dark")));
      app.querySelector("#logoutBtn").onclick = () => { Session.clear(); location.href = UI.link("index.html"); };
      const reset = app.querySelector("#resetBtn");
      if (reset) reset.onclick = () => { DB.reset(); location.reload(); };

      await render(app.querySelector("main"), user);
    } catch (err) {
      console.error(err);
      (app.querySelector("main") || app).innerHTML = html`<div class="card">${UI.empty(err.message)}</div>`;
    }
  }
  window.Layout = { page, home, getTheme };
})();
