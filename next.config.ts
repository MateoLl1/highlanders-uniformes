import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Permite que el servidor de desarrollo acepte peticiones que llegan via
  // un tunel (ngrok) en vez de localhost. Next.js bloquea por defecto
  // origenes distintos a localhost como proteccion contra DNS rebinding.
  allowedDevOrigins: ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.io", "*.ngrok.app"],
};

export default nextConfig;
