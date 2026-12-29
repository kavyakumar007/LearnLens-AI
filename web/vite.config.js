export default {
  define: {
    "import.meta.env.VITE_SAMPLE": JSON.stringify(
      process.env.VERCEL_ENV === "preview",
    ),
  },
  server: {
    proxy: { "/api": process.env.API_ORIGIN || "http://127.0.0.1:8000" },
  },
  build: { target: "esnext" },
  test: { include: ["*.test.ts"] },
};
