const BOT_TOKEN = process.env.BOT_TOKEN || "";
const BOT_ID = BOT_TOKEN.includes(":") ? Number(BOT_TOKEN.split(":")[0]) : 0;

export function parseTelegramChannelId(raw: string): string {
  let clean = raw.trim();
  if (clean.startsWith("https://t.me/") || clean.startsWith("http://t.me/")) {
    const slug = clean.split("t.me/")[1]?.split("/")[0]?.split("?")[0];
    if (slug && !slug.startsWith("+") && !slug.startsWith("joinchat")) {
      return `@${slug}`;
    }
    return clean;
  }
  if (!clean.startsWith("@") && !clean.startsWith("-") && !clean.startsWith("http")) {
    return `@${clean}`;
  }
  return clean;
}

export async function verifyBotIsChannelAdmin(
  channelInput: string
): Promise<{ ok: boolean; error?: string; title?: string }> {
  try {
    const channel = parseTelegramChannelId(channelInput);

    // 1. Get Chat details
    const chatRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getChat?chat_id=${encodeURIComponent(channel)}`
    );
    const chatData = await chatRes.json();

    if (!chatData.ok) {
      return {
        ok: false,
        error: `Could not access "${channel}". Reason: ${chatData.description || "Chat not found or private without bot access."} Make sure to add @ChristmasWalletBot to the channel first!`,
      };
    }

    const chatTitle = chatData.result?.title || channel;

    // 2. Check if our bot is Administrator in the channel
    const memberRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getChatMember?chat_id=${encodeURIComponent(channel)}&user_id=${BOT_ID}`
    );
    const memberData = await memberRes.json();

    if (!memberData.ok) {
      return {
        ok: false,
        error: `Bot cannot query channel members (${memberData.description}). Please add @ChristmasWalletBot as Administrator in "${chatTitle}".`,
      };
    }

    const status = memberData.result?.status;
    if (status !== "administrator" && status !== "creator") {
      return {
        ok: false,
        error: `@ChristmasWalletBot is currently only a "${status}" in "${chatTitle}". It MUST be added as an Administrator so it can verify whether users joined!`,
      };
    }

    return {
      ok: true,
      title: chatTitle,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: `Network error verifying channel: ${err.message}`,
    };
  }
}

export async function verifyUserJoinedChannel(
  channelInput: string,
  userTelegramId: number | string
): Promise<{ isMember: boolean; error?: string }> {
  try {
    const channel = parseTelegramChannelId(channelInput);

    const res = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getChatMember?chat_id=${encodeURIComponent(channel)}&user_id=${userTelegramId}`
    );
    const data = await res.json();

    if (!data.ok) {
      return {
        isMember: false,
        error: data.description || "Could not verify membership.",
      };
    }

    const status = data.result?.status;
    // Valid membership statuses in Telegram:
    // "creator", "administrator", "member", "restricted" (if user hasn't left)
    const isMember = ["creator", "administrator", "member", "restricted"].includes(status);
    return { isMember };
  } catch (err: any) {
    return { isMember: false, error: err.message };
  }
}

export async function sendTelegramMessage(
  chatId: number | string,
  text: string,
  parseMode: "HTML" | "Markdown" = "HTML"
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: parseMode,
      }),
    });
    const data = await res.json();
    return { ok: data.ok, error: data.description };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
