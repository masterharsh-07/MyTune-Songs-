
import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  base: "/MyTune07/",

  build: {
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), "index.html"),
        login: resolve(process.cwd(), "src/pages/login.html"),
        register: resolve(process.cwd(), "src/pages/register.html")
      }
    }
  }
});
