import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import "../base.css";
import { GlobalContextProviders } from "../components/_globalContextProviders";
import IndexPage from "../pages/_index";
import AdminPage from "../pages/admin";

// Every API call goes through here. Free hosting can fail the first request after a quiet period
// (the server or database is waking up): retry a few times, and always hand back an error the screens understand.
const nativeFetch = window.fetch.bind(window);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const isOurJson = (text: string) => {
  try {
    const parsed = JSON.parse(text);
    return !!parsed && typeof parsed === "object" && "json" in parsed;
  } catch {
    return false;
  }
};
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
  if (!url.startsWith("/_api/")) return nativeFetch(input, init);
  let response: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await nativeFetch(input, init);
      if (response.status < 500) return response;
    } catch {
      response = null;
    }
    if (attempt < 2) await wait(1200 * (attempt + 1));
  }
  if (response && isOurJson(await response.clone().text())) return response;
  return new Response(JSON.stringify({ json: { error: "The server is busy or waking up. Please try again in a moment." } }), {
    status: 503,
    headers: { "Content-Type": "application/json" },
  });
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <GlobalContextProviders>
        <Routes>
          <Route path="/" element={<IndexPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<IndexPage />} />
        </Routes>
      </GlobalContextProviders>
    </BrowserRouter>
  </StrictMode>,
);
