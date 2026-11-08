// Deliberately reads process.env only: never load the checkout's .env file.
const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

try {
  if (required("AUTH_SECRET").length < 32) throw new Error("Invalid auth key");
  if (process.env.PIN_LOOKUP_SECRET && process.env.PIN_LOOKUP_SECRET.length < 32) {
    throw new Error("Invalid PIN lookup key");
  }
  const slug = process.env.PHARMACY_SLUG || "apotheke";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("Invalid pharmacy slug");
  const url = new URL("postgresql://db:5432/apotheke");
  url.hostname = required("DB_HOST");
  url.port = process.env.DB_PORT || "5432";
  // URL setters preserve existing %-escapes. Encode first so a literal '%40'
  // in a password remains '%40' after PostgreSQL decodes the connection URI.
  url.username = encodeURIComponent(required("DB_USER"));
  url.password = encodeURIComponent(required("DB_PASSWORD"));
  url.pathname = `/${encodeURIComponent(required("DB_NAME"))}`;
  url.searchParams.set("schema", "public");
  process.stdout.write(url.toString());
} catch {
  // Never include a URL or password in container logs.
  console.error("Installation environment is missing or invalid: check database settings, secret lengths and pharmacy slug.");
  process.exitCode = 1;
}
