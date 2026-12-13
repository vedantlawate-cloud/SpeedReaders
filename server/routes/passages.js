import express from 'express';
import mongoose from 'mongoose';
import Passage from '../models/Passage.js';

const router = express.Router();

const DEFAULT_PASSAGES = [
  {
    _id: 'demo-1',
    title: 'How FastRead Works',
    text: 'Welcome to FastRead. When your eyes jump from word to word across a page, your brain spends extra effort tracking lines and losing focus. By showing one word at a time and highlighting the focal letter, your eyes stay anchored in one calm spot. Words with three or more letters highlight the second character, while short words like hi or by highlight the first character. Adjust the speed, pick red, green, or blue, and read at your own comfortable pace.',
    wordCount: 77,
    lastWpm: 250,
    lastPosition: 0,
    highlightColor: 'red',
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'demo-2',
    title: 'Deep Focus & Attention',
    text: 'Focus is not about forcing your mind to sit still. It is about removing visual noise so your attention has one clear path forward. Take a slow breath, press play, and let each word arrive smoothly one by one.',
    wordCount: 39,
    lastWpm: 220,
    lastPosition: 0,
    highlightColor: 'green',
    createdAt: new Date().toISOString(),
  },
];

let memoryStore = [...DEFAULT_PASSAGES];

const isDbConnected = () => mongoose.connection.readyState === 1;

const countWords = (text) =>
  text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

export async function seedIfEmpty() {
  if (!isDbConnected()) return;
  const count = await Passage.countDocuments();
  if (count === 0) {
    await Passage.insertMany(
      DEFAULT_PASSAGES.map(({ _id, ...rest }) => rest)
    );
  }
}

router.get('/', async (_req, res) => {
  try {
    if (isDbConnected()) {
      const passages = await Passage.find().sort({ updatedAt: -1 }).lean();
      return res.json(passages);
    }
    return res.json(memoryStore);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { title, text, lastWpm = 250, highlightColor = 'red' } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Text is required.' });
    }
    const cleanText = text.trim();
    const cleanTitle =
      (title && title.trim()) ||
      cleanText.split(/\s+/).slice(0, 5).join(' ') + '...';
    const wordCount = countWords(cleanText);

    if (isDbConnected()) {
      const created = await Passage.create({
        title: cleanTitle,
        text: cleanText,
        wordCount,
        lastWpm,
        lastPosition: 0,
        highlightColor,
      });
      return res.status(201).json(created);
    }

    const item = {
      _id: `mem-${Date.now()}`,
      title: cleanTitle,
      text: cleanText,
      wordCount,
      lastWpm,
      lastPosition: 0,
      highlightColor,
      createdAt: new Date().toISOString(),
    };
    memoryStore = [item, ...memoryStore];
    return res.status(201).json(item);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    if (typeof req.body.lastWpm === 'number') updates.lastWpm = req.body.lastWpm;
    if (typeof req.body.lastPosition === 'number')
      updates.lastPosition = req.body.lastPosition;
    if (['red', 'green', 'blue'].includes(req.body.highlightColor)) {
      updates.highlightColor = req.body.highlightColor;
    }

    if (isDbConnected()) {
      const updated = await Passage.findByIdAndUpdate(id, updates, {
        new: true,
      }).lean();
      if (!updated) return res.status(404).json({ error: 'Passage not found' });
      return res.json(updated);
    }

    const idx = memoryStore.findIndex((p) => p._id === id);
    if (idx === -1) return res.status(404).json({ error: 'Passage not found' });
    memoryStore[idx] = { ...memoryStore[idx], ...updates };
    return res.json(memoryStore[idx]);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (isDbConnected()) {
      const deleted = await Passage.findByIdAndDelete(id).lean();
      if (!deleted) return res.status(404).json({ error: 'Passage not found' });
      return res.json({ deleted: true, id });
    }

    const before = memoryStore.length;
    memoryStore = memoryStore.filter((p) => p._id !== id);
    if (memoryStore.length === before) {
      return res.status(404).json({ error: 'Passage not found' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
