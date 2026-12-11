const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const s3Host =
  process.env.AWS_S3_BUCKET && process.env.AWS_REGION
    ? `${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com`
    : null;

module.exports = withBundleAnalyzer({
  distDir: process.env.FIONA_BUILD_DIR || '.next',
  // AWS Lambda runs the self-contained server build (scripts/package-lambda.sh).
  output: process.env.NEXT_OUTPUT_STANDALONE === '1' ? 'standalone' : undefined,
  outputFileTracingRoot: __dirname,
  reactStrictMode: false,
  // The development "N" badge sat on the sidebar's collapse button. Next.js still shows it when there are errors.
  devIndicators: false,
  // Keep multi-portal development compilations below the restart threshold.
  experimental: { webpackMemoryOptimizations: true },
  webpack(config, { isServer, webpack }) {
    config.plugins.push(new webpack.NormalModuleReplacementPlugin(
      /^@crm\/lib\/session-headers$/,
      (resource) => {
        resource.request = require('node:path').join(__dirname, 'features/lead-management/lib',
          isServer && resource.contextInfo.issuerLayer === 'rsc'
            ? 'session-headers.server.ts' : 'session-headers.ts');
      },
    ));
    config.resolve.extensionAlias = { ...config.resolve.extensionAlias, '.js': ['.ts', '.tsx', '.js'] };
    return config;
  },
  async redirects() {
    return [{ source: '/admin/lead-management/workspace/:path*', destination: '/admin/lead-management/:path*', permanent: false }];
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    // `domains` was removed in favour of remotePatterns.
    remotePatterns: [
      {
        hostname: 'picsum.photos',
        protocol: 'https',
        port: '',
        pathname: '/**',
      },
      {
        hostname: 's.gravatar.com',
        protocol: 'https',
        port: '',
        pathname: '/**',
      },
      // The bucket this deployment writes to.
      ...(s3Host ? [{ hostname: s3Host, protocol: 'https', port: '', pathname: '/**' }] : []),
      // Other buckets and CloudFront distributions in the account.
      {
        hostname: '**.s3.amazonaws.com',
        protocol: 'https',
        port: '',
        pathname: '/**',
      },
      {
        hostname: '**.cloudfront.net',
        protocol: 'https',
        port: '',
        pathname: '/**',
      },
    ],
  },
});
