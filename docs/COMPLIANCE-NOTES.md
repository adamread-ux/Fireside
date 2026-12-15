# Compliance notes

This is a list for a solicitor and for Adam. It is not legal advice, and it is not a claim that Fireside complies with anything.

## UK GDPR and privacy

- Members can export a JSON file of their profile, consents, messages they sent, feedback and reports, and they can delete the account with their password.
- Deletion removes the profile, sessions, photos, video and voice files, and replaces their messages with “This member deleted their account.” Matches remain so the other person is not left with a broken screen.
- Consent to terms, privacy, being 18 or over, and the community guidelines is stored with a version (`2026-12`).
- Location is a town from a fixed Kent list, plus a distance rounded to 5 miles. Coordinates are not sent to the browser.
- Religion is optional. It is used in matching only when both people have set it to “everyone”. Hidden answers are not used as a filter, so a hidden answer cannot be inferred from who disappears.
- Children: there is no field for a child’s name, photo, school or schedule. Free text that looks like those is rejected on profile fields and messages. That filter will miss things. A person should review it.
- Verification stubs do not store a document or a selfie. A real provider will process special-category or biometric data. That needs a lawful basis, a retention period, and a privacy notice before it is switched on. Do not copy Tinder’s face-vector approach without advice.
- There is no advertising SDK and no sale of data in this codebase. A lawyer should still read the privacy notice before launch.
- Retention days are a setting only. Automatic deletion is not running.
- The export includes messages the member sent. It does not include the other person’s email. Whether a full chat transcript should be included needs advice.

## Online Safety Act and age

- Date of birth is self-declared. That is not age assurance. Ofcom’s dating guidance (illegal content, reporting, risk assessment) needs a proper read before launch.
- Reporting exists for people and events, including impersonation, under-18, scam and harassment. Outcomes shown to the reporter are coarse on purpose.
- A paused member can submit an appeal. There is no staffed moderation team and no published response time.
- Video intros are user-generated. There is no automated CSAM or illegal-content scanner. That is a gap for a lawyer and a specialist vendor, not a toggle in this app.

## Consumer contracts and cancellation

- The price shown is £14.99 a month. Nothing is charged. Stripe is not called.
- Cancellation is in the app, in two taps, with an optional reason and no fee.
- When payments exist, a reminder before renewal has to be built. It is not built, because there is no email provider and no charge.
- The free launch and founding-member switches must match whatever the terms say. They are admin settings, not a contract.

## Accessibility

- Aim is WCAG 2.2 AA. This build has labels, focus outlines, dialog roles, 16px fields, and reduced-motion handling for the match animation.
- It has not had an audit with a screen reader, a switch user, or a formal contrast pass on every screen. Plum on the sunset fill is an intentional contrast choice. It still needs checking on device.
- Do not claim the service is accessible.

## What to book

1. A privacy lawyer for the notice, retention, deletion, and any future biometric check.
2. An Online Safety adviser for the risk assessment and illegal-content duties.
3. A consumer-law read of the membership terms before the first real charge.
4. An accessibility review once the main journeys stop moving.
