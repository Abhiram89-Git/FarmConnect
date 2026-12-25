const { spawnSync } = require('node:child_process');
const { setGlobalProxyFromEnv } = require('node:http');
const tls = require('node:tls');

module.exports = function configureLocalNetwork() {
  if (!setGlobalProxyFromEnv || !tls.setDefaultCACertificates) {
    console.warn('Automatic Windows proxy support requires a recent Node release. See README.');
    return;
  }
  if (!process.env.HTTPS_PROXY) {
    const command = `
      $target = [uri]'https://geocoding-api.open-meteo.com'
      $proxy = [System.Net.WebRequest]::DefaultWebProxy
      if ($proxy -and !$proxy.IsBypassed($target)) {
        $proxy.GetProxy($target).GetLeftPart([System.UriPartial]::Authority)
      }`;
    const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command],
      { encoding: 'utf8', timeout: 10000 });
    if (result.status !== 0 || result.stderr) {
      console.warn('Windows proxy detection failed. Using Node network defaults; see README.');
      return;
    }
    const proxy = result.stdout.trim();
    if (!proxy) return;
    process.env.HTTPS_PROXY = proxy;
  }
  process.env.NO_PROXY = [process.env.NO_PROXY, 'localhost', '127.0.0.1'].filter(Boolean).join(',');
  tls.setDefaultCACertificates([...tls.getCACertificates('default'), ...tls.getCACertificates('system')]);
  setGlobalProxyFromEnv();
};
