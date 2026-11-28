import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Trace files from the monorepo root so workspace packages end up in the standalone bundle.
  outputFileTracingRoot: path.join(__dirname, '../../'),
  transpilePackages: ['@shop/contracts'],
  poweredByHeader: false,
  // Linting runs as its own pipeline step.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
