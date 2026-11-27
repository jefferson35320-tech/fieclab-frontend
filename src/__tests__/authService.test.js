import { authService } from "../services/auth-service";

function fakeToken(claims) {
  const enc = (obj) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${enc({ alg: "HS256" })}.${enc(claims)}.assinatura`;
}

const future = Math.floor(Date.now() / 1000) + 3600;

beforeEach(() => localStorage.clear());

test.each([
  ["ROLE_SUPER_ADMIN", true, "/admin"],
  ["ROLE_ADMIN", true, "/admin"],
  ["CLIENTE", false, "/home"],
])("papel %s -> admin=%s, vai para %s", (role, isAdmin, path) => {
  authService.saveToken(fakeToken({ sub: "a@b.com", name: "Ana", role, exp: future }));
  expect(authService.getSession()).toMatchObject({ email: "a@b.com", role, isAdmin });
  expect(authService.homePath()).toBe(path);
});

test("token sem role é tratado como CLIENTE", () => {
  authService.saveToken(fakeToken({ sub: "a@b.com", exp: future }));
  expect(authService.isAdmin()).toBe(false);
});

test("token vencido encerra a sessão", () => {
  authService.saveToken(fakeToken({ sub: "a@b.com", role: "ROLE_ADMIN", exp: 1 }));
  expect(authService.getSession()).toBeNull();
  expect(authService.getToken()).toBeNull();
});

test("sem token não há sessão", () => {
  expect(authService.getSession()).toBeNull();
});
