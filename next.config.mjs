/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The local JSON cache lives in ./.cache — keep it out of file watching.
  webpack: (config) => {
    config.watchOptions = { ...(config.watchOptions || {}), ignored: ["**/.cache/**", "**/node_modules/**"] };
    return config;
  },
};

export default nextConfig;
