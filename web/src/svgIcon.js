import { h } from "vue";

// A tiny inline-SVG icon from one path, for `v-icon` and Vuetify's icon props:
// the app loads no icon font or icon set (D32).
export function svgIcon(path) {
  return () =>
    h(
      "svg",
      {
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": 2,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "aria-hidden": "true",
      },
      [h("path", { d: path })],
    );
}
