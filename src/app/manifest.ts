import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StudySync",
    short_name: "StudySync",
    display: "standalone",
    start_url: "/",
    lang: "fa",
    dir: "rtl",
    background_color: "#090b12",
    theme_color: "#121622",
    icons: [192, 512].map((size) => ({
      src: `/icon${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  };
}
