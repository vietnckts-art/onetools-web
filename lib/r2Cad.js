import { AwsClient } from "aws4fetch";

// Bộ cài CAD nằm cùng bucket R2 với bản Revit, trong thư mục cad/, tên file khác nên không đè nhau.
export const CAD_FILE = /^OneToolsCAD-Setup-(\d+\.\d+\.\d+)\.exe$/;

export function r2Ready() {
  const e = process.env;
  return Boolean(e.R2_ACCOUNT_ID && e.R2_BUCKET && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY);
}

export async function signCadFile(fileName, method, seconds) {
  const client = new AwsClient({
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
  });
  const url = new URL(`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/cad/${fileName}`);
  url.searchParams.set("X-Amz-Expires", String(seconds));
  return (await client.sign(new Request(url, { method }), { aws: { signQuery: true } })).url;
}
