import { createClient } from "@supabase/supabase-js";

const accounts = new Map([
  ["rafael.e.freitas@aluno.senai.br", "Rafael Evangelista Freitas"],
  ["matheus.n.souza10@aluno.senai.br", "Matheus Nunes de Souza"],
]);

const email = process.argv[2]?.trim().toLowerCase();
const name = accounts.get(email);
const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.SUPABASE_INITIAL_ADMIN_PASSWORD;

if (!name) {
  console.error("Informe o e-mail institucional de um dos administradores iniciais.");
  process.exit(1);
}

if (!url || !secret || !password) {
  console.error("Configure SUPABASE_URL, SUPABASE_SECRET_KEY e SUPABASE_INITIAL_ADMIN_PASSWORD no ambiente.");
  process.exit(1);
}

const supabase = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { error } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { name },
});

if (error) {
  console.error(error.code === "email_exists"
    ? "A conta já existe. Confira o cadastro no painel do Supabase."
    : "Não foi possível criar a conta. Código do Supabase: " + (error.code || error.status || "desconhecido"));
  process.exit(1);
}

console.log("Conta criada e confirmada pelo Supabase.");
