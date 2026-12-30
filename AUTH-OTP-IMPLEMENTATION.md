# FishMate authentication

Register a customer or fisherman account with your phone and password. Enter `1234` to complete local verification. Sign in to open the customer marketplace or fisherman dashboard.

Use Forgot Password with a registered number to request a password reset. The same development code applies. Laravel handles OTP expiry, retry limits, passwords and sessions.

No SMS or email is sent. Keep this environment private while the fixed OTP is enabled. Integrate a delivery provider and disable the fixed code before deployment.

### OTP animation based on uploaded reference
The 5.23-second supplied demo video shows a four-digit OTP deck whose cards rotate/fan in, then line up; digits fill one at a time; a centered card pulses while checking; a green check indicates verification. This native React Native animation follows that sequence, adapted to FishMate's light ocean-blue/teal UI. The animation does **not** play the reference video and doesn't need external animation packages.

## Development

```bash
npm ci
npx expo start --clear
```

Open the project root in VS Code. Android Expo Go can open the QR code from Expo CLI (if SDK support on the device matches), or use a compatible emulator/dev build. Web can be started with `npx expo start --web`.

## New and changed files

- `src/components/auth/AuthUI.tsx` reusable authentication design primitives
- `src/services/demoAuth.ts` shared in-memory demo state
- `src/app/register.tsx`, `login.tsx` replacements
- `src/app/forgot-password.tsx`, `otp-verification.tsx`, `reset-password.tsx` new routes
- `src/app/home.tsx` role-aware demo landing
- `src/app/_layout.tsx` auth routes and transitions

## Verification performed in the handoff environment
The TypeScript sources pass syntax transpilation. The runtime Expo app **could not** be launched here because the npm dependency installation failed; therefore device behavior, keyboard interactions and the full TypeScript typecheck should be verified locally after running `npm ci`.
