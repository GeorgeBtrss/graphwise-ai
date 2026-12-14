import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AccountApp } from "./auth/AccountApp";
import "./index.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root element #root is missing");
}

createRoot(root).render(
  <StrictMode>
    <AccountApp />
  </StrictMode>,
);
