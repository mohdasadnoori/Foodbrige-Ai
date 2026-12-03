import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const url = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const adminClient = createClient(url, serviceKey, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    if (req.method !== "POST") throw new Error("Method not allowed.");
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) throw new Error("Sign in is required.");
    const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
    const { data: userData, error: userError } = await callerClient.auth.getUser(token);
    if (userError || !userData.user) throw new Error("Invalid or expired session.");
    const { data: caller, error: callerError } = await adminClient.from("admin_users").select("role").eq("user_id", userData.user.id).maybeSingle();
    if (callerError || caller?.role !== "super_admin") throw new Error("Only the Admin account can manage Team Members.");

    const body = await req.json();
    if (body.action === "list") {
      const { data, error } = await adminClient.from("admin_users").select("user_id,full_name,role").eq("role", "admin").order("full_name");
      if (error) throw error;
      const ids = (data || []).map((x: any) => x.user_id);
      const emails: Record<string, string> = {};
      for (const id of ids) {
        const { data: authUser } = await adminClient.auth.admin.getUserById(id);
        if (authUser?.user?.email) emails[id] = authUser.user.email;
      }
      return Response.json({ members: (data || []).map((x: any) => ({ ...x, email: emails[x.user_id] || "" })) }, { headers: corsHeaders });
    }
    if (body.action === "create") {
      const full_name = String(body.full_name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (full_name.length < 2 || full_name.length > 100) throw new Error("Enter a valid full name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
      if (password.length < 8) throw new Error("Password must contain at least 8 characters.");
      const { data: created, error: createError } = await adminClient.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name, account_type: "foodbridge_team" } });
      if (createError) throw createError;
      const { error: insertError } = await adminClient.from("admin_users").insert({ user_id: created.user.id, full_name, role: "admin" });
      if (insertError) {
        await adminClient.auth.admin.deleteUser(created.user.id);
        throw insertError;
      }
      return Response.json({ success: true }, { headers: corsHeaders });
    }
    throw new Error("Unknown action.");
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unexpected server error." }, { status: 400, headers: corsHeaders });
  }
});
