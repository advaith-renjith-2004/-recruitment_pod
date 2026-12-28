import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "framer-motion";
import { SmoothScrollProvider } from "./components/SmoothScrollProvider";
import "./styles.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <SmoothScrollProvider>
        <App />
      </SmoothScrollProvider>
    </MotionConfig>
  </StrictMode>
);
