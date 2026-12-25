const { checkGovernmentFeed } = require('./services');

if (process.platform === 'win32' && process.env.NODE_ENV !== 'production') require('./local-network')();
checkGovernmentFeed().then(report => {
  console.log(JSON.stringify(report, null, 2));
  if (report.latestDate !== new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)) {
    console.warn('No observations dated today (IST). Check reporting delays and market holidays.');
    process.exitCode = 1;
  }
}).catch(error => {
  console.error(error.status ? error.message : 'Government feed check failed.');
  process.exitCode = 1;
});
