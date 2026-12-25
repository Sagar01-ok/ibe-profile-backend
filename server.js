require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "indian_battlegrounds";

let db;
let clientPromise;

async function getDB() {
  if (db) return db;
  if (!clientPromise) {
    const client = new MongoClient(MONGODB_URI);
    clientPromise = client.connect();
  }
  const client = await clientPromise;
  db = client.db(DB_NAME);
  return db;
}

app.post("/profile/load", async (req, res) => {
  try {
    const { googleSub, defaultNickname } = req.body;
    if (!googleSub) return res.status(400).json({ error: "googleSub required" });

    const database = await getDB();
    const profiles = database.collection("profiles");
    let profile = await profiles.findOne({ googleSub });

    if (!profile) {
      const counters = database.collection("counters");
      const counterResult = await counters.findOneAndUpdate(
        { _id: "player_uid" },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: "after" }
      );
      const seq = counterResult.seq || 1;
      const uid = String(1111110 + seq); // 1st player = 1111111

      profile = {
        uid,
        googleSub,
        nickname: defaultNickname || "Player",
        bio: "Ready to Win!",
        avatarIndex: 0,
        bannerIndex: 0,
        level: 1,
        currentXP: 0,
        xpToNextLevel: 100,
        matchesPlayed: 0,
        wins: 0,
        kills: 0,
        deaths: 0,
        headshots: 0,
        top10: 0,
        rankPoints: 1000,
        tierHistory: ["Season 1: Bronze I"],
      };
      await profiles.insertOne(profile);
    }

    res.json(profile);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post("/profile/save", async (req, res) => {
  try {
    const profile = req.body;
    if (!profile || !profile.googleSub) {
      return res.status(400).json({ error: "googleSub required" });
    }

    const database = await getDB();
    const { _id, ...fields } = profile;
    await database.collection("profiles").updateOne(
      { googleSub: profile.googleSub },
      { $set: fields },
      { upsert: true }
    );

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

if (require.main === module) {
  getDB()
    .then(() => {
      app.listen(PORT, () => console.log(`Profile API running on port ${PORT}`));
    })
    .catch((err) => {
      console.error("Failed to connect to MongoDB:", err);
      process.exit(1);
    });
}

module.exports = app;
