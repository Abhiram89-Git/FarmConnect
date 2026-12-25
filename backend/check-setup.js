const env = process.env;
const fields = ['FIREBASE_PROJECT_ID', 'REACT_APP_FIREBASE_PROJECT_ID', 'REACT_APP_FIREBASE_APP_ID',
  'REACT_APP_FIREBASE_API_KEY', 'REACT_APP_FIREBASE_AUTH_DOMAIN'];
const missing = fields.filter(key => !env[key]?.trim());
if (missing.length) console.error('Missing Firebase settings:', missing.join(', '));
else if (env.FIREBASE_PROJECT_ID !== env.REACT_APP_FIREBASE_PROJECT_ID) console.error('Firebase project IDs differ.');
else console.log('Firebase fields present and project IDs match. SMS delivery has not been tested.');

const admin = /^\+91[6-9]\d{9}$/.test(env.DEALER_ADMIN_PHONE || '');
console.log(!env.DEALER_ADMIN_PHONE ? 'Admin phone unset: approvals disabled.' :
  admin ? 'Admin phone format valid. Verify ownership manually.' : 'Invalid admin phone: expected +91 and ten digits.');
console.log('No settings changed. Local OTP mode never enables SMS or approvals.');
const smsOnly = process.argv.includes('--sms-only') && !process.argv.includes('--launch');
if (missing.length || env.FIREBASE_PROJECT_ID !== env.REACT_APP_FIREBASE_PROJECT_ID || (!smsOnly && !admin)) process.exitCode = 1;

async function checkLaunch() {
  const { databaseEngine, runtimePool, postgresStore } = require('./database');
  const postgres = databaseEngine(env, false) === 'postgres';
  const { existsSync } = require('node:fs');
  const { join } = require('node:path');
  const { DatabaseSync } = require('node:sqlite');
  const coverage = require('./launch-coverage');
  const { districts } = require('./telangana');
  const database = join(env.DATA_DIR || join(__dirname, 'data'), 'farm.sqlite');
  if (!env.DATA_GOV_IN_API_KEY?.trim()) {
    console.error('Daily mandi prices are not connected. Set DATA_GOV_IN_API_KEY on the backend.');
    process.exitCode = 1;
  }
  if (!postgres && !existsSync(database)) {
    console.error('Non-local farm database not found. Development and demo data do not count.');
    process.exitCode = 1;
  } else {
    const db = postgres ? postgresStore(runtimePool(env)) : new DatabaseSync(database, { readOnly: true });
    try {
      const { stock, operators, crops, mandi } = await coverage(db);
      console.log(`Last Telangana snapshot: ${mandi.districts}/${districts.length} districts, ${mandi.crops} commodities, latest date: ${mandi.latest || 'none'}, reports dated today (IST): ${mandi.today}.`);
      if (!mandi.today) process.exitCode = 1;
      console.log(`All regions: ${stock.dealers} approved stocked dealers, ${stock.products} available products, ${stock.pins} distinct delivery PINs.`);
      console.log('Dealer PIN coverage must be mapped and checked manually for Telangana.');
      if (!stock.dealers) process.exitCode = 1;
      for (const [category, covered] of [['Operator services', operators], ['Crop listings', crops]]) {
        const gaps = districts.filter(name => !covered.includes(name));
        console.log(`${category}: ${districts.length - gaps.length}/${districts.length} Telangana districts.`);
        if (gaps.length) {
          console.log(`No active listing: ${gaps.join(', ')}`);
          process.exitCode = 1;
        }
      }
    } catch (error) {
      if (error.code !== 'ERR_SQLITE_ERROR' || !/no such (table|column):/.test(error.message)) throw error;
      console.error('Non-local database needs schema setup. Back it up and run the normal backend migrations before checking coverage.');
      process.exitCode = 1;
    } finally {
      await db.close();
    }

    if (process.argv.includes('--launch')) checkLaunch().catch(error => {
      console.error('Launch check failed. Check database settings and permissions:', error.code || error.name);
      process.exitCode = 1;
    });
  }
  console.log('Inventory check only. Verify live SMS, PIN delivery, licence review, mandi freshness and backup restoration before launch.');
}
