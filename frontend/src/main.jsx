import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { queryClient, persistOptions } from "./lib/queryClient";
import { ContextProvider } from "./context/context.jsx";

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <ContextProvider>
        <div className="relative w-full min-h-screen bg-page">
          <App />
        </div>
      </ContextProvider>
    </PersistQueryClientProvider>
  </BrowserRouter>
);
