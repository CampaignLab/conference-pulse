import { makePasswordHash } from "../src/lib/security";

const passphrase = process.argv[2];
if (!passphrase || passphrase.length < 12) throw new Error("Passphrase must be at least 12 characters");
console.log(makePasswordHash(passphrase));
