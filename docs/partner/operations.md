# Every call open to an outside app

Generated from the API descriptions in this folder (`openapi.json` holds them as one document). A call that is not in this table is not open to you.

| Service | Method | Path | What it does | Status |
|---|---|---|---|---|
| Event Hub | POST | `/v1/events/ingest` | Records one thing the signed-in person did, or one node your app owns, in the event hub, so it can be read back from the graph. Send the same idempotency_key again to retry safely. | open |
| Event Hub | GET | `/v1/catalog/events` | Lists the event types the platform knows, so you can see what you may send and what you may subscribe to. | open |
| Event Hub | GET | `/v1/catalog/events/{eventType}` | Reads one event type's entry from the catalog. | open |
| Event Hub | POST | `/v1/subscriptions` | Asks the hub to deliver your own app's events to a web address of yours, signed. A new subscription is pending until a platform administrator approves it by hand. | open |
| Event Hub | GET | `/v1/subscriptions` | Lists your app's subscriptions and whether each is approved. | open |
| Event Hub | GET | `/v1/subscriptions/{id}` | Reads one of your subscriptions. | open |
| Event Hub | PATCH | `/v1/subscriptions/{id}` | Changes one of your subscriptions; any field may be left out. | open |
| Event Hub | DELETE | `/v1/subscriptions/{id}` | Deletes one of your subscriptions. | open |
| Event Hub | GET | `/v1/subscriptions/{id}/replay` | Reads back the events your app sent, oldest first, so you can recover anything a webhook missed. | open |
| Event Hub | GET | `/v1/subscriptions/{id}/lag` | Shows how far behind delivery is for one subscription. | open |
| ConnectionFinder | POST | `/v1/connect/{provider}/start` | Starts connecting one of the person's mail accounts: it answers with a redirect_url to send the person's browser to, and they come back to your return_to address when they have decided. | open |
| ConnectionFinder | GET | `/v1/connect/{provider}/callback` | The address the provider sends the person's browser back to after they decide; it finishes the connection. You do not call it yourself. | open |
| ConnectionFinder | GET | `/v1/connect/status` | Tells you whether this person has connected an account to your app, and whether its first read has finished. | open |
| ConnectionFinder | POST | `/v1/connect/{provider}/revoke` | Ends one of this person's connections, named by its consent_id. | open |
| Graph reads | GET | `/v1/neighborhood` | Reads back what this person did in your app: the edges your app wrote for them. | open |
| Graph reads | GET | `/v1/app-people/co-members` | Lists the people who share a group with this person in your app. Each is an opaque handle for your app only, never a platform id, anchor or email. | open |
| Graph reads | POST | `/v1/app-people/group-members` | Lists the members of one group of your app, each as an opaque handle for your app only. The person must be a member of that group. | open |
| Graph reads | GET | `/v1/app-people/me` | Reads this person's handle in your app: the opaque id your app uses for them in people lists. | open |
| Graph reads | POST | `/v1/search/mine` | Searches what this person did in your app and answers only their own items. | open |
| Graph reads | POST | `/v1/people/connected` | Asks how this person is connected to someone you name. Each answer is an opaque handle for your app only, never a platform id, anchor, name or email. It answers only from what people have chosen to share with your app, so the list can be empty. | not-yet-open |
| Graph reads | POST | `/v1/search/vector` | Searches the public graph for what your words mean and what they name, and answers the matches. Your app token alone is enough: no person is needed, and the answer holds public records only. | open |
| Sign-in | POST | `/v1/outside/vouch` | Your server vouches for a user it signed in | open |
| Sign-in | GET | `/v1/outside/sign-in` | Hosted sign-in page; send the user's browser here | open |
| Sign-in | POST | `/v1/outside/token` | Exchange the sign-in code, from your server | open |
| Sign-in | GET | `/v1/outside/keys` | Public key that signs person_token | open |
| Sign-in | GET | `/v1/outside/consent` | Opens the page where a person chooses what to share with your app. After they save or cancel, the browser goes to return_to with code and state added. Your server then reads the choice with the consent result call. | not-yet-open |
| Sign-in | POST | `/v1/outside/consent/result` | Send the one-time code the consent redirect carried. It can be read once and expires after two minutes. Call it from your server, never the browser. | not-yet-open |
