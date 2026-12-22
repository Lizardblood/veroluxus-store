import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";
import { makeQueryClient } from "./lib/queryClient";
import { hideOrderEmail } from "./lib/order-email";
import "./index.css";

declare global { interface Window { __VX__?: [unknown[], unknown][] } }

if (window.location.hash.indexOf("#/") !== 0) { // old address: the page is already being replaced
  hideOrderEmail();
  const client = makeQueryClient(window.__VX__);
  const root = document.getElementById("root")!;
  // The server already drew public pages; attach to them. Checkout, orders and the dashboard draw here.
  if (window.__VX__ && root.firstElementChild) hydrateRoot(root, <App client={client} />);
  else createRoot(root).render(<App client={client} />);
}
