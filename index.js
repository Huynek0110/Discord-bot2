require("dotenv").config();
const { Client, GatewayIntentBits } = require("discord.js");
const fetch = require("node-fetch");
const express = require("express");

// Tạo bot Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// Kiểm tra token & key
if (!process.env.DISCORD_TOKEN) console.error("❌ DISCORD_TOKEN không tồn tại!");
if (!process.env.OPENROUTER_API_KEY) console.error("❌ OPENROUTER_API_KEY không tồn tại!");

// Khi bot login
client.once("ready", () => {
  console.log(`🤖 Bot đã đăng nhập với tên: ${client.user.tag}`);
});

// Xử lý tin nhắn
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  if (message.mentions.has(client.user)) {
    const content = message.content.replace(/<@!?\d+>/, "").trim();
    if (!content) return message.reply("Bạn cần nói gì đó sau khi mention mình nhé!");

    try {
      await message.channel.sendTyping();

      if (content.toLowerCase().startsWith("image:")) {
        const prompt = content.replace(/^image:/i, "").trim();
        try {
          const imageUrl = await generateImage(prompt);
          return message.reply({ content: "Đây là ảnh bạn yêu cầu:", files: [imageUrl] });
        } catch (err) {
          console.error(err);
          return message.reply(err.message);
        }
      }

      const botReply = await askOpenRouter(content);
      message.reply(botReply);

    } catch (err) {
      console.error("❌ Lỗi khi xử lý tin nhắn:", err);
      message.reply("⚠️ Có lỗi xảy ra khi xử lý tin nhắn.");
    }
  }
});

// Gọi OpenRouter (text)
async function askOpenRouter(prompt) {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1500
      }),
    });

    const data = await response.json();
    if (data.error) return `⚠️ API error: ${data.error.message}`;
    return data.choices?.[0]?.message?.content || "⚠️ Không có phản hồi từ API.";
  } catch (err) {
    console.error("❌ Lỗi khi gọi OpenRouter API:", err);
    return "⚠️ Lỗi khi gọi API OpenRouter.";
  }
}

// Tạo ảnh với OpenRouter
async function generateImage(prompt) {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/images/generations", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai-image-1",
        prompt: prompt,
        size: "1024x1024",
      }),
    });

    const text = await response.text();
    if (!text) throw new Error("⚠️ API trả về dữ liệu rỗng. Có thể hết credit hoặc server lỗi.");
    const data = JSON.parse(text);

    if (data.error) throw new Error(data.error.message || "⚠️ Lỗi tạo ảnh từ API");
    if (!data.data || !data.data[0].url) throw new Error("⚠️ Không có URL ảnh trong response");

    return data.data[0].url;

  } catch (err) {
    console.error("❌ Lỗi khi tạo ảnh:", err);
    throw new Error(err.message || "⚠️ Lỗi khi tạo ảnh.");
  }
}

// Express server để Railway giữ bot online
const app = express();
app.get("/", (req, res) => res.send("Bot is alive!"));
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server running on port ${port}`));

// Login bot
client.login(process.env.DISCORD_TOKEN);
