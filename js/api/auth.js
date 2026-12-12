API.login = endpoint("POST", () => "/auth/login", (db, _, { id, password }) => {
  const u = db.users.find((x) => (x.id.toLowerCase() === id.toLowerCase() || x.email.toLowerCase() === id.toLowerCase()) && x.password === password);
  must(u, "Wrong ID or password.");
  const { password: _hidden, ...user } = u;
  return { user, token: "demo" };
});
API.signup = endpoint("POST", () => "/auth/signup", (db, _, data) => {
  must(["student", "teacher", "assistant"].includes(data.role), "Select a role.");
  must(!db.users.some((u) => u.id.toLowerCase() === data.id.toLowerCase()), "This ID is already registered.");
  must(!db.users.some((u) => u.email.toLowerCase() === data.email.toLowerCase()), "This email is already registered.");
  db.users.push({ id: data.id, name: data.name, role: data.role, email: data.email, password: data.password });
});
API.changePassword = endpoint("POST", () => "/auth/change-password", () => null);
API.resetPassword = endpoint("POST", () => "/auth/reset-password", () => null);
API.forgotPassword = endpoint("POST", () => "/auth/forgot-password", () => null);
