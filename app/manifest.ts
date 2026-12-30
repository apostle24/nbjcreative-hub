import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NBJCreative Hub",
    short_name: "NBJ Hub",
    description: "Create. Learn. Earn. Work. Grow.",
    start_url: "/",
    display: "standalone",
    background_color: "#10152e",
    theme_color: "#10152e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
