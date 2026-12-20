import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { applyA11ySettings, loadA11ySettings } from "./lib/a11y";
import "./styles.css";

// Применяем настройки доступности до отрисовки (без мигания при загрузке).
applyA11ySettings(loadA11ySettings());

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element #root not found");

ReactDOM.createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
