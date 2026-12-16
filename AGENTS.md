1. Overview

A web platform that helps consumers in Bangladesh make cost-effective grocery decisions. It collects prices from local shops, community submissions and public Bangladeshi retail websites. Features include price comparison, optimized shopping plans, availability tracking, historical price analysis, spending summaries and multi-shop route planning.

2. Tech stack
   Language: JavaScript
   Framework: Nest.js
   Styling: Material UI
   Database: PostgreSQL with Prisma ORM
   Deployment: any free hosting provider
   External APIs:
   Gemini: reads receipts, checks whether a product is new, generates tags for new products
   Scraping: Scrapy, Selenium, Beautiful Soup
   Routing API for shop routes
3. User roles
   Role Description
   Admin Super-user. Manages users, roles, reports and community content.
   Seller Verified owner of a shop or stall. Manages their own shop information, stock and prices.
   Customer Main user. Views prices, stock and shops, and uses all features except seller and admin ones.
4. Functional requirements
   Common workflows
   Registration and login: name, email and password, plus Google OAuth signup and login.
   Admin role and access management: manage user price posts and community posts, manage seller roles, view and handle reported issues.
   Module 1
   Member Feature
   24101354 Community board. Posts about products, shops, bazaars or locations. Comments, upvotes and downvotes on posts and comments, with vote counts. Sort by recent or trending, filter by location, product, shop or bazaar.
   23241020 Seller shops and stock. Sellers register shops and manage stock and prices. The system stores the latest availability and last updated date. Customers can filter seller-submitted vs customer-submitted prices.
   22301290 Reports and moderation. Users report shops, bazaars, user prices, outdated availability, closures or misleading info, choosing a category and adding details. Reports are screened automatically for duplicates and spam. Admins review and resolve them. Automatic moderation can ban fraudulent accounts based on activity.
   Module 2
   Member Feature
   24101354 Scraping and product catalog. Periodically scrape new products and prices (for example chaldal.com, shwapno.com). An LLM checks whether each product already exists. If it does, the scraped price is replaced. If not, the LLM assigns an existing category or creates a new one, and generates search tags. Customers can search products and see availability and price range for their selected location.
   23241020 Purchase posts. Customers record purchases. A receipt image is read by a multimodal AI to pre-fill the form, and the customer can edit it. Geolocation can auto-fill the location. If the shop does not exist, the system can register a new one.
   22301290 Bazaars. Bazaars have no sellers. Prices and availability come only from customer purchases. The system records the day, time and price of each purchase and estimates availability and price range per bazaar.
   Module 3
   Member Feature
   24101354 Lowest-cost shopping plan. Pick an area, products and quantities. The system recommends the cheapest shop per product and shows per-item and total cost.
   24101354 Price tracking alerts. Track a product at a shop or in an area. Email the customer when the price changes or the area's lowest price changes.
   23241020 Historical price trends. Charts of a product's reported price over a chosen period for an area or shop, using verified community purchases.
   23241020 Spending summaries. Personal purchase history, totals, breakdowns by product and shop, charts, and period comparison.
   22301290 Unit price comparison. Compare equivalent products in different package sizes by standardized price per kg, liter or item.
   22301290 Multi-shop route planning. Select shops and a starting location, get a route with total distance and duration on an interactive map via a routing API.
5. Database schema (Eraser syntax)

Changes from the first draft:

Passwords moved to their own table password_credentials.
Roles moved to a roles table. users.role_id replaces users.role and users.permissions.
auth_sessions became refresh_tokens with rotation and reuse detection (family_id, replaced_by_id).
No separate blacklist table. refresh_tokens covers refresh token validity.
price_alerts is kept. It is the tracking rule, while notifications is the log of sent emails.
title Grocery Price Platform - Database Schema
notation crows-feet
colorMode pastel
typeface clean

## Database Schema

Two services, each with its own Prisma schema and its own Postgres schema (`auth` and `core`) in one database. Schemas are written in Eraser syntax.

Rules to follow when changing the schema or writing queries:

- **Auth** owns `users`, `roles`, `password_credentials`, `oauth_accounts` and `refresh_tokens`. **Core** owns everything else.
- Auth's `users` holds login data only. Core's `profiles` holds profile data. `profiles.id` has the same value as `users.id`, but there is no database foreign key between them.
- Core never generates `profiles.id`. It is received from Auth when a user registers.
- Core takes the user id only from the verified JWT (`sub`), never from a request body.
- Every user column in Core (`owner_id`, `author_id`, `user_id`, and so on) has a foreign key to `profiles.id`.
- Do not copy models between the two Prisma files. Core has no `User` model, and Auth has no `Profile` model.
- Eraser has no enum type, so enum columns are typed `string` and the allowed values are in comments.
- Composite unique constraints are in comments. Implement them with `@@unique` in Prisma.

### Auth service

```
title Auth Service - Database Schema
notation crows-feet
colorMode pastel
typeface clean

// Login and access control only. Profile data (name, avatar, trust score) lives in Core.
// The id here is the master id. Core's profiles.id holds the same value.
// status: pending | active | suspended | banned
users [icon: user, color: blue] {
  id uuid pk
  role_id uuid
  email string
  status string
  email_verified_at timestamp
  last_login_at timestamp
  created_at timestamp
  updated_at timestamp
}

// Seed rows: admin, seller, customer. Unique(name).
// permissions example: {"shops":{"manage_own":true},"reports":{"resolve":true}}
roles [icon: shield, color: blue] {
  id uuid pk
  name string
  permissions jsonb
}

// One row per user that has a password. Google-only users have no row.
password_credentials [icon: lock, color: blue] {
  user_id uuid pk
  password_hash string
  updated_at timestamp
}

// provider: google
// unique(provider, provider_account_id)
oauth_accounts [icon: google, color: blue] {
  id uuid pk
  user_id uuid
  provider string
  provider_account_id string
  provider_email string
  created_at timestamp
}

// One row per refresh token. Every refresh creates a new row and retires the old one.
// id = jti claim. Store only the hash of the token.
// family_id: all tokens from one login share it, so a whole chain can be revoked at once
// Token states:
//   active  -> replaced_by_id NULL, revoked_at NULL, not expired
//   used    -> replaced_by_id set (exchanged for a new token)
//   revoked -> revoked_at set (logout, ban, or reuse detected)
refresh_tokens [icon: key, color: blue] {
  id uuid pk
  user_id uuid
  family_id uuid
  token_hash string
  replaced_by_id uuid
  ip_address string
  user_agent string
  expires_at timestamp
  revoked_at timestamp
  created_at timestamp
}

// =====================================================
// RELATIONSHIPS
// =====================================================

users.role_id > roles.id
password_credentials.user_id - users.id
oauth_accounts.user_id > users.id
refresh_tokens.user_id > users.id
refresh_tokens.replaced_by_id - refresh_tokens.id
```

### Core service

```
title Core Service - Database Schema
notation crows-feet
colorMode pastel
typeface clean

// =====================================================
// PROFILES
// =====================================================

// id is the same value as users.id in the Auth service.
// Core never generates it. It is created when Auth registers a new user.
// Every "user" column in Core points here.
profiles [icon: user, color: blue] {
  id uuid pk
  name string
  avatar_url string
  trust_score int
  created_at timestamp
  updated_at timestamp
}

// =====================================================
// LOCATIONS, SHOPS & BAZAARS
// =====================================================

// type: division | district | thana | neighborhood
areas [icon: map-pin, color: green] {
  id uuid pk
  parent_id uuid
  name string
  type string
  latitude decimal
  longitude decimal
}

// shop_type: physical | online
// status: active | closed | pending | hidden
// origin: seller | auto_registered | scraper
// owner_id is NULL for unclaimed / auto-registered shops
// opening_hours example: {"mon":["09:00","21:00"],"fri":["15:00","22:00"]}
shops [icon: shopping-bag, color: green] {
  id uuid pk
  owner_id uuid
  created_by_id uuid
  area_id uuid
  name string
  shop_type string
  address string
  latitude decimal
  longitude decimal
  opening_hours jsonb
  status string
  origin string
  created_at timestamp
  updated_at timestamp
}

// Bazaars never have sellers; data comes only from customer purchases
// open_days example: ["mon","tue","fri"]
bazaars [icon: home, color: green] {
  id uuid pk
  area_id uuid
  name string
  address string
  latitude decimal
  longitude decimal
  open_days jsonb
  status string
  created_at timestamp
  updated_at timestamp
}

// =====================================================
// PRODUCTS & PRICING
// =====================================================

categories [icon: layers, color: orange] {
  id uuid pk
  parent_id uuid
  name string
  slug string
  created_by_ai boolean
  created_at timestamp
}

// unit: g | kg | ml | l | pcs   (used for unit price standardisation)
// source: scraper | customer | admin
// tags: LLM-generated search keywords (add a GIN index in PostgreSQL)
products [icon: package, color: orange] {
  id uuid pk
  category_id uuid
  name string
  brand string
  description string
  image_url string
  source_price decimal
  unit string
  tags string[]
  source string
  created_at timestamp
  updated_at timestamp
}

// Latest price + availability per shop, product and price source
// unique(shop_id, product_id, price_source)
// price_source: seller | customer | scraper
// availability: in_stock | out_of_stock | unknown
shop_products [icon: tag, color: orange] {
  id uuid pk
  shop_id uuid
  product_id uuid
  price decimal
  price_source string
  availability string
  stock_quantity int
  external_url string
  updated_by_id uuid
  last_updated_at timestamp
  created_at timestamp
}

// Append-only log of every price change (feeds trend charts and price alerts)
// exactly one of shop_id / bazaar_id is set
// source: seller | customer | scraper
price_history [icon: trending-up, color: orange] {
  id uuid pk
  product_id uuid
  shop_id uuid
  bazaar_id uuid
  purchase_item_id uuid
  price decimal
  source string
  is_verified boolean
  recorded_at timestamp
}

// =====================================================
// PURCHASES & BAZAAR ESTIMATES
// =====================================================

// exactly one of shop_id / bazaar_id is set
// status: pending | verified | rejected
// receipt_ai_data: raw Gemini extraction result
purchase_posts [icon: shopping-cart, color: purple] {
  id uuid pk
  user_id uuid
  shop_id uuid
  bazaar_id uuid
  receipt_image_url string
  receipt_ai_data jsonb
  total_amount decimal
  purchased_at timestamp
  latitude decimal
  longitude decimal
  status string
  created_at timestamp
}

purchase_items [icon: list, color: purple] {
  id uuid pk
  purchase_post_id uuid
  product_id uuid
  quantity decimal
  unit_price decimal
  total_price decimal
}

// Aggregated from purchase_items (recomputed periodically)
// day_of_week: 0-6, time_slot: morning | afternoon | evening
// unique(bazaar_id, product_id, day_of_week, time_slot)
bazaar_product_estimates [icon: bar-chart-2, color: purple] {
  id uuid pk
  bazaar_id uuid
  product_id uuid
  day_of_week int
  time_slot string
  min_price decimal
  max_price decimal
  avg_price decimal
  availability_score decimal
  sample_count int
  computed_at timestamp
}

// =====================================================
// SCRAPING
// =====================================================

// Scraper source and run tables are not designed yet.
// shop_id would link a source website to a shop row (shop_type = online)

// =====================================================
// COMMUNITY BOARD
// =====================================================

// status: visible | hidden | removed
// hot_score: precomputed value for "trending" sort
// shop_id / product_id / bazaar_id are optional filters
// Location filter: use the area of the post's shop or bazaar
posts [icon: message-square, color: pink] {
  id uuid pk
  author_id uuid
  shop_id uuid
  product_id uuid
  bazaar_id uuid
  title string
  body string
  upvote_count int
  downvote_count int
  comment_count int
  hot_score float
  status string
  created_at timestamp
  updated_at timestamp
}

comments [icon: message-circle, color: pink] {
  id uuid pk
  post_id uuid
  author_id uuid
  parent_id uuid
  body string
  upvote_count int
  downvote_count int
  status string
  created_at timestamp
  updated_at timestamp
}

// value: 1 (up) or -1 (down)
// unique(post_id, user_id)
post_votes [icon: thumbs-up, color: pink] {
  id uuid pk
  post_id uuid
  user_id uuid
  value smallint
  created_at timestamp
}

// value: 1 (up) or -1 (down)
// unique(comment_id, user_id)
comment_votes [icon: thumbs-up, color: pink] {
  id uuid pk
  comment_id uuid
  user_id uuid
  value smallint
  created_at timestamp
}

// =====================================================
// REPORTS & MODERATION
// =====================================================

// target_type: shop | bazaar | shop_product | purchase_post | post | comment | user
// target_id is polymorphic (for target_type = user it holds a profiles.id)
// category: wrong_price | outdated_availability | shop_closed | misleading_info | spam | other
// status: open | auto_filtered_duplicate | auto_filtered_spam | under_review | resolved | dismissed
// fingerprint: hash(reporter, target_type, target_id, category) for duplicate detection
reports [icon: flag, color: red] {
  id uuid pk
  reporter_id uuid
  target_type string
  target_id uuid
  category string
  details string
  fingerprint string
  spam_score decimal
  status string
  resolved_by_id uuid
  resolution_note string
  created_at timestamp
  resolved_at timestamp
}

// action: warn | suspend | ban | unban | remove_content | role_change
// is_automated = true when issued by the auto-moderation system
// admin_id is NULL for automated actions
// ban / unban / suspend / role_change also call the Auth service (users.status, users.role_id)
moderation_actions [icon: shield, color: red] {
  id uuid pk
  user_id uuid
  admin_id uuid
  report_id uuid
  action string
  is_automated boolean
  reason string
  metadata jsonb
  expires_at timestamp
  created_at timestamp
}

// =====================================================
// PRICE TRACKING & NOTIFICATIONS
// =====================================================

// The tracking rule. Stays until the user stops tracking.
// alert_type: shop_price | area_lowest
// shop_price -> shop_id set, area_lowest -> area_id set
price_alerts [icon: bell, color: teal] {
  id uuid pk
  user_id uuid
  product_id uuid
  shop_id uuid
  area_id uuid
  alert_type string
  last_notified_price decimal
  is_active boolean
  created_at timestamp
}

// The log of sent emails.
// channel: email
// status: pending | sent | failed
// payload example: {"product_name":"Rice 5kg","shop_name":"Karim General Store","old_price":420,"new_price":395}
notifications [icon: mail, color: teal] {
  id uuid pk
  user_id uuid
  price_alert_id uuid
  channel string
  subject string
  payload jsonb
  status string
  sent_at timestamp
  created_at timestamp
}

// =====================================================
// SHOPPING PLANS & ROUTES
// =====================================================

// plan_snapshot: cached lowest-cost plan result (shop per product + totals)
shopping_lists [icon: clipboard, color: teal] {
  id uuid pk
  user_id uuid
  area_id uuid
  name string
  plan_snapshot jsonb
  created_at timestamp
  updated_at timestamp
}

shopping_list_items [icon: check-square, color: teal] {
  id uuid pk
  shopping_list_id uuid
  product_id uuid
  quantity decimal
}

// travel_mode: driving | walking | transit | bicycling
shopping_routes [icon: navigation, color: teal] {
  id uuid pk
  user_id uuid
  start_latitude decimal
  start_longitude decimal
  start_address string
  travel_mode string
  total_distance_m int
  total_duration_s int
  created_at timestamp
}

route_stops [icon: map, color: teal] {
  id uuid pk
  route_id uuid
  shop_id uuid
  stop_order int
  distance_from_prev_m int
  duration_from_prev_s int
}

// =====================================================
// RELATIONSHIPS
// =====================================================

// Locations
areas.parent_id > areas.id
shops.owner_id > profiles.id
shops.created_by_id > profiles.id
shops.area_id > areas.id
bazaars.area_id > areas.id

// Products & pricing
categories.parent_id > categories.id
products.category_id > categories.id
shop_products.shop_id > shops.id
shop_products.product_id > products.id
shop_products.updated_by_id > profiles.id
price_history.product_id > products.id
price_history.shop_id > shops.id
price_history.bazaar_id > bazaars.id
price_history.purchase_item_id > purchase_items.id

// Purchases & bazaar estimates
purchase_posts.user_id > profiles.id
purchase_posts.shop_id > shops.id
purchase_posts.bazaar_id > bazaars.id
purchase_items.purchase_post_id > purchase_posts.id
purchase_items.product_id > products.id
bazaar_product_estimates.bazaar_id > bazaars.id
bazaar_product_estimates.product_id > products.id

// Community
posts.author_id > profiles.id
posts.shop_id > shops.id
posts.product_id > products.id
posts.bazaar_id > bazaars.id
comments.post_id > posts.id
comments.author_id > profiles.id
comments.parent_id > comments.id
post_votes.post_id > posts.id
post_votes.user_id > profiles.id
comment_votes.comment_id > comments.id
comment_votes.user_id > profiles.id

// Reports & moderation (reports.target_id is polymorphic, so no FK line)
reports.reporter_id > profiles.id
reports.resolved_by_id > profiles.id
moderation_actions.user_id > profiles.id
moderation_actions.admin_id > profiles.id
moderation_actions.report_id > reports.id

// Alerts & notifications
price_alerts.user_id > profiles.id
price_alerts.product_id > products.id
price_alerts.shop_id > shops.id
price_alerts.area_id > areas.id
notifications.user_id > profiles.id
notifications.price_alert_id > price_alerts.id

// Shopping plans & routes
shopping_lists.user_id > profiles.id
shopping_lists.area_id > areas.id
shopping_list_items.shopping_list_id > shopping_lists.id
shopping_list_items.product_id > products.id
shopping_routes.user_id > profiles.id
route_stops.route_id > shopping_routes.id
route_stops.shop_id > shops.id
```
