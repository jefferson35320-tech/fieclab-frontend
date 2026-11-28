import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { OAuthRedirectPage } from "../OAuthRedirectPage";
import { userService } from "../services/user-service";
import { useUserStore } from "../shared/store/useUserStore";

jest.mock("../services/user-service", () => ({
  userService: { getMe: jest.fn() },
}));

function renderAt(url) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/oauth2/redirect" element={<OAuthRedirectPage />} />
        <Route path="/home" element={<p>loja</p>} />
        <Route path="/login" element={<p>login</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  useUserStore.getState().clearUser();
  jest.clearAllMocks();
});

test("com token: salva, consulta /users/me e vai para /home", async () => {
  userService.getMe.mockResolvedValue({ email: "a@b.com", position: "CLIENTE" });

  renderAt("/oauth2/redirect?token=abc");

  expect(await screen.findByText("loja")).toBeInTheDocument();
  expect(userService.getMe).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem("token")).toBe("abc");
  expect(useUserStore.getState().userData).toEqual({ email: "a@b.com", position: "CLIENTE" });
});

test("sem token: vai para /login", async () => {
  renderAt("/oauth2/redirect");

  expect(await screen.findByText("login")).toBeInTheDocument();
  expect(userService.getMe).not.toHaveBeenCalled();
});

test("token recusado pelo /me: limpa a sessão e vai para /login", async () => {
  userService.getMe.mockRejectedValue({ response: { status: 401 } });

  renderAt("/oauth2/redirect?token=ruim");

  expect(await screen.findByText("login")).toBeInTheDocument();
  await waitFor(() => expect(localStorage.getItem("token")).toBeNull());
  expect(useUserStore.getState().userData).toBeNull();
});
