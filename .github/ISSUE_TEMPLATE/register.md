---
name: Register my app
about: Register your app's public key (return address optional)
title: Register my app
labels: ''
assignees: ''
---

**Stop first:** paste the PUBLIC key only. If the text you are about to paste says `PRIVATE KEY` anywhere, do not submit this issue; that is the wrong file. Make a new pair with SETUP.md step 1.

## Public key

Contents of `app-public.pem` (it starts with `-----BEGIN PUBLIC KEY-----`):

```
paste here
```

## Return address (optional)

Only if you want users to connect a Google account; you can add it later. Your app's public `https://` address followed by `/fn/connect`:

```
https://your-app.example/fn/connect
```
