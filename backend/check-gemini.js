const { checkGemini } = require('./services');
const live = process.argv.includes('--live');
if (live && process.platform === 'win32') require('./local-network')();

checkGemini(live).then(model => {
  console.log(`Gemini (${model}):`, live ? 'Received a valid farming reply.' :
    'Key present and model name valid. No request sent. Use --live to test one question.');
}).catch(error => {
  console.error(error.status ? error.message : 'Gemini check failed unexpectedly.');
  process.exitCode = 1;
});
