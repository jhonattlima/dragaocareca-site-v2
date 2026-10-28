// Run manually in a private terminal; paste the generated values only into Dokploy's environment.
import webpush from 'web-push';
import {randomBytes} from 'node:crypto';
const keys=webpush.generateVAPIDKeys();
console.log(`WEB_PUSH_PUBLIC_KEY=${keys.publicKey}\nWEB_PUSH_PRIVATE_KEY=${keys.privateKey}\nPUSH_DISPATCH_SECRET=${randomBytes(32).toString('base64url')}`);
console.log('WEB_PUSH_SUBJECT=mailto:SEU_EMAIL_DE_CONTATO');
