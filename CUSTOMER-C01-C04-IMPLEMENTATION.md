> Historical UI notes. For the current Laravel sign-in flow, see [Authentication](AUTH-OTP-IMPLEMENTATION.md). Use registered accounts and API records for testing.

# FishMate Customer Frontend — C01 to C04

This update was built on the uploaded `FIshmate(2).zip` Expo SDK 58 project. The existing Splash, Ocean Waves, Welcome, Registration, Login, OTP and Reset Password source files remain in place.

## Screens delivered

| ID | Route | Features |
|---|---|---|
| C01 | `/customer/home` | Home header, welcome, hero, search shortcut, category links, featured fish cards, fishermen, more fresh fish, demo-data notice |
| C02 | `/customer/search` | Live query filtering (fish, seller and location), fish category chips, location chips, availability filter, rotating price sort, reset, results and empty state |
| C03 | `/customer/listing/[id]` | Individual fish image, name, description, price, tags, freshness, location, delivery estimate, stock, 0.5-kg quantity selector, estimated subtotal, seller card, demo cart and inquiry draft |
| C04 | `/customer/fisherman/[id]` | Individual seller portrait, village, masked demo contact field, shop image, delivery radius, specialities, that seller's fish listings, demo inquiry draft |

## Navigation animation

The uploaded reference video (5.66s, 720×1280) demonstrates a floating dock with a springy raised teal circular indicator that slides from icon to icon. The FishMate adaptation uses React Native's built-in `Animated` spring for horizontal movement, bounce on the circular badge, subtle pill stretching during travel and a translucent dark rounded dock. A persistent Customer Router layout keeps the bar mounted while switching Home / Explore / Inquiries / Profile; detail pages temporarily hide it. This is a design adaptation, **not a pixel-for-pixel or asset-for-asset copy of the video**.

Implementation: `src/components/customer/AnimatedCustomerTabs.tsx`, `src/app/customer/_layout.tsx`.

## Assets

- Five different generated fish product images: tuna, red snapper, prawns, mackerel and blue crab. No two distinct listings share the same product image.
- Two unique generated seller portraits, one for each seller.
- Two unique generated shop photos, one per seller.
- Sixteen generated lightweight outline icons (PNG). No extra third-party animation/icon dependencies were added.
- Image assets were resized/compressed for mobile. All product images are sample content.

A *single listing* intentionally retains its original image across Home, Search and Details, for consistent product identity; different items do not reuse each other's photos.
