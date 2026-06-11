const crypto = require('crypto');
const fs = require('fs');

// Generate a new RSA key pair
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: {
    type: 'spki',
    format: 'der' // Get DER format directly for the manifest key
  },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem' // PEM format to save the private key
  }
});

// Save the private key to a file
fs.writeFileSync('extension-key.pem', privateKey);
console.log('✅ Generated private key: extension-key.pem');
console.log('⚠️  IMPORTANT: Do not commit extension-key.pem to git!');

// Convert the DER format public key to base64 for the manifest
const manifestKey = publicKey.toString('base64');
console.log('\nCopy the following string and paste it as the "key" value in your manifest.json:\n');
console.log(manifestKey);
console.log('\n');
