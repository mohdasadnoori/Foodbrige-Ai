# FoodBridge
**Tagline:** Save Food. Share Hope.  
**Developed by:** Mohammad Asad Noori

## Project files
- Public website: `index.html`, `app.js`, `styles.css`
- Admin control center: `admin.html`, `admin.js`, `admin.css`
- Supabase setup/reference: `schema.sql`, `TEAM_MEMBERS_SETUP.sql`
- Secure Team account endpoint: `supabase/functions/manage-team/index.ts`

## Important security notes
- Keep only the Supabase URL and publishable/anon key in `config.js`.
- Never put the Supabase `service_role` key in website JavaScript or any public repository.
- Team account creation is handled by the `manage-team` Supabase Edge Function. It verifies the signed-in caller's `super_admin` role on the server before creating an Auth user.
- The Admin account is stored as role `super_admin` and is displayed as **Admin**. Team accounts use role `admin` and are displayed as **Team**.

## Team Members setup
1. In Supabase SQL Editor, run `TEAM_MEMBERS_SETUP.sql`.
2. Deploy the Edge Function folder `supabase/functions/manage-team` as a function named `manage-team`.
3. Ensure the Edge Function has its server-side `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` secrets configured. The service-role key must remain in Supabase Function secrets only.
4. Deploy the static website. Sign in with the existing Admin account; open **Team Members** and select **Add Member**.

Do not create Team users by placing service credentials in the browser. If the Edge Function is not deployed, Team Members creation will return an error until it is deployed.

## Deploy website
Upload the website files to the repository and deploy the repository root as a static site. No build command is needed for the static HTML/CSS/JS site.
