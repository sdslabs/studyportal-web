import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AppearanceSync } from "./theme/appearance";
import "./index.css";
import "./theme/dark.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppearanceSync />
    <App />
  </React.StrictMode>,
);
