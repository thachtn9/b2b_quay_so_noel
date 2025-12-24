import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import HandTrackingTest from "./components/HandTrackingTest.jsx";
import "./index.css";

// Simple routing based on URL path
const path = window.location.pathname;
const Component = path === "/test-hand" ? HandTrackingTest : App;

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Component />
  </React.StrictMode>
);
