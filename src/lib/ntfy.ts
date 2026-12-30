import https from "node:https";

/**
 * Menghasilkan nama topik ntfy yang unik dan sulit ditebak untuk masing-masing toko
 * tanpa perlu kolom database tambahan.
 */
export function getStoreNtfyTopic(storeId: string, slug: string): string {
  const cleanSlug = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "")
    .slice(0, 20);
  const shortId = storeId.replace(/-/g, "").slice(0, 8);
  return `ecuci-${cleanSlug || "toko"}-${shortId}`;
}

export function sendNtfyNotification(params: {
  topic: string;
  title: string;
  message: string;
  priority?: "default" | "high" | "urgent";
  clickUrl?: string;
}): Promise<boolean> {
  const topic = params.topic.trim();
  if (!topic) return Promise.resolve(false);

  const priorityNum =
    params.priority === "urgent" ? 5 : params.priority === "default" ? 3 : 4;

  const payload: Record<string, unknown> = {
    topic,
    title: params.title,
    message: params.message,
    priority: priorityNum,
    tags: ["bell", "shirt"],
  };

  if (params.clickUrl) {
    payload.click = params.clickUrl;
  }

  const body = JSON.stringify(payload);

  return new Promise((resolve) => {
    try {
      const req = https.request(
        "https://ntfy.sh",
        {
          method: "POST",
          family: 4,
          timeout: 8000,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Length": Buffer.byteLength(body),
          },
        },
        (res) => {
          res.resume();
          resolve(
            (res.statusCode ?? 500) >= 200 && (res.statusCode ?? 500) < 300
          );
        }
      );

      req.on("timeout", () => {
        req.destroy();
        resolve(false);
      });
      req.on("error", () => resolve(false));

      req.write(body);
      req.end();
    } catch {
      resolve(false);
    }
  });
}
