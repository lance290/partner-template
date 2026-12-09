# Components

The shared pieces with a path for an outside app. You do not install them: you reach the platform through the HTTP calls in these pages and through pages we host.

| Package | Version | What it does | For your app |
| --- | --- | --- | --- |
| @platform/auth | 2.2.0 | Sign-in and session management. | HTTP call from your server ([sign-in](sign-in.md)) |
| @platform/auth-ui | 2.0.5 | Themed sign-in screens for the auth package. | HTTP call from your server ([sign-in](sign-in.md)) |
| @platform/connect | 1.1.2 | Client library for connecting a user's accounts, with React hooks. | HTTP calls ([ConnectionFinder](connect.md)) |
| @platform/consent-ui | 0.4.0 | A themed widget for choosing what identity information to share. | Consent screen hosted by us, not open to outside apps yet ([Coming](coming.md)) |
| @platform/event-schemas | 0.5.0 | Runtime-validated schemas for the events sent to the Event Hub. | HTTP calls ([Event Hub](hub.md)) |
| @platform/hub-client | 6.2.0 | Typed client for sending events to the Event Hub and verifying incoming webhooks. | HTTP calls ([Event Hub](hub.md)) |
| @platform/sdk | 5.15.0 | Typed client for the Serendipity Network graph API. | HTTP read ([Graph reads](reads.md)) |
