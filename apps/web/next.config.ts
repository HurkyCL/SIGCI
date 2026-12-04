import type { NextConfig } from 'next';

const config: NextConfig = {
  // Los paquetes del monorepo se publican como TypeScript fuente.
  transpilePackages: ['@sigci/core', '@sigci/simulador'],
  reactStrictMode: true,
};

export default config;
