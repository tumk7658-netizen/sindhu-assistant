# TVS Raider TFT official API authorization request

## Verified contact route

TVS Motor's official Contact Us page lists `tvsconnectsupport@tvsmotor.com` for TVS Connect App queries and `customercare@tvsmotor.com` for general sales/service queries. The TVS Connect terms also identify the customer-care channel.

Primary route: send a written developer/API request to `tvsconnectsupport@tvsmotor.com`. If the request is not routed to engineering, forward it to `customercare@tvsmotor.com` and request escalation to SmartXonnect / connected-vehicle engineering.

Official source: https://www.tvsmotor.com/en/about-us/contact-us

## What XASI is requesting

- Official third-party developer API/SDK or partner programme for TVS Raider 125 TFT DD / SmartXonnect.
- Written permission and integration terms for navigation destination / turn-by-turn display.
- Official pairing/authentication mechanism and supported message schema.
- Exact supported model years, variants, TFT firmware and TVS Connect app versions.
- Test hardware / sandbox availability and engineering contact.
- Any approved read-only vehicle status data, if available.

## Safety and compliance position

XASI will not reverse-engineer TVS Connect, inspect proprietary app internals, replay undocumented BLE frames, use undocumented pairing keys, alter ECU/ABS/engine/immobilizer settings, or interfere with instrument-cluster safety warnings. The TFT adapter remains feature-disabled until a documented supported interface or written TVS authorization is received.

Until then, navigation remains on the Android phone and the user's selected helmet/headset audio. TVS Connect voice prompts should be coordinated to avoid competing instructions.

## Draft status

A Gmail draft was created to the official TVS Connect support address with the above request. It has **not** been sent. Sending is a separate external communication; the draft is ready for review.

## Request template

Subject: Request for Official Third-Party API/SDK Authorization – TVS Raider 125 TFT DD / SmartXonnect

Dear TVS Connect Support Team,

I am developing XASI, an Android-based Tamil voice assistant and navigation application. I would like to request an official third-party integration route for the TVS Raider 125 TFT DD / SmartXonnect instrument cluster (recent TFT model, India).

Could you please confirm whether TVS provides an official third-party developer API, SDK, partner programme, or documented integration interface; whether an authorized application may send navigation guidance to the TFT; the supported authentication and pairing procedure; exact supported model/firmware versions; and the process for written authorization, documentation, test hardware, licensing and engineering support.

We will not reverse-engineer the TVS Connect application, use undocumented Bluetooth commands, modify the ECU, or interfere with any safety-critical vehicle system. Until an approved interface and written permission are provided, XASI will keep navigation on the Android phone and user-selected helmet/headset audio only.

Please direct this request to the appropriate SmartXonnect / connected-vehicle engineering or developer-relations team.

Thank you,
XASI Development Team
