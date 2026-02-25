const path = require("path");
const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;
const APIFREE_API_KEY = process.env.APIFREE_API_KEY;
const APIFREE_BASE_URL = "https://api.apifree.ai/v1/chat/completions";

if (!APIFREE_API_KEY) {
  console.warn(
    "[WARN] APIFREE_API_KEY is not set. Set it in your .env file before using /chat."
  );
}

app.use(express.json());

// Serve static frontend
app.use(express.static(path.join(__dirname, "public")));

// Health check endpoint for production monitoring
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", uptime: process.uptime() });
});

// Chat endpoint
app.post("/chat", async (req, res) => {
  try {
    if (!APIFREE_API_KEY) {
      return res.status(500).json({
        error: "Server configuration error: missing APIFREE_API_KEY",
      });
    }

    const { message } = req.body;

    if (!message || typeof message !== "string") {
      return res
        .status(400)
        .json({ error: "Invalid request. 'message' must be a non-empty string." });
    }

    const payload = {
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are Bharata AI, a helpful, concise assistant in a web chat application.",
        },
        {
          role: "user",
          content: message,
        },
      ],
    };

    const apiResponse = await axios.post(APIFREE_BASE_URL, payload, {
      headers: {
        Authorization: `Bearer ${APIFREE_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    });

    const choice = apiResponse.data?.choices?.[0];
    const aiMessage = choice?.message?.content;

    if (!aiMessage) {
      console.error("Unexpected APIFree response shape:", apiResponse.data);
      return res
        .status(502)
        .json({ error: "Invalid response from AI provider. Please try again." });
    }

    res.json({ reply: aiMessage });
  } catch (error) {
    console.error("Error in /chat:", error.response?.data || error.message || error);

    const status = error.response?.status || 500;
    if (status === 401 || status === 403) {
      return res.status(502).json({
        error: "Authentication failed with AI provider. Check server API key.",
      });
    }

    res
      .status(500)
      .json({ error: "An unexpected error occurred while processing your request." });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

