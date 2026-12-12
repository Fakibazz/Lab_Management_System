(function () {
  const mine = (db, user) => db.issues.filter((i) => user.role === "assistant" || i.reporter === user.id);
  API.getIssues = endpoint("GET", () => "/issues", (db, user) => mine(db, user));

  API.createIssue = endpoint("POST", () => "/issues", (db, user, data) => {
    only(user, "student", "teacher", "assistant");
    const a = assetHelpers.find(db, data.tag);
    must(a.lifecycle !== "Disposed", "This device has been removed from service.");
    must(data.title && data.category && data.description, "Fill in the title, category and description.");
    const issue = {
      id: nextId(db.issues, `PBLM-${new Date().getFullYear()}-`, 5), tag: a.tag, room: a.room, seat: a.seat,
      title: data.title, category: data.category, severity: data.severity, description: data.description, files: data.files || [],
      status: "Awaiting verification", reporter: user.id, reporterName: user.name, createdAt: new Date().toISOString(), log: [],
    };
    db.issues.unshift(issue);
    return issue;
  });

  const STEPS = {
    accept: { from: ["Awaiting verification"], to: "In progress", roles: ["assistant"] },
    reject: { from: ["Awaiting verification"], to: "Not accepted", roles: ["assistant"], note: "Give a reason for rejecting." },
    resolve: { from: ["In progress"], to: "Resolved", roles: ["assistant"], note: "Add a closing note." },
    withdraw: { from: ["Awaiting verification"], to: "Withdrawn", roles: ["student", "teacher", "assistant"] },
  };
  API.issueAction = endpoint("POST", (id) => `/issues/${id}/actions`, (db, user, id, { action, note }) => {
    const issue = db.issues.find((i) => i.id === id);
    const step = STEPS[action];
    must(issue && step, "Issue not found.");
    only(user, ...step.roles);
    if (action === "withdraw") must(issue.reporter === user.id, "Only the reporter can withdraw this.");
    must(step.from.includes(issue.status), "This issue has already moved on. Reload the page.");
    must(!step.note || (note && note.trim()), step.note);
    issue.status = step.to;
    issue.log.push({ at: new Date().toISOString(), by: user.name, status: step.to, note: note || "" });
    if (action === "accept" || action === "resolve") assetHelpers.record(db, issue.tag, user, `${issue.id}: ${step.to}`, note);
  });
})();

API.uploadIssueFiles = async (files) => {
  if (!files || !files.length) return [];
  const form = new FormData();
  files.forEach(file => form.append("files", file));
  const response = await fetch(CONFIG.API_URL + "/uploads/issues", { method: "POST", headers: { Authorization: "Bearer " + Session.token() }, body: form });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error((data && data.message) || "File upload failed.");
  return data.files || [];
};
API.downloadIssueFile = async (id) => {
  const response = await fetch(CONFIG.API_URL + "/files/" + encodeURIComponent(id), { headers: { Authorization: "Bearer " + Session.token() } });
  if (!response.ok) { const data = await response.json().catch(() => null); throw new Error((data && data.message) || "Could not download attachment."); }
  return response.blob();
};
