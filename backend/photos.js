const sharp = require('sharp');
const { fail } = require('./account');

async function preparePhoto(req, res, next, size = 960) {
  const { photo } = req.body;
  if (photo === undefined || photo === null) return next();
  if (typeof photo !== 'string' || photo.length > 2800000) fail(400, 'Choose a smaller photo.');
  const image = sharp(Buffer.from(photo, 'base64'), { limitInputPixels: 16000000, failOn: 'warning' });
  try {
    const { format, pages } = await image.metadata();
    if (['jpeg', 'png', 'webp'].includes(format) && !(pages > 1)) {
      req.body.photo = await image.rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true })
        .flatten({ background: 'white' }).jpeg({ quality: 82 }).toBuffer();
      return next();
    }
  } catch (error) {
    console.warn('Photo processing failed:', error.code || error.name);
  }
  fail(400, 'Choose a valid still JPEG, PNG or WebP photo up to 16 megapixels.');
}

function sendPhoto(res, row) {
  if (!row?.photo) fail(404, 'Photo unavailable.');
  res.type('image/jpeg').send(Buffer.from(row.photo));
}

const parsePhoto = require('express').json({ limit: '3mb' });
const photoUpload = [parsePhoto, preparePhoto];
const profilePhotoUpload = [parsePhoto, (req, res, next) => preparePhoto(req, res, next, 320)];
module.exports = { photoUpload, profilePhotoUpload, sendPhoto };
