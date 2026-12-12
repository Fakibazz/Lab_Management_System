Layout.page(async (main) => {
  const area = (name, label, extra) => html`<label class="field">${label}<textarea name="${name}" ${extra || ""}></textarea></label>`;
  main.innerHTML = html`<div><h1>Recommend a component upgrade</h1><p class="muted">Identify the hardware, then say what should change and why.</p></div>
    <form class="stack">
      <section class="card"><h2>Identify the computer</h2><label class="field">Asset tag *<input name="tag" required placeholder="IICT-PC-A0016_K" value="${UI.param("asset") || ""}"></label></section>
      <section class="card"><h2>Part to upgrade</h2><div class="choices">${["RAM", "Monitor", "CPU", "Storage", "GPU", "Keyboard / mouse", "Network", "Other"].map((p, i) => html`<label><input type="radio" name="part" value="${p}" ${i === 0 ? html`checked` : ""}>${p}</label>`)}</div></section>
      <section class="card"><h2>Proposed upgrade</h2><label class="field">New component / model name *<input name="proposed" required placeholder="e.g. 32 GB DDR4 RAM"></label>
        ${area("specs", "Technical specifications (optional)")}${area("compatibility", "Compatibility notes (optional)")}<label class="field">Quantity<input type="number" name="quantity" min="1" value="1"></label></section>
      <section class="card"><h2>How urgent is it?</h2><div class="choices">${["Low", "Moderate", "Needed", "High", "Critical"].map((l, i) => html`<label><input type="radio" name="urgency" value="${i + 1}" ${i === 2 ? html`checked` : ""}>${i + 1} ${l}</label>`)}</div></section>
      <section class="card"><h2>Reason and impact</h2>${area("reason", "Reason *", html`required`)}${area("benefit", "Expected improvement (optional)")}<div><button class="btn purple">Submit recommendation</button></div></section>
    </form>`;
  UI.onSubmit(main.querySelector("form"), async (data) => {
    await API.createRecommendation(Object.fromEntries(data));
    location.href = UI.link("pages/recommendations/index.html");
  });
});
