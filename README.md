# Outside-app starter

**Sign-in: bring your own, or use ours.**

- **Bring your own** (Stytch, Clerk, Auth0, Google, or your own): after your sign-in, your server makes one call. We never ask for your users' passwords.
- **No sign-in of your own? Use ours:** we email your user a code.

Snippets: [docs/partner/sign-in.md](docs/partner/sign-in.md).

Call the Serendipity Network from your own code or with `curl`: sign a test person in, send one act, read it back.

- [SETUP.md](SETUP.md): make your key, register, then your first calls (a script, or curl).
- [network.mjs](network.mjs) and [example.mjs](example.mjs): the client and a ten-line example that uses it.
- [docs/partner/](docs/partner/): the guides and API descriptions, starting at [llms.txt](docs/partner/llms.txt).
- A hosted example with a page for every call and its answer: https://outside-template-production.up.railway.app
