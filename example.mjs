// Sign in a test person, send one act, read it back. Run: APP_ID=your-app-id node --env-file=.env example.mjs
import { createOutsideApp } from './network.mjs';

const app = createOutsideApp({ appId: process.env.APP_ID, privateKey: process.env.APP_PRIVATE_KEY });

const person = await app.signIn('my-test-person-1');       // your own stable id for one of your users
console.log('signed in:', person.global_user_id);

await app.sendAct(person, { targetId: 'my-test-item-1' });  // this person liked this item
console.log('act sent');

let graph;
for (let tries = 0; tries < 12 && !graph; tries++) {         // an act takes about half a minute to reach the graph
  try { graph = await app.readNeighborhood(person); } catch (error) { if (error.status !== 404) throw error; await new Promise(r => setTimeout(r, 10000)); }
}
if (!graph) { console.error('Nothing came back after 2 minutes: the act may still be on its way; run the read again in a minute.'); process.exit(1); }
console.log('read back:', JSON.stringify(graph));
