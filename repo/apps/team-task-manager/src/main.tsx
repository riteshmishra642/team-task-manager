import { createRoot } from "react-dom/client";
import { setBaseUrl } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";

// All generated API hooks call relative paths like `/api/...`. When the
// frontend and API are deployed separately (e.g. this app on Vercel, the
// Express API on Railway/Render), set VITE_API_URL in the frontend's
// environment to the API's origin, e.g. https://your-api.up.railway.app
// Leave it unset when both are served from the same origin.
const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
if (apiUrl) {
  setBaseUrl(apiUrl);
}

createRoot(document.getElementById("root")!).render(<App />);
