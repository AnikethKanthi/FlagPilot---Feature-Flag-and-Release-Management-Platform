const host = process.env.HOST?.trim() || "127.0.0.1";
const portSetting = process.env.PORT ?? "3000";
const port = Number(portSetting);

if (!/^\d+$/.test(portSetting) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

export const environment = { host, port };
