import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import "../base.css";
import { GlobalContextProviders } from "../components/_globalContextProviders";
import IndexPage from "../pages/_index";
import AdminPage from "../pages/admin";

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
