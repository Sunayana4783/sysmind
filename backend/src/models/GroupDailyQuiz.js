const mongoose = require('mongoose');

/**
 * GroupDailyQuiz — holds the 5 questions for a specific group + day.
 * Pre-generated during the 3-day lobby so no AI call is needed at quiz time.
 * All members see the same questions; order is shuffled per member at render time.
 */

const questionSchema = new mongoose.Schema({
  id:            { type: String, required: true }, // e.g. cache_001
  topic:         { type: String, required: true },
  difficulty:    { type: String, required: true },
  question_text: { type: String, required: true },
  options: [{
    key:  { type: String, required: true },
    text: { type: String, required: true },
  }],
  correct_answer: { type: String, required: true }, // A | B | C | D
  explanation:    { type: String },
}, { _id: false });

const groupDailyQuizSchema = new mongoose.Schema({
  group:   { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
  day:     { type: Number, required: true, min: 1, max: 7 }, // day 1 .. durationDays
  date:    { type: Date,   required: true },  // actual calendar date of this quiz
  questions: { type: [questionSchema], required: true },
  windowClosesAt: { type: Date, required: true }, // date + 24h
}, { timestamps: true });

groupDailyQuizSchema.index({ group: 1, day: 1 }, { unique: true });

module.exports = mongoose.model('GroupDailyQuiz', groupDailyQuizSchema);
