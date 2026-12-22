import { renderToString } from "react-dom/server";
import App from "./App";
import { makeQueryClient } from "./lib/queryClient";

export function render(url: { path: string; search: string }, data: [unknown[], unknown][]) {
  const client = makeQueryClient(data);
  const html = renderToString(<App client={client} ssr={url} />);
  client.clear();
  return html;
}
