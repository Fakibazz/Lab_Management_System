API.getUniversities = endpoint("GET", () => "/universities", () => []);
API.login = endpoint("POST", () => "/auth/login", () => null);
API.signup = endpoint("POST", () => "/auth/signup", () => null);
API.verifySignup = endpoint("POST", () => "/auth/verify-otp", () => null);
API.forgotPassword = endpoint("POST", () => "/auth/forgot-password", () => null);

API.changePassword = endpoint("POST", () => "/auth/change-password", () => null);
API.resetPassword = endpoint("POST", () => "/auth/reset-password", () => null);
