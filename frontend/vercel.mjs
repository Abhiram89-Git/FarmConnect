const backend = new URL(process.env.BACKEND_ORIGIN || 'about:blank')
if (backend.protocol !== 'https:' || backend.pathname !== '/' || backend.search ||
    backend.hash || backend.username || backend.password) {
  throw new Error('Set BACKEND_ORIGIN to the public HTTPS origin of the FarmConnect backend, without /api.')
}

export const config = {
  buildCommand: 'npm run build',
  outputDirectory: 'build',
  rewrites: [
    { source: '/api/:path*', destination: `${backend.origin}/api/:path*` },
    { source: '/:path((?!api/).*)', destination: '/index.html' }
  ]
}
