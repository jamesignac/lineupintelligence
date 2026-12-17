import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/space-grotesk";
import "@fontsource/saira-condensed/700.css";
import "@fontsource/saira-condensed/latin-900.css";
import "@fontsource/fugaz-one/latin-400.css";
import "./styles.css";
import "./team-colors.css";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
