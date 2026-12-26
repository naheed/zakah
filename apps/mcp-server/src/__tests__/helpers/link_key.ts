import { createPrivateKey, createPublicKey } from 'node:crypto';

const privateKey = createPrivateKey({
    // The start of every X25519 private key in this format, then 32 bytes that are only for tests
    key: Buffer.concat([Buffer.from('302e020100300506032b656e04220420', 'hex'), Buffer.alloc(32, 7)]), format: 'der', type: 'pkcs8',
});

/** The key pair of report links in the tests, which have no Supabase to ask for one. */
export const linkKey = { privateKey, publicKey: createPublicKey(privateKey).export({ format: 'jwk' }).x! };
