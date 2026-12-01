# FoodBridge AI — Starter Website
**Tagline:** Save Food. Share Hope. Reduce Waste.  
**Developed by:** Mohammad Asad Noori

## Included
- Responsive public homepage; no public login/signup
- Public available-food board with search and filters
- Event / donor food listing form
- NGO registration form (pending verification concept)
- Demo donation request interaction
- Food-safety declaration reminder
- Developer credit in footer

## Important: DEMO mode
This first version stores submissions in the browser's LocalStorage. They are visible only in the same browser/device and are NOT shared online. Sample food listings are fictional exhibition examples. Do not use them to arrange real collection.

Next step: connect Supabase with database tables and Row Level Security so listings can be shared safely. Never place a Supabase service_role key in frontend code. Keep contact numbers private and reveal them only through a controlled consent/request process. Admin approval must be enforced by database permissions, not just a hidden UI control.

## Deploy
Upload all files to your GitHub repository and deploy as a static site on Render. Publish directory: `.` (root). No build command is needed.

## AI note
The starter uses basic form logic and demo listings; it does not yet contain a trained AI model. In the next stage we can implement transparent smart matching using food category, quantity, area/distance and pickup window, then consider an AI API integration.
