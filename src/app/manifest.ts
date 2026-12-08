import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ludópatas Funcionales",
    short_name: "LF Picks",
    description: "Picks de Liga MX y NFL ordenados por edge.",
    start_url: "/hoy",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0d2b1e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
