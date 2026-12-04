import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./styles.css";
import "leaflet/dist/leaflet.css";
import { isNative, nativeSettings } from "./mobile/storage";

async function mount() {
  try {
    const theme = isNative ? await nativeSettings.getItem("pu-dark") : localStorage.getItem("pu-dark");
    if (theme === "false") document.documentElement.dataset.theme = "light";
  } catch {}
  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>,
  );
}

void mount();
