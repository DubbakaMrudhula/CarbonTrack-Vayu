# Vayu: Sustainability Analytics and Carbon Emission Monitoring Platform

Vayu (वायु): Vayu means air in Sanskrit.

Log daily activities and see your carbon footprint in kg CO2e.

## Platform Overview

This repository implements the core Vayu platform: PostgreSQL schema managed with Flyway (`V1` to `V7`), JPA entities, JWT authentication with role based access control (`USER` and `ADMIN`), user profile and sustainability preferences, activity logging CRUD with deterministic server side emission calculation, grouped activity modes across all four categories, and an administrator governance workspace with emission factor management and audit logging.

Goals, Insights, and Leaderboard pages are placeholder routes.

## Prerequisites

Install and verify the following tools:

1. **Java Development Kit (JDK) 21 or newer**: verify with `java -version`
2. **Apache Maven 3.9+** (or use the included Maven wrapper `mvnw` / `mvnw.cmd` in `backend/`): verify with `.\mvnw.cmd -v`
3. **Node.js LTS (v20+) and npm**: verify with `node -v` and `npm -v`
4. **Docker Desktop or Docker Engine with Docker Compose**: verify with `docker --version` and `docker compose version`
5. **Git 2.40+**: verify with `git --version`

## Setup and Environment Variables

Copy `.env.example` to `.env` inside `sustainability-platform`:

```powershell
Copy-Item .env.example .env
```

Environment variables for PostgreSQL and Spring Boot (`.env`):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `POSTGRES_DB` | `vayu` | PostgreSQL database name |
| `POSTGRES_USER` | `vayu_user` | PostgreSQL application role |
| `POSTGRES_PASSWORD` | `change_me_local_db_password` | PostgreSQL password (change outside local dev) |
| `POSTGRES_PORT` | `5432` | Exposed host port for PostgreSQL |
| `SERVER_PORT` | `8080` | Spring Boot HTTP server port |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Comma separated allowed frontend origins |
| `JWT_SECRET` | Local dev key in `.env.example` | HMAC SHA 256 signing key (minimum 32 characters) |
| `JWT_EXPIRATION_MS` | `3600000` | Token validity in milliseconds (1 hour) |
| `ADMIN_EMAIL` | Blank | Optional initial admin email for `AdminBootstrapRunner` |
| `ADMIN_PASSWORD` | Blank | Optional initial admin password (minimum 12 characters if set) |
| `ADMIN_NAME` | Blank | Optional initial admin display name |

Frontend environment configuration (`frontend/.env.development`):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://localhost:8080/api` | Base URL for Axios API requests |

## Creating or Promoting an Administrator Account

There are two supported ways to create an `ADMIN` account:

1. **Optional startup bootstrap**: Set all three environment variables `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters), and `ADMIN_NAME` before starting the backend. `AdminBootstrapRunner` creates the `ADMIN` account if no account with that email exists. If the email already exists as a `USER`, startup leaves it unchanged and logs a warning. Passwords are never logged.
2. **Direct database promotion (PostgreSQL / DBeaver)**: Register a standard account normally through the UI, then promote it in SQL:

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'your-admin@example.com';
```

Because `JwtAuthenticationFilter` loads the user record from PostgreSQL on every request and `AuthContext` refreshes `GET /api/users/me` on browser reload, role changes take effect immediately. Admins cannot use user activity features, and regular users cannot reach admin routes or APIs.

## Running the Platform

### 1. Start the Database (PostgreSQL)

From `sustainability-platform`:

```powershell
docker compose up -d
```

Verify container health and inspect Flyway migrations once the backend has started:

```powershell
docker exec -it vayu-postgres psql -U vayu_user -d vayu -c "\dt"
docker exec -it vayu-postgres psql -U vayu_user -d vayu -c "SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;"
```

### 2. Start the Backend (Spring Boot)

From `sustainability-platform/backend`:

```powershell
.\mvnw.cmd spring-boot:run
```

On macOS or Linux:

```bash
./mvnw spring-boot:run
```

The API listens on `http://localhost:8080`. Health check: `GET http://localhost:8080/actuator/health`.

### 3. Start the Frontend (React and Vite)

From `sustainability-platform/frontend`:

```powershell
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`. Both Vite dev (`npm run dev`) and production PWA preview (`npm run start:pwa`) proxy `/api` and `/actuator/health` to `http://localhost:8080`, so a single HTTPS `ngrok` tunnel works for both the web app and API.

### 4. Expose as an HTTPS PWA with ngrok

1. Authenticate `ngrok` once using your ngrok authtoken:

```powershell
ngrok config add-authtoken <YOUR_NGROK_AUTHTOKEN>
```

2. Build and serve the production PWA on port `5173` (`dist/sw.js` + `dist/manifest.webmanifest` + `/api` proxy):

```powershell
cd frontend
npm run start:pwa
```

3. In another terminal from `sustainability-platform`, start the `ngrok` HTTPS tunnel:

```powershell
.\scripts\start-ngrok-pwa.ps1
```

Or run `.\scripts\start-ngrok-pwa.ps1 -BuildAndServePwa` to build, serve the PWA on `:5173`, and launch `ngrok` together. Open the `https://*.ngrok-free.app` URL on desktop or mobile to install Vayu as a PWA and test offline logging. If using Google Sign-In over ngrok, add the active `https://*.ngrok-free.app` origin to Authorized JavaScript origins in Google Cloud Console.

## Running Tests

### Backend Tests (JUnit 5, Mockito, MockMvc, Testcontainers)

Docker must be running for Testcontainers integration tests (`DatabaseConstraintIntegrationTest`, `ActivityIntegrationTest`, `AdminIntegrationTest`, `FullWorkflowIntegrationTest`).

Run the entire backend suite from `backend`:

```powershell
.\mvnw.cmd test
```

Run unit and MockMvc tests only (excluding Testcontainers classes):

```powershell
.\mvnw.cmd test -Dtest="!*IntegrationTest"
```

### Frontend Tests (Vitest, React Testing Library, MSW)

From `frontend`:

```powershell
npm test -- --run
```

Production build verification from `frontend`:

```powershell
npm run build
```

## API Endpoint Reference

Emission = quantity x emission factor. The factor shown on a saved activity is the one used when it was saved.

| Method | Path | Role Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a `USER` account, accept terms, create default India preferences (`201 Created`) |
| `POST` | `/api/auth/login` | Public | Authenticate user or admin (`403` when disabled with administrator message) and issue JWT (`200 OK`) |
| `GET` | `/api/users/me` | `USER` or `ADMIN` | Fetch authenticated profile including `role` (`200 OK`) |
| `PUT` | `/api/users/me` | `USER` or `ADMIN` | Update display name (`200 OK`) |
| `PATCH` | `/api/users/me/password` | `USER` or `ADMIN` | Verify current password and update password hash (`204 No Content`) |
| `GET` | `/api/users/me/preferences` | `USER` only | Fetch sustainability preferences (`200 OK`) |
| `PUT` | `/api/users/me/preferences` | `USER` only | Update country, region, currency, diet, transport, household size, targets (`200 OK`) |
| `DELETE` | `/api/users/me` | `USER` only | Verify password and permanently delete account (`204 No Content`; blocked for `ADMIN`) |
| `GET` | `/api/emission-factors` | `USER` only | List active emission factors including factor values (`factorKgCo2e`) and published source details (`sourceName`, `sourceYear`, `sourceUrl`) ordered by `sortOrder` and `displayName` (`200 OK`) |
| `POST` | `/api/activities` | `USER` only | Log an activity and compute CO2e server side; returns activity with snapshot `factorUsed`, `factorUnitLabel`, `sourceName`, `sourceYear` (`201 Created`) |
| `GET` | `/api/activities` | `USER` only | Paginated list of user activities with factor snapshot and source fields (`category`, `from`, `to` filters; `200 OK`) |
| `GET` | `/api/activities/{id}` | `USER` only | Fetch single activity with factor snapshot and source fields (`200 OK`) |
| `PUT` | `/api/activities/{id}` | `USER` only | Replace activity inputs, recalculate emissions with current factor, and update snapshot (`200 OK`) |
| `PATCH` | `/api/activities/{id}` | `USER` only | Partially update activity, recalculate if inputs changed, and update snapshot (`200 OK`) |
| `DELETE` | `/api/activities/{id}` | `USER` only | Delete user activity (`204 No Content`) |
| `GET` | `/api/dashboard/summary` | `USER` only | Daily CO2e total, total count, category totals, and 5 recent logs with factor fields (`200 OK`) |
| `GET` | `/api/admin/overview` | `ADMIN` only | Platform user counts, aggregate activity totals, category breakdown, and factor counts (`200 OK`) |
| `GET` | `/api/admin/users` | `ADMIN` only | Paginated account directory with `activityCount` only (search and `enabled` filter; `200 OK`) |
| `PATCH` | `/api/admin/users/{id}/status` | `ADMIN` only | Enable or disable a `USER` account and record audit log (`409` on self or other `ADMIN`; `200 OK`) |
| `GET` | `/api/admin/emission-factors` | `ADMIN` only | List all factors with sources, verification, status, `modeGroup`, `sortOrder`, `inUse` (`200 OK`) |
| `GET` | `/api/admin/emission-factors/{id}` | `ADMIN` only | Fetch full details of a single emission factor (`200 OK`) |
| `POST` | `/api/admin/emission-factors` | `ADMIN` only | Create a new emission factor and record `FACTOR_CREATED` audit log (`201 Created`) |
| `PUT` | `/api/admin/emission-factors/{id}` | `ADMIN` only | Update emission factor (`409` if referenced identity fields modified; preserves existing log snapshots; `200 OK`) |
| `GET` | `/api/admin/audit-log` | `ADMIN` only | Paginated administrator audit trail ordered newest first (`200 OK`) |
| `GET` | `/api/planner/compare` | `USER` only | Compare active verified transport modes for a trip distance in km (`200 OK`) |
| `GET` | `/api/planner/whatif/suggestions` | `USER` only | Top 5 recent transport modes logged in the last 30 days with weekly averages (`200 OK`) |
| `POST` | `/api/planner/whatif` | `USER` only | Estimate CO2e savings from switching transport modes over multiple weeks (`200 OK`) |
| `GET` | `/api/routines` | `USER` only | List authenticated user's recurring routines with `dueToday`, `loggedToday`, and `nextDueDate` (`200 OK`) |
| `POST` | `/api/routines` | `USER` only | Create a recurring routine up to `app.routines.max-per-user` (`201 Created`) |
| `PUT` | `/api/routines/{id}` | `USER` only | Update a recurring routine owned by the authenticated user (`200 OK`) |
| `PATCH` | `/api/routines/{id}/active` | `USER` only | Pause or resume a recurring routine (`200 OK`) |
| `DELETE` | `/api/routines/{id}` | `USER` only | Delete a routine while keeping past activity logs (`204 No Content`) |
| `POST` | `/api/routines/{id}/log` | `USER` only | Log a routine once for today or a specified past date (`201 Created`, `409` on duplicate) |
| `GET` | `/api/insights/notes` | `USER` only | Rule based unusual activity notes comparing the last 7 days against the prior 4 weeks (`200 OK`) |
| `GET` | `/api/reports/monthly` | `USER` only | Download a monthly English PDF carbon summary for `month=YYYY-MM` (`200 OK`, `application/pdf`) |
| `GET` | `/actuator/health` | Public | Service health endpoint (`200 OK`) |

## How Data Flows from React to Spring Boot to PostgreSQL and Back

1. **User interaction in React**: On `ActivityLoggingPage`, the user selects one of four category tabs (`Transportation`, `Electricity and energy`, `Food`, `Shopping`). `ModeSelectorForm` groups active factors fetched from `GET /api/emission-factors` by `modeGroup`, hides groups with zero active types, filters `Shopping` strictly to the user's preferred currency (`INR` or `USD`), and renders a three step flow: pick group, pick activity type, and enter quantity with unit guidance.
2. **Client validation and API dispatch**: `ModeSelectorForm` validates required fields, positive numeric quantity within `maxQuantity`, and non future date, then dispatches `activityService.createActivity(payload)` via `axiosInstance`.
3. **Axios interceptors**: Request interceptor attaches `Authorization: Bearer <token>` from `localStorage`. Response interceptor redirects to `/login` on `401`, normalizes non login `403` errors to `"You do not have access to this page."`, and preserves `/auth/login` `403` messages for disabled accounts.
4. **Role and security enforcement**: `JwtAuthenticationFilter` parses the Bearer token, loads the live user from PostgreSQL (`CustomUserDetailsService`), blocks disabled accounts (`401`), and enforces `@PreAuthorize` plus `SecurityConfig` URL rules (`CustomAccessDeniedHandler` returns `403` JSON).
5. **Domain calculation and snapshot persistence**: `ActivityService` loads the active `EmissionFactor`, validates bounds in `EmissionCalculator`, computes `emissionKgCo2e` with `BigDecimal` (`scale = 4`, `RoundingMode.HALF_UP`), and stores a snapshot of `factorUsed` and `emissionKgCo2e` in `activity_logs`. Updating a factor via `/api/admin/emission-factors/{id}` never alters existing logs.

## Repository Folder Structure

### Root (`sustainability-platform`)

```
sustainability-platform/
  docker-compose.yml
  .env.example
  .gitignore
  README.md
  backend/
  frontend/
```

### Backend (`backend/src/main`)

```
src/main/
  java/com/sustainability/
    SustainabilityApplication.java
    config/
      AppProperties.java, CorsConfig.java, JpaAuditingConfig.java, SecurityConfig.java
    auth/
      controller/AuthController.java
      dto/AuthResponse.java, LoginRequest.java, RegisterRequest.java, UserSummaryDto.java
      security/AuthEntryPoint.java, CustomAccessDeniedHandler.java, CustomUserDetails.java, CustomUserDetailsService.java, JwtAuthenticationFilter.java, JwtService.java
      service/AuthService.java
    admin/
      controller/AdminAuditController.java, AdminEmissionFactorController.java, AdminOverviewController.java, AdminUserController.java
      dto/AdminAuditLogResponse.java, AdminCategoryOverviewDto.java, AdminEmissionFactorRequest.java, AdminEmissionFactorResponse.java, AdminOverviewResponse.java, AdminUserResponse.java, UpdateUserStatusRequest.java
      entity/AdminAuditLog.java
      repository/AdminAuditLogRepository.java
      service/AdminAuditService.java, AdminBootstrapRunner.java, AdminEmissionFactorService.java, AdminOverviewService.java, AdminUserService.java
    user/
      controller/UserController.java
      dto/ChangePasswordRequest.java, DeleteAccountRequest.java, UpdateUserRequest.java, UserPreferencesRequest.java, UserPreferencesResponse.java, UserProfileResponse.java
      entity/DietType.java, Role.java, RoleConverter.java, User.java, UserPreference.java
      mapper/UserMapper.java
      repository/UserPreferenceRepository.java, UserRepository.java
      service/UserService.java
    emission/
      controller/EmissionFactorController.java
      dto/EmissionFactorResponse.java
      entity/ActivityCategory.java, EmissionFactor.java
      repository/EmissionFactorRepository.java
      service/EmissionCalculator.java, EmissionFactorService.java
    activity/
      controller/ActivityController.java, DashboardController.java
      dto/ActivityRequest.java, ActivityResponse.java, CategoryTotalDto.java, DashboardSummaryResponse.java, PatchActivityRequest.java
      entity/ActivityLog.java
      mapper/ActivityMapper.java
      repository/ActivityLogRepository.java
      service/ActivityService.java, DashboardService.java
    goal/
      entity/Goal.java, GoalStatus.java
      repository/GoalRepository.java
    badge/
      entity/Badge.java, UserBadge.java
      repository/BadgeRepository.java, UserBadgeRepository.java
    exception/
      ApiError.java, BusinessConflictException.java, DuplicateEmailException.java, GlobalExceptionHandler.java, InvalidQuantityException.java, ResourceNotFoundException.java, UnitMismatchException.java, UnknownActivityTypeException.java
  resources/
    application.properties
    db/migration/
      V1__create_users_table.sql
      V2__create_activity_logs_table.sql
      V3__create_emission_factors_table.sql
      V4__create_goals_table.sql
      V5__create_badges_table.sql
      V6__create_admin_audit_log.sql
      V7__add_more_activity_types.sql
      V8__extend_shopping_and_food_types.sql
```

### Frontend (`frontend`)

```
frontend/
  index.html
  package.json
  vite.config.js
  .env.development
  src/
    main.jsx
    App.jsx
    api/
      activityService.js, adminService.js, authService.js, axiosInstance.js, dashboardService.js, emissionFactorService.js, userService.js
    components/
      activity/CategoryTabs.jsx, ElectricityForm.jsx, EmissionResultCard.jsx, FoodForm.jsx, ModeSelectorForm.jsx, ShoppingForm.jsx, TransportForm.jsx
      common/Alert.jsx, Button.jsx, DataTable.jsx, InputField.jsx, Modal.jsx, SelectField.jsx, Spinner.jsx, StatCard.jsx, StatusLabel.jsx, VayuIcons.jsx
      dashboard/CategorySummary.jsx, RecentActivities.jsx
      layout/AdminSidebar.jsx, Footer.jsx, Sidebar.jsx, Topbar.jsx
    context/AuthContext.jsx
    hooks/useActivities.js, useAuth.js
    layouts/AdminLayout.jsx, AuthLayout.jsx, LegalLayout.jsx, MainLayout.jsx
    pages/
      ActivityLoggingPage.jsx, DashboardPage.jsx, GoalsPage.jsx, InsightsPage.jsx, LandingPage.jsx, LeaderboardPage.jsx, LoginPage.jsx, MyActivitiesPage.jsx, PrivacyPage.jsx, ProfilePage.jsx, RegisterPage.jsx, SettingsPage.jsx, TermsPage.jsx
      admin/AdminAccountPage.jsx, AdminAuditLogPage.jsx, AdminEmissionFactorsPage.jsx, AdminOverviewPage.jsx, AdminUsersPage.jsx
    routes/AdminRoute.jsx, AppRouter.jsx, ProtectedRoute.jsx, UserRoute.jsx
    styles/components.css, global.css, landing.css, layout.css, variables.css
    tests/
      setup.js, mocks/handlers.js, mocks/server.js
      ActivityLoggingPage.test.jsx, AdminAccountAndShell.test.jsx, AdminAuditLogPage.test.jsx, AdminEmissionFactorsPage.test.jsx, AdminOverviewPage.test.jsx, AdminRoutesAndAuth.test.jsx, AdminUsersPage.test.jsx, DashboardPage.test.jsx, LandingPage.test.jsx, LoginPage.test.jsx, ModeSelectorForm.test.jsx, MyActivitiesPage.test.jsx, ProfileDietPreferences.test.jsx, ProtectedRoute.test.jsx, RegisterPage.test.jsx, axiosInstance.test.js, validators.test.js
    utils/constants.js, formatters.js, legal.js, validators.js
```

## Extended Shopping, Food, and Dietary Profiles

### 1. Extended Activity Types by Category and Mode Group

Flyway migration `V8__extend_shopping_and_food_types.sql` expands the platform factor catalogue with 102 additional factors (46 shopping and 56 food), bringing the total platform inventory to 171 factors across all categories:

* **Shopping Types (46 rows: 23 types with paired INR and USD rows)**:
  * **Clothing and accessories**: `SHOPPING_ACCESSORIES_BAGS`, `SHOPPING_JEWELLERY_WATCHES`, `SHOPPING_HOME_TEXTILES`
  * **Electronics**: `SHOPPING_MOBILE_PHONES`, `SHOPPING_COMPUTERS_LAPTOPS`, `SHOPPING_TV_AUDIO`, `SHOPPING_SMALL_APPLIANCES`
  * **Home and garden**: `SHOPPING_BUILDING_MATERIALS`, `SHOPPING_PAINT_HARDWARE`, `SHOPPING_GARDEN_PLANTS`
  * **Vehicles**: `SHOPPING_VEHICLE_PARTS`, `SHOPPING_VEHICLES`
  * **Health and baby**: `SHOPPING_MEDICINES`, `SHOPPING_BABY_PRODUCTS`
  * **Household consumables**: `SHOPPING_CLEANING_SUPPLIES`, `SHOPPING_PAPER_PRODUCTS`, `SHOPPING_PET_SUPPLIES`
  * **Services and leisure**: `SHOPPING_ENTERTAINMENT`, `SHOPPING_HOTEL_STAY`, `SHOPPING_MOBILE_INTERNET`, `SHOPPING_EDUCATION`, `SHOPPING_REPAIR_SERVICES`
  * **Second-hand**: `SHOPPING_SECOND_HAND` (seeded as TODO flagged needs an operator decision on methodology)
* **Food Types (56 rows across 12 groups)**:
  * **Indian breakfast and snacks (serving)**: `MEAL_IDLI_DOSA`, `MEAL_PARATHA`, `MEAL_UPMA_POHA`, `MEAL_SAMOSA_SNACK`
  * **Rice dishes (serving)**: `MEAL_BIRYANI_VEG`, `MEAL_BIRYANI_CHICKEN`, `MEAL_BIRYANI_MUTTON`
  * **More meal types (serving)**: `MEAL_JAIN`, `MEAL_PESCATARIAN`, `MEAL_PORK`, `MEAL_SEAFOOD_PRAWNS`, `MEAL_SANDWICH_BURGER_VEG`, `MEAL_NOODLES_PASTA`, `MEAL_PIZZA_SLICE`
  * **Restaurant and takeaway (serving)**: `MEAL_RESTAURANT_VEG`, `MEAL_RESTAURANT_NON_VEG`, `MEAL_FAST_FOOD`
  * **Meat, fish and eggs by weight (kg)**: `CHICKEN_KG` (9.870000), `MUTTON_KG` (39.720000), `BEEF_KG` (99.480000), `PORK_KG` (12.310000), `FISH_KG` (13.630000), `PRAWNS_KG` (26.870000) (Poore and Nemecek 2018 Table S1 lifecycle dataset, labelled not IPCC or EPA)
  * **Plant proteins (kg)**: `TOFU` (3.160000), `SOY_CHUNKS` (TODO)
  * **More dairy (kg unless stated)**: `GHEE` (TODO), `BUTTER` (TODO), `CHEESE` (23.880000), `YOGHURT_PACKAGED` (TODO), `BUTTERMILK` (litre, TODO), `ICE_CREAM` (TODO)
  * **Plant-based milks (litre)**: `SOY_MILK` (0.980000), `ALMOND_MILK` (TODO), `OAT_MILK` (TODO)
  * **More staples and produce (kg)**: `MILLETS` (TODO), `BREAD` (TODO), `POTATOES` (0.460000), `ONIONS` (0.500000), `TOMATOES` (2.090000), `LEAFY_GREENS` (TODO), `NUTS_DRY_FRUITS` (TODO), `SUGAR` (3.200000), `JAGGERY` (TODO), `EDIBLE_OIL` (litre, TODO)
  * **Drinks**: `TEA_BLACK` (cup, TODO), `COFFEE_BLACK` (cup, TODO), `SOFT_DRINK` (litre, TODO), `PACKAGED_JUICE` (litre, TODO), `BOTTLED_WATER` (litre, TODO), `BEER` (litre, 1.180000), `SPIRITS` (litre, TODO)
  * **Packaged food (kg)**: `PACKAGED_SNACKS` (TODO), `BISCUITS_BAKERY` (TODO), `CHOCOLATE_SWEETS` (TODO), `INSTANT_NOODLES` (TODO)
  * **Waste**: `FOOD_WASTE` (kg, seeded as TODO flagged needs an operator decision on methodology)

### 2. Dietary Preference Options

The platform supports 7 distinct dietary preferences configured on the user Profile page:
* `VEGETARIAN` (Vegetarian)
* `VEGAN` (Vegan)
* `EGGETARIAN` (Eggetarian)
* `JAIN` (Jain)
* `PESCATARIAN` (Pescatarian)
* `NON_VEGETARIAN` (Non-vegetarian)
* `NO_PREFERENCE` (No preference)

The diet type is a stored preference only and does not change any emission calculation. A safe data fix in `V8` automatically normalizes any historical or unrecognized values to `NO_PREFERENCE`.

### 3. How an Admin Activates a TODO Emission Factor

All unverified factors are seeded with `factor_kg_co2e = 0.000000`, `verified = false`, and `active = false`. To activate a factor once methodology or research numbers are decided:
1. Log into the platform with an `ADMIN` account and open **Emission Factors** (`/admin/emission-factors`).
2. Filter by unverified factors or search for the desired mode (for example `SHOPPING_MOBILE_PHONES`).
3. Click **Edit factor** on the row.
4. Input the published emission value with up to 6 decimal precision, enter the verified publication name (`source_name`), publication year (`source_year`), and a verified `http` or `https` URL (`source_url`).
5. Check both **Verified citation** and **Active**.
6. Click **Save factor**. The server validates the citations, records a `FACTOR_UPDATED` audit log entry, and makes the mode immediately available in the user log form.

### 4. Avoiding Double-Counting Guidance

To ensure platform footprint calculations remain accurate:
* **Goods and services**: Log spend on physical goods and services under Shopping.
* **Meals and restaurants**: Food bought at restaurants or takeaways belongs under Food (choose Meals for prepared dishes, or Ingredients for grocery items bought by weight or volume). Do not log food spend under Shopping.
* **Fuel and electricity**: Petrol, diesel, CNG, and electricity bills belong under Transportation and Electricity and energy. Do not log energy bills or fuel purchases under Shopping.

## Seven Extra Features (Planner, Routines, Languages, PDF Report, Notes, Installable App)

### 1. Travel Planner: Compare Modes and What-If Simulator
* **Compare Modes** (`/planner`, `GET /api/planner/compare?distance=<km>&unit=km`): Compares every active, verified `TRANSPORTATION` emission factor with unit `km` or `passenger-km` for a single trip (up to 20,000 km), sorted lowest emission first, with assumptions, published sources, accessible hidden screen reader table, and a one click **Log this trip** prefill link to `/log-activity`.
* **What-If Simulator** (`/planner`, `GET /api/planner/whatif/suggestions`, `POST /api/planner/whatif`): Preloads the user's top 5 transport modes from the past 30 days and estimates multi week savings (1 to 14 trips per week, 1 to 52 weeks) between compatible units without writing to the database. Negative savings are shown plainly when an alternative emits more.

### 2. Recurring Routines and Nightly Auto-Log Scheduler
* Users can create up to 20 routines (`/routines`, `/api/routines/**`) with weekday schedules (`MON` through `SUN`) and optional automatic end of day logging (`autoLog`).
* A compact **Due today** Quick Log bar appears on the Dashboard and Activity Logging pages for one click logging.
* `RoutineAutoLogScheduler` runs daily according to `app.routines.auto-log-cron` (`0 50 23 * * *`) in `app.timezone` (`Asia/Kolkata`). Each routine runs in its own `REQUIRES_NEW` transaction so one failure never stops other routines. Disabled users, inactive or unverified factors, and already logged dates are safely skipped. Only routine IDs are logged (no user emails or activity quantities).
* For local testing, set `app.routines.run-on-startup=true` to execute the scheduler once when the backend starts.

### 3. Languages (English, Hindi, Telugu)
* Native language selector (`en`, `hi`, `te`) powered by `i18next` and `react-i18next`, persisted in `localStorage` under `vayu.lang`, updating `<html lang>`.
* Migration `V13__localized_display_names.sql` adds optional `display_name_hi` and `display_name_te` columns to `emission_factors`. Admins can edit them in **Admin > Emission Factors**. Missing translations fall back cleanly to English.
* **Translation verification**: Run `npm run check:i18n` inside `frontend/` to confirm zero missing, unused, or duplicate keys across `en.json`, `hi.json`, and `te.json`.
* **How to add a new language**: Create `frontend/src/i18n/locales/<code>.json` matching every key in `en.json`, register the locale in `frontend/src/i18n/index.js`, add it to `LanguageSelect.jsx` and `frontend/scripts/check-i18n.mjs`, and add a matching `display_name_<code>` column in a new Flyway migration.
* **Files requiring native speaker review**:
  * `backend/src/main/resources/db/migration/V13__localized_display_names.sql`
  * `frontend/src/i18n/locales/hi.json`
  * `frontend/src/i18n/locales/te.json`

### 4. Monthly PDF Report
* Available from the Analytics/Insights page header (`GET /api/reports/monthly?month=YYYY-MM`).
* Generated server side in English using OpenPDF (`2.0.3`), returning `Content-Type: application/pdf` and `Content-Disposition: attachment; filename="vayu-report-YYYY-MM.pdf"` (exposed via `CorsConfig`).
* Allowed range is from the user's signup month up to the current month (maximum 24 months back). Reports include summary metrics, category totals, top 5 activities, goals ended in the month, and factor citations.

### 5. Unusual Activity Notes
* Deterministic rule based notes (`GET /api/insights/notes?date=YYYY-MM-DD`) comparing the last 7 days per category against the previous 4 seven day windows.
* Requires at least 28 days of history and 3 active prior weeks per category, with average at least `app.notes.min-average-kg` (`1.0`). Flags categories at or above `app.notes.high-ratio` (`1.5`) as Higher and at or below `app.notes.low-ratio` (`0.6`) as Lower, returning at most 3 notes.

### 6. Installable App (PWA) and Offline Activity Queue
* Built with `vite-plugin-pwa` (`generateSW`, `registerType: 'prompt'`) and flat SVG/PNG icons (`npm run generate:icons`).
* **Service Worker cache policy**: Only static app shell assets are cached. `/api/` routes use `NetworkOnly` and authenticated API responses are never stored in Cache Storage.
* **Offline Queue**: When offline or encountering a network error, regular user activity submissions are stored in IndexedDB (`vayu-offline-db`) tagged with `userId` and a UUID `clientRequestId` for server side idempotency (`V12__routines_and_sync_support.sql`). Queued entries appear under **Pending sync** on My Activities with a **Discard** button and sync automatically when connectivity returns (`source = OFFLINE_SYNC`). On sign out with pending entries, the app warns the user without deleting local entries. Deleting an account clears that user's local queue. Admin actions are never queued.
* **Installability note**: Browser install prompts (`beforeinstallprompt`) work on `http://localhost` during development and require HTTPS in production.

### 7. Additional Backend Configuration Keys (`application.properties`)

| Property | Default | Purpose |
| :--- | :--- | :--- |
| `app.timezone` | `Asia/Kolkata` | Time zone used by routine due dates, nightly auto-log, and community dates |
| `app.routines.max-per-user` | `20` | Maximum recurring routines per user |
| `app.routines.auto-log-cron` | `0 50 23 * * *` | Cron expression for nightly routine auto-logging |
| `app.routines.run-on-startup` | `false` | Development flag to run routine auto-log once on startup |
| `app.notes.min-average-kg` | `1.0` | Minimum 4 week average kg CO2e required to emit an unusual note |
| `app.notes.high-ratio` | `1.5` | Threshold multiplier for Higher activity notes |
| `app.notes.low-ratio` | `0.6` | Threshold multiplier for Lower activity notes |
| `app.community.username-cooldown-days` | `30` | Minimum days between user initiated community username changes |
| `app.community.min-cohort` | `10` | Minimum cohort size required before showing community statistics or challenge counts |
| `app.leaderboard.min-coverage` | `0.5` | Fraction of window days required to appear on a leaderboard window (4 of 7, 15 of 30) |
| `app.leaderboard.min-categories` | `2` | Minimum distinct categories logged in the window to qualify |
| `app.leaderboard.min-participants` | `10` | Minimum eligible opted in users required before rankings appear |
| `app.leaderboard.top-size` | `50` | Maximum entries returned in global leaderboard responses |
| `app.leaderboard.strength-ratio` | `0.8` | Maximum ratio versus participant category mean to award a strength tag |
| `app.org.consent-version` | `1` | Version recorded in `consent_version` when joining an organization |
| `app.org.min-sharing` | `3` | Minimum sharing members required before organization dashboards render data |

## Community, Leaderboard, and Organization Dashboard

### 1. Community Profile and Username Rules
* **Purpose**: Lets users choose an optional pseudonymous username and control visibility without ever exposing their real name, email address, or activity ledger.
* **Endpoints**: `GET /api/community/me`, `PUT /api/community/me`, `GET /api/community/username-available?username=`, `GET /api/community/profiles/{username}`. All require role `USER`.
* **Privacy and Moderation**: Opting into the leaderboard requires both a valid username (3 to 20 characters, starting with a letter, letters/digits/`_`/`-`, no `@`) and explicit consent acceptance. Opting out removes the user from every leaderboard response immediately and clears cached views.
* **Reserved Usernames**: Managed in `backend/src/main/resources/reserved-usernames.txt`. Operators can add additional blocked or reserved terms there (one word per line); matching ignores case, hyphens, and underscores.

### 2. Leaderboard Ranking and Strengths Rules
* **Endpoints**: `GET /api/leaderboard?window=LAST_7_DAYS|LAST_30_DAYS&date=YYYY-MM-DD`, `GET /api/leaderboard/me?window=...&date=`.
* **Eligibility**: Role `USER`, enabled account, `leaderboard_opt_in = true`, `hidden_by_admin = false`, distinct `daysLogged >= ceil(windowDays * app.leaderboard.min-coverage)`, entries in at least `app.leaderboard.min-categories` distinct categories, and `totalKg > 0`.
* **Ranking Rule**: `avgKgPerLoggedDay = totalKgCo2e / daysLogged` rounded to 4 decimal places (`HALF_UP`), ranked lowest first using competition ranking (`1, 2, 2, 4`) with ties ordered by lowercase username.
* **Strengths Rule**: Up to 2 lowest-ratio category codes where the participant logged at least 3 entries in that category, at least 5 eligible participants have entries in that category, and the participant's category kg per logged day divided by the category mean across those participants is at most `app.leaderboard.strength-ratio` (`0.8`).

### 3. Public Profile, Habits, and Tips
* **Habits (`HabitCalculator`)**: Evaluates the last 30 days per category having at least 5 entries. Identifies the most frequent `modeGroup` (`MOST` for 70%+, `MANY` for 40% to 69%, skipping below 40%) and returns up to 3 coarse habits with no raw counts, totals, dates, or activity types.
* **Matching Tips**: Returns up to 2 active tips per habit from `recommendation_tips` whose `alternative_activity_type` belongs to that habit's mode group when referenced emission factors are active and verified.

### 4. Community Statistics and Weekly Challenge
* **Endpoints**: `GET /api/community/stats?days=30&date=`, `GET /api/community/challenge?date=`, `POST /api/challenges/{templateId}/join`.
* **Cohort and Challenge Rules**: Community averages and top 5 mode group shares appear only when at least `app.community.min-cohort` (`10`) enabled users logged on at least 3 days. Weekly featured challenge rotates deterministically by ISO week (`(isoWeek - 1) mod templateCount`), and participant/completed counts appear only at `min-cohort` or more.

### 5. Organization Dashboard and CSV Export
* **User and Manager Endpoints**: `GET /api/organizations/mine`, `POST /api/organizations/join` (rate limited 5/min/user), `PATCH /api/organizations/mine/me`, `DELETE /api/organizations/mine/me`, `GET /api/organizations/mine/members`, `DELETE /api/organizations/mine/members/{memberId}`, `POST /api/organizations/mine/regenerate-member-code`, `GET /api/organizations/mine/dashboard?month=YYYY-MM`, `GET /api/organizations/mine/dashboard/export?month=YYYY-MM`.
* **Organization Visibility Rule**: Computed solely through aggregate SQL queries joining `organization_members` where `share_with_org = true` and `log_date >= joined_at` (never loading individual `activity_logs` entities, notes, timestamps, or goals). Dashboard metrics and CSV export require at least `app.org.min-sharing` (`3`) sharing members. CSV exports prefix cells starting with `=`, `+`, `-`, or `@` with an apostrophe to neutralize formula injection.

### 6. Administration Moderation and Organization Setup
* **Admin Endpoints**: `GET /api/admin/community/profiles`, `PATCH /api/admin/community/profiles/{userId}/hide`, `POST /api/admin/community/profiles/{userId}/reset-username`, `GET /api/admin/organizations`, `POST /api/admin/organizations`, `DELETE /api/admin/organizations/{id}`, `POST /api/admin/organizations/{id}/regenerate-manager-code`.
* **Creating an Organization as Admin**: Sign in as an administrator, open **Organizations**, choose **Create organization**, enter the organization name, and copy both one-time invite codes (`managerInviteCode` and `memberInviteCode`) displayed once on creation.

## Prompt 15 Features (Wrapped, Game, Challenges, Explore, Garden, Budget Jar, Baseline, Voice, Crews)

### 1. Vayu Wrapped
* **Purpose**: Summarizes recorded carbon activity, dominant mode group and activity type, streaks, goals, badges, and a rule-based pattern persona for a selected calendar month or year.
* **Endpoint**: `GET /api/wrapped?period=MONTH|YEAR&value=YYYY-MM|YYYY` (cached per user and range, evicted on `ActivityChangedEvent`).
* **Period Limits**: Registration period through current period, at most `app.wrapped.max-months-back` (`60`) months back, never future dates. Requires at least `app.wrapped.min-days` (`7`) logged days; otherwise returns `available = false` (`NOT_ENOUGH_ACTIVITY`).
* **Persona Priority Rules (`PersonaCalculator`)**: Evaluated in order (first match wins): `FREQUENT_FLYER` (`Air / transport >= 0.50` and `transport / total >= 0.20`), `ROAD_WARRIOR` (`(Car (own) + Cab or taxi) / transport >= 0.60`), `METRO_REGULAR` (`Bus + Rail and metro entries / transport entries >= 0.50` with at least `5` transport entries), `PLANT_FORWARD` (at least `10` meal entries and at least `70%` vegetarian/vegan types), `HOME_ENERGY_FOCUS` (`electricity / total >= 0.50`), `STEADY_LOGGER` (`daysLogged / daysInPeriod >= 0.80`), `BALANCED` fallback.
* **Share Card**: Generated client-side on an HTML `<canvas>` (`1080x1350` PNG) and shared via Web Share API when supported or downloaded directly; never uploaded to the backend.

### 2. Guess the Footprint
* **Purpose**: Public 5-round quiz at `/game` (and landing preview when at least 4 eligible factors exist) comparing two active, verified non-shopping emission factors.
* **Endpoint**: `GET /api/public/emission-factors` (public, active and verified factors only, no admin flags, cached 10 minutes).
* **Comparison Rule**: Fixed standard quantities per unit (`km: 10`, `passenger-km: 10`, `kWh: 5`, `serving: 1`, `kg: 1`, `litre: 1`, `cup: 1`, `piece: 1`, `SCM: 1`). Pairs require distinct `activityType` and ratio of emissions `>= 1.25`. Browser best score is saved locally in `localStorage`.

### 3. Weekly Challenges
* **Purpose**: Opt-in Monday-to-Sunday personal weekly challenges evaluated automatically on `ActivityChangedEvent`, lazy read, and a scheduled `00:20` job (`app.challenges.finalize-cron`, `app.timezone`).
* **Endpoints**: `GET /api/challenges/available`, `GET /api/challenges/current`, `GET /api/challenges/history`, `POST /api/challenges/{templateId}/join`, `DELETE /api/challenges/{id}` (allowed while `ACTIVE` and within 24 hours of joining or at 0 progress). Max `app.challenges.max-per-week` (`3`) active challenges per week.
* **Rules (`ChallengeEvaluator`)**:
  * `DAY_WITHOUT_GROUPS`: Counts logged days containing at least 1 entry and none in excluded mode groups (`Car (own)`, `Cab or taxi`). Unlogged days do not count.
  * `DAYS_WITH_GROUPS` / `DAYS_WITH_TYPES`: Distinct logged days with matching mode group (`Bus`, `Rail and metro`) or activity types.
  * `LOG_DAYS`: Distinct logged days (filtered by category when template specifies one).
  * `WEEK_TOTAL_BELOW_OWN_AVERAGE`: Evaluated only when the week ends against `pct%` of the 4-week category average (requires at least `3` of `4` prior weeks with entries and `>= 1 kg` average).
* **Rewards**: Completing a challenge inserts an idempotent `CHALLENGE_COMPLETED` notification and evaluates badges `CHALLENGE_FIRST` (1 completed) and `CHALLENGE_FIVE` (5 completed).
* **Dev Finalization Note**: Past ended weeks finalize lazily whenever `/api/challenges/current`, `/available`, or `/history` is called, or via `ChallengeFinalizationScheduler` at `00:20` (`APP_CHALLENGES_FINALIZE_CRON`).

### 4. Year Heatmap and 5. Day Replay
* **Endpoints**: `GET /api/analytics/heatmap?year=YYYY` (cached per user and year, evicted on activity change) and `GET /api/analytics/day?date=YYYY-MM-DD`.
* **Rules**: Heatmap renders a Monday-first 53x7 SVG grid with quartile thresholds from non-zero daily totals plus a visually hidden summary table. Activity create/update endpoints and forms accept an optional 24-hour `timeOfDay` (`HH:MM`). Day Replay draws timed entries as radial spokes proportional to `emissionKgCo2e` and sweeps a 24-hour replay hand (~10s with Pause control, instant under `prefers-reduced-motion`).

### 6. Living Garden and 7. Carbon Budget Jar
* **Endpoints**: `GET /api/garden?date=YYYY-MM-DD` and `GET /api/budget/today?date=YYYY-MM-DD`.
* **Garden Rules (`GardenCalculator`)**: Evaluates 14 daily cells ending on `date` using either the user's active goal `targetDailyKg` (`GOAL`) or the per-logged-day mean across the previous 28 days (`OWN_AVERAGE`, requiring at least 7 logged days). Cells classify as `SEED` (no entries), `THRIVING` (`<= reference`), `STEADY` (`<= 1.1 * reference`), or `DRY` (`> 1.1 * reference`), with Pause and reduced-motion support.
* **Budget Jar**: Shares goal lookup with `GoalService` and animates fill height over 600 ms (instant under `prefers-reduced-motion`).

### 8. Baseline Quiz
* **Endpoints**: `GET /api/baseline` (204 when absent), `POST /api/baseline`, `DELETE /api/baseline`, `PATCH /api/baseline/dismiss`.
* **Formulas (Server-Side, Active and Verified Factors Only)**:
  * Commute daily kg: `distance * 2 * daysPerWeek / 7 * factor`
  * Food daily kg: `mealsPerDay * mealFactor`
  * Electricity daily kg: `kwh30Days / 30 * ELECTRICITY_GRID_factor`
  * Flights daily kg: `flightsPerYear * avgDistanceKm / 365 * flightHaulFactor` (`FLIGHT_SHORT_HAUL` or `FLIGHT_LONG_HAUL`)
* **Goal Fallback**: When creating a goal with fewer than 7 logged days in the last 30 days and an existing baseline, `GoalService` sets `baseline_daily_kg` to the quiz estimate and records `baseline_source = QUIZ`.

### 9. Voice Logging
* **Privacy & Browser Support**: Uses browser `SpeechRecognition` / `webkitSpeechRecognition` client-side only after explicit `localStorage` consent (`vayu.voice`). Audio is never recorded, stored, or sent to the Vayu server; Vayu receives only recognised text (`en-IN`, `hi-IN`, `te-IN`), requires an active internet connection, prefills without auto-submitting, and depends on browser support.

### 10. Friend Crews
* **Endpoints**: `GET /api/crews`, `POST /api/crews` (max 3 crews/user), `POST /api/crews/join` (rate limited 5/min/user, returning `"Invite code not found."` on failure), `GET /api/crews/{id}`, `PATCH /api/crews/{id}/me`, `DELETE /api/crews/{id}/me`, `DELETE /api/crews/{id}/members/{memberId}`, `POST /api/crews/{id}/regenerate-code`, `DELETE /api/crews/{id}`, `GET /api/crews/{id}/week?weekStart=`, `PUT /api/crews/{id}/challenge`.
* **Privacy Design (`CrewAggregateService`)**: Crews use per-crew nicknames only (max 20 members, 8-char `SecureRandom` invite codes never placed in URLs or logs, non-members receive `404`). No endpoint ever returns individual member emissions, entries, goals, or streaks. Weekly aggregates and challenge completion ratios are never cached and require at least `3` members with `share_totals = true` (`NEEDS_MORE_MEMBERS` otherwise). Owner departure or account deletion transfers ownership to the longest-standing member or deletes an empty crew.

### Configuration Keys (Prompt 15)

| Key | Default | Meaning |
| --- | --- | --- |
| `app.wrapped.min-days` | `7` | Minimum logged days in period required for Wrapped |
| `app.wrapped.frequent-flyer-air-ratio` | `0.50` | Minimum Air share of transport kg for `FREQUENT_FLYER` |
| `app.wrapped.frequent-flyer-transport-ratio` | `0.20` | Minimum transport share of total kg for `FREQUENT_FLYER` |
| `app.wrapped.road-warrior-ratio` | `0.60` | Minimum car+cab share of transport kg for `ROAD_WARRIOR` |
| `app.wrapped.metro-regular-ratio` | `0.50` | Minimum bus+rail entries share for `METRO_REGULAR` |
| `app.wrapped.metro-regular-min-entries` | `5` | Minimum transport entries for `METRO_REGULAR` |
| `app.wrapped.plant-forward-min-meals` | `10` | Minimum meal entries for `PLANT_FORWARD` |
| `app.wrapped.plant-forward-veg-ratio` | `0.70` | Minimum vegetarian/vegan meal share for `PLANT_FORWARD` |
| `app.wrapped.home-energy-ratio` | `0.50` | Minimum electricity share of total kg for `HOME_ENERGY_FOCUS` |
| `app.wrapped.steady-logger-coverage` | `0.80` | Minimum fraction of period days logged for `STEADY_LOGGER` |
| `app.wrapped.max-months-back` | `60` | Maximum months in the past accessible in Wrapped |
| `app.garden.days` | `14` | Number of daily pots shown in Living Garden |
| `app.garden.reference-window-days` | `28` | Trailing lookback window for own-average garden reference |
| `app.garden.reference-min-days` | `7` | Minimum logged days required for own-average reference |
| `app.garden.steady-max-ratio` | `1.10` | Upper multiple of reference for `STEADY` garden state |
| `app.challenges.max-per-week` | `3` | Maximum active weekly challenges per user |
| `app.challenges.finalize-cron` | `0 20 0 * * *` | Cron schedule for finalizing ended weekly challenges |
| `app.challenges.avg-lookback-weeks` | `4` | Prior weeks used in below-average challenge baseline |
| `app.challenges.avg-min-weeks-with-data` | `3` | Minimum prior weeks with entries for below-average challenges |
| `app.challenges.avg-min-kg` | `1.0` | Minimum average weekly kg required for below-average challenges |
| `app.geo.enabled` | `true` | Enable Trip Map place search and routing endpoints |
| `app.geo.search-url` | `https://nominatim.openstreetmap.org/search` | Nominatim-compatible geocoding endpoint URL |
| `app.geo.route-url-template` | `https://router.project-osrm.org/route/v1/{profile}/{lon1},{lat1};{lon2},{lat2}?overview=full&geometries=geojson` | OSRM-compatible routing URL template |
| `app.geo.attribution` | `OpenStreetMap contributors` | Required map and geographic data attribution string |
| `app.geo.user-agent` | `VayuCarbonTracker/1.0 (+https://vayu.local)` | Descriptive User-Agent header sent to external geo providers |
| `app.geo.max-search-results` | `5` | Maximum number of geocoding results returned per search |
| `app.geo.max-route-km` | `3000.0` | Maximum allowed trip route length in kilometres |
| `app.geo.timeout-ms` | `5000` | Outbound connect and read timeout for geo provider calls |
| `app.geo.max-response-bytes` | `2097152` | Maximum permitted response payload size from geo providers |
| `app.geo.outbound-min-interval-ms` | `1000` | Global outbound pacing interval in milliseconds for geocoding misses |

### Prompt 17 Visualization and Routing Tools

* **Footprint Flow Diagram (`/explore#flow`)**: Four-column hierarchical Sankey diagram (`Total -> Category -> Group -> Activity Type`) bounded to 366 days, merging activity types under 2 percent of total emissions into per-group `Other` nodes and keeping at most 8 `TYPE` nodes overall. Cached per user and date range and evicted automatically when activities change. Includes keyboard navigation and a tabular fallback (default under `700px`).
* **3D Trophy Room (`/trophies`)**: Lazy-loaded Three.js WebGL stage displaying up to 12 milestone badges across 3 procedural shelves, with PBR lighting on higher quality tiers, matte Lambert shading on low tier, `Reduce effects` toggle (`vayu.fx`), pause controls, visibility/off-screen pausing, one-time 60-point celebration burst (`vayu.trophies.seen.<userId>`), WebGL context loss recovery, and automatic 2D `BadgeMark` fallback when WebGL or effects are unavailable.
* **Trip Map (`/planner#trip-map`)**: Explicit place search (no autocomplete-on-type), car/bike/foot routing, great-circle straight-line estimation for air travel, manual distance entry for rail and water modes, round-trip toggling, and prefill links into Log Activity, Compare Modes, What-If Simulator, and Routines. Places, coordinates, and routes are never stored on the server or in browser storage. Interactive Leaflet map tiles load only after explicit user consent (`vayu.maptiles`) and are excluded from service worker caching (`NetworkOnly`). Public community instances of Nominatim (`nominatim.openstreetmap.org`) and OSRM (`router.project-osrm.org`) are configured as light dev/demo defaults subject to 1 req/s usage policies; configure self-hosted instances or clear URLs (`APP_GEO_ENABLED=false`) for production workloads.

## Architecture Notes and Known Limitations

* **Emission factors governance**: `V3`, `V7`, and `V8` seed 171 rows across four categories. Factors with verified citations (`verified = true`, `active = true`) are available to regular users immediately (including 14 published lifecycle food items from Poore and Nemecek 2018 Table S1). All remaining rows (including spend categories and composite meals lacking standard portion assumptions) are seeded as inactive TODO entries until administrators enter verified publication values.
* **Privacy boundary for administrators**: Administrators view account metadata, platform totals, moderation status of community profiles, and organization names/member counts only. Administrators cannot view individual activity logs, personal preferences, organization dashboards, or organization member lists.
* **Self-reported leaderboard data**: Rankings compare average emissions per logged day using self-reported activity entries and cannot be independently verified.
* **Household and habit approximations**: Rankings and averages are not normalized by household size or regional climate. Habit badges use simple 30-day category frequency thresholds (`MOST` / `MANY`).
* **Threshold gating**: Leaderboards and community stats remain hidden until `app.leaderboard.min-participants` / `app.community.min-cohort` (`10`) qualify, and organization dashboards require `app.org.min-sharing` (`3`) sharing members.
* **Translations**: New Hindi (`hi.json`) and Telugu (`te.json`) translations for Prompt 15 and Prompt 16 keys should be reviewed by native speakers before public release.
* **Prompt 15 Feature Limitations**: Personas use simple threshold rules and challenges count logged days only (unlogged days do not count toward car-free rules); voice logging requires browser SpeechRecognition support and network connectivity and is not available offline; crews hide aggregates below 3 sharing members; game comparison quantities are fixed conventions; the Wrapped canvas share card renders only what is displayed locally.
* **Authentication storage**: JWT tokens are stored in browser `localStorage` with a 1 hour expiry.
* **PDF language and legal pages**: Monthly PDF reports, Privacy Policy, and Terms of Service are provided in English only.
* **Offline sync limitations**: Only new activity creation is queued offline. Editing or deleting existing activities, managing routines, community actions, organization actions, and downloading reports require network connectivity.

## Legal Notice

All placeholder values in `frontend/src/utils/legal.js` must be completed and reviewed by a qualified lawyer against Indian data protection law, including the Digital Personal Data Protection Act, 2023, prior to public deployment. This software does not claim legal compliance out of the box.
