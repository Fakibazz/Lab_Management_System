(function () {
  const mine = (db, user) => db.issues.filter((i) => user.role === "assistant" || i.reporter === user.id);
  API.getIssues = endpoint("GET", () => "/issues", (db, user) => mine(db, user));

  API.createIssue = endpoint("POST", () => "/issues", (db, user, data) => {
    only(user, "student", "teacher", "assistant");
    const a = assetHelpers.find(db, data.tag);
    must(a.lifecycle !== "Disposed", "This device has been removed from service.");
    must(data.title && data.category && data.description, "Fill in the title, category and description.");
    const issue = {
      id: nextId(db.issues, `ISS-${new Date().getFullYear()}-`, 5), tag: a.tag, room: a.room, seat: a.seat,
      title: data.title, category: data.category, severity: data.severity, description: data.description, files: (data.files || []).map((f) => f.name || f), equipment: data.equipment, email: data.email,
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
