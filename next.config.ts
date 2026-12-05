import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Retired routes answer with a 3xx ON THE SERVER (never a 200 + client redirect, never a 4xx: the Android shell shows
  // its "no internet" page for any HTTP error on a page load). 307 = temporary, so nothing is cached for ever.
  async redirects() {
    return [
      // the old town picker → the Darslar tab (the subject's units)
      { source: "/towns", destination: "/fan/matematika", permanent: false },
      // the games were removed (chore/focus-core-tutor, 4 Dec 2026): old links, bookmarks and notifications go home.
      // `:path*` also matches /games itself; the query string is dropped.
      { source: "/games/:path*", destination: "/home", permanent: false },
    ];
  },
};

export default nextConfig;
