// Every call to the server goes through endpoint(). Pages never use fetch directly.
(function () {
  const DB_KEY = "lms_db_v1";
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  window.DB = {
    load: () => read(DB_KEY) || window.seedData(),
    save: (db) => {
      try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
      catch { throw new Error("The browser could not save data. Turn off private mode or free some space."); }
    },
    reset: () => localStorage.removeItem(DB_KEY),
  };
  window.Session = {
    get: () => read("lms_user"),
    set: (user, token) => { localStorage.setItem("lms_user", JSON.stringify(user)); localStorage.setItem("lms_token", JSON.stringify(token || "")); },
    clear: () => { localStorage.removeItem("lms_user"); localStorage.removeItem("lms_token"); },
    token: () => read("lms_token"),
  };

  // method, path(...args), mock(db, user, ...args). In real mode the last object argument is the request body.
  window.endpoint = (method, path, mock) => async (...args) => {
    if (CONFIG.USE_MOCK) {
      const db = DB.load();
      const me = Session.get();
      const user = me && db.users.find((u) => u.id === me.id);
      const result = mock(db, user, ...args);
      if (method !== "GET") DB.save(db);
      return result === undefined ? null : JSON.parse(JSON.stringify(result));
    }
    const last = args[args.length - 1];
    const response = await fetch(CONFIG.API_URL + path(...args), {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + Session.token() },
      body: method === "GET" ? undefined : JSON.stringify(typeof last === "object" ? last : {}),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error((data && data.message) || "Request failed (" + response.status + ")");
    return data;
  };

  window.must = (condition, message) => { if (!condition) throw new Error(message); };
  window.only = (user, ...roles) => must(user && roles.includes(user.role), "You do not have permission to do this.");
  window.nextId = (list, prefix, width) => {
    const max = list.reduce((m, x) => Math.max(m, Number(x.id.split("-").pop()) || 0), 0);
    return prefix + String(max + 1).padStart(width, "0");
  };
  window.API = {};
})();
