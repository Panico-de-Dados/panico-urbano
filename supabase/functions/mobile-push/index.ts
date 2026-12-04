import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { JWT } from "npm:google-auth-library@10";

Deno.serve(async (request) => {
  const secret = Deno.env.get("MOBILE_PUSH_JOB_SECRET");
  if (request.method !== "POST" || !secret || request.headers.get("x-job-secret") !== secret) {
    return new Response(null, { status: 401 });
  }
  try {
    const firebase = JSON.parse(Deno.env.get("FIREBASE_SERVICE_ACCOUNT") ?? "{}");
    const auth = new JWT({
      email: firebase.client_email,
      key: firebase.private_key,
      scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
    });
    const { token } = await auth.getAccessToken();
    if (!token) throw new Error("FCM token unavailable");
    const database = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data, error } = await database.rpc("claim_mobile_push");
    if (error) throw error;
    let delivered = 0;
    for (const job of data) {
      const response = await fetch(
        "https://fcm.googleapis.com/v1/projects/" + firebase.project_id + "/messages:send",
        {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          signal: AbortSignal.timeout(5000),
          body: JSON.stringify({ message: {
            token: job.token,
            notification: { title: "Ocorrência próxima atualizada", body: "Novo status: " + job.status },
            data: { reportId: job.report_id },
            android: { notification: { tag: String(job.id) } },
          } }),
        },
      ).catch(() => null);
      if (!response) continue;
      if (response.ok) {
        const { error: finishError } = await database.rpc("finish_mobile_push", { p_id: job.id });
        if (!finishError) delivered++;
      } else {
        const body = await response.json().catch(() => null);
        if (body?.error?.details?.some((detail: { errorCode?: string }) => detail.errorCode === "UNREGISTERED")) {
          await database.from("mobile_push_devices").delete().eq("id", job.device_id).eq("token", job.token);
        }
      }
    }
    return Response.json({ delivered, queued: data.length });
  } catch {
    return Response.json({ error: "Não foi possível processar a fila de push." }, { status: 500 });
  }
});
