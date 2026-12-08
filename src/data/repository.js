import { createClient } from "@supabase/supabase-js";
import { seedReports, demoCitizen, demoAdmin } from "./seed";
import { createReportId, validateReport } from "../domain";
export const DEMO = import.meta.env.VITE_DEMO_MODE === "true";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = DEMO || Boolean(url && key);
const REMEMBER_AUTH = "pu-remember-auth";
const authStorage = {
  getItem(key) {
    return sessionStorage.getItem(key) ?? localStorage.getItem(key);
  },
  setItem(key, value) {
    const remember = sessionStorage.getItem(REMEMBER_AUTH) !== "false";
    const chosen = remember ? localStorage : sessionStorage;
    const other = remember ? sessionStorage : localStorage;
    chosen.setItem(key, value);
    other.removeItem(key);
  },
  removeItem(key) {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  },
};
export const supabase =
  !DEMO && url && key
    ? createClient(url, key, { auth: { storage: authStorage } })
    : null;
const DB = "pu-demo-v1",
  SESSION = "pu-session-v1";
const read = () =>
  JSON.parse(localStorage.getItem(DB) || "null") || seedReports();
const sanitize = (r, user) => {
  const { internal_note, rejection_reason, ...publicData } = r;
  return {
    ...publicData,
    ...(user?.role === "admin"
      ? { internal_note, rejection_reason }
      : r.owner_id === user?.id
        ? { rejection_reason }
        : {}),
  };
};
const write = (rows) => localStorage.setItem(DB, JSON.stringify(rows));
function check(error) {
  if (error) throw error;
}
function missingView(error) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}
async function photos(rows) {
  return Promise.all(
    rows.map(async (r) => {
      let photo = null;
      if (r.photo_path) {
        const { data, error } = await supabase.storage
          .from("report-photos")
          .createSignedUrl(r.photo_path, 300);
        if (!error) photo = data.signedUrl;
      }
      return { ...r, point: [r.latitude, r.longitude], photo };
    }),
  );
}
export const repository = {
  async session() {
    if (DEMO) return JSON.parse(authStorage.getItem(SESSION) || "null");
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    check(error);
    if (!data.session) return null;
    const { data: profile, error: pe } = await supabase
      .from("profiles")
      .select("id,name,role")
      .eq("id", data.session.user.id)
      .single();
    check(pe);
    return { ...profile, email: data.session.user.email };
  },
  async demoLogin(role) {
    if (!DEMO) throw Error("Demonstração desativada.");
    const u = role === "admin" ? demoAdmin : demoCitizen;
    sessionStorage.setItem(REMEMBER_AUTH, "true");
    authStorage.setItem(SESSION, JSON.stringify(u));
    return u;
  },
  async googleAuth({ back, remember }) {
    if (DEMO || !supabase)
      throw Error("O Google está disponível no ambiente conectado.");
    sessionStorage.setItem(REMEMBER_AUTH, String(remember));
    const callback = new URL("/conta", location.origin);
    callback.searchParams.set("modo", "google");
    callback.searchParams.set("retorno", back);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.href },
    });
    check(error);
  },
  async auth(
    mode,
    {
      email,
      password,
      name,
      phone,
      acceptedTerms,
      remember = true,
      back = "/minhas",
    },
  ) {
    if (mode === "signup" && !acceptedTerms) {
      throw Error("Aceite os termos para criar a conta.");
    }
    if (mode === "login" || mode === "signup") {
      sessionStorage.setItem(REMEMBER_AUTH, String(remember));
    }
    if (DEMO) {
      if (mode === "recover")
        return {
          message:
            "Demonstração: nenhum e-mail foi enviado. Use Entrar como cidadão.",
        };
      if (mode === "password")
        return { message: "Demonstração: nenhuma senha foi alterada." };
      if (mode === "signup") {
        const user = {
          id: "demo-" + email.toLowerCase(),
          email,
          name,
          ...(phone ? { phone } : {}),
          role: "citizen",
        };
        authStorage.setItem(SESSION, JSON.stringify(user));
        return { user };
      }
      authStorage.setItem(SESSION, JSON.stringify(demoCitizen));
      return { user: demoCitizen };
    }
    if (mode === "recover") {
      const callback = new URL("/conta", location.origin);
      callback.searchParams.set("modo", "senha");
      callback.searchParams.set("retorno", back);
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: callback.href,
      });
      check(error);
      return {
        message:
          "Se o endereço estiver cadastrado, você receberá um link de recuperação.",
      };
    }
    if (mode === "password") {
      const { error } = await supabase.auth.updateUser({ password });
      check(error);
      return { message: "Senha atualizada. Você já pode continuar." };
    }
    const { data, error } =
      mode === "signup"
        ? await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { name, ...(phone ? { phone } : {}), accepted_terms: true },
            },
          })
        : await supabase.auth.signInWithPassword({ email, password });
    check(error);
    if (!data.session) {
      throw Error(
        mode === "signup"
          ? "O cadastro não iniciou uma sessão. O Supabase ainda precisa liberar a entrada imediata."
          : "Não foi possível iniciar a sessão. Tente entrar novamente.",
      );
    }
    return { user: await this.session() };
  },
  async logout() {
    if (DEMO) authStorage.removeItem(SESSION);
    else {
      const { error } = await supabase.auth.signOut();
      check(error);
    }
  },
  async list(scope, user) {
    if (DEMO) {
      return read()
        .filter((r) =>
          scope === "admin"
            ? user?.role === "admin"
            : scope === "mine"
              ? r.owner_id === user?.id
              : r.moderation === "Publicada",
        )
        .map((r) => sanitize(r, user));
    }
    if (scope === "public") {
      const result = await supabase
        .from("map_reports")
        .select("*")
        .order("created_at", { ascending: false });
      if (!missingView(result.error)) {
        check(result.error);
        return photos(result.data);
      }
    }
    let q = supabase
      .from("reports")
      .select("*")
      .eq("submitted", true)
      .order("created_at", { ascending: false });
    if (scope === "public") q = q.eq("moderation", "Publicada");
    if (scope === "mine") q = q.eq("owner_id", user.id);
    const { data, error } = await q;
    check(error);
    return photos(data);
  },
  async detail(id, user) {
    if (DEMO) {
      const r = read().find((r) => r.id === id);
      if (
        !r ||
        (r.moderation !== "Publicada" &&
          r.owner_id !== user?.id &&
          user?.role !== "admin")
      )
        throw Error("Ocorrência não encontrada ou acesso não permitido.");
      return sanitize(r, user);
    }
    let result = await supabase
      .from("visible_reports")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (missingView(result.error)) {
      result = await supabase
        .from("reports")
        .select("*")
        .eq("id", id)
        .eq("submitted", true)
        .maybeSingle();
    }
    check(result.error);
    const data = result.data;
    if (!data)
      throw Error("Ocorrência não encontrada ou acesso não permitido.");
    const { data: history, error: he } = await supabase
      .from("report_history")
      .select("id,status,created_at,actor,note")
      .eq("report_id", id)
      .order("created_at");
    check(he);
    let privateData = {};
    if (user?.id === data.owner_id || user?.role === "admin") {
      const { data: p, error: pe } = await supabase
        .from("report_private")
        .select("rejection_reason")
        .eq("report_id", id)
        .maybeSingle();
      check(pe);
      privateData = p || {};
    }
    if (user?.role === "admin") {
      const { data: n, error: ne } = await supabase
        .from("internal_notes")
        .select("note")
        .eq("report_id", id)
        .maybeSingle();
      check(ne);
      privateData.internal_note = n?.note || "";
    }
    return { ...(await photos([data]))[0], ...privateData, history };
  },
  async submit(d, user) {
    if (!user) throw Error("Entre na sua conta para enviar.");
    if (Object.keys(validateReport(d)).length)
      throw Error("Revise os campos obrigatórios.");
    if (DEMO) {
      if (sessionStorage.getItem("pu-fail-once")) {
        sessionStorage.removeItem("pu-fail-once");
        throw Error(
          "Falha simulada no envio. Seu rascunho foi preservado. Tente novamente.",
        );
      }
      const rows = read(),
        old = rows.find((r) => r.id === d.id);
      if (old) return old;
      const now = new Date().toISOString();
      const r = {
        ...d,
        owner_id: user.id,
        moderation: "Pendente",
        status: "Registrado",
        created_at: now,
        protocol:
          "PU-" +
          new Date().getFullYear() +
          "-" +
          d.id.slice(0, 8).toUpperCase(),
        history: [
          {
            id: createReportId(),
            status: "Registrado",
            created_at: now,
            actor: "Cidadão",
            note: "Relato recebido. Aguardando triagem da equipe.",
          },
        ],
      };
      write([r, ...rows]);
      return r;
    }
    const payload = {
      p_id: d.id,
      p_category: d.category,
      p_title: d.title.trim(),
      p_description: d.description.trim(),
      p_neighborhood: d.neighborhood.trim(),
      p_latitude: d.point[0],
      p_longitude: d.point[1],
    };
    const { data: reserved, error: re } = await supabase.rpc(
      "reserve_report",
      payload,
    );
    check(re);
    if (reserved.submitted) return reserved;
    const photoPath = Object.hasOwn(reserved, "anonymous")
      ? "report/" + d.id + "/photo"
      : user.id + "/" + d.id + "/photo";
    let path = null;
    if (d.photo) {
      path = photoPath;
      const blob = await (await fetch(d.photo)).blob();
      const { error } = await supabase.storage
        .from("report-photos")
        .upload(path, blob, { contentType: blob.type, upsert: true });
      check(error);
    } else {
      const { error } = await supabase.storage
        .from("report-photos")
        .remove([photoPath]);
      check(error);
    }
    const { data, error } = await supabase.rpc("finalize_report", {
      p_id: d.id,
      p_photo_path: path,
    });
    check(error);
    return data;
  },
  async moderate(id, changes, user) {
    if (user?.role !== "admin")
      throw Error("Apenas a equipe pode atualizar relatos.");
    if (DEMO) {
      const rows = read(),
        index = rows.findIndex((r) => r.id === id);
      if (index < 0) throw Error("Relato não encontrado.");
      const r = rows[index];
      if (
        changes.moderation === "Recusada" &&
        !changes.rejection_reason?.trim()
      )
        throw Error("Informe o motivo da recusa.");
      const h = {
        id: createReportId(),
        status: changes.status,
        created_at: new Date().toISOString(),
        actor: "Equipe do projeto",
        note: changes.note || "Moderação: " + changes.moderation,
      };
      rows[index] = { ...r, ...changes, history: [...r.history, h] };
      write(rows);
      return rows[index];
    }
    const { error } = await supabase.rpc("moderate_report", {
      p_id: id,
      p_status: changes.status,
      p_moderation: changes.moderation,
      p_note: changes.note || null,
      p_rejection_reason: changes.rejection_reason || null,
      p_internal_note: changes.internal_note || null,
    });
    check(error);
  },
};
