const { fail } = require('./account');

const crops = ['cotton', 'chilli', 'maize', 'paddy', 'green-gram', 'black-gram', 'red-gram',
  'groundnut', 'turmeric', 'soybean', 'sugarcane', 'wheat', 'millets', 'tomato', 'onion'];

function labelCrops(values) {
  if (!Array.isArray(values) || values.some(value => !crops.includes(value))) {
    fail(400, 'Select valid crops from the product label.');
  }
  return JSON.stringify([...new Set(values)]);
}

module.exports = { crops, labelCrops };
