API.getAdminOverview = endpoint("GET", () => "/admin/overview", () => ({}));
API.getAuthorizedRegistrations = endpoint("GET", () => "/admin/authorized-registrations", () => []);
API.createAuthorizedRegistration = endpoint("POST", () => "/admin/authorized-registrations", () => null);
API.importAuthorizedRegistrations = endpoint("POST", () => "/admin/authorized-registrations/import", () => null);
API.setAuthorizedRegistrationStatus = endpoint("PATCH", (id) => `/admin/authorized-registrations/${encodeURIComponent(id)}`, () => null);
API.getAssetSubmissions = endpoint("GET", () => "/admin/asset-submissions", () => []);
API.reviewAssetSubmission = endpoint("POST", (id) => `/admin/asset-submissions/${encodeURIComponent(id)}/review`, () => null);
API.getAuditLogs = endpoint("GET", () => "/admin/audit-logs", () => []);

API.getAdminUsers = endpoint("GET", () => "/admin/users", () => []);
API.setAdminUserStatus = endpoint("PATCH", (id) => `/admin/users/${encodeURIComponent(id)}/status`, () => null);
API.createRoom = endpoint("POST", () => "/rooms", () => null);
API.updateRoom = endpoint("PATCH", (id) => `/rooms/${encodeURIComponent(id)}`, () => null);
