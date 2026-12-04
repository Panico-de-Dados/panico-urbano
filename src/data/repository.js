import { isNative, nativeSettings } from "../mobile/storage";
import { Browser } from "@capacitor/browser";
import { createClient } from "@supabase/supabase-js";
import { seedReports, demoCitizen } from "./seed";
import { canAdmin, canReview, validateReport } from "../domain";
export const DEMO = !isNative && import.meta.env.VITE_DEMO_MODE === "true";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = DEMO || Boolean(url && key);
const nativeAuthCallback = "br.senai.panicourbano://auth/conta";
const REMEMBER_AUTH = "pu-remember-auth";
const browserAuthStorage = {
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
const nativeAuthStorage = {
  getItem(key) {
    return sessionStorage.getItem(key) ?? nativeSettings.getItem(key);
  },
  async setItem(key, value) {
    if (key.endsWith("-code-verifier") || sessionStorage.getItem(REMEMBER_AUTH) !== "false") {
      sessionStorage.removeItem(key);
      await nativeSettings.setItem(key, value);
    } else {
      await nativeSettings.removeItem(key);
      sessionStorage.setItem(key, value);
    }
  },
  removeItem(key) {
    sessionStorage.removeItem(key);
    return nativeSettings.removeItem(key);
  },
};
export const supabase =
  !DEMO && url && key
    ? createClient(url, key, { auth: { storage: isNative ? nativeAuthStorage : browserAuthStorage, flowType: isNative ? "pkce" : "implicit" } })
    : null;
const DB = "pu-demo-v1",
  SESSION = "pu-session-v2";
const read = () =>
  JSON.parse(localStorage.getItem(DB) || "null") || seedReports();
const sanitize = (r, user) => {
  const { internal_note, rejection_reason, owner_id, author_name, ...publicData } = r;
  const admin = canAdmin(user);
  const owner = Boolean(user && owner_id === user.id);
  return {
    ...publicData,
    owner_id: admin || owner ? owner_id : null,
    author_name: admin || (user && r.anonymous === false && r.moderation === "Publicada")
      ? author_name || (owner_id === demoCitizen.id ? demoCitizen.name : null)
      : null,
    ...(admin ? { internal_note, rejection_reason } : owner ? { rejection_reason } : {}),
  };
};
const write = (rows) => localStorage.setItem(DB, JSON.stringify(rows));
const DEMO_ACCOUNTS = "pu-demo-accounts";

async function demoPassword(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const hash = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations: 600000, hash: "SHA-256" },
    key,
    256,
  );
  return Array.from(new Uint8Array(hash)).join(",");
}

async function demoAuth(mode, { email, password, name, phone }) {
  const normalized = email.toLowerCase();
  const readAccounts = () => JSON.parse(localStorage.getItem(DEMO_ACCOUNTS) || "[]");
  const existing = readAccounts().find((entry) => entry.user.email === normalized);
  if (mode === "login") {
    if (!existing || (await demoPassword(password, existing.salt)) !== existing.hash) {
      throw Error("E-mail ou senha inválidos. Cadastre-se para usar a demonstração.");
    }
    return existing.user;
  }
  if (mode !== "signup") throw Error("Use uma conta de demonstração.");
  if (existing) throw Error("Este e-mail já tem uma conta de demonstração.");
  const salt = crypto.randomUUID();
  const hash = await demoPassword(password, salt);
  const accounts = readAccounts();
  if (accounts.some((entry) => entry.user.email === normalized)) {
    throw Error("Este e-mail já tem uma conta de demonstração.");
  }
  const user = { id: "demo-" + normalized, email: normalized, name, ...(phone ? { phone } : {}), role: "citizen" };
  localStorage.setItem(DEMO_ACCOUNTS, JSON.stringify([...accounts, { user, salt, hash }]));
  return user;
}
function check(error) {
  if (error) throw error;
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
    if (DEMO) return JSON.parse(browserAuthStorage.getItem(SESSION) || "null");
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    check(error);
    if (!data.session) return null;
    const [{ data: profile, error: pe }, { data: owner, error: oe }] = await Promise.all([
      supabase.from("profiles").select("id,name,role").eq("id", data.session.user.id).single(),
      supabase.rpc("is_team_owner"),
    ]);
    check(pe);
    check(oe);
    return { ...profile, role: owner ? "owner" : profile.role, email: data.session.user.email };
  },
  async googleAuth({ back, remember }) {
    if (DEMO || !supabase)
      throw Error("O Google está disponível no ambiente conectado.");
    sessionStorage.setItem(REMEMBER_AUTH, String(remember));
    const native = isNative;
    const callback = new URL(native ? nativeAuthCallback : "/conta", location.origin);
    callback.searchParams.set("modo", "google");
    callback.searchParams.set("retorno", back);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.href, skipBrowserRedirect: native },
    });
    check(error);
    if (native && data.url) await Browser.open({ url: data.url });
  },
  async auth(
    mode,
    { email, password, name, phone, acceptedTerms, remember = true },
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
            "Demonstração: nenhum e-mail foi enviado.",
        };
      const user = await demoAuth(mode, { email, password, name, phone });
      browserAuthStorage.setItem(SESSION, JSON.stringify(user));
      return { user };
    }
    if (mode === "recover") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: isNative
          ? nativeAuthCallback + "?modo=senha" : location.origin + "/conta?modo=senha",
      });
      check(error);
      return {
        message:
          "Se o endereço estiver cadastrado, você receber? um link de recuperação.",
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
              emailRedirectTo: isNative
                ? nativeAuthCallback + "?retorno=%2Fregistrar" : location.origin + "/registrar",
            },
          })
        : await supabase.auth.signInWithPassword({ email, password });
    check(error);
    if (!data.session)
      return {
        message:
          "Confira seu e-mail para confirmar o cadastro. Seu rascunho está salvo.",
      };
    return { user: await this.session() };
  },
  async logout() {
    if (DEMO) browserAuthStorage.removeItem(SESSION);
    else {
      const { error } = await supabase.auth.signOut();
      check(error);
    }
  },
  async list(scope, user) {
    if ((scope === "admin" && !canAdmin(user)) || (scope === "review" && !canReview(user)) || (scope === "mine" && !user)) return [];
    if (DEMO) {
      return read()
        .filter((r) =>
          scope === "admin" || scope === "review"
            ? true
            : scope === "mine"
              ? r.owner_id === user?.id
              : r.moderation === "Publicada",
        )
        .map((r) => sanitize(r, user));
    }
    let q = supabase
      .from(user ? "visible_reports" : "map_reports")
      .select("*")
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
          !canReview(user))
      )
        throw Error("Ocorrência não encontrada ou acesso não permitido.");
      return sanitize(r, user);
    }
    const { data, error } = await supabase
      .from("visible_reports")
      .select("*")
      .eq("id", id)
      .single();
    check(error);
    const { data: history, error: he } = await supabase
      .from("report_history")
      .select("id,status,created_at,actor,note")
      .eq("report_id", id)
      .order("created_at");
    check(he);
    let privateData = {};
    if (user?.id === data.owner_id || canAdmin(user)) {
      const { data: p, error: pe } = await supabase
        .from("report_private")
        .select("rejection_reason")
        .eq("report_id", id)
        .maybeSingle();
      check(pe);
      privateData = p || {};
    }
    if (canAdmin(user)) {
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
        author_name: user.name,
        anonymous: Boolean(d.anonymous),
        verified: false,
        moderation: d.photo ? "Publicada" : "Pendente",
        status: "Registrado",
        created_at: now,
        protocol:
          "PU-" +
          new Date().getFullYear() +
          "-" +
          d.id.slice(0, 8).toUpperCase(),
        history: [
          {
            id: crypto.randomUUID(),
            status: "Registrado",
            created_at: now,
            actor: "Cidadão",
            note: d.photo
              ? "Relato publicado com foto. Verificação pendente."
              : "Relato recebido. Aguardando triagem da equipe.",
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
      p_anonymous: Boolean(d.anonymous),
    };
    const { data: reserved, error: re } = await supabase.rpc(
      "reserve_report",
      payload,
    );
    check(re);
    if (reserved.submitted) return reserved;
    const photoPath = "report/" + d.id + "/photo";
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
        .remove([photoPath, user.id + "/" + d.id + "/photo"]);
      check(error);
    }
    const { data, error } = await supabase.rpc("finalize_report", {
      p_id: d.id,
      p_photo_path: path,
    });
    check(error);
    return data;
  },
  async teamMembers() {
    const { data, error } = await supabase.rpc("team_members");
    check(error);
    return data;
  },
  async setTeamRole(email, role) {
    const { error } = await supabase.rpc("set_team_role", { p_email: email, p_role: role });
    check(error);
  },
  async review(id, exists, user) {
    if (!canReview(user)) throw Error("Apenas a equipe pode revisar ocorrências.");
    if (DEMO) {
      const rows = read();
      const report = rows.find((row) => row.id === id);
      if (!report) throw Error("Ocorrência não encontrada.");
      if (report.field_confirmation === exists) return;
      report.field_confirmation = exists;
      report.history.push({
        id: crypto.randomUUID(),
        status: report.status,
        actor: "Equipe do projeto",
        created_at: new Date().toISOString(),
        note: exists
          ? "A equipe confirmou que a ocorrência existe."
          : "A equipe constatou que a ocorrência não existe.",
      });
      write(rows);
      return;
    }
    const { error } = await supabase.rpc("review_report", { p_id: id, p_exists: exists });
    check(error);
  },
  async moderate(id, changes, user) {
    if (!canAdmin(user))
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
      const verified = changes.verified ?? Boolean(r.verified);
      const verificationNote = verified === Boolean(r.verified) ? null : (
        verified ? "Ocorrência verificada pela equipe." : "Verificação removida pela equipe."
      );
      const h = {
        id: crypto.randomUUID(),
        status: changes.status,
        created_at: new Date().toISOString(),
        actor: "Equipe do projeto",
        note: changes.note?.trim() || verificationNote || "Moderação: " + changes.moderation,
      };
      rows[index] = { ...r, ...changes, verified, history: [...r.history, h] };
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
      p_verified: changes.verified ?? null,
    });
    check(error);
  },
};
