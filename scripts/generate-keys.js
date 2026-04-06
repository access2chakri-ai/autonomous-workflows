const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

console.log('🔐 Generating secure keys for Workflow Platform...\n');

// Generate RSA key pair for JWT
console.log('1. Generating RSA key pair for JWT (RS256)...');
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: {
    type: 'spki',
    format: 'pem'
  },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem'
  }
});

// Save keys
const keysDir = path.join(__dirname, '..', 'keys');
if (!fs.existsSync(keysDir)) {
  fs.mkdirSync(keysDir, { recursive: true });
}

fs.writeFileSync(path.join(keysDir, 'private.key'), privateKey);
fs.writeFileSync(path.join(keysDir, 'public.key'), publicKey);
console.log('   ✅ RSA keys saved to keys/private.key and keys/public.key\n');

// Generate random secrets
console.log('2. Generating secure secrets...');
const encryptionKey = crypto.randomBytes(32).toString('hex');
const jwtSecret = crypto.randomBytes(32).toString('hex');
const refreshTokenSecret = crypto.randomBytes(32).toString('hex');

console.log('   ✅ Secrets generated\n');

// Read .env file
const envPath = path.join(__dirname, '..', '.env');
let envContent = fs.readFileSync(envPath, 'utf8');

// Update .env with generated values
envContent = envContent.replace(
  /ENCRYPTION_KEY=.*/,
  `ENCRYPTION_KEY=${encryptionKey}`
);
envContent = envContent.replace(
  /JWT_SECRET=.*/,
  `JWT_SECRET=${jwtSecret}`
);
envContent = envContent.replace(
  /REFRESH_TOKEN_SECRET=.*/,
  `REFRESH_TOKEN_SECRET=${refreshTokenSecret}`
);

// Update database password
const dbPassword = crypto.randomBytes(16).toString('hex');
envContent = envContent.replace(
  /DB_PASSWORD=.*/g,
  `DB_PASSWORD=${dbPassword}`
);
envContent = envContent.replace(
  /DATABASE_URL=postgresql:\/\/admin:.*@/,
  `DATABASE_URL=postgresql://admin:${dbPassword}@`
);

// Update MinIO password
const minioPassword = crypto.randomBytes(16).toString('hex');
envContent = envContent.replace(
  /MINIO_SECRET_KEY=.*/g,
  `MINIO_SECRET_KEY=${minioPassword}`
);

// Save updated .env
fs.writeFileSync(envPath, envContent);

console.log('3. Updated .env file with secure values\n');

console.log('✨ Setup complete!\n');
console.log('📋 Summary:');
console.log('   - RSA keys: keys/private.key, keys/public.key');
console.log('   - Encryption key: 32 bytes (64 hex chars)');
console.log('   - JWT secrets: Generated');
console.log('   - Database password: Generated');
console.log('   - MinIO password: Generated');
console.log('\n🚀 Next steps:');
console.log('   1. Review .env file');
console.log('   2. Run: docker-compose up -d');
console.log('   3. Start building!\n');
