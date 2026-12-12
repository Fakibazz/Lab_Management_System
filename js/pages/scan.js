(function () {
  const { badge, link, toast, param } = UI;
  document.body.classList.toggle("dark", Layout.getTheme());
  const user = Session.get();
  document.getElementById("app").innerHTML = html`<main class="public">
    <a href="${user ? Layout.home(user.role) : "index.html"}">← ${user ? "Dashboard" : "Log in"}</a><h1>Scan a device</h1>
    <section class="card"><video hidden muted playsinline></video><button class="btn purple" id="cam">Scan QR code</button>
      <form class="actions"><input name="tag" placeholder="Or type the asset tag" aria-label="Asset tag" required style="flex:1"><button class="btn">Find</button></form></section>
    <div id="result"></div></main>`;
  const result = document.getElementById("result");
  async function show(tag) {
    const a = await (user ? API.getAsset(tag) : API.getPublicAsset(tag));
    result.innerHTML = html`<section class="card"><div class="head"><h2>${a.tag}</h2>${badge(a.status)}</div>
      <span>${a.type}${a.info.model ? " · " + a.info.model : ""} · Room ${a.room} · Workstation ${a.seat}</span>
      <div class="actions">${user ? html`<a class="btn primary" href="pages/labs/computer-details.html?asset=${encodeURIComponent(a.tag)}">Full details</a><a class="btn" href="pages/issues/report.html?asset=${encodeURIComponent(a.tag)}">Report an issue</a>` : html`<a class="btn primary" href="index.html">Log in to report an issue</a>`}</div></section>`;
  }
  UI.onSubmit(document.querySelector("form"), (data) => show(data.get("tag")));
  document.getElementById("cam").onclick = () => QR.camera(document.querySelector("video"), (t) => show(t).catch((e) => toast(e.message, true))).catch((e) => toast(e.message, true));
  if (param("tag")) show(param("tag")).catch((e) => toast(e.message, true));
})();
