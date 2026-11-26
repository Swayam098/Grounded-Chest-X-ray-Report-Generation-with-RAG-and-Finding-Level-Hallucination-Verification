/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  eslint: {
    // Run lint separately; avoid the legacy Next.js ESLint integration
    // conflicting with the project's flat ESLint configuration.
    ignoreDuringBuilds: true,
  },
}

export default nextConfig
